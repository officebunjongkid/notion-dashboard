"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BadgeDollarSign,
  BarChart3,
  Building2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Link2,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  Upload,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ClientApprovalsPanel } from "@/components/approvals/ClientApprovalsPanel";
import { AttendanceBoard } from "@/components/office/AttendanceBoard";
import { TeamCapacityTimeline } from "@/components/capacity/TeamCapacityTimeline";
import { SalesPipelinePanel } from "@/components/crm/SalesPipelinePanel";
import {
  ExecutiveCommandCenter,
  type ExecJumpTarget,
} from "@/components/ExecutiveCommandCenter";
import { ExecutiveOpsPanel } from "@/components/ExecutiveOpsPanel";
import { MonthlyFinanceDetailView } from "@/components/MonthlyFinanceDetailView";
import { ProjectMarginPanel } from "@/components/margins/ProjectMarginPanel";
import { SectionAccessButton } from "@/components/SectionAccessButton";
import {
  buildFullMonthlyFinanceSeries,
  computeArAgingBuckets,
  computeCashflowForecast,
} from "@/lib/flowaccount-demo";
import type { AppUser } from "@/types/auth";
import type {
  ProjectItem,
  TaskItem,
  TeamMemberWorkload,
} from "@/types/dashboard";
import type {
  ExecutiveOverviewResponse,
  FlowAccountDataset,
  InvoiceStatus,
} from "@/types/executive";
import type { DailyReportRecord } from "@/types/phase2";
import type { LeaveRequestRecord, TeamProfileRecord } from "@/types/phase4";
import type {
  ClientApprovalRecord,
  ProjectMarginRecord,
  SalesDealRecord,
} from "@/types/phase5";

interface ExecutiveDashboardViewProps {
  currentUser: AppUser;
  projects: ProjectItem[];
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  todayIso: string;
  accentColor: string;
  isDark: boolean;
}

type PeriodFilter = "week" | "month" | "year" | "all";
type ExecPillar =
  | "command"
  | "commercial"
  | "finance_hub"
  | "team_hub"
  | "ops";

const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "ชำระแล้ว",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
  pending: {
    label: "รอชำระ",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
  overdue: {
    label: "เกินกำหนด",
    className: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  },
  draft: {
    label: "ร่าง",
    className: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  },
};

function formatBaht(value: number): string {
  return `฿${Math.round(value).toLocaleString("th-TH")}`;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatMemberLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "ไม่ระบุผู้รับผิดชอบ";
  if (UUID_REGEX.test(trimmed)) {
    return `สมาชิก Notion (#${trimmed.slice(0, 4)})`;
  }
  return trimmed;
}

function normalizeToken(raw: string): string {
  return raw
    .split(" - ")[0]
    .split(" (")[0]
    .trim()
    .toLowerCase();
}

