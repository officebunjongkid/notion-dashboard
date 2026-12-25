"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { computeArAgingBuckets } from "@/lib/flowaccount-demo";
import type { TaskItem } from "@/types/dashboard";
import type { FlowAccountDataset } from "@/types/executive";
import type { DailyReportRecord } from "@/types/phase2";
import type { LeaveRequestRecord, LeaveStatus } from "@/types/phase4";
import type {
  ClientApprovalRecord,
  ProjectMarginRecord,
  SalesDealRecord,
} from "@/types/phase5";

export type ExecJumpTarget =
  | { pillar: "commercial"; sub: "pipeline" | "margins" | "approvals" }
  | { pillar: "finance_hub"; sub: "finance" | "clients" }
  | { pillar: "team_hub"; sub: "team" | "capacity" }
  | { pillar: "ops"; sub: "members" | "digest" | "audit" };

interface ExecutiveCommandCenterProps {
  tasks: TaskItem[];
  todayIso: string;
  accentColor: string;
  finance: FlowAccountDataset | null;
  dailyReports: DailyReportRecord[];
  salesDeals: SalesDealRecord[];
  projectMargins: ProjectMarginRecord[];
  clientApprovals: ClientApprovalRecord[];
  leaveRequests: LeaveRequestRecord[];
  onLeaveReviewed: (updated: LeaveRequestRecord) => void;
  onJump: (target: ExecJumpTarget) => void;
}

type HealthLevel = "good" | "warn" | "danger";

const HEALTH_BADGE: Record<
  HealthLevel,
  { label: string; badgeClass: string; borderClass: string }
> = {
  good: {
    label: "สุขภาพดี",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    borderClass: "border-emerald-500/20",
  },
  warn: {
    label: "เฝ้าระวัง",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    borderClass: "border-amber-500/35",
  },
  danger: {
    label: "ต้องจัดการด่วน",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    borderClass: "border-rose-500/45",
  },
};

function formatBaht(val: number): string {
  return `฿${Math.round(val).toLocaleString("th-TH")}`;
}

