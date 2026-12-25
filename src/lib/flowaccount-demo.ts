import type {
  FlowAccountClient,
  FlowAccountDataset,
  FlowAccountExpense,
  FlowAccountInvoice,
  FlowAccountSummary,
  InvoiceStatus,
  MonthlyFinancePoint,
} from "@/types/executive";

const DEMO_INVOICES: FlowAccountInvoice[] = [
  {
    id: "fa-inv-1",
    documentNo: "IV202611-001",
    clientName: "Haksa Coffee Co., Ltd.",
    projectTitle: "Haksa Coffee Rebrand & Packaging",
    issueDate: "2026-11-05",
    dueDate: "2026-11-20",
    subtotal: 120000,
    vat: 8400,
    total: 128400,
    status: "paid",
    paymentMethod: "โอนธนาคาร (KBANK)",
  },
  {
    id: "fa-inv-2",
    documentNo: "IV202611-008",
    clientName: "Mola Beauty Thailand",
    projectTitle: "Mola Skincare Q4 Launch Campaign",
    issueDate: "2026-11-18",
    dueDate: "2026-12-03",
    subtotal: 185000,
    vat: 12950,
    total: 197950,
    status: "paid",
    paymentMethod: "โอนธนาคาร (SCB)",
  },
  {
    id: "fa-inv-3",
    documentNo: "IV202611-014",
    clientName: "Siam Craft Beverage",
    projectTitle: "Brand Identity & Social Retainer",
    issueDate: "2026-11-22",
    dueDate: "2026-12-02",
    subtotal: 75000,
    vat: 5250,
    total: 80250,
    status: "overdue",
    paymentMethod: "รอโอน",
  },
  {
    id: "fa-inv-4",
    documentNo: "IV202612-002",
    clientName: "Haksa Coffee Co., Ltd.",
    projectTitle: "Haksa Brand Motion & Launch Film",
    issueDate: "2026-12-01",
    dueDate: "2026-12-16",
    subtotal: 95000,
    vat: 6650,
    total: 101650,
    status: "pending",
    paymentMethod: "รอโอน",
  },
  {
    id: "fa-inv-5",
    documentNo: "IV202612-005",
    clientName: "Aroma Living Studio",
    projectTitle: "Product Photography & Catalog 2027",
    issueDate: "2026-12-04",
    dueDate: "2026-12-19",
    subtotal: 68000,
    vat: 4760,
    total: 72760,
    status: "pending",
    paymentMethod: "รอโอน",
  },
  {
    id: "fa-inv-6",
    documentNo: "IV202612-009",
    clientName: "Khao Hom Bakery Group",
    projectTitle: "Seasonal Packaging & Key Visual",
    issueDate: "2026-12-06",
    dueDate: "2026-12-21",
    subtotal: 110000,
    vat: 7700,
    total: 117700,
    status: "paid",
    paymentMethod: "โอนธนาคาร (KBANK)",
  },
  {
    id: "fa-inv-7",
    documentNo: "IV202612-012",
    clientName: "Lumina Clinic",
    projectTitle: "Monthly Content & Reels Retainer (Dec)",
    issueDate: "2026-12-07",
    dueDate: "2026-12-22",
    subtotal: 55000,
    vat: 3850,
    total: 58850,
    status: "draft",
  },
];

