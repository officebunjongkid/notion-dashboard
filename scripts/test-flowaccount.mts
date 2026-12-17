import assert from "node:assert/strict";
import {
  computeArAgingBuckets,
  computeCashflowForecast,
  detectFlowAccountCsvKind,
  matchFlowAccountInvoicesForProject,
  mergeFlowAccountCsvImport,
  normalizeFlowAccountDate,
  parseFlowAccountCsv,
} from "../src/lib/flowaccount-demo.ts";
import {
  formatLineNotionReply,
  parseLineNotionCommand,
} from "../src/lib/line-notion-commands.ts";

// 1. Date normalization (CE, BE, DMY)
assert.equal(normalizeFlowAccountDate("2569-11-05"), "2026-11-05");
assert.equal(normalizeFlowAccountDate("15/12/2569"), "2026-12-15");
assert.equal(normalizeFlowAccountDate("2026-12-01T00:00:00"), "2026-12-01");

// 2. Invoice CSV parsing + auto-overdue + AR aging
const invoiceCsv = [
  "เลขที่เอกสาร,ชื่อลูกค้า,รายละเอียด,วันที่เอกสาร,ครบกำหนด,ยอดรวมสุทธิ,สถานะ",
  "IV202611-001,Haksa Coffee,Rebrand,05/11/2569,20/11/2569,107000,ชำระแล้ว",
  "IV202611-002,Siam Craft,Retainer,01/11/2569,10/11/2569,53500,รอชำระ",
  "IV202612-003,Mola Beauty,Campaign,10/12/2569,25/12/2569,85600,รอชำระ",
].join("\n");

assert.equal(detectFlowAccountCsvKind(invoiceCsv), "invoices");
const invDataset = parseFlowAccountCsv(invoiceCsv);
assert.equal(invDataset.invoices.length, 3);
assert.equal(invDataset.invoices[1]?.status, "overdue");
assert.equal(invDataset.expenseSource, "estimated");
assert.equal(invDataset.summary.paidAmount, 107000);
assert.equal(invDataset.summary.overdueAmount, 53500);

const buckets = computeArAgingBuckets(invDataset.invoices, "2026-12-17");
const overdue31_60 = buckets.find((b) => b.id === "31_60");
const currentBucket = buckets.find((b) => b.id === "current");
assert.equal(overdue31_60?.amount, 53500);
assert.equal(currentBucket?.amount, 85600);

// 3. Expense CSV auto-detect + merge with existing CSV invoices
const expenseCsv = [
  "เลขที่เอกสาร,ผู้ขาย,หมวดหมู่ค่าใช้จ่าย,วันที่เอกสาร,ยอดสุทธิ,สถานะ",
  "EXP202611-01,AWS Thailand,Cloud Hosting,12/11/2569,15000,ชำระแล้ว",
  "EXP202612-02,Freelance Studio,Production,05/12/2569,45000,ชำระแล้ว",
].join("\n");

assert.equal(detectFlowAccountCsvKind(expenseCsv), "expenses");
const merged = mergeFlowAccountCsvImport(expenseCsv, invDataset, "auto");
assert.equal(merged.importedKind, "expenses");
assert.equal(merged.dataset.expenseSource, "actual");
assert.equal(merged.dataset.invoices.length, 3);
assert.equal(merged.dataset.expenses?.length, 2);
assert.equal(merged.dataset.summary.estimatedExpense, 60000);
assert.equal(merged.dataset.summary.netProfit, 107000 - 60000);
assert.equal(merged.dataset.monthlySeries.length, 2);
assert.equal(merged.dataset.monthlySeries[0]?.expense, 15000);
assert.equal(merged.dataset.monthlySeries[1]?.expense, 45000);

