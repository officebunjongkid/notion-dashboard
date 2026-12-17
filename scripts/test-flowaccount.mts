import assert from "node:assert/strict";
import {
  computeArAgingBuckets,
  detectFlowAccountCsvKind,
  mergeFlowAccountCsvImport,
  normalizeFlowAccountDate,
  parseFlowAccountCsv,
} from "../src/lib/flowaccount-demo.ts";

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

console.log("flowaccount-demo assertions passed (3 suites)");