const DEMO_CLIENTS: FlowAccountClient[] = [
  {
    id: "fa-cli-1",
    name: "Haksa Coffee Co., Ltd.",
    category: "Enterprise",
    contactName: "คุณต้น (Brand Director)",
    contactEmail: "ton@haksacoffee.co.th",
    contactPhone: "081-234-5678",
    activeProjects: 2,
    totalRevenue: 485000,
    outstandingAmount: 101650,
    lastInvoiceDate: "2026-12-01",
  },
  {
    id: "fa-cli-2",
    name: "Mola Beauty Thailand",
    category: "Retainer",
    contactName: "คุณแนน (Marketing Lead)",
    contactEmail: "nan@molabeauty.com",
    contactPhone: "089-876-5432",
    activeProjects: 2,
    totalRevenue: 620000,
    outstandingAmount: 0,
    lastInvoiceDate: "2026-11-18",
  },
  {
    id: "fa-cli-3",
    name: "Siam Craft Beverage",
    category: "Retainer",
    contactName: "คุณบอย (Founder)",
    contactEmail: "boy@siamcraft.co.th",
    contactPhone: "082-345-6789",
    activeProjects: 1,
    totalRevenue: 240750,
    outstandingAmount: 80250,
    lastInvoiceDate: "2026-11-22",
  },
  {
    id: "fa-cli-4",
    name: "Aroma Living Studio",
    category: "Project",
    contactName: "คุณพลอย (Creative Manager)",
    contactEmail: "ploy@aromaliving.th",
    contactPhone: "086-111-2233",
    activeProjects: 1,
    totalRevenue: 145520,
    outstandingAmount: 72760,
    lastInvoiceDate: "2026-12-04",
  },
  {
    id: "fa-cli-5",
    name: "Khao Hom Bakery Group",
    category: "Enterprise",
    contactName: "คุณเอก (GM)",
    contactEmail: "ake@khaohom.co.th",
    contactPhone: "084-555-7788",
    activeProjects: 1,
    totalRevenue: 315000,
    outstandingAmount: 0,
    lastInvoiceDate: "2026-12-06",
  },
  {
    id: "fa-cli-6",
    name: "Lumina Clinic",
    category: "Retainer",
    contactName: "คุณมิ้นท์ (Marketing)",
    contactEmail: "mint@luminaclinic.th",
    contactPhone: "092-333-4455",
    activeProjects: 1,
    totalRevenue: 294250,
    outstandingAmount: 0,
    lastInvoiceDate: "2026-12-07",
  },
];

const DEMO_MONTHLY_SERIES: MonthlyFinancePoint[] = [
  { month: "ก.ค.", revenue: 460000, expense: 310000, profit: 150000 },
  { month: "ส.ค.", revenue: 525000, expense: 328000, profit: 197000 },
  { month: "ก.ย.", revenue: 498000, expense: 315000, profit: 183000 },
  { month: "ต.ค.", revenue: 612000, expense: 360000, profit: 252000 },
  { month: "พ.ย.", revenue: 690000, expense: 385000, profit: 305000 },
  { month: "ธ.ค.", revenue: 757560, expense: 402000, profit: 355560 },
];

export function summarizeFlowAccountInvoices(
  invoices: FlowAccountInvoice[],
  clientCount: number,
  estimatedExpense = 402000,
  expenseCount?: number
): FlowAccountSummary {
  let totalRevenue = 0;
  let paidAmount = 0;
  let outstandingAmount = 0;
  let overdueAmount = 0;

  for (const inv of invoices) {
    if (inv.status !== "draft") {
      totalRevenue += inv.total;
    }
    if (inv.status === "paid") {
      paidAmount += inv.total;
    } else if (inv.status === "pending") {
      outstandingAmount += inv.total;
    } else if (inv.status === "overdue") {
      outstandingAmount += inv.total;
      overdueAmount += inv.total;
    }
  }

  return {
    totalRevenue,
    paidAmount,
    outstandingAmount,
    overdueAmount,
    estimatedExpense,
    netProfit: paidAmount - estimatedExpense,
    invoiceCount: invoices.length,
    clientCount,
    ...(typeof expenseCount === "number" ? { expenseCount } : {}),
  };
}

/**
 * FlowAccount Demo Provider.
 * Used as fallback when neither FlowAccount Open API nor CSV sync has data.
 */
