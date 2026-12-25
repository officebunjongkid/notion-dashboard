import {
  buildFlowAccountDataset,
  normalizeFlowAccountDate,
} from "@/lib/flowaccount-demo";
import type {
  FlowAccountClient,
  FlowAccountDataset,
  FlowAccountExpense,
  FlowAccountInvoice,
  InvoiceStatus,
} from "@/types/executive";

interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: TokenCache | null = null;

function getFlowAccountConfig() {
  const clientId = (process.env.FLOWACCOUNT_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.FLOWACCOUNT_CLIENT_SECRET ?? "").trim();
  const baseUrl = (
    process.env.FLOWACCOUNT_API_BASE ?? "https://openapi.flowaccount.com/v1"
  )
    .trim()
    .replace(/\/+$/, "");
  const scope = (process.env.FLOWACCOUNT_SCOPE ?? "flowaccount-api").trim();
  const culture = (process.env.FLOWACCOUNT_CULTURE ?? "th").trim() || "th";
  return { clientId, clientSecret, baseUrl, scope, culture };
}

export function isFlowAccountApiConfigured(): boolean {
  const { clientId, clientSecret } = getFlowAccountConfig();
  return Boolean(clientId && clientSecret);
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAtMs > Date.now() + 60_000) {
    return cachedToken.accessToken;
  }

  const { clientId, clientSecret, baseUrl, scope } = getFlowAccountConfig();
  if (!clientId || !clientSecret) {
    throw new Error("FLOWACCOUNT_CLIENT_ID หรือ FLOWACCOUNT_CLIENT_SECRET ยังไม่ถูกตั้งค่า");
  }

  // FlowAccount Open API v1 token endpoint sits at root or under /v1 depending on baseUrl
  const tokenCandidates = baseUrl.endsWith("/v1")
    ? [`${baseUrl}/token`, `${baseUrl.slice(0, -3)}/token`]
    : [`${baseUrl}/token`];

  let lastError = "Failed to authenticate with FlowAccount Open API";
  for (const tokenUrl of tokenCandidates) {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      ...(scope ? { scope } : {}),
    });

    const res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      lastError = `FlowAccount OAuth error (${res.status})`;
      continue;
    }

    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (json.access_token) {
      const ttlMs = Math.max(60, Number(json.expires_in ?? 3600)) * 1000;
      cachedToken = {
        accessToken: json.access_token,
        expiresAtMs: Date.now() + ttlMs,
      };
      return json.access_token;
    }
  }

  throw new Error(lastError);
}

function extractListRows(payload: unknown): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.data)) {
    return obj.data as Record<string, unknown>[];
  }
  if (obj.data && typeof obj.data === "object") {
    const inner = obj.data as Record<string, unknown>;
    if (Array.isArray(inner.list)) return inner.list as Record<string, unknown>[];
    if (Array.isArray(inner.items)) return inner.items as Record<string, unknown>[];
  }
  if (Array.isArray(obj.list)) return obj.list as Record<string, unknown>[];
  return [];
}