function getStartDateForPeriod(
  todayIso: string,
  period: PeriodFilter
): string | null {
  if (period === "all") return null;
  const base = new Date(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return null;

  if (period === "week") {
    base.setUTCDate(base.getUTCDate() - 7);
  } else if (period === "month") {
    base.setUTCDate(base.getUTCDate() - 30);
  } else if (period === "year") {
    base.setUTCFullYear(base.getUTCFullYear() - 1);
  }
  return base.toISOString().slice(0, 10);
}

export function ExecutiveDashboardView({
  currentUser,
  projects,
  tasks,
  team,
  todayIso,
  accentColor,
  isDark,
}: ExecutiveDashboardViewProps) {
  const isStrictExec = currentUser.role === "executive";
  const [pillar, setPillar] = useState<ExecPillar>("command");
  const [commercialSub, setCommercialSub] = useState<
    "pipeline" | "margins" | "approvals"
  >("pipeline");
  const [financeSub, setFinanceSub] = useState<"finance" | "clients">(
    "finance"
  );
  const [teamSub, setTeamSub] = useState<"team" | "capacity" | "attendance">(
    "team"
  );
  const [opsSub, setOpsSub] = useState<"members" | "digest" | "audit">("members");

  // Isolated filters per section (fixes cross-tab search pollution bug)
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [teamSearch, setTeamSearch] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [invoiceFilter, setInvoiceFilter] = useState<"all" | InvoiceStatus>(
    "all"
  );
  const [chartRange, setChartRange] = useState<"6m" | "12m" | "24m" | "all">(
    "12m"
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const financeTopRef = useRef<HTMLDivElement | null>(null);

  // Unified Executive State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dailyReports, setDailyReports] = useState<DailyReportRecord[]>([]);
  const [salesDeals, setSalesDeals] = useState<SalesDealRecord[]>([]);
  const [projectMargins, setProjectMargins] = useState<ProjectMarginRecord[]>(
    []
  );
  const [clientApprovals, setClientApprovals] = useState<
    ClientApprovalRecord[]
  >([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [teamProfiles, setTeamProfiles] = useState<TeamProfileRecord[]>([]);
  const [flowAccount, setFlowAccount] = useState<FlowAccountDataset | null>(null);
  const [flowAccountApiConfigured, setFlowAccountApiConfigured] =
    useState(false);
  const [syncingFlowAccount, setSyncingFlowAccount] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchExecutiveData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/executive/overview", { cache: "no-store" });
      const json = (await res.json()) as Partial<ExecutiveOverviewResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "โหลดข้อมูล Executive ไม่สำเร็จ");
      }
      setFlowAccount(json.flowAccount ?? null);
      setFlowAccountApiConfigured(Boolean(json.flowAccountApiConfigured));
      setDailyReports(json.dailyReports ?? []);
      setSalesDeals(json.salesDeals ?? []);
      setProjectMargins(json.projectMargins ?? []);
      setClientApprovals(json.clientApprovals ?? []);
      setLeaveRequests(json.leaveRequests ?? []);
      setTeamProfiles(json.teamProfiles ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลดข้อมูล Executive ไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchExecutiveData();
  }, [fetchExecutiveData]);

  function handleJump(target: ExecJumpTarget) {
    setPillar(target.pillar);
    if (target.pillar === "commercial") setCommercialSub(target.sub);
    else if (target.pillar === "finance_hub") setFinanceSub(target.sub);
    else if (target.pillar === "team_hub") setTeamSub(target.sub);
    else if (target.pillar === "ops") setOpsSub(target.sub);
  }

  const activeFinance = flowAccount;

  const periodStartIso = useMemo(
    () => getStartDateForPeriod(todayIso, period),
    [period, todayIso]
  );

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.department) set.add(t.department);
    }
    return Array.from(set).sort();
  }, [tasks]);

  // Individual performance table merging teamProfiles (notionName mapping) + Notion tasks + daily_reports
  const memberStats = useMemo(() => {
    const filteredTasks = tasks.filter((t) => {
      if (deptFilter !== "all" && t.department !== deptFilter) return false;
      if (periodStartIso) {
        const refDate = (t.dueDate || "").slice(0, 10);
        if (!refDate || refDate < periodStartIso) return false;
      }
      return true;
    });

    const filteredReports = dailyReports.filter((r) => {
      if (periodStartIso && r.reportDate < periodStartIso) return false;
      return true;
    });

    const map = new Map<
      string,
      {
        name: string;
        aliases: string[];
        departments: Set<string>;
        total: number;
        done: number;
        open: number;
        overdue: number;
        reportCount: number;
        lastReportDate: string | null;
      }
    >();

    const findOrEnsure = (rawName: string, extraAlias?: string) => {
      const label = formatMemberLabel(rawName);
      const token = normalizeToken(label);
      for (const row of map.values()) {
        if (
          row.aliases.some((al) => {
            const t = normalizeToken(al);
            return Boolean(t && token && (t === token || t.includes(token) || token.includes(t)));
          })
        ) {
          if (!row.aliases.includes(label)) row.aliases.push(label);
          if (extraAlias && !row.aliases.includes(extraAlias)) {
            row.aliases.push(extraAlias);
          }
          return row;
        }
      }
      const created = {
        name: label,
        aliases: extraAlias ? [label, extraAlias] : [label],
        departments: new Set<string>(),
        total: 0,
        done: 0,
        open: 0,
        overdue: 0,
        reportCount: 0,
        lastReportDate: null,
      };
      map.set(label, created);
      return created;
    };

    // Seed from teamProfiles first so notionName mapping unifies Notion assignees & daily reports
    if (deptFilter === "all") {
      for (const p of teamProfiles) {
        const row = findOrEnsure(p.fullName, p.notionName ?? undefined);
        row.departments.add(p.department);
      }
      for (const m of team) {
        const row = findOrEnsure(m.name);
        for (const d of m.departments) row.departments.add(d);
      }
    }

    for (const task of filteredTasks) {
      const assignees =
        task.assignees.length > 0 ? task.assignees : ["ไม่ระบุผู้รับผิดชอบ"];
      const isOverdue =
        task.statusCategory !== "done" &&
        Boolean(task.dueDate) &&
        (task.dueDate as string).slice(0, 10) < todayIso;

      for (const person of assignees) {
        const row = findOrEnsure(person);
        if (task.department) row.departments.add(task.department);
        row.total += 1;
        if (task.statusCategory === "done") {
          row.done += 1;
        } else {
          row.open += 1;
          if (isOverdue) row.overdue += 1;
        }
      }
    }

    for (const rep of filteredReports) {
      const author = rep.authorName.trim();
      if (!author) continue;
      const row = findOrEnsure(author);
      row.reportCount += 1;
      if (!row.lastReportDate || rep.reportDate > row.lastReportDate) {
        row.lastReportDate = rep.reportDate;
      }
    }

    const q = teamSearch.trim().toLowerCase();
    return Array.from(map.values())
      .map((r) => {
        const completionRate =
          r.total > 0 ? Math.round((r.done / r.total) * 100) : 0;
        const loadStatus: "overload" | "watch" | "healthy" =
          r.overdue >= 2 || r.open >= 6
            ? "overload"
            : r.overdue === 1 || r.open >= 4
            ? "watch"
            : "healthy";
        return {
          ...r,
          deptLabel: Array.from(r.departments).join(", ") || "-",
          completionRate,
          loadStatus,
        };
      })
      .filter((r) =>
        q
          ? r.name.toLowerCase().includes(q) ||
            r.deptLabel.toLowerCase().includes(q) ||
            r.aliases.some((al) => al.toLowerCase().includes(q))
          : true
      )
      .sort(
        (a, b) =>
          b.overdue - a.overdue ||
          b.open - a.open ||
          b.total - a.total ||
          b.reportCount - a.reportCount
      );
  }, [
    dailyReports,
    deptFilter,
    periodStartIso,
    tasks,
    team,
    teamProfiles,
    teamSearch,
    todayIso,
  ]);

  const teamSummary = useMemo(() => {
    const totalTasks = memberStats.reduce((s, m) => s + m.total, 0);
    const doneTasks = memberStats.reduce((s, m) => s + m.done, 0);
    const overdueTasks = memberStats.reduce((s, m) => s + m.overdue, 0);
    const totalReports = memberStats.reduce((s, m) => s + m.reportCount, 0);
    const avgRate =
      totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    return { totalTasks, doneTasks, overdueTasks, totalReports, avgRate };
  }, [memberStats]);

  const filteredInvoices = useMemo(() => {
    const list = activeFinance?.invoices ?? [];
    const q = invoiceSearch.trim().toLowerCase();
    return list.filter((inv) => {
      if (invoiceFilter !== "all" && inv.status !== invoiceFilter) return false;
      if (!q) return true;
      return [inv.documentNo, inv.clientName, inv.projectTitle]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [activeFinance, invoiceFilter, invoiceSearch]);

  const arAgingBuckets = useMemo(
    () => computeArAgingBuckets(activeFinance?.invoices ?? [], todayIso),
    [activeFinance, todayIso]
  );

  const fullMonthlySeries = useMemo(
    () => buildFullMonthlyFinanceSeries(activeFinance),
    [activeFinance]
  );

  const visibleMonthlySeries = useMemo(() => {
    if (chartRange === "6m") return fullMonthlySeries.slice(-6);
    if (chartRange === "12m") return fullMonthlySeries.slice(-12);
    if (chartRange === "24m") return fullMonthlySeries.slice(-24);
    return fullMonthlySeries;
  }, [fullMonthlySeries, chartRange]);

  const handleOpenMonthDetail = useCallback((monthKey: string | undefined) => {
    if (!monthKey || monthKey.startsWith("demo-")) return;
    setSelectedMonthKey(monthKey);
    requestAnimationFrame(() => {
      financeTopRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, []);

  const cashflowForecast = useMemo(
    () =>
      computeCashflowForecast({
        finance: activeFinance,
        deals: salesDeals,
        todayIso,
      }),
    [activeFinance, salesDeals, todayIso]
  );

  function handleExportExecutivePdf() {
    if (typeof window === "undefined") return;
    const win = window.open("", "_blank", "width=960,height=800");
    if (!win) return;
    const totalSelling = projectMargins.reduce((s, m) => s + m.sellingPrice, 0);
    const totalActualCost = projectMargins.reduce((s, m) => s + m.actualCost, 0);
    const grossProfit = totalSelling - totalActualCost;
    const grossMarginPct =
      totalSelling > 0 ? Math.round((grossProfit / totalSelling) * 100) : 0;
    const overdueTasks = tasks.filter(
      (t) =>
        t.statusCategory !== "done" &&
        Boolean(t.dueDate) &&
        (t.dueDate as string).slice(0, 10) < todayIso
    ).length;

    const html = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8" />
<title>BUNJONGKID Executive Report - ${todayIso}</title>
<style>
  body { font-family: "Anuphan", "Sarabun", system-ui, sans-serif; color: #111827; padding: 32px; line-height: 1.5; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .sub { color: #6b7280; font-size: 12px; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
  .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 12px; }
  .label { font-size: 11px; color: #6b7280; }
  .val { font-size: 18px; font-weight: 700; margin-top: 4px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #f3f4f6; }
  th { color: #6b7280; font-weight: 600; }
  .r { text-align: right; }
  @media print { body { padding: 12px; } }
</style>
</head>
<body>
  <h1>BUNJONGKID OS — Executive Monthly Report</h1>
  <div class="sub">วันที่ออกรายงาน: ${todayIso} · แหล่งข้อมูลการเงิน: ${activeFinance?.source ?? "demo"}</div>
  <div class="grid">
    <div class="card"><div class="label">ยอดขายออกบิลรวม</div><div class="val">${formatBaht(activeFinance?.summary.totalRevenue ?? 0)}</div></div>
    <div class="card"><div class="label">รอเก็บเงิน (AR)</div><div class="val">${formatBaht(activeFinance?.summary.outstandingAmount ?? 0)}</div></div>
    <div class="card"><div class="label">กำไรสุทธิ (Cash)</div><div class="val">${formatBaht(activeFinance?.summary.netProfit ?? 0)}</div></div>
    <div class="card"><div class="label">Gross Margin โปรเจกต์</div><div class="val">${grossMarginPct}% (${formatBaht(grossProfit)})</div></div>
  </div>
  <h2>Cashflow Forecast 30–60 วัน</h2>
  <div class="grid">
    <div class="card"><div class="label">รับคาดการณ์ 30 วัน</div><div class="val">${formatBaht(cashflowForecast.inflow30)}</div></div>
    <div class="card"><div class="label">สุทธิ 30 วัน</div><div class="val">${formatBaht(cashflowForecast.net30)}</div></div>
    <div class="card"><div class="label">สุทธิสะสม 60 วัน</div><div class="val">${formatBaht(cashflowForecast.net60)}</div></div>
    <div class="card"><div class="label">งานเลยกำหนด (Notion)</div><div class="val">${overdueTasks} ชิ้น</div></div>
  </div>
  <h2>สถิติทีม (Top 10)</h2>
  <table>
    <thead><tr><th>ชื่อ</th><th>แผนก</th><th class="r">งานค้าง</th><th class="r">เลยกำหนด</th><th class="r">สำเร็จ</th></tr></thead>
    <tbody>
      ${memberStats
        .slice(0, 10)
        .map(
          (m) =>
            `<tr><td>${m.name}</td><td>${m.deptLabel}</td><td class="r">${m.open}</td><td class="r">${m.overdue}</td><td class="r">${m.completionRate}%</td></tr>`
        )
        .join("")}
    </tbody>
  </table>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  const totalClientRevenue = useMemo(
    () =>
      (activeFinance?.clients ?? []).reduce((s, c) => s + c.totalRevenue, 0),
    [activeFinance]
  );

  const filteredClients = useMemo(() => {
    const list = activeFinance?.clients ?? [];
    const q = clientSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.category, c.contactName, c.contactEmail]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [activeFinance, clientSearch]);

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);
    setSyncingFlowAccount(true);
    try {
      const csvText = await file.text();
      const res = await fetch("/api/executive/flowaccount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import_csv", csvText, kind: "auto" }),
      });
      const json = (await res.json()) as {
        flowAccount?: FlowAccountDataset;
        importedKind?: "invoices" | "expenses";
        flowAccountApiConfigured?: boolean;
        error?: string;
      };
      if (!res.ok || !json.flowAccount) {
        throw new Error(json.error || "ไม่สามารถอ่านไฟล์ CSV ได้");
      }
      setFlowAccount(json.flowAccount);
      if (typeof json.flowAccountApiConfigured === "boolean") {
        setFlowAccountApiConfigured(json.flowAccountApiConfigured);
      }
      setImportSuccess(
        json.importedKind === "expenses"
          ? `นำเข้าค่าใช้จ่าย ${json.flowAccount.expenses?.length ?? 0} รายการลงระบบกลางแล้ว`
          : `นำเข้าใบแจ้งหนี้ ${json.flowAccount.invoices.length} รายการลงระบบกลางแล้ว`
      );
      try {
        window.localStorage.removeItem("bjk_flowaccount_csv_v1");
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "ไม่สามารถอ่านไฟล์ CSV ได้"
      );
    } finally {
      setSyncingFlowAccount(false);
      e.target.value = "";
    }
  }

  async function handleSyncFlowAccountApi() {
    setImportError(null);
    setImportSuccess(null);
    setSyncingFlowAccount(true);
    try {
      const res = await fetch("/api/executive/flowaccount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_api" }),
      });
      const json = (await res.json()) as {
        flowAccount?: FlowAccountDataset;
        error?: string;
      };
      if (!res.ok || !json.flowAccount) {
        throw new Error(json.error || "ซิงก์ FlowAccount API ไม่สำเร็จ");
      }
      setFlowAccount(json.flowAccount);
      setImportSuccess(
        `ซิงก์ FlowAccount API สำเร็จ (${json.flowAccount.invoices.length} บิล, ${json.flowAccount.expenses?.length ?? 0} รายจ่าย)`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "ซิงก์ FlowAccount API ไม่สำเร็จ"
      );
    } finally {
      setSyncingFlowAccount(false);
    }
  }

  async function handleResetFlowAccount() {
    setImportError(null);
    setImportSuccess(null);
    setSyncingFlowAccount(true);
    try {
      const res = await fetch("/api/executive/flowaccount", {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        flowAccount?: FlowAccountDataset;
        error?: string;
      };
      if (!res.ok || !json.flowAccount) {
        throw new Error(json.error || "รีเซ็ตข้อมูลไม่สำเร็จ");
      }
      setFlowAccount(json.flowAccount);
      setImportSuccess("ล้างข้อมูลที่ซิงก์แล้ว กลับสู่โหมด Demo");
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "รีเซ็ตข้อมูลไม่สำเร็จ"
      );
    } finally {
      setSyncingFlowAccount(false);
    }
  }

  const axisColor = isDark ? "#8E929B" : "#64748B";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)";

  return (
    <section className="space-y-4">
      {/* Executive Header + 5-Pillar Navigation */}
      <div className="rounded-[24px] bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: accentColor }} />
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
                Executive Command Center
              </h2>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-300">
                Executive Only
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              ศูนย์บัญชาการผู้บริหาร: สุขภาพเอเจนซี, กำไร & Scope Guard, การเงิน AR Aging, กำลังคน และควบคุมระบบ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SectionAccessButton section="executive" currentUser={currentUser} />
            <button
              type="button"
              onClick={handleExportExecutivePdf}
              className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => void fetchExecutiveData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              รีเฟรชข้อมูล
            </button>
          </div>
        </div>

        {/* 5 Clean Top-Level Pillars */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
          {(
            [
              {
                id: "command",
                label: "ศูนย์บัญชาการ",
                icon: LayoutDashboard,
              },
              {
                id: "commercial",
                label: "การค้า & กำไร",
                icon: BadgeDollarSign,
              },
              {
                id: "finance_hub",
                label: "การเงิน & ลูกค้า",
                icon: Wallet,
              },
              {
                id: "team_hub",
                label: "ทีม & กำลังคน",
                icon: Users,
              },
              ...(isStrictExec
                ? [
                    {
                      id: "ops" as const,
                      label: "จัดการทีม & LINE",
                      icon: UserCog,
                    },
                  ]
                : []),
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = pillar === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPillar(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  active
                    ? "text-white shadow-sm"
                    : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                }`}
                style={active ? { backgroundColor: accentColor } : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 p-4 text-xs text-rose-500">
          {error}
        </div>
      )}

      {/* ==================================================================== */}
      {/* PILLAR 1: CEO COMMAND CENTER                                         */}
      {/* ==================================================================== */}
      {pillar === "command" && (
        <ExecutiveCommandCenter
          tasks={tasks}
          todayIso={todayIso}
          accentColor={accentColor}
          finance={activeFinance}
          dailyReports={dailyReports}
          salesDeals={salesDeals}
          projectMargins={projectMargins}
          clientApprovals={clientApprovals}
          leaveRequests={leaveRequests}
          onLeaveReviewed={(updated) =>
            setLeaveRequests((prev) =>
              prev.map((l) => (l.id === updated.id ? updated : l))
            )
          }
          onJump={handleJump}
        />
      )}

      {/* ==================================================================== */}
      {/* PILLAR 2: COMMERCIAL (PIPELINE | MARGINS | APPROVALS)                */}
      {/* ==================================================================== */}
      {pillar === "commercial" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: "pipeline",
                  label: `Sales Pipeline (${salesDeals.length})`,
                  icon: BadgeDollarSign,
                },
                {
                  id: "margins",
                  label: `กำไร & โควต้าแก้ (${projectMargins.length})`,
                  icon: Coins,
                },
                {
                  id: "approvals",
                  label: `ลิงก์ตรวจงานลูกค้า (${clientApprovals.length})`,
                  icon: Link2,
                },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = commercialSub === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setCommercialSub(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-card text-slate-600 dark:text-[#A1A6B0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
            <div className="ml-auto">
              <SectionAccessButton
                section={
                  commercialSub === "pipeline"
                    ? "crm"
                    : commercialSub === "margins"
                    ? "margins"
                    : "approvals"
                }
                currentUser={currentUser}
              />
            </div>
          </div>

          {commercialSub === "pipeline" && (
            <SalesPipelinePanel
              todayIso={todayIso}
              accentColor={accentColor}
              onConverted={() => void fetchExecutiveData()}
            />
          )}
          {commercialSub === "margins" && (
            <ProjectMarginPanel
              projects={projects}
              accentColor={accentColor}
              flowAccountInvoices={activeFinance?.invoices}
            />
          )}
          {commercialSub === "approvals" && (
            <ClientApprovalsPanel
              projects={projects}
              accentColor={accentColor}
            />
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* PILLAR 3: FINANCE & CLIENTS                                          */}
      {/* ==================================================================== */}
      {pillar === "finance_hub" && activeFinance && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: "finance",
                  label: "การเงิน & AR Aging (FlowAccount)",
                  icon: Wallet,
                },
                {
                  id: "clients",
                  label: `ฐานข้อมูลลูกค้า (${activeFinance.clients.length})`,
                  icon: Building2,
                },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = financeSub === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setFinanceSub(sub.id);
                    if (sub.id === "finance") setSelectedMonthKey(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-card text-slate-600 dark:text-[#A1A6B0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
          </div>

          <div ref={financeTopRef} />

          {financeSub === "finance" && selectedMonthKey ? (
            <MonthlyFinanceDetailView
              finance={activeFinance}
              months={fullMonthlySeries}
              selectedMonthKey={selectedMonthKey}
              onSelectMonth={(key) => setSelectedMonthKey(key)}
              onBack={() => setSelectedMonthKey(null)}
              statusMeta={INVOICE_STATUS_META}
            />
          ) : financeSub === "finance" && (
            <div className="space-y-4">
              {/* FlowAccount Sync Banner + Controls */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-[24px] border p-4 ${
                  activeFinance.source === "flowaccount_api"
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : activeFinance.source === "csv_import"
                    ? "border-sky-500/30 bg-sky-500/10"
                    : "border-amber-500/30 bg-amber-500/10"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <FileSpreadsheet
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      activeFinance.source === "flowaccount_api"
                        ? "text-emerald-500"
                        : activeFinance.source === "csv_import"
                        ? "text-sky-500"
                        : "text-amber-500"
                    }`}
                  />
                  <div className="text-xs">
                    <p
                      className={`font-semibold ${
                        activeFinance.source === "flowaccount_api"
                          ? "text-emerald-800 dark:text-emerald-200"
                          : activeFinance.source === "csv_import"
                          ? "text-sky-800 dark:text-sky-200"
                          : "text-amber-800 dark:text-amber-200"
                      }`}
                    >
                      {activeFinance.source === "flowaccount_api"
                        ? "เชื่อมต่อ FlowAccount Open API แล้ว (บันทึกลงระบบกลาง)"
                        : activeFinance.source === "csv_import"
                        ? `ซิงก์จาก CSV แล้ว (บันทึกลงระบบกลาง · ${
                            activeFinance.expenseSource === "actual"
                              ? "ใช้รายจ่ายจริง"
                              : "รายจ่ายยังประมาณการ 55%"
                          })`
                        : "โหมดเดโม่ (FlowAccount Mockup) — ยังไม่ซิงก์ข้อมูลจริง"}
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300/80">
                      อัปโหลดไฟล์ CSV จาก FlowAccount (รองรับทั้งใบแจ้งหนี้และค่าใช้จ่าย แยกอัปโหลดรวมกันได้) หรือกด Sync API
                      {activeFinance.syncedAt &&
                        ` · อัปเดตล่าสุด ${new Date(activeFinance.syncedAt).toLocaleString("th-TH")}`}
                    </p>
                    {activeFinance.apiError && (
                      <p className="mt-1 text-rose-500">
                        หมายเหตุ API: {activeFinance.apiError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void handleCsvFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={!flowAccountApiConfigured || syncingFlowAccount}
                    onClick={() => void handleSyncFlowAccountApi()}
                    title={
                      flowAccountApiConfigured
                        ? "ดึงข้อมูลล่าสุดจาก FlowAccount Open API"
                        : "ตั้งค่า FLOWACCOUNT_CLIENT_ID และ FLOWACCOUNT_CLIENT_SECRET ก่อนใช้งาน"
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-45 dark:text-[#F5F6F8]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        syncingFlowAccount ? "animate-spin" : ""
                      }`}
                    />
                    {flowAccountApiConfigured ? "Sync API" : "API (รอตั้งค่า Env)"}
                  </button>
                  <button
                    type="button"
                    disabled={syncingFlowAccount}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import CSV (บิล/รายจ่าย)
                  </button>
                  {activeFinance.source !== "demo" && (
                    <button
                      type="button"
                      disabled={syncingFlowAccount}
                      onClick={() => void handleResetFlowAccount()}
                      className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1.5 text-xs text-slate-700 disabled:opacity-50 dark:text-[#F5F6F8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      กลับใช้ข้อมูล Demo
                    </button>
                  )}
                </div>
              </div>

              {importSuccess && (
                <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
                  {importSuccess}
                </p>
              )}

              {importError && (
                <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                  {importError}
                </p>
              )}

              {/* Financial KPIs */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[20px] bento-card p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                    <span>ยอดขายออกบิลรวม</span>
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                    {formatBaht(activeFinance.summary.totalRevenue)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-500">
                    รับเงินแล้ว {formatBaht(activeFinance.summary.paidAmount)}
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                    <span>ยอดรอเก็บเงิน (AR)</span>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  </div>
                  <p className="mt-1 text-2xl font-semibold text-amber-500 tabular-nums">
                    {formatBaht(activeFinance.summary.outstandingAmount)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-rose-500">
                    เกินกำหนด {formatBaht(activeFinance.summary.overdueAmount)}
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                    <span>
                      {activeFinance.expenseSource === "actual"
                        ? "ค่าใช้จ่ายจริง (FlowAccount)"
                        : "ค่าใช้จ่ายประมาณการ"}
                    </span>
                    <Wallet className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                    {formatBaht(activeFinance.summary.estimatedExpense)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {activeFinance.expenseSource === "actual"
                      ? `จาก ${activeFinance.summary.expenseCount ?? activeFinance.expenses?.length ?? 0} รายการค่าใช้จ่าย`
                      : "ประมาณการ 55% (นำเข้า CSV รายจ่ายเพื่อดูยอดจริง)"}
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                    <span>กำไรสุทธิ (Cash Basis)</span>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <p
                    className={`mt-1 text-2xl font-semibold tabular-nums ${
                      activeFinance.summary.netProfit >= 0
                        ? "text-emerald-500"
                        : "text-rose-500"
                    }`}
                  >
                    {formatBaht(activeFinance.summary.netProfit)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Net Margin{" "}
                    {activeFinance.summary.paidAmount > 0
                      ? `${Math.round(
                          (activeFinance.summary.netProfit /
                            activeFinance.summary.paidAmount) *
                            100
                        )}%`
                      : "0%"}{" "}
                    · เป้าเอเจนซี ≥ 20%
                  </p>
                </div>
              </div>

              {/* AR Aging Breakdown */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {arAgingBuckets.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-[20px] bento-card border p-3.5 ${
                      b.severity === "danger" && b.amount > 0
                        ? "border-rose-500/45"
                        : b.severity === "warn" && b.amount > 0
                        ? "border-amber-500/35"
                        : "border-transparent"
                    }`}
                  >
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                      AR Aging: {b.label}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums dark:text-white">
                      {formatBaht(b.amount)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {b.count} เอกสาร
                    </p>
                  </div>
                ))}
              </div>

              {/* Cashflow Forecast 30-60 Days */}
              <div className="grid gap-3 md:grid-cols-2">
                <div
                  className={`rounded-[22px] bento-card border p-4 space-y-1.5 ${
                    cashflowForecast.status30 === "tight"
                      ? "border-rose-500/40"
                      : "border-emerald-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      Cashflow Forecast — 30 วันข้างหน้า
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        cashflowForecast.status30 === "tight"
                          ? "bg-rose-500/15 text-rose-500"
                          : "bg-emerald-500/15 text-emerald-500"
                      }`}
                    >
                      {cashflowForecast.status30 === "tight"
                        ? "ระวังเงินสดตึง"
                        : "สภาพคล่องดี"}
                    </span>
                  </div>
                  <p
                    className={`text-xl font-semibold tabular-nums ${
                      cashflowForecast.net30 >= 0
                        ? "text-emerald-500"
                        : "text-rose-500"
                    }`}
                  >
                    {cashflowForecast.net30 >= 0 ? "+" : ""}
                    {formatBaht(cashflowForecast.net30)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    AR รอเก็บ {formatBaht(cashflowForecast.arNext30)} + ดีลเจรจา{" "}
                    {formatBaht(cashflowForecast.pipelineWeighted30)} − รายจ่าย/ด.{" "}
                    {formatBaht(cashflowForecast.monthlyBurn)}
                  </p>
                </div>

                <div
                  className={`rounded-[22px] bento-card border p-4 space-y-1.5 ${
                    cashflowForecast.status60 === "tight"
                      ? "border-amber-500/40"
                      : "border-emerald-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      Cashflow Forecast — สะสม 60 วัน
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        cashflowForecast.status60 === "tight"
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-emerald-500/15 text-emerald-500"
                      }`}
                    >
                      {cashflowForecast.status60 === "tight"
                        ? "ควรเร่งปิดดีล/เก็บ AR"
                        : "กระแสเงินสดเป็นบวก"}
                    </span>
                  </div>
                  <p
                    className={`text-xl font-semibold tabular-nums ${
                      cashflowForecast.net60 >= 0
                        ? "text-emerald-500"
                        : "text-rose-500"
                    }`}
                  >
                    {cashflowForecast.net60 >= 0 ? "+" : ""}
                    {formatBaht(cashflowForecast.net60)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    AR วันที่ 31–60 ({formatBaht(cashflowForecast.arDays31To60)}) +
                    Pipeline Proposal ({formatBaht(cashflowForecast.pipelineWeighted60)})
                  </p>
                </div>
              </div>

              {/* Revenue vs Expense Chart (Multi-range + Click to Drill Down) */}
              <div className="rounded-[24px] bento-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      รายรับ vs รายจ่าย{" "}
                      {chartRange === "all"
                        ? `ทั้งหมด (${visibleMonthlySeries.length} เดือน)`
                        : `${visibleMonthlySeries.length} เดือนล่าสุด`}{" "}
                      {activeFinance.source === "flowaccount_api"
                        ? "(FlowAccount API)"
                        : activeFinance.source === "csv_import"
                        ? "(CSV Sync)"
                        : "(Demo)"}
                    </h3>
                    {activeFinance.source !== "demo" && (
                      <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                        คลิกที่แท่งกราฟเดือนใดก็ได้เพื่อเปิดหน้ารายละเอียดรายรับ–รายจ่ายของเดือนนั้น
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "6m", label: "6 เดือน" },
                        { id: "12m", label: "12 เดือน" },
                        { id: "24m", label: "24 เดือน" },
                        {
                          id: "all",
                          label: `ทั้งหมด (${fullMonthlySeries.length})`,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setChartRange(opt.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          chartRange === opt.id
                            ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                            : "bg-slate-900/5 text-slate-600 hover:bg-slate-900/10 dark:bg-white/5 dark:text-[#A1A6B0] dark:hover:bg-white/10"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {visibleMonthlySeries.length === 0 ? (
                  <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-white/10">
                    ยังไม่มีข้อมูลรายเดือนที่ระบุวันที่ได้ — นำเข้า CSV หรือซิงก์ FlowAccount API
                  </div>
                ) : (
                  <div className="overflow-x-auto pb-1">
                    <div
                      className="h-72"
                      style={{
                        minWidth:
                          visibleMonthlySeries.length > 12
                            ? `${Math.max(720, visibleMonthlySeries.length * 56)}px`
                            : "100%",
                      }}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={visibleMonthlySeries}
                          onClick={(state) => {
                            const label =
                              typeof state?.activeLabel === "string"
                                ? state.activeLabel
                                : undefined;
                            const hit = label
                              ? visibleMonthlySeries.find(
                                  (m) => m.month === label
                                )
                              : undefined;
                            handleOpenMonthDetail(hit?.key);
                          }}
                          style={{ cursor: "pointer" }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                          <XAxis
                            dataKey="month"
                            tick={{ fill: axisColor, fontSize: 11 }}
                          />
                          <YAxis
                            tick={{ fill: axisColor, fontSize: 11 }}
                            tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                          />
                          <Tooltip
                            formatter={(val) => formatBaht(Number(val ?? 0))}
                            contentStyle={{
                              backgroundColor: isDark ? "#16181C" : "#FFFFFF",
                              borderColor: gridColor,
                              borderRadius: 12,
                              fontSize: 12,
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar
                            dataKey="revenue"
                            name="รายรับ"
                            fill="#10B981"
                            radius={[6, 6, 0, 0]}
                            cursor="pointer"
                            onClick={(barData) => {
                              const payload = (
                                barData as { payload?: { key?: string } }
                              )?.payload;
                              handleOpenMonthDetail(payload?.key);
                            }}
                          />
                          <Bar
                            dataKey="expense"
                            name="รายจ่าย"
                            fill="#F43F5E"
                            radius={[6, 6, 0, 0]}
                            cursor="pointer"
                            onClick={(barData) => {
                              const payload = (
                                barData as { payload?: { key?: string } }
                              )?.payload;
                              handleOpenMonthDetail(payload?.key);
                            }}
                          />
                          <Bar
                            dataKey="profit"
                            name="กำไร"
                            fill={accentColor}
                            radius={[6, 6, 0, 0]}
                            cursor="pointer"
                            onClick={(barData) => {
                              const payload = (
                                barData as { payload?: { key?: string } }
                              )?.payload;
                              handleOpenMonthDetail(payload?.key);
                            }}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {/* Invoices Table */}
              <div className="rounded-[24px] bento-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    รายการใบแจ้งหนี้ / ใบวางบิล ({filteredInvoices.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      placeholder="ค้นหาเลขที่บิล / ลูกค้า..."
                      className="w-56 rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                    <select
                      value={invoiceFilter}
                      onChange={(e) =>
                        setInvoiceFilter(
                          e.target.value as "all" | InvoiceStatus
                        )
                      }
                      className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                    >
                      <option value="all">ทุกสถานะ</option>
                      <option value="paid">ชำระแล้ว</option>
                      <option value="pending">รอชำระ</option>
                      <option value="overdue">เกินกำหนด</option>
                      <option value="draft">ร่าง</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                      <th className="py-2.5 pr-3">เลขที่เอกสาร</th>
                      <th className="py-2.5 pr-3">ลูกค้า</th>
                      <th className="py-2.5 pr-3">โปรเจกต์</th>
                      <th className="py-2.5 pr-3">ครบกำหนด</th>
                      <th className="py-2.5 pr-3 text-right">
                        ยอดรวม (รวม VAT)
                      </th>
                      <th className="py-2.5 text-right">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                    {filteredInvoices.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-xs text-slate-400"
                        >
                          ไม่พบรายการใบแจ้งหนี้ตามเงื่อนไขที่เลือก
                        </td>
                      </tr>
                    ) : (
                      filteredInvoices.map((inv) => {
                        const meta = INVOICE_STATUS_META[inv.status];
                        return (
                          <tr
                            key={inv.id}
                            className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                          >
                            <td className="py-2.5 pr-3 font-mono text-[11px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                              {inv.documentNo}
                            </td>
                            <td className="py-2.5 pr-3 font-medium">
                              {inv.clientName}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-500">
                              {inv.projectTitle}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-400">
                              {inv.dueDate}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-slate-900 dark:text-[#F5F6F8]">
                              {formatBaht(inv.total)}
                            </td>
                            <td className="py-2.5 text-right">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium ${meta.className}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                </div>
              </div>

              {(activeFinance.expenses?.length ?? 0) > 0 && (
                <div className="rounded-[24px] bento-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      รายการค่าใช้จ่ายที่ซิงก์แล้ว ({activeFinance.expenses?.length ?? 0})
                    </h3>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                      Actual Expense
                    </span>
                  </div>
                  <div className="overflow-x-auto -mx-5 px-5">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                        <th className="py-2.5 pr-3">เลขที่เอกสาร</th>
                        <th className="py-2.5 pr-3">ผู้ขาย / คู่ค้า</th>
                        <th className="py-2.5 pr-3">หมวดหมู่</th>
                        <th className="py-2.5 pr-3">วันที่</th>
                        <th className="py-2.5 text-right">ยอดสุทธิ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                      {(activeFinance.expenses ?? []).slice(0, 50).map((exp) => (
                        <tr
                          key={exp.id}
                          className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                        >
                          <td className="py-2.5 pr-3 font-mono text-[11px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                            {exp.documentNo}
                          </td>
                          <td className="py-2.5 pr-3 font-medium">
                            {exp.vendorName}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-500">
                            {exp.category}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-400">
                            {exp.issueDate}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-rose-500">
                            {formatBaht(exp.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {financeSub === "clients" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    ฐานข้อมูลลูกค้า & ความเสี่ยงกระจุกตัว ({filteredClients.length}{" "}
                    บริษัท)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    เกณฑ์เอเจนซี: ลูกค้ารายเดียวไม่ควรถือสัดส่วนเกิน 35% ของรายได้รวม
                  </p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="ค้นหาชื่อลูกค้า / ผู้ติดต่อ..."
                    className="w-60 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredClients.map((client) => {
                  const sharePct =
                    totalClientRevenue > 0
                      ? Math.round(
                          (client.totalRevenue / totalClientRevenue) * 100
                        )
                      : 0;
                  const highRisk = sharePct > 35;
                  return (
                    <div
                      key={client.id}
                      className={`rounded-[22px] bento-card p-4 space-y-3 ${
                        highRisk ? "border border-amber-500/45" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                            {client.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                            {client.contactName}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: `${accentColor}20`,
                              color: accentColor,
                            }}
                          >
                            {client.category}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              highRisk
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                : "bg-slate-500/10 text-slate-500"
                            }`}
                          >
                            สัดส่วน {sharePct}%
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-500/5 p-2.5 text-xs tabular-nums">
                        <div>
                          <p className="text-[10px] text-slate-400">ยอดขายสะสม</p>
                          <p className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                            {formatBaht(client.totalRevenue)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">
                            ยอดค้างชำระ
                          </p>
                          <p
                            className={`font-semibold ${
                              client.outstandingAmount > 0
                                ? "text-amber-500"
                                : "text-emerald-500"
                            }`}
                          >
                            {formatBaht(client.outstandingAmount)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{client.contactEmail}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span>{client.contactPhone}</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 text-[11px] text-slate-400 dark:border-white/5">
                        <span>โปรเจกต์ดูแล: {client.activeProjects}</span>
                        <span>บิลล่าสุด: {client.lastInvoiceDate}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* PILLAR 4: TEAM PERFORMANCE & CAPACITY                                */}
      {/* ==================================================================== */}
      {pillar === "team_hub" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "team", label: "สถิติรายคน & ภาวะโหลดงาน", icon: Users },
                {
                  id: "capacity",
                  label: "ตารางกำลังคน (7–14 วัน)",
                  icon: CalendarRange,
                },
                {
                  id: "attendance",
                  label: "ลงเวลาเข้างาน / WFH",
                  icon: Clock,
                },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = teamSub === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setTeamSub(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-card text-slate-600 dark:text-[#A1A6B0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
          </div>

          {teamSub === "capacity" ? (
            <TeamCapacityTimeline
              tasks={tasks}
              team={team}
              todayIso={todayIso}
              accentColor={accentColor}
              externalLeaves={leaveRequests}
            />
          ) : teamSub === "attendance" ? (
            <AttendanceBoard scope="all" accentColor={accentColor} />
          ) : (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "week", label: "7 วันล่าสุด" },
                      { id: "month", label: "30 วันล่าสุด" },
                      { id: "year", label: "1 ปีล่าสุด" },
                      { id: "all", label: "ทั้งหมด" },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        period === p.id
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                          : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      placeholder="ค้นหาชื่อทีมงาน..."
                      className="w-56 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </div>

                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    <option value="all">ทุกแผนก</option>
                    {departmentOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[20px] bento-card p-4">
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    อัตราปิดงานรวม
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                    {teamSummary.avgRate}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-500">
                    เสร็จ {teamSummary.doneTasks} / {teamSummary.totalTasks} งาน
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    สมาชิกที่ติดตาม (ผูก Notion แล้ว)
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                    {memberStats.length} คน
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    รวมข้อมูล Notion + Daily Reports
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    งานเกินกำหนดรวม
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-rose-500 tabular-nums">
                    {teamSummary.overdueTasks}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    เรียงคนเสี่ยง Burnout ไว้บนสุด
                  </p>
                </div>

                <div className="rounded-[20px] bento-card p-4">
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    ส่งงานรายวัน (DB)
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                    {teamSummary.totalReports} ครั้ง
                  </p>
                  <p className="mt-0.5 text-[11px] text-sky-500">
                    จากระบบ Daily Reports
                  </p>
                </div>
              </div>

              {/* Per-Member Chart */}
              <div className="rounded-[24px] bento-card p-5">
                <div className="mb-3 flex items-center gap-2">
                  <BarChart3
                    className="h-4 w-4"
                    style={{ color: accentColor }}
                  />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    เปรียบเทียบงานเสร็จ vs งานค้าง vs เกินกำหนดรายคน
                  </h3>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={memberStats.slice(0, 12)}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: axisColor, fontSize: 11 }}
                      />
                      <YAxis tick={{ fill: axisColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#16181C" : "#FFFFFF",
                          borderColor: gridColor,
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        dataKey="done"
                        name="เสร็จแล้ว"
                        fill="#10B981"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="open"
                        name="งานค้าง"
                        fill={accentColor}
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="overdue"
                        name="เกินกำหนด"
                        fill="#F43F5E"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Detailed Individual Table with Load Health */}
              <div className="rounded-[24px] bento-card p-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  ตารางสถิติรายคนละเอียด & สัญญาณโหลดงาน
                </h3>
                <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                      <th className="py-2.5 pr-3">ชื่อพนักงาน</th>
                      <th className="py-2.5 pr-3">แผนก</th>
                      <th className="py-2.5 pr-3">สถานะโหลด</th>
                      <th className="py-2.5 pr-3 text-right">ทั้งหมด</th>
                      <th className="py-2.5 pr-3 text-right">เสร็จ</th>
                      <th className="py-2.5 pr-3 text-right">ค้าง</th>
                      <th className="py-2.5 pr-3 text-right">เกินกำหนด</th>
                      <th className="py-2.5 pr-3 text-right">% ปิดงาน</th>
                      <th className="py-2.5 pr-3 text-right">ส่งรายวัน</th>
                      <th className="py-2.5 text-right">ส่งล่าสุด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                    {memberStats.map((m) => (
                      <tr
                        key={m.name}
                        className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                      >
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F5F6F8]">
                          {m.name}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500">
                          {m.deptLabel}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              m.loadStatus === "overload"
                                ? "bg-rose-500/15 text-rose-500"
                                : m.loadStatus === "watch"
                                ? "bg-amber-500/15 text-amber-500"
                                : "bg-emerald-500/15 text-emerald-500"
                            }`}
                          >
                            {m.loadStatus === "overload"
                              ? "โหลดหนัก/เลยกำหนด"
                              : m.loadStatus === "watch"
                              ? "เฝ้าระวัง"
                              : "ปกติ"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {m.total}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-500">
                          {m.done}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {m.open}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          <span
                            className={
                              m.overdue > 0 ? "font-semibold text-rose-500" : ""
                            }
                          >
                            {m.overdue}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium tabular-nums">
                          {m.completionRate}%
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-sky-500">
                          {m.reportCount}
                        </td>
                        <td className="py-2.5 text-right text-slate-400">
                          {m.lastReportDate ?? "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* PILLAR 5: OPS (MEMBER ADMIN + LINE DIGEST)                           */}
      {/* ==================================================================== */}
      {pillar === "ops" && isStrictExec && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: "members",
                  label: "จัดการทีม & ชื่อ Notion",
                  icon: UserCog,
                },
                {
                  id: "digest",
                  label: "LINE สรุปรายวัน",
                  icon: MessageSquare,
                },
                {
                  id: "audit",
                  label: "ประวัติกิจกรรม (Audit)",
                  icon: History,
                },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = opsSub === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setOpsSub(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-card text-slate-600 dark:text-[#A1A6B0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
          </div>

          <ExecutiveOpsPanel
            mode={opsSub}
            currentUserId={currentUser.id}
            tasks={tasks}
            team={team}
            dailyReports={dailyReports}
            todayIso={todayIso}
            accentColor={accentColor}
          />
        </div>
      )}
    </section>
  );
}