export function getFlowAccountDemoData(): FlowAccountDataset {
  const summary = summarizeFlowAccountInvoices(
    DEMO_INVOICES,
    DEMO_CLIENTS.length
  );
  return {
    source: "demo",
    expenseSource: "estimated",
    syncedAt: new Date().toISOString(),
    summary,
    monthlySeries: DEMO_MONTHLY_SERIES,
    invoices: DEMO_INVOICES,
    clients: DEMO_CLIENTS,
    expenses: [],
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function normalizeFlowAccountDate(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || trimmed === "-") return "-";

  const isoPrefix = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoPrefix) {
    let year = Number(isoPrefix[1]);
    const month = Number(isoPrefix[2]);
    const day = Number(isoPrefix[3]);
    if (year > 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year > 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  return trimmed;
}

function getCurrentBangkokDateIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function normalizeImportedStatus(raw: string): InvoiceStatus {
  const lower = raw.trim().toLowerCase();
  if (
    lower.includes("paid") ||
    lower.includes("completed") ||
    lower.includes("ชำระแล้ว") ||
    lower.includes("รับชำระ") ||
    lower.includes("เก็บเงินแล้ว") ||
    lower.includes("เปิดใบเสร็จ")
  ) {
    return "paid";
  }
  if (
    lower.includes("overdue") ||
    lower.includes("เกินกำหนด") ||
    lower.includes("เลยกำหนด")
  ) {
    return "overdue";
  }
  if (
    lower.includes("draft") ||
    lower.includes("void") ||
    lower.includes("cancel") ||
    lower.includes("ร่าง") ||
    lower.includes("ยกเลิก")
  ) {
    return "draft";
  }
  return "pending";
}

function parseMoney(raw: string): number {
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

const THAI_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export interface MonthlyFinanceBucket extends MonthlyFinancePoint {
  key: string; // YYYY-MM
  fullLabel: string; // e.g. "ธันวาคม 2026"
  invoiceCount: number;
  expenseCount: number;
}

export function buildFullMonthlyFinanceSeries(
  dataset: FlowAccountDataset | null | undefined
): MonthlyFinanceBucket[] {
  if (!dataset) return [];
  const invoices = dataset.invoices ?? [];
  const expenses = dataset.expenses ?? [];
  const hasActualExpenses =
    dataset.expenseSource === "actual" || expenses.length > 0;

  if (dataset.source === "demo" && !hasActualExpenses) {
    return dataset.monthlySeries.map((pt, idx) => ({
      ...pt,
      key: `demo-${idx}`,
      fullLabel: pt.month,
      invoiceCount: 0,
      expenseCount: 0,
    }));
  }

  const buckets = new Map<
    string,
    {
      month: string;
      fullLabel: string;
      revenue: number;
      expense: number;
      invoiceCount: number;
      expenseCount: number;
    }
  >();

  const ensure = (rawDate: string) => {
    const iso = normalizeFlowAccountDate(rawDate);
    const match = iso.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (!match) return null;
    const year = Number(match[1]);
    const monthNum = Number(match[2]);
    if (monthNum < 1 || monthNum > 12) return null;
    const key = `${year}-${String(monthNum).padStart(2, "0")}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        month: `${THAI_MONTHS[monthNum - 1]} ${String(year).slice(2)}`,
        fullLabel: `${THAI_MONTHS_FULL[monthNum - 1]} ${year}`,
        revenue: 0,
        expense: 0,
        invoiceCount: 0,
        expenseCount: 0,
      };
      buckets.set(key, b);
    }
    return b;
  };

  for (const inv of invoices) {
    if (inv.status === "draft") continue;
    const b = ensure(inv.issueDate);
    if (b) {
      b.revenue += inv.total;
      b.invoiceCount += 1;
    }
  }

  for (const exp of expenses) {
    if (exp.status === "draft") continue;
    const b = ensure(exp.issueDate);
    if (b) {
      b.expense += exp.total;
      b.expenseCount += 1;
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => {
      const revenue = Math.round(val.revenue);
      const expense = hasActualExpenses
        ? Math.round(val.expense)
        : Math.round(val.revenue * 0.55);
      return {
        key,
        month: val.month,
        fullLabel: val.fullLabel,
        revenue,
        expense,
        profit: revenue - expense,
        invoiceCount: val.invoiceCount,
        expenseCount: val.expenseCount,
      };
    });
}

export function buildFlowAccountDataset(params: {
  source: FlowAccountDataset["source"];
  invoices: FlowAccountInvoice[];
  clients: FlowAccountClient[];
  expenses?: FlowAccountExpense[];
  todayIso?: string;
  apiError?: string | null;
}): FlowAccountDataset {
  const todayIso = params.todayIso ?? getCurrentBangkokDateIso();
  const expenses = params.expenses ?? [];
  const hasActualExpenses = expenses.length > 0;

  const normalizedInvoices = params.invoices.map((inv) => {
    const issueDate = normalizeFlowAccountDate(inv.issueDate);
    const dueDate =
      inv.dueDate && inv.dueDate !== "-"
        ? normalizeFlowAccountDate(inv.dueDate)
        : issueDate;
    let status = inv.status;
    if (
      status === "pending" &&
      /^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
      dueDate < todayIso
    ) {
      status = "overdue";
    }
    return { ...inv, issueDate, dueDate, status };
  });

  const nonDraftRevenue = normalizedInvoices
    .filter((inv) => inv.status !== "draft")
    .reduce((acc, inv) => acc + inv.total, 0);

  const actualExpenseTotal = expenses
    .filter((exp) => exp.status !== "draft")
    .reduce((acc, exp) => acc + exp.total, 0);

  const expenseAmount = hasActualExpenses
    ? Math.round(actualExpenseTotal)
    : Math.round(nonDraftRevenue * 0.55);

  const summary = summarizeFlowAccountInvoices(
    normalizedInvoices,
    params.clients.length,
    expenseAmount,
    expenses.length
  );

  const monthBuckets = new Map<
    string,
    { label: string; revenue: number; expense: number }
  >();

  const ensureBucket = (isoDate: string) => {
    const match = isoDate.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return null;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const existing = monthBuckets.get(key);
    if (existing) return existing;
    const created = {
      label: `${THAI_MONTHS[month - 1]} ${String(year).slice(2)}`,
      revenue: 0,
      expense: 0,
    };
    monthBuckets.set(key, created);
    return created;
  };

  for (const inv of normalizedInvoices) {
    if (inv.status === "draft") continue;
    const bucket = ensureBucket(inv.issueDate);
    if (bucket) bucket.revenue += inv.total;
  }

  for (const exp of expenses) {
    if (exp.status === "draft") continue;
    const bucket = ensureBucket(exp.issueDate);
    if (bucket) bucket.expense += exp.total;
  }

  const monthlySeries: MonthlyFinancePoint[] = Array.from(
    monthBuckets.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([, val]) => {
      const revenue = Math.round(val.revenue);
      const expense = hasActualExpenses
        ? Math.round(val.expense)
        : Math.round(val.revenue * 0.55);
      return {
        month: val.label,
        revenue,
        expense,
        profit: revenue - expense,
      };
    });

  return {
    source: params.source,
    expenseSource: hasActualExpenses ? "actual" : "estimated",
    syncedAt: new Date().toISOString(),
    ...(params.apiError ? { apiError: params.apiError } : {}),
    summary,
    monthlySeries,
    invoices: normalizedInvoices,
    clients: params.clients,
    expenses,
  };
}

function splitCsvLines(csvText: string): { headers: string[]; lines: string[] } {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("ไฟล์ CSV ต้องมีอย่างน้อย 1 แถวหัวตารางและ 1 แถวข้อมูล");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  return { headers, lines };
}

export function detectFlowAccountCsvKind(csvText: string): "invoices" | "expenses" {
  const { headers } = splitCsvLines(csvText);
  const joined = headers.join(" ");
  if (
    joined.includes("ผู้ขาย") ||
    joined.includes("supplier") ||
    joined.includes("vendor") ||
    joined.includes("หมวดหมู่ค่าใช้จ่าย") ||
    joined.includes("expense") ||
    joined.includes("ค่าใช้จ่าย")
  ) {
    return "expenses";
  }
  return "invoices";
}

export function parseFlowAccountExpensesCsv(csvText: string): FlowAccountExpense[] {
  const { headers, lines } = splitCsvLines(csvText);
  const findCol = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const docIdx = findCol(["document", "doc", "เลขที่เอกสาร", "เลขที่"]);
  const vendorIdx = findCol([
    "vendor",
    "supplier",
    "contact",
    "ผู้ขาย",
    "คู่ค้า",
    "ผู้รับเงิน",
    "บริษัท",
  ]);
  const categoryIdx = findCol(["category", "หมวดหมู่", "ประเภท"]);
  const descIdx = findCol(["description", "remark", "note", "รายละเอียด", "รายการ"]);
  const dateIdx = findCol(["issue", "date", "วันที่เอกสาร", "วันที่จ่าย", "วันที่"]);
  const totalIdx = findCol([
    "grand total",
    "net total",
    "total",
    "amount",
    "ยอดสุทธิ",
    "ยอดรวม",
    "จำนวนเงิน",
  ]);
  const statusIdx = findCol(["status", "สถานะ"]);

  const expenses: FlowAccountExpense[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const total = totalIdx >= 0 ? parseMoney(cols[totalIdx] ?? "0") : 0;
    const rawStatus = statusIdx >= 0 ? normalizeImportedStatus(cols[statusIdx] ?? "") : "paid";
    const status: FlowAccountExpense["status"] =
      rawStatus === "draft" ? "draft" : rawStatus === "pending" ? "pending" : "paid";

    expenses.push({
      id: `csv-exp-${i}`,
      documentNo:
        (docIdx >= 0 ? cols[docIdx] : "") || `EXP-${String(i).padStart(3, "0")}`,
      vendorName: (vendorIdx >= 0 ? cols[vendorIdx] : "") || `ผู้ขาย #${i}`,
      category: (categoryIdx >= 0 ? cols[categoryIdx] : "") || "ค่าใช้จ่ายทั่วไป",
      description: (descIdx >= 0 ? cols[descIdx] : "") || "Imported Expense",
      issueDate: normalizeFlowAccountDate(dateIdx >= 0 ? cols[dateIdx] : "-"),
      total,
      status,
    });
  }

  return expenses;
}

function parseInvoicesFromCsv(csvText: string): {
  invoices: FlowAccountInvoice[];
  clients: FlowAccountClient[];
} {
  const { headers, lines } = splitCsvLines(csvText);
  const findCol = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const docIdx = findCol(["document", "doc", "invoice", "เลขที่เอกสาร", "เลขที่"]);
  const clientIdx = findCol(["customer", "client", "contact", "ลูกค้า", "บริษัท"]);
  const projectIdx = findCol(["project", "remark", "โปรเจกต์", "รายละเอียด"]);
  const issueIdx = findCol(["issue", "published", "date", "วันที่ออก", "วันที่เอกสาร", "วันที่"]);
  const dueIdx = findCol(["due", "ครบกำหนด"]);
  const subIdx = findCol(["subtotal", "sub total", "ก่อนภาษี"]);
  const vatIdx = findCol(["vat", "ภาษีมูลค่าเพิ่ม"]);
  const totalIdx = findCol(["grand total", "net total", "total", "amount", "ยอดรวม", "ยอดสุทธิ", "จำนวนเงิน"]);
  const statusIdx = findCol(["status", "สถานะ"]);

  const invoices: FlowAccountInvoice[] = [];
  const clientMap = new Map<string, FlowAccountClient>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const total = totalIdx >= 0 ? parseMoney(cols[totalIdx] ?? "0") : 0;
    const clientName =
      (clientIdx >= 0 ? cols[clientIdx] : "") || `ลูกค้า #${i}`;
    const documentNo =
      (docIdx >= 0 ? cols[docIdx] : "") || `CSV-${String(i).padStart(3, "0")}`;
    const projectTitle =
      (projectIdx >= 0 ? cols[projectIdx] : "") || "Imported from CSV";
    const issueDate = normalizeFlowAccountDate(
      issueIdx >= 0 ? cols[issueIdx] : "-"
    );
    const dueDateRaw = dueIdx >= 0 ? cols[dueIdx] : "";
    const dueDate = dueDateRaw
      ? normalizeFlowAccountDate(dueDateRaw)
      : issueDate;
    const status =
      statusIdx >= 0
        ? normalizeImportedStatus(cols[statusIdx] ?? "")
        : "pending";
    const subtotal =
      subIdx >= 0 && cols[subIdx]
        ? parseMoney(cols[subIdx])
        : Math.round(total / 1.07);
    const vat =
      vatIdx >= 0 && cols[vatIdx]
        ? parseMoney(cols[vatIdx])
        : Math.max(0, total - subtotal);

    invoices.push({
      id: `csv-inv-${i}`,
      documentNo,
      clientName,
      projectTitle,
      issueDate,
      dueDate,
      subtotal,
      vat,
      total,
      status,
    });

    const existing = clientMap.get(clientName);
    const outstandingAdd =
      status === "pending" || status === "overdue" ? total : 0;
    if (existing) {
      existing.activeProjects += 1;
      existing.totalRevenue += total;
      existing.outstandingAmount += outstandingAdd;
      if (issueDate !== "-") existing.lastInvoiceDate = issueDate;
    } else {
      clientMap.set(clientName, {
        id: `csv-cli-${clientMap.size + 1}`,
        name: clientName,
        category: "Project",
        contactName: "-",
        contactEmail: "-",
        contactPhone: "-",
        activeProjects: 1,
        totalRevenue: total,
        outstandingAmount: outstandingAdd,
        lastInvoiceDate: issueDate,
      });
    }
  }

  const clients = Array.from(clientMap.values()).sort(
    (a, b) => b.totalRevenue - a.totalRevenue
  );
  return { invoices, clients };
}