async function fetchPaginatedEndpoint(
  token: string,
  baseUrl: string,
  culture: string,
  resource: string,
  maxPages = 10
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const pageSize = 200;

  for (let page = 1; page <= maxPages; page++) {
    // FlowAccount OpenAPI (/test and /v1) serves resources directly without /{culture}/ prefix
    const url = `${baseUrl}/${resource}?currentPage=${page}&pageSize=${pageSize}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Accept-Language": culture,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      if (page === 1) {
        throw new Error(`FlowAccount ${resource} (${res.status})`);
      }
      break;
    }

    const json = (await res.json()) as unknown;
    const batch = extractListRows(json);
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }

  return rows;
}

function mapApiInvoiceStatus(rawStatus: unknown, statusString?: unknown): InvoiceStatus {
  const text = String(statusString ?? rawStatus ?? "").toLowerCase();
  const code = Number(rawStatus);

  if (
    code === 9 ||
    text.includes("paid") ||
    text.includes("completed") ||
    text.includes("ชำระ") ||
    text.includes("receipt")
  ) {
    return "paid";
  }
  if (
    code === 0 ||
    text.includes("draft") ||
    text.includes("void") ||
    text.includes("cancel") ||
    text.includes("ร่าง") ||
    text.includes("ยกเลิก")
  ) {
    return "draft";
  }
  if (text.includes("overdue") || text.includes("เกินกำหนด")) {
    return "overdue";
  }
  return "pending";
}

function num(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v.trim() || fallback : fallback;
}

function mapApiInvoiceRow(
  row: Record<string, unknown>,
  prefix: string,
  idx: number
): FlowAccountInvoice {
  const total = num(row.grandTotal ?? row.totalValue ?? row.total ?? 0);
  const subtotal = num(row.subTotal ?? row.totalAfterDiscount ?? Math.round(total / 1.07));
  const vat = num(row.vatAmount ?? Math.max(0, total - subtotal));
  const issueDate = normalizeFlowAccountDate(
    str(row.publishedOn ?? row.documentDate, "-")
  );
  const dueDate = normalizeFlowAccountDate(
    str(row.dueDate ?? row.publishedOn ?? row.documentDate, issueDate)
  );

  return {
    id: `${prefix}-${String(row.recordId ?? row.documentId ?? idx)}`,
    documentNo: str(row.documentSerial, `${prefix.toUpperCase()}-${idx + 1}`),
    clientName: str(row.contactName, "ไม่ระบุลูกค้า"),
    projectTitle: str(row.projectName ?? row.remarks, "FlowAccount Document"),
    issueDate,
    dueDate,
    subtotal,
    vat,
    total,
    status: mapApiInvoiceStatus(row.status, row.statusString),
    paymentMethod: str(row.paymentMethodName) || undefined,
  };
}

function mapApiExpenseRow(
  row: Record<string, unknown>,
  idx: number
): FlowAccountExpense {
  const invStatus = mapApiInvoiceStatus(row.status, row.statusString);
  const status: FlowAccountExpense["status"] =
    invStatus === "draft" ? "draft" : invStatus === "pending" ? "pending" : "paid";
  const firstItem =
    Array.isArray(row.items) && row.items[0] && typeof row.items[0] === "object"
      ? (row.items[0] as Record<string, unknown>)
      : null;
  return {
    id: `fa-exp-${String(row.recordId ?? row.documentId ?? idx)}`,
    documentNo: str(row.documentSerial, `EXP-${idx + 1}`),
    vendorName: str(row.contactName, "ไม่ระบุผู้ขาย"),
    category: str(
      row.expenseCategoryName ??
        row.categoryName ??
        firstItem?.debitNameLocal ??
        firstItem?.nameLocal,
      "ค่าใช้จ่าย"
    ),
    description: str(
      row.remarks ?? row.description ?? firstItem?.description,
      "FlowAccount Expense"
    ),
    issueDate: normalizeFlowAccountDate(
      str(row.publishedOn ?? row.documentDate, "-")
    ),
    total: num(row.grandTotal ?? row.totalValue ?? row.total ?? 0),
    status,
  };
}

export async function fetchFlowAccountApiData(): Promise<FlowAccountDataset> {
  const { baseUrl, culture } = getFlowAccountConfig();
  const token = await getAccessToken();

  const [taxRes, cashRes, expRes, contactRes] = await Promise.allSettled([
    fetchPaginatedEndpoint(token, baseUrl, culture, "tax-invoices"),
    fetchPaginatedEndpoint(token, baseUrl, culture, "cash-invoices"),
    fetchPaginatedEndpoint(token, baseUrl, culture, "expenses"),
    fetchPaginatedEndpoint(token, baseUrl, culture, "contacts"),
  ]);

  const taxRows = taxRes.status === "fulfilled" ? taxRes.value : [];
  const cashRows = cashRes.status === "fulfilled" ? cashRes.value : [];
  const expRows = expRes.status === "fulfilled" ? expRes.value : [];
  const contactRows = contactRes.status === "fulfilled" ? contactRes.value : [];

  if (
    taxRes.status === "rejected" &&
    cashRes.status === "rejected" &&
    expRes.status === "rejected"
  ) {
    throw new Error(
      taxRes.reason instanceof Error
        ? taxRes.reason.message
        : "ไม่สามารถดึงข้อมูลจาก FlowAccount Open API ได้"
    );
  }

  const invoices: FlowAccountInvoice[] = [
    ...taxRows.map((row, i) => mapApiInvoiceRow(row, "fa-tax", i)),
    ...cashRows.map((row, i) => mapApiInvoiceRow(row, "fa-cash", i)),
  ].sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  const expenses: FlowAccountExpense[] = expRows
    .map((row, i) => mapApiExpenseRow(row, i))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  const clientMap = new Map<string, FlowAccountClient>();
  for (let i = 0; i < contactRows.length; i++) {
    const c = contactRows[i];
    const name = str(c.contactName ?? c.name);
    if (!name) continue;
    clientMap.set(name.toLowerCase(), {
      id: `fa-con-${String(c.contactId ?? c.id ?? i)}`,
      name,
      category: "Project",
      contactName: str(c.contactPerson, "-"),
      contactEmail: str(c.contactEmail, "-"),
      contactPhone: str(c.contactMobile ?? c.contactOfficePhone, "-"),
      activeProjects: 0,
      totalRevenue: 0,
      outstandingAmount: 0,
      lastInvoiceDate: "-",
    });
  }

  for (const inv of invoices) {
    if (inv.status === "draft") continue;
    const key = inv.clientName.toLowerCase();
    const existing = clientMap.get(key);
    const outstandingAdd =
      inv.status === "pending" || inv.status === "overdue" ? inv.total : 0;
    if (existing) {
      existing.activeProjects += 1;
      existing.totalRevenue += inv.total;
      existing.outstandingAmount += outstandingAdd;
      if (
        inv.issueDate !== "-" &&
        (existing.lastInvoiceDate === "-" || inv.issueDate > existing.lastInvoiceDate)
      ) {
        existing.lastInvoiceDate = inv.issueDate;
      }
    } else {
      clientMap.set(key, {
        id: `fa-cli-${clientMap.size + 1}`,
        name: inv.clientName,
        category: "Project",
        contactName: "-",
        contactEmail: "-",
        contactPhone: "-",
        activeProjects: 1,
        totalRevenue: inv.total,
        outstandingAmount: outstandingAdd,
        lastInvoiceDate: inv.issueDate,
      });
    }
  }

  const clients = Array.from(clientMap.values())
    .filter((c) => c.totalRevenue > 0 || c.activeProjects > 0)
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  return buildFlowAccountDataset({
    source: "flowaccount_api",
    invoices,
    clients,
    expenses,
  });
}