// 4. Project Margins <-> FlowAccount invoice matching
const directMatch = matchFlowAccountInvoicesForProject(
  "Rebrand",
  "Haksa Coffee",
  invDataset.invoices
);
assert.equal(directMatch.matchType, "project");
assert.equal(directMatch.billedTotal, 107000);
assert.equal(directMatch.paidTotal, 107000);

const clientFallback = matchFlowAccountInvoicesForProject(
  "Unmatched Project Name",
  "Mola Beauty",
  invDataset.invoices
);
assert.equal(clientFallback.matchType, "client");
assert.equal(clientFallback.unpaidTotal, 85600);

// 5. LINE Notion Bot command parsing & formatting
assert.equal(parseLineNotionCommand("สวัสดีทุกคน"), null);
assert.deepEqual(parseLineNotionCommand("/งานค้าง หมีพูห์"), {
  kind: "open",
  arg: "หมีพูห์",
});
assert.deepEqual(parseLineNotionCommand("!สรุปวันนี้"), {
  kind: "today",
  arg: "",
});

const mockDashboard = {
  mode: "live" as const,
  fetchedAt: "2026-12-17T09:00:00Z",
  summary: {
    totalProjects: 1,
    activeProjects: 1,
    completedProjects: 0,
    totalTasks: 2,
    openTasks: 2,
    overdueTasks: 1,
    dueThisWeekTasks: 1,
  },
  projects: [
    {
      id: "p1",
      url: null,
      title: "Haksa Coffee Rebrand",
      statusPrimary: "In Progress",
      statusStrategy: null,
      statusComm: null,
      statusCategory: "in_progress" as const,
      progress: 65,
      pms: [],
      workTypes: [],
      clientType: null,
      startDate: null,
      endDate: "2026-12-20",
      taskTotal: 2,
      taskDone: 0,
    },
  ],
  tasks: [
    {
      id: "t1",
      url: null,
      title: "ส่ง Artwork ซองกาแฟ",
      status: "In Progress",
      statusCategory: "in_progress" as const,
      done: false,
      department: "Graphic",
      projectIds: ["p1"],
      projectTitles: ["Haksa Coffee Rebrand"],
      assignees: ["หมีพูห์"],
      dueDate: "2026-12-15",
    },
    {
      id: "t2",
      url: null,
      title: "นัดประชุมลูกค้า",
      status: "To Do",
      statusCategory: "todo" as const,
      done: false,
      department: "AE",
      projectIds: ["p1"],
      projectTitles: ["Haksa Coffee Rebrand"],
      assignees: ["พี่เทพ"],
      dueDate: "2026-12-17",
    },
  ],
  team: [],
};

const todayReply = formatLineNotionReply(
  { kind: "today", arg: "" },
  mockDashboard,
  "2026-12-17"
);
assert.ok(todayReply.includes("ครบกำหนดวันนี้: 1 ชิ้น"));
assert.ok(todayReply.includes("เลยกำหนด: 1 ชิ้น"));

const filteredOpen = formatLineNotionReply(
  { kind: "open", arg: "หมีพูห์" },
  mockDashboard,
  "2026-12-17"
);
assert.ok(filteredOpen.includes("ส่ง Artwork ซองกาแฟ"));
assert.ok(!filteredOpen.includes("นัดประชุมลูกค้า"));

// 6. Cashflow Forecast 30-60d
const forecast = computeCashflowForecast({
  finance: merged.dataset,
  deals: [
    { stage: "negotiation", estimatedValue: 100000, probability: 80 },
    { stage: "proposal", estimatedValue: 200000, probability: 50 },
  ],
  todayIso: "2026-12-17",
});
assert.equal(forecast.monthlyBurn, 45000);
assert.equal(forecast.arNext30, 53500 + 85600);
assert.equal(forecast.pipelineWeighted30, 80000);
assert.equal(forecast.net30, 53500 + 85600 + 80000 - 45000);
assert.equal(forecast.status30, "healthy");

console.log("flowaccount + line-notion + cashflow assertions passed (6 suites)");