/**
 * Lightweight client/server CSV parser for FlowAccount invoice exports.
 * Supports common Thai & English FlowAccount header names.
 */
export function parseFlowAccountCsv(csvText: string): FlowAccountDataset {
  const { invoices, clients } = parseInvoicesFromCsv(csvText);
  return buildFlowAccountDataset({
    source: "csv_import",
    invoices,
    clients,
  });
}

/**
 * Auto-detects Invoice vs Expense CSV and merges with existing CSV dataset
 * so users can import invoices and expenses independently without overwriting each other.
 */
export function mergeFlowAccountCsvImport(
  csvText: string,
  existingDataset?: FlowAccountDataset | null,
  kindOverride: "auto" | "invoices" | "expenses" = "auto"
): { dataset: FlowAccountDataset; importedKind: "invoices" | "expenses" } {
  const importedKind =
    kindOverride === "auto" ? detectFlowAccountCsvKind(csvText) : kindOverride;

  const keepPrevious = existingDataset?.source === "csv_import";
  let invoices = keepPrevious ? existingDataset.invoices : [];
  let clients = keepPrevious ? existingDataset.clients : [];
  let expenses = keepPrevious ? existingDataset.expenses ?? [] : [];

  if (importedKind === "expenses") {
    expenses = parseFlowAccountExpensesCsv(csvText);
  } else {
    const parsed = parseInvoicesFromCsv(csvText);
    invoices = parsed.invoices;
    clients = parsed.clients;
  }

  return {
    importedKind,
    dataset: buildFlowAccountDataset({
      source: "csv_import",
      invoices,
      clients,
      expenses,
    }),
  };
}

