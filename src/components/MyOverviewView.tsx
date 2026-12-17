"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Locale } from "@/lib/settings";
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  type AppUser,
} from "@/types/auth";
import type { ProjectItem, TaskItem } from "@/types/dashboard";
import type { LeaveRequestRecord } from "@/types/phase4";

type Period = "week" | "month" | "year";

interface MyOverviewViewProps {
  currentUser: AppUser;
  tasks: TaskItem[];
  projects: ProjectItem[];
  todayIso: string;
  locale: Locale;
  accentColor: string;
  isDark: boolean;
  onGoSubmit: () => void;
}

function parseIsoDate(iso: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "-";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function getPeriodRange(todayIso: string, period: Period): {
  start: Date;
  end: Date;
  labelTh: string;
  labelEn: string;
} {
  const base = parseIsoDate(todayIso) ?? new Date();
  const year = base.getFullYear();
  const month = base.getMonth();

  if (period === "week") {
    const day = base.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const start = new Date(year, month, base.getDate() + diffToMonday);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return {
      start,
      end,
      labelTh: "สัปดาห์นี้",
      labelEn: "This Week",
    };
  }

  if (period === "month") {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    return {
      start,
      end,
      labelTh: "เดือนนี้",
      labelEn: "This Month",
    };
  }

  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  return {
    start,
    end,
    labelTh: `ปี ${year}`,
    labelEn: `Year ${year}`,
  };
}

export function MyOverviewView({
  currentUser,
  tasks,
  projects,
  todayIso,
  locale,
  accentColor,
  isDark,
  onGoSubmit,
}: MyOverviewViewProps) {
  const [period, setPeriod] = useState<Period>("week");
  const [myLeaves, setMyLeaves] = useState<LeaveRequestRecord[]>([]);
  const isTh = locale === "th";

  useEffect(() => {
    let active = true;
    fetch("/api/leaves", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { leaves?: LeaveRequestRecord[] } | null) => {
        if (!active || !json?.leaves) return;
        setMyLeaves(
          json.leaves
            .filter(
              (l) =>
                l.userId === currentUser.id &&
                (l.status === "approved" || l.status === "rejected")
            )
            .slice(0, 3)
        );
      })
      .catch(() => {
        // Ignore non-critical notification fetch errors
      });
    return () => {
      active = false;
    };
  }, [currentUser.id]);

  const matchKeys = useMemo(() => {
    const keys = new Set<string>();
    const add = (v?: string | null) => {
      const cleaned = (v || "").trim().toLowerCase();
      if (!cleaned) return;
      keys.add(cleaned);
      const beforeParen = cleaned.split("(")[0].trim();
      if (beforeParen.length >= 2) keys.add(beforeParen);
    };
    add(currentUser.notionName);
    add(currentUser.fullName);
    return keys;
  }, [currentUser.notionName, currentUser.fullName]);

  // Match tasks assigned to this user
  const myAllTasks = useMemo(() => {
    if (matchKeys.size === 0) return [];
    return tasks.filter((t) =>
      t.assignees.some((a) => matchKeys.has(a.trim().toLowerCase()))
    );
  }, [tasks, matchKeys]);

  const range = useMemo(
    () => getPeriodRange(todayIso, period),
    [todayIso, period]
  );

  // Tasks in selected period (include undated open tasks so they aren't hidden)
  const periodTasks = useMemo(() => {
    return myAllTasks.filter((t) => {
      const d = parseIsoDate(t.dueDate);
      if (!d) return t.statusCategory !== "done";
      return d >= range.start && d <= range.end;
    });
  }, [myAllTasks, range]);

  const stats = useMemo(() => {
    const total = periodTasks.length;
    const done = periodTasks.filter((t) => t.statusCategory === "done").length;
    const inProgress = periodTasks.filter(
      (t) => t.statusCategory === "in_progress"
    ).length;
    const todo = periodTasks.filter((t) => t.statusCategory === "todo").length;
    const overdue = periodTasks.filter(
      (t) =>
        t.statusCategory !== "done" &&
        t.dueDate &&
        t.dueDate.slice(0, 10) < todayIso
    ).length;
    const rate = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, inProgress, todo, overdue, rate };
  }, [periodTasks, todayIso]);

  // Chart series per period
  const chartData = useMemo(() => {
    if (period === "week") {
      const dayLabels = isTh
        ? ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."]
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const buckets = dayLabels.map((name) => ({ name, done: 0, open: 0 }));
      for (const t of periodTasks) {
        const d = parseIsoDate(t.dueDate);
        if (!d) continue;
        const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
        if (t.statusCategory === "done") buckets[idx].done += 1;
        else buckets[idx].open += 1;
      }
      return buckets;
    }

    if (period === "month") {
      const buckets = [1, 2, 3, 4, 5].map((w) => ({
        name: isTh ? `สัปดาห์ ${w}` : `W${w}`,
        done: 0,
        open: 0,
      }));
      for (const t of periodTasks) {
        const d = parseIsoDate(t.dueDate);
        if (!d) continue;
        const idx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
        if (t.statusCategory === "done") buckets[idx].done += 1;
        else buckets[idx].open += 1;
      }
      return buckets;
    }

    const monthLabels = isTh
      ? [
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
        ]
      : [
          "Jan",
          "Feb",
          "Mar",
          "Apr",
          "May",
          "Jun",
          "Jul",
          "Aug",
          "Sep",
          "Oct",
          "Nov",
          "Dec",
        ];
    const buckets = monthLabels.map((name) => ({ name, done: 0, open: 0 }));
    for (const t of periodTasks) {
      const d = parseIsoDate(t.dueDate);
      if (!d) continue;
      const idx = d.getMonth();
      if (t.statusCategory === "done") buckets[idx].done += 1;
      else buckets[idx].open += 1;
    }
    return buckets;
  }, [period, periodTasks, isTh]);

  // Projects where this user is PM or has assigned tasks
  const myProjects = useMemo(() => {
    const myProjectIds = new Set<string>();
    for (const t of myAllTasks) {
      for (const pid of t.projectIds) myProjectIds.add(pid);
    }
    return projects.filter(
      (p) =>
        myProjectIds.has(p.id) ||
        p.pms.some((pm) => matchKeys.has(pm.trim().toLowerCase()))
    );
  }, [projects, myAllTasks, matchKeys]);

  const upcomingOpenTasks = useMemo(() => {
    return periodTasks
      .filter((t) => t.statusCategory !== "done")
      .sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [periodTasks]);

  const myDayFocus = useMemo(() => {
    const open = myAllTasks.filter((t) => t.statusCategory !== "done");
    const overdue = open.filter(
      (t) => Boolean(t.dueDate) && (t.dueDate as string).slice(0, 10) < todayIso
    );
    const dueToday = open.filter(
      (t) => Boolean(t.dueDate) && (t.dueDate as string).slice(0, 10) === todayIso
    );
    return { overdue, dueToday, openCount: open.length };
  }, [myAllTasks, todayIso]);

  const roleLabel = ROLE_LABELS[currentUser.role][locale];
  const deptLabel = DEPARTMENT_LABELS[currentUser.department][locale];

  return (
    <div className="space-y-4">
      {/* My Day Focus + In-App Notifications */}
      <div className="rounded-[22px] bento-card border border-slate-200/70 p-4 space-y-3 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: accentColor }} />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              {isTh ? `วันนี้ของฉัน (My Day · ${todayIso})` : `My Day Focus (${todayIso})`}
            </h3>
            <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
              {isTh
                ? `ครบกำหนดวันนี้ ${myDayFocus.dueToday.length} · เลยกำหนด ${myDayFocus.overdue.length}`
                : `Due today ${myDayFocus.dueToday.length} · Overdue ${myDayFocus.overdue.length}`}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoSubmit}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="h-3.5 w-3.5" />
            {isTh ? "ไปส่งงานทันที" : "Submit Work"}
          </button>
        </div>

        {(myDayFocus.overdue.length > 0 || myDayFocus.dueToday.length > 0) && (
          <div className="grid gap-2 md:grid-cols-2">
            {myDayFocus.overdue.slice(0, 3).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">
                    {t.title}
                  </p>
                  <p className="text-[10px] text-rose-500">
                    เลยกำหนด ({formatShortDate(t.dueDate)})
                    {t.projectTitles[0] ? ` · ${t.projectTitles[0]}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoSubmit}
                  className="shrink-0 rounded-full bg-rose-500 px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  ส่งงาน
                </button>
              </div>
            ))}
            {myDayFocus.dueToday.slice(0, 3).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">
                    {t.title}
                  </p>
                  <p className="text-[10px] text-amber-600 dark:text-amber-300">
                    ครบกำหนดวันนี้
                    {t.projectTitles[0] ? ` · ${t.projectTitles[0]}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoSubmit}
                  className="shrink-0 rounded-full bento-subcard px-2.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-white"
                >
                  ส่งงาน
                </button>
              </div>
            ))}
          </div>
        )}

        {myLeaves.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-2.5 text-[11px] dark:border-white/10">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-[#8E929B]">
              <Bell className="h-3 w-3" />
              แจ้งเตือนใบลา:
            </span>
            {myLeaves.map((lv) => (
              <span
                key={lv.id}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                  lv.status === "approved"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                    : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                }`}
              >
                {lv.leaveType.toUpperCase()} ({lv.startDate}):{" "}
                {lv.status === "approved" ? "อนุมัติแล้ว" : "ไม่อนุมัติ"}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Personal Header + Period Selector */}
      <div className="flex flex-col gap-3 rounded-[22px] bento-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {currentUser.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.fullName}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-slate-200 dark:ring-white/15"
            />
          ) : (
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              {currentUser.role === "executive" ? (
                <ShieldCheck className="h-6 w-6" />
              ) : (
                <User className="h-6 w-6" />
              )}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F6F8]">
                {currentUser.fullName}
              </h2>
              <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                {roleLabel === deptLabel
                  ? roleLabel
                  : `${roleLabel} • ${deptLabel}`}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              {isTh
                ? `ภาพรวมงานส่วนตัว (${range.labelTh}) • ผูกชื่อ Notion: ${
                    currentUser.notionName || "ยังไม่ระบุ"
                  }`
                : `Personal Overview (${range.labelEn}) • Notion Assignee: ${
                    currentUser.notionName || "Not linked"
                  }`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bento-subcard p-1">
            {(
              [
                { id: "week", th: "สัปดาห์", en: "Week" },
                { id: "month", th: "เดือน", en: "Month" },
                { id: "year", th: "ปี", en: "Year" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  period === opt.id
                    ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                {isTh ? opt.th : opt.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onGoSubmit}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isTh ? "ส่งงานรายวัน" : "Daily Submit"}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E929B]">
            <span>{isTh ? "งานทั้งหมดในช่วงนี้" : "Total Tasks"}</span>
            <Calendar className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#F5F6F8]">
            {stats.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {isTh
              ? `กำลังทำ ${stats.inProgress} • รอเริ่ม ${stats.todo}`
              : `In progress ${stats.inProgress} • To-do ${stats.todo}`}
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E929B]">
            <span>{isTh ? "ปิดงานแล้ว" : "Completed"}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.done}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {isTh ? `อัตราปิดงาน ${stats.rate}%` : `${stats.rate}% completion`}
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E929B]">
            <span>{isTh ? "เกินกำหนด" : "Overdue"}</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              stats.overdue > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-[#F5F6F8]"
            }`}
          >
            {stats.overdue}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {stats.overdue > 0
              ? isTh
                ? "ควรรีบเคลียร์"
                : "Needs attention"
              : isTh
              ? "ไม่มีงานเลยกำหนด"
              : "On track"}
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E929B]">
            <span>{isTh ? "โปรเจกต์ที่เกี่ยวข้อง" : "My Projects"}</span>
            <FolderKanban className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#F5F6F8]">
            {myProjects.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {isTh
              ? `งานสะสมทั้งหมด ${myAllTasks.length}`
              : `${myAllTasks.length} all-time tasks`}
          </p>
        </div>
      </div>

      {/* Main Grid: Chart + Active Tasks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[22px] bento-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {isTh
                  ? `สถิติงาน (${range.labelTh})`
                  : `Task Activity (${range.labelEn})`}
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#8E929B]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isTh ? "เสร็จแล้ว" : "Done"}
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
                {isTh ? "งานค้าง" : "Open"}
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.08)"}
                />
                <XAxis
                  dataKey="name"
                  tick={{
                    fontSize: 11,
                    fill: isDark ? "#8E929B" : "#64748B",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{
                    fontSize: 11,
                    fill: isDark ? "#8E929B" : "#64748B",
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)",
                  }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.08)",
                    backgroundColor: isDark ? "#131417" : "#FFFFFF",
                    color: isDark ? "#F5F6F8" : "#0F172A",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="done"
                  name={isTh ? "เสร็จแล้ว" : "Done"}
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="open"
                  name={isTh ? "งานค้าง" : "Open"}
                  fill={accentColor}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Open Tasks List */}
        <div className="rounded-[22px] bento-card p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {isTh ? "งานค้างของฉัน" : "My Open Tasks"}
              </h3>
            </div>
            <span className="rounded-full bento-subcard px-2.5 py-0.5 text-[11px] tabular-nums text-slate-500 dark:text-[#8E929B]">
              {upcomingOpenTasks.length}
            </span>
          </div>

          {upcomingOpenTasks.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-2xl bento-subcard p-4 text-center">
              <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-400" />
              <p className="text-xs font-medium text-slate-700 dark:text-[#C4C7CE]">
                {isTh
                  ? "ไม่มีงานค้างในช่วงเวลานี้"
                  : "No open tasks in this period"}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
                {isTh
                  ? "ลองเปลี่ยนช่วงเวลา (เดือน/ปี) หรือเช็กชื่อ Assignee ใน Notion"
                  : "Try switching period or check your Notion Assignee mapping"}
              </p>
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {upcomingOpenTasks.map((task) => {
                const isOverdue =
                  task.dueDate && task.dueDate.slice(0, 10) < todayIso;
                return (
                  <div
                    key={task.id}
                    className="rounded-xl bento-subcard p-3 transition hover:border-slate-300 dark:hover:border-white/15"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                        {task.title}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          isOverdue
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                            : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                        }`}
                      >
                        {formatShortDate(task.dueDate)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span>{task.status}</span>
                        {task.projectTitles[0] && (
                          <>
                            <span>•</span>
                            <span className="truncate">{task.projectTitles[0]}</span>
                          </>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {task.url && (
                          <a
                            href={task.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-300/70 dark:bg-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/20"
                          >
                            Notion
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={onGoSubmit}
                          className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white hover:opacity-90"
                          style={{ backgroundColor: accentColor }}
                        >
                          {isTh ? "ส่งงาน" : "Submit"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* My Projects */}
      {myProjects.length > 0 && (
        <div className="rounded-[22px] bento-card p-5">
          <h3 className="mb-3 text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {isTh ? "โปรเจกต์ที่ฉันดูแล / มีส่วนร่วม" : "My Projects"}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {myProjects.map((project) => (
              <div
                key={project.id}
                className="rounded-2xl bento-subcard p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {project.title}
                  </p>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700 dark:text-[#C4C7CE]">
                    {project.progress}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, project.progress))}%`,
                      backgroundColor: accentColor,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-[#8E929B]">
                  <span>{project.statusPrimary ?? "-"}</span>
                  <span>
                    {project.taskDone}/{project.taskTotal}{" "}
                    {isTh ? "งาน" : "tasks"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