export function ExecutiveCommandCenter({
  tasks,
  todayIso,
  accentColor,
  finance,
  dailyReports,
  salesDeals,
  projectMargins,
  clientApprovals,
  leaveRequests,
  onLeaveReviewed,
  onJump,
}: ExecutiveCommandCenterProps) {
  const [reviewingLeaveId, setReviewingLeaveId] = useState<string | null>(null);

  const computed = useMemo(() => {
    // 1. Gross Margin (Agency Benchmark: >=50% good, 35-49% warn, <35% danger)
    const totalSelling = projectMargins.reduce((s, m) => s + m.sellingPrice, 0);
    const totalActualCost = projectMargins.reduce((s, m) => s + m.actualCost, 0);
    const grossProfit = totalSelling - totalActualCost;
    const grossMarginPct =
      totalSelling > 0 ? Math.round((grossProfit / totalSelling) * 100) : 0;
    const marginHealth: HealthLevel =
      projectMargins.length === 0
        ? "warn"
        : grossMarginPct >= 50
        ? "good"
        : grossMarginPct >= 35
        ? "warn"
        : "danger";

    // 2. AR Overdue & Aging (Agency Benchmark: 0 overdue good, <=15% warn, >15% danger)
    const overdueAmount = finance?.summary.overdueAmount ?? 0;
    const totalRevenue = finance?.summary.totalRevenue ?? 0;
    const overdueRatio =
      totalRevenue > 0 ? Math.round((overdueAmount / totalRevenue) * 100) : 0;
    const arHealth: HealthLevel =
      overdueAmount === 0 ? "good" : overdueRatio <= 15 ? "warn" : "danger";
    const arBuckets = computeArAgingBuckets(finance?.invoices ?? [], todayIso);

    // 3. Pipeline Coverage vs Monthly Expense (Benchmark: >=1.0x good, >=0.5x warn, <0.5x danger)
    const openDeals = salesDeals.filter(
      (d) =>
        d.stage === "lead" ||
        d.stage === "proposal" ||
        d.stage === "negotiation"
    );
    const weightedForecast = openDeals.reduce(
      (s, d) => s + (d.estimatedValue * d.probability) / 100,
      0
    );
    const expenseMonths = (finance?.monthlySeries ?? []).filter(
      (m) => m.expense > 0
    );
    const monthlyExpense =
      expenseMonths.length > 0
        ? Math.round(
            expenseMonths.reduce((s, m) => s + m.expense, 0) /
              expenseMonths.length
          )
        : finance?.summary.estimatedExpense ?? 350000;
    const coverageRatio =
      monthlyExpense > 0
        ? Number((weightedForecast / monthlyExpense).toFixed(2))
        : 0;
    const pipelineHealth: HealthLevel =
      coverageRatio >= 1 ? "good" : coverageRatio >= 0.5 ? "warn" : "danger";

    // 4. Scope Creep & Overdue Tasks
    const overScopeProjects = projectMargins.filter(
      (m) =>
        m.actualCost > m.estimatedCost ||
        m.actualCost > m.sellingPrice ||
        m.revisionsUsed > m.revisionQuota
    );
    const overdueTasks = tasks.filter(
      (t) =>
        t.statusCategory !== "done" &&
        Boolean(t.dueDate) &&
        (t.dueDate as string).slice(0, 10) < todayIso
    );
    const scopeHealth: HealthLevel =
      overScopeProjects.length > 0
        ? "danger"
        : overdueTasks.length >= 3
        ? "warn"
        : "good";

    // 5. Team Pulse Today (check-ins + leaves)
    const todayCheckIns = new Set(
      dailyReports
        .filter((r) => r.reportDate === todayIso)
        .map((r) => r.authorName)
        .filter(Boolean)
    ).size;
    const pendingLeaves = leaveRequests.filter((l) => l.status === "pending");
    const todayApprovedOut = leaveRequests.filter(
      (l) =>
        l.status === "approved" &&
        l.startDate <= todayIso &&
        l.endDate >= todayIso
    );
    const teamHealth: HealthLevel =
      pendingLeaves.length > 0 ? "warn" : "good";

    // 6. Client Concentration Risk (>35% revenue from single client)
    const clients = finance?.clients ?? [];
    const totalClientRev = clients.reduce((s, c) => s + c.totalRevenue, 0);
    const topClient = [...clients].sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    )[0];
    const topClientShare =
      topClient && totalClientRev > 0
        ? Math.round((topClient.totalRevenue / totalClientRev) * 100)
        : 0;

    // 7. Negotiation deals closing soon or overdue & client changes requested
    const hotDeals = openDeals.filter((d) => d.stage === "negotiation");
    const changesRequested = clientApprovals.filter(
      (a) => a.status === "changes_requested"
    );
    const overdueInvoices = (finance?.invoices ?? []).filter(
      (inv) => inv.status === "overdue"
    );

    // 8. Workload / Capacity Overload Alert (>=2 overdue or >=6 open tasks)
    const loadByPerson = new Map<string, { name: string; open: number; overdue: number }>();
    for (const t of tasks) {
      if (t.statusCategory === "done") continue;
      const isLate = Boolean(t.dueDate) && (t.dueDate as string).slice(0, 10) < todayIso;
      for (const a of t.assignees) {
        const name = a.trim();
        if (!name) continue;
        const row = loadByPerson.get(name) ?? { name, open: 0, overdue: 0 };
        row.open += 1;
        if (isLate) row.overdue += 1;
        loadByPerson.set(name, row);
      }
    }
    const overloadedMembers = Array.from(loadByPerson.values())
      .filter((m) => m.overdue >= 2 || m.open >= 6)
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open);

    const urgentCount =
      pendingLeaves.length +
      overScopeProjects.length +
      overdueInvoices.length +
      changesRequested.length +
      overloadedMembers.length +
      (topClientShare > 35 ? 1 : 0);

    return {
      grossProfit,
      grossMarginPct,
      marginHealth,
      overdueAmount,
      overdueRatio,
      arHealth,
      arBuckets,
      weightedForecast,
      openDealsCount: openDeals.length,
      coverageRatio,
      pipelineHealth,
      overScopeProjects,
      overdueTasks,
      scopeHealth,
      todayCheckIns,
      pendingLeaves,
      todayApprovedOut,
      teamHealth,
      topClient,
      topClientShare,
      hotDeals,
      changesRequested,
      overdueInvoices,
      overloadedMembers,
      urgentCount,
    };
  }, [
    clientApprovals,
    dailyReports,
    finance,
    leaveRequests,
    projectMargins,
    salesDeals,
    tasks,
    todayIso,
  ]);

  async function handleQuickLeaveDecision(id: string, status: LeaveStatus) {
    setReviewingLeaveId(id);
    try {
      const res = await fetch(`/api/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { leave?: LeaveRequestRecord };
      if (res.ok && json.leave) {
        onLeaveReviewed(json.leave);
      }
    } finally {
      setReviewingLeaveId(null);
    }
  }

  return (
    <div className="space-y-4">
      {finance?.source === "demo" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <span>
            <strong>ข้อมูลการเงินตัวอย่าง (Demo):</strong> ตัวเลขบิลค้างชำระ (AR) และรายจ่ายด้านล่างยังเป็นข้อมูลจำลอง — นำเข้าไฟล์ CSV หรือซิงก์ FlowAccount API เพื่อดูยอดจริง
          </span>
          <button
            type="button"
            onClick={() => onJump({ pillar: "finance_hub", sub: "finance" })}
            className="shrink-0 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-600"
          >
            ซิงก์ข้อมูล FlowAccount
          </button>
        </div>
      )}
      {/* 5 Benchmarked Agency Health Scorecards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {/* 1. Project Gross Margin */}
        <button
          type="button"
          onClick={() => onJump({ pillar: "commercial", sub: "margins" })}
          className={`rounded-[20px] bento-card border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 ${HEALTH_BADGE[computed.marginHealth].borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
              Gross Margin โปรเจกต์
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${HEALTH_BADGE[computed.marginHealth].badgeClass}`}
            >
              {HEALTH_BADGE[computed.marginHealth].label}
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {computed.grossMarginPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
            กำไร {formatBaht(computed.grossProfit)} · เป้าเอเจนซี ≥ 50%
          </p>
        </button>

        {/* 2. Cash / AR Overdue */}
        <button
          type="button"
          onClick={() => onJump({ pillar: "finance_hub", sub: "finance" })}
          className={`rounded-[20px] bento-card border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 ${HEALTH_BADGE[computed.arHealth].borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
              บิลเกินกำหนด (AR)
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${HEALTH_BADGE[computed.arHealth].badgeClass}`}
            >
              {HEALTH_BADGE[computed.arHealth].label}
            </span>
          </div>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums ${
              computed.overdueAmount > 0 ? "text-rose-500" : "text-emerald-500"
            }`}
          >
            {formatBaht(computed.overdueAmount)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
            {computed.overdueInvoices.length} บิลเลยกำหนด · เป้า ฿0 (&lt;15%)
          </p>
        </button>

        {/* 3. Pipeline Coverage */}
        <button
          type="button"
          onClick={() => onJump({ pillar: "commercial", sub: "pipeline" })}
          className={`rounded-[20px] bento-card border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 ${HEALTH_BADGE[computed.pipelineHealth].borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
              Weighted Pipeline
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${HEALTH_BADGE[computed.pipelineHealth].badgeClass}`}
            >
              {computed.coverageRatio}x รายจ่าย
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-sky-500 tabular-nums">
            {formatBaht(computed.weightedForecast)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
            {computed.openDealsCount} ดีลเปิดอยู่ · เป้า ≥ 1.0x รายจ่าย/ด.
          </p>
        </button>

        {/* 4. Scope Creep & Overdue */}
        <button
          type="button"
          onClick={() => onJump({ pillar: "commercial", sub: "margins" })}
          className={`rounded-[20px] bento-card border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 ${HEALTH_BADGE[computed.scopeHealth].borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
              Scope & เดดไลน์
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${HEALTH_BADGE[computed.scopeHealth].badgeClass}`}
            >
              {HEALTH_BADGE[computed.scopeHealth].label}
            </span>
          </div>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums ${
              computed.overScopeProjects.length > 0
                ? "text-rose-500"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {computed.overScopeProjects.length} โปรเจกต์
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
            เกินงบ/รอบแก้ · งานเลยกำหนด {computed.overdueTasks.length} ชิ้น
          </p>
        </button>

        {/* 5. Team Pulse */}
        <button
          type="button"
          onClick={() => onJump({ pillar: "team_hub", sub: "capacity" })}
          className={`rounded-[20px] bento-card border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 ${HEALTH_BADGE[computed.teamHealth].borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
              ความพร้อมทีมวันนี้
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${HEALTH_BADGE[computed.teamHealth].badgeClass}`}
            >
              {computed.pendingLeaves.length > 0
                ? `${computed.pendingLeaves.length} รออนุมัติ`
                : "ปกติ"}
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {computed.todayCheckIns} คน
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
            เช็คอินแล้ววันนี้ · ลา/WFH {computed.todayApprovedOut.length} คน
          </p>
        </button>
      </div>

      {/* Main 2-Column Command Area: Action Queue + Financial/Risk Insights */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT: EXECUTIVE ACTION QUEUE */}
        <div className="rounded-[24px] bento-card p-5 space-y-3.5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                <Sparkles className="h-4 w-4" style={{ color: accentColor }} />
                Action Queue — เรื่องที่ผู้บริหารควรจัดการวันนี้
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8E929B]">
                สรุปรายการที่มีผลต่อกำไร เงินสด และคิวทีมแบบเรียงตามความสำคัญ
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                computed.urgentCount > 0
                  ? "bg-rose-500/15 text-rose-500"
                  : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              {computed.urgentCount > 0
                ? `${computed.urgentCount} รายการต้องดู`
                : "เคลียร์ครบแล้ว"}
            </span>
          </div>

          <div className="space-y-2.5">
            {/* Pending Leaves with 1-Click Approve / Reject */}
            {computed.pendingLeaves.map((leave) => (
              <div
                key={leave.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5"
              >
                <div className="min-w-0 space-y-0.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    คำขออนุมัติ {leave.leaveType.toUpperCase()} — {leave.authorName}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-[#C5C9D2]">
                    {leave.startDate === leave.endDate
                      ? leave.startDate
                      : `${leave.startDate} ถึง ${leave.endDate}`}{" "}
                    · {leave.reason}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={reviewingLeaveId === leave.id}
                    onClick={() =>
                      void handleQuickLeaveDecision(leave.id, "approved")
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" />
                    อนุมัติ
                  </button>
                  <button
                    type="button"
                    disabled={reviewingLeaveId === leave.id}
                    onClick={() =>
                      void handleQuickLeaveDecision(leave.id, "rejected")
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                    ไม่อนุมัติ
                  </button>
                </div>
              </div>
            ))}

            {/* Over-scope Projects */}
            {computed.overScopeProjects.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5"
              >
                <div className="flex items-start gap-2.5 text-xs">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Scope Guard เตือน: {m.projectTitle}
                    </p>
                    <p className="text-[11px] text-rose-600 dark:text-rose-300">
                      ต้นทุน {formatBaht(m.actualCost)} / งบ{" "}
                      {formatBaht(m.estimatedCost)} · รอบแก้ {m.revisionsUsed}/
                      {m.revisionQuota} รอบ
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJump({ pillar: "commercial", sub: "margins" })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-semibold text-white"
                >
                  ตรวจสอบ
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Overdue Invoices */}
            {computed.overdueInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-white/50 p-3.5 dark:bg-white/[0.03]"
              >
                <div className="flex items-start gap-2.5 text-xs">
                  <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      บิลเลยกำหนดชำระ: {inv.clientName} ({inv.documentNo})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                      ยอด {formatBaht(inv.total)} · ครบกำหนด {inv.dueDate}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJump({ pillar: "finance_hub", sub: "finance" })
                  }
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  ตามเก็บเงิน
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Overloaded Team Members Alert */}
            {computed.overloadedMembers.map((member) => (
              <div
                key={member.name}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-3.5"
              >
                <div className="flex items-start gap-2.5 text-xs">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      เตือนภาระงานล้น: {member.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                      งานค้าง {member.open} ชิ้น · เลยกำหนด {member.overdue} ชิ้น — ควรพิจารณากระจายงาน
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJump({ pillar: "team_hub", sub: "team" })}
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  ดูโหลดงานทีม
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Client Changes Requested */}
            {computed.changesRequested.map((appr) => (
              <div
                key={appr.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5"
              >
                <div className="text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    ลูกค้าขอแก้ไขงาน: {appr.title} ({appr.clientName})
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-[#C5C9D2]">
                    &ldquo;{appr.clientComment || "ดูรายละเอียดในลิงก์"}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJump({ pillar: "commercial", sub: "approvals" })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-3 py-1 text-[11px] font-semibold text-white"
                >
                  เปิดดู
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Client Concentration Risk */}
            {computed.topClient && computed.topClientShare > 35 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
                <div className="flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Client Concentration Risk ({computed.topClientShare}%)
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#C5C9D2]">
                      ลูกค้า &ldquo;{computed.topClient.name}&rdquo; คิดเป็น{" "}
                      {computed.topClientShare}% ของรายได้รวม (เกณฑ์ปลอดภัยไม่เกิน 35%)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJump({ pillar: "finance_hub", sub: "clients" })
                  }
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  ดูลูกค้า
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {computed.urgentCount === 0 && (
              <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/10 p-4 text-xs text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  วันนี้ไม่มีรายการวิกฤตค้างตัดสินใจ — ทุกโปรเจกต์และกระแสเงินสดอยู่ในเกณฑ์ปกติ
                </span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: AR AGING + AGENCY BENCHMARK GUIDE */}
        <div className="space-y-4 lg:col-span-5">
          {/* AR Aging Buckets */}
          <div className="rounded-[24px] bento-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                <CalendarClock className="h-4 w-4" style={{ color: accentColor }} />
                AR Aging (อายุหนี้รอเก็บเงิน)
              </h3>
              <button
                type="button"
                onClick={() => onJump({ pillar: "finance_hub", sub: "finance" })}
                className="text-[11px] font-medium hover:underline"
                style={{ color: accentColor }}
              >
                ดูบิลทั้งหมด →
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {computed.arBuckets.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-2xl border p-3 ${
                    b.severity === "danger" && b.amount > 0
                      ? "border-rose-500/40 bg-rose-500/10"
                      : b.severity === "warn" && b.amount > 0
                      ? "border-amber-500/35 bg-amber-500/10"
                      : "border-slate-200/70 bg-white/50 dark:border-white/10 dark:bg-white/[0.03]"
                  }`}
                >
                  <p className="text-[10px] text-slate-500 dark:text-[#8E929B]">
                    {b.label}
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatBaht(b.amount)}
                  </p>
                  <p className="text-[10px] text-slate-400">{b.count} บิล</p>
                </div>
              ))}
            </div>
          </div>

          {/* Hot Deals Closing Soon */}
          <div className="rounded-[24px] bento-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                <BadgeDollarSign className="h-4 w-4 text-emerald-500" />
                ดีลใกล้ปิด (Negotiation · {computed.hotDeals.length})
              </h3>
              <button
                type="button"
                onClick={() => onJump({ pillar: "commercial", sub: "pipeline" })}
                className="text-[11px] font-medium hover:underline"
                style={{ color: accentColor }}
              >
                เปิด Pipeline →
              </button>
            </div>

            {computed.hotDeals.length === 0 ? (
              <p className="text-xs text-slate-400">
                ยังไม่มีดีลในขั้น Negotiation
              </p>
            ) : (
              <div className="space-y-2">
                {computed.hotDeals.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl bento-subcard px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-[#F5F6F8]">
                        {d.dealTitle}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">
                        {d.clientName} · ปิดคาดการณ์ {d.expectedCloseDate || "-"}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-emerald-500 tabular-nums">
                      {formatBaht(d.estimatedValue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Agency Owner Cheat Sheet */}
          <div className="rounded-[24px] bento-card p-4 space-y-2 text-[11px] text-slate-600 dark:text-[#A1A6B0]">
            <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <TrendingUp className="h-3.5 w-3.5" style={{ color: accentColor }} />
              เกณฑ์มาตรฐาน Creative Agency (ใช้อ่านค่าหน้านี้)
            </p>
            <ul className="space-y-1 leading-relaxed">
              <li>
                • <strong className="text-slate-800 dark:text-white">Gross Margin โปรเจกต์</strong>: ดี ≥ 50% (ต่ำกว่า 35% แปลว่าราคาถูกไปหรือแก้เกินรอบ)
              </li>
              <li>
                • <strong className="text-slate-800 dark:text-white">Pipeline Coverage</strong>: ควรมี Weighted Forecast ≥ 1.0x ของรายจ่ายต่อเดือน
              </li>
              <li>
                • <strong className="text-slate-800 dark:text-white">AR Aging & Client Share</strong>: บิลค้างไม่ควรเกิน 45 วัน และลูกค้ารายเดียวไม่ควรเกิน 35% ของรายได้รวม
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Quick Jump Bar */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "ดู Pipeline & ปิดดีล",
            desc: "ส่งต่อเปิดโปรเจกต์/วางบิล",
            icon: BadgeDollarSign,
            target: { pillar: "commercial", sub: "pipeline" } as ExecJumpTarget,
          },
          {
            label: "คุมงบ & โควต้าแก้",
            desc: "เช็กกำไรรายโปรเจกต์",
            icon: Coins,
            target: { pillar: "commercial", sub: "margins" } as ExecJumpTarget,
          },
          {
            label: "เช็กกำลังคน 7–14 วัน",
            desc: "ดูใครว่าง / แน่น / ลา",
            icon: Users,
            target: { pillar: "team_hub", sub: "capacity" } as ExecJumpTarget,
          },
          {
            label: "ส่ง LINE สรุปรายวัน",
            desc: "ยิงสรุปงานค้างเข้ากลุ่ม",
            icon: Sparkles,
            target: { pillar: "ops", sub: "digest" } as ExecJumpTarget,
          },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.label}
              type="button"
              onClick={() => onJump(q.target)}
              className="flex items-center justify-between rounded-2xl bento-card p-3.5 text-left transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {q.label}
                  </p>
                  <p className="text-[10px] text-slate-500">{q.desc}</p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