export interface ArAgingBucket {
  id: "current" | "1_30" | "31_60" | "60_plus";
  label: string;
  amount: number;
  count: number;
  severity: "ok" | "warn" | "danger";
}

export function computeArAgingBuckets(
  invoices: FlowAccountInvoice[],
  todayIso: string
): ArAgingBucket[] {
  const buckets: Record<ArAgingBucket["id"], ArAgingBucket> = {
    current: {
      id: "current",
      label: "ยังไม่ครบกำหนด",
      amount: 0,
      count: 0,
      severity: "ok",
    },
    "1_30": {
      id: "1_30",
      label: "เลยกำหนด 1–30 วัน",
      amount: 0,
      count: 0,
      severity: "warn",
    },
    "31_60": {
      id: "31_60",
      label: "เลยกำหนด 31–60 วัน",
      amount: 0,
      count: 0,
      severity: "danger",
    },
    "60_plus": {
      id: "60_plus",
      label: "เลยกำหนด 60+ วัน",
      amount: 0,
      count: 0,
      severity: "danger",
    },
  };

  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);

  for (const inv of invoices) {
    if (inv.status !== "pending" && inv.status !== "overdue") continue;
    const dueMs = Date.parse(`${inv.dueDate.slice(0, 10)}T00:00:00Z`);
    const daysLate =
      !Number.isNaN(todayMs) && !Number.isNaN(dueMs)
        ? Math.floor((todayMs - dueMs) / 86_400_000)
        : inv.status === "overdue"
        ? 15
        : 0;

    if (daysLate <= 0 && inv.status !== "overdue") {
      buckets.current.amount += inv.total;
      buckets.current.count += 1;
    } else if (daysLate <= 30) {
      buckets["1_30"].amount += inv.total;
      buckets["1_30"].count += 1;
    } else if (daysLate <= 60) {
      buckets["31_60"].amount += inv.total;
      buckets["31_60"].count += 1;
    } else {
      buckets["60_plus"].amount += inv.total;
      buckets["60_plus"].count += 1;
    }
  }

  return [buckets.current, buckets["1_30"], buckets["31_60"], buckets["60_plus"]];
}

export interface ProjectFlowAccountMatch {
  matchType: "project" | "client" | "none";
  invoices: FlowAccountInvoice[];
  billedTotal: number;
  paidTotal: number;
  unpaidTotal: number;
}

function normalizeMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/co\.,?\s*ltd\.?|บริษัท|จำกัด|\(มหาชน\)/gi, "")
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, " ")
    .trim();
}

/**
 * Matches non-draft FlowAccount invoices to a project margin entry.
 * Prefers direct project title overlap; falls back to client-level match.
 */
export function matchFlowAccountInvoicesForProject(
  projectTitle: string,
  clientName: string,
  invoices: FlowAccountInvoice[]
): ProjectFlowAccountMatch {
  const activeInvoices = invoices.filter((inv) => inv.status !== "draft");
  const normProject = normalizeMatchText(projectTitle);
  const normClient = normalizeMatchText(clientName);

  const projectTokens = normProject.split(" ").filter((t) => t.length >= 3);

  const byProject = normProject
    ? activeInvoices.filter((inv) => {
        const invProj = normalizeMatchText(inv.projectTitle);
        if (!invProj) return false;
        if (invProj.includes(normProject) || normProject.includes(invProj)) {
          return true;
        }
        if (projectTokens.length >= 2) {
          const hits = projectTokens.filter((t) => invProj.includes(t)).length;
          return hits >= 2;
        }
        return false;
      })
    : [];

  let matched = byProject;
  let matchType: ProjectFlowAccountMatch["matchType"] =
    byProject.length > 0 ? "project" : "none";

  if (matched.length === 0 && normClient.length >= 3) {
    const byClient = activeInvoices.filter((inv) => {
      const invClient = normalizeMatchText(inv.clientName);
      return Boolean(
        invClient &&
          (invClient.includes(normClient) || normClient.includes(invClient))
      );
    });
    if (byClient.length > 0) {
      matched = byClient;
      matchType = "client";
    }
  }

  let billedTotal = 0;
  let paidTotal = 0;
  let unpaidTotal = 0;
  for (const inv of matched) {
    billedTotal += inv.total;
    if (inv.status === "paid") {
      paidTotal += inv.total;
    } else if (inv.status === "pending" || inv.status === "overdue") {
      unpaidTotal += inv.total;
    }
  }

  return {
    matchType,
    invoices: matched,
    billedTotal,
    paidTotal,
    unpaidTotal,
  };
}

export interface CashflowForecast {
  monthlyBurn: number;
  arNext30: number;
  arDays31To60: number;
  pipelineWeighted30: number;
  pipelineWeighted60: number;
  inflow30: number;
  inflow60: number;
  net30: number;
  net60: number;
  status30: "healthy" | "tight";
  status60: "healthy" | "tight";
}

export function computeCashflowForecast(params: {
  finance: FlowAccountDataset | null;
  deals: Array<{ stage: string; estimatedValue: number; probability: number }>;
  todayIso: string;
}): CashflowForecast {
  const { finance, deals, todayIso } = params;
  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  const day30Ms = todayMs + 30 * 86_400_000;
  const day60Ms = todayMs + 60 * 86_400_000;

  let arNext30 = 0;
  let arDays31To60 = 0;

  for (const inv of finance?.invoices ?? []) {
    if (inv.status !== "pending" && inv.status !== "overdue") continue;
    const dueMs = Date.parse(`${inv.dueDate.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(dueMs) || Number.isNaN(todayMs) || dueMs <= day30Ms) {
      arNext30 += inv.total;
    } else if (dueMs <= day60Ms) {
      arDays31To60 += inv.total;
    }
  }

  let pipelineWeighted30 = 0;
  let pipelineWeighted60 = 0;
  for (const deal of deals) {
    const weighted = (deal.estimatedValue * deal.probability) / 100;
    if (deal.stage === "negotiation") {
      pipelineWeighted30 += weighted;
    } else if (deal.stage === "proposal" || deal.stage === "lead") {
      pipelineWeighted60 += weighted;
    }
  }

  const latestMonthExpense =
    finance && finance.monthlySeries.length > 0
      ? finance.monthlySeries[finance.monthlySeries.length - 1]?.expense ?? 0
      : 0;
  const monthlyBurn = Math.round(
    latestMonthExpense > 0
      ? latestMonthExpense
      : finance?.summary.estimatedExpense ?? 350000
  );

  const inflow30 = Math.round(arNext30 + pipelineWeighted30);
  const inflow60 = Math.round(arDays31To60 + pipelineWeighted60);
  const net30 = inflow30 - monthlyBurn;
  const net60 = net30 + inflow60 - monthlyBurn;

  return {
    monthlyBurn,
    arNext30: Math.round(arNext30),
    arDays31To60: Math.round(arDays31To60),
    pipelineWeighted30: Math.round(pipelineWeighted30),
    pipelineWeighted60: Math.round(pipelineWeighted60),
    inflow30,
    inflow60,
    net30,
    net60,
    status30: net30 >= 0 ? "healthy" : "tight",
    status60: net60 >= 0 ? "healthy" : "tight",
  };
}
