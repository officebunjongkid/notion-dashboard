"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Info,
  Send,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatusCategory } from "@/config/notion.config";
import type {
  DashboardSummary,
  ProjectItem,
  TaskItem,
} from "@/types/dashboard";

interface AnalyticsSectionProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  allTasksCount: number;
  teamCount: number;
  summary: DashboardSummary;
  search: string;
  activeStatus: "all" | StatusCategory;
  activeDepartment: string;
  selectedDate: string | null;
  isDark: boolean;
  onSelectStatus: (status: "all" | StatusCategory) => void;
  onSelectDepartment: (dept: string) => void;
  onSelectDate: (isoDate: string | null) => void;
  onSearchChange: (val: string) => void;
  onToggleFilters: () => void;
  onViewAllTasks: () => void;
  onViewProjects: () => void;
  onViewTeam: () => void;
}

type ChartMode = "department" | "weekly" | "project";

interface BarPoint {
  key: string;
  rawKey: string;
  name: string;
  total: number;
  open: number;
  done: number;
  pct: number;
  isActive: boolean;
}

interface CustomBarProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: BarPoint;
  isDark: boolean;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: BarPoint & { rawDept?: string };
}

function BentoTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;

  return (
    <div className="rounded-xl border border-slate-900/10 bg-white/95 px-3 py-2 text-xs text-slate-800 shadow-xl backdrop-blur-md tabular-nums dark:border-white/10 dark:bg-[#1E2026]/95 dark:text-[#F5F6F8]">
      {label && (
        <p className="mb-1 font-semibold text-slate-900 dark:text-white">
          {label}
        </p>
      )}
      {point && typeof point.open === "number" && typeof point.done === "number" ? (
        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
              <span className="h-2 w-2 rounded-full bg-[#68A4FF]" />
              ทั้งหมด
            </span>
            <span className="font-semibold">{point.total}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              งานค้าง
            </span>
            <span className="font-semibold">{point.open}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              เสร็จแล้ว
            </span>
            <span className="font-semibold">{point.done}</span>
          </div>
        </div>
      ) : (
        <div className="space-y-0.5">
          {payload.map((entry, idx) => (
            <div key={idx} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color || "#64748b" }}
                />
                {entry.name}
              </span>
              <span className="font-semibold">{entry.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CustomCapsuleBar({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  payload,
  isDark,
}: CustomBarProps) {
  if (width <= 0 || height <= 0 || !payload) return null;
  const radius = Math.min(12, width / 2, height / 2);
  const active = payload.isActive;
  const capWidth = Math.max(10, Math.min(28, width * 0.52));
  const capX = x + (width - capWidth) / 2;
  const capY = y + 8;

  const path = `
    M ${x},${y + height}
    L ${x},${y + radius}
    Q ${x},${y} ${x + radius},${y}
    L ${x + width - radius},${y}
    Q ${x + width},${y} ${x + width},${y + radius}
    L ${x + width},${y + height}
    Z
  `;

  if (active) {
    return (
      <g className="cursor-pointer">
        <path
          d={path}
          fill="url(#activeBarBlue)"
          filter={isDark ? "url(#blueBarGlow)" : undefined}
        />
        {height >= 42 && (
          <g>
            <rect
              x={x + width / 2 - 20}
              y={y + 8}
              width={40}
              height={18}
              rx={9}
              fill="rgba(255,255,255,0.22)"
            />
            <text
              x={x + width / 2}
              y={y + 20}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize={10}
              fontWeight={600}
            >
              {payload.pct}%
            </text>
          </g>
        )}
        {height >= 26 && (
          <text
            x={x + width / 2}
            y={y + height - 8}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize={11}
            fontWeight={600}
          >
            {payload.total}
          </text>
        )}
      </g>
    );
  }

  return (
    <g className="cursor-pointer">
      <path
        d={path}
        fill={isDark ? "url(#barHatchDark)" : "url(#barHatchLight)"}
        stroke={isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"}
        strokeWidth={1}
      />
      {height >= 16 && (
        <rect
          x={capX}
          y={capY}
          width={capWidth}
          height={2.5}
          rx={1.25}
          fill={isDark ? "rgba(255,255,255,0.45)" : "rgba(15,23,42,0.28)"}
        />
      )}
    </g>
  );
}

const STATUS_META: Array<{
  key: StatusCategory;
  label: string;
  color: string;
}> = [
  { key: "done", label: "เสร็จแล้ว", color: "#22C55E" },
  { key: "in_progress", label: "กำลังทำ", color: "#4B8BF5" },
  { key: "todo", label: "ยังไม่เริ่ม", color: "#F59E0B" },
];

function getWeekStart(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate.slice(0, 10);
  const day = date.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diff);
  return date.toISOString().slice(0, 10);
}

function formatShortDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

function shortenDeptLabel(dept: string): string {
  if (dept === "ไม่ระบุแผนก") return "อื่นๆ";
  const cleaned = dept.replace(/^[^\p{L}\p{N}]+\s*/u, "").trim();
  if (cleaned.toLowerCase() === "communication") return "Commu";
  return cleaned.slice(0, 10);
}

function shortenProjectLabel(title: string): string {
  const clean = title.trim();
  return clean.length > 10 ? `${clean.slice(0, 9)}…` : clean;
}

function formatRelativeDue(isoDate: string | null): string {
  if (!isoDate) return "ไม่มีกำหนด";
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return "วันนี้";
  if (diffDays > 0) return `ใน ${diffDays} วัน`;
  return `ช้า ${Math.abs(diffDays)} วัน`;
}

function formatMonthDay(isoDate: string | null): string {
  if (!isoDate) return "-";
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate.slice(0, 10);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function AnalyticsSection({
  projects,
  tasks,
  allTasksCount,
  teamCount,
  summary,
  search,
  activeStatus,
  activeDepartment,
  selectedDate,
  isDark,
  onSelectStatus,
  onSelectDepartment,
  onSelectDate,
  onSearchChange,
  onToggleFilters,
  onViewAllTasks,
  onViewProjects,
  onViewTeam,
}: AnalyticsSectionProps) {
  const [chartMode, setChartMode] = useState<ChartMode>("department");
  const [pieScope, setPieScope] = useState<"tasks" | "projects">("tasks");
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  // Determine initial calendar month from nearest upcoming/latest task dueDate or current month
  const initialCalendarDate = useMemo(() => {
    const dated = tasks
      .map((t) => t.dueDate?.slice(0, 10))
      .filter((d): d is string => Boolean(d))
      .sort();
    if (dated.length > 0) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const upcoming = dated.find((d) => d >= todayIso) ?? dated[dated.length - 1];
      const [y, m] = upcoming.split("-").map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [tasks]);

  const [calMonth, setCalMonth] = useState(initialCalendarDate);

  const axisTickColor = isDark ? "#5E626B" : "#64748B";
  const cursorFill = isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)";

  // 1. Primary Bar Chart Data
  const barChartData: BarPoint[] = useMemo(() => {
    if (chartMode === "department") {
      const map = new Map<
        string,
        { rawKey: string; name: string; open: number; done: number }
      >();
      for (const task of tasks) {
        const rawDept = task.department || "ไม่ระบุแผนก";
        const entry = map.get(rawDept) ?? {
          rawKey: rawDept,
          name: shortenDeptLabel(rawDept),
          open: 0,
          done: 0,
        };
        if (task.statusCategory === "done") entry.done += 1;
        else entry.open += 1;
        map.set(rawDept, entry);
      }
      const list = Array.from(map.values())
        .sort((a, b) => b.open + b.done - (a.open + a.done))
        .slice(0, 10);
      const maxKey = list[0]?.rawKey;
      return list.map((item) => {
        const total = item.open + item.done;
        const pct = total > 0 ? Math.round((item.done / total) * 100) : 0;
        const isActive =
          activeDepartment !== "all"
            ? activeDepartment === item.rawKey
            : item.rawKey === maxKey;
        return {
          key: item.rawKey,
          rawKey: item.rawKey,
          name: item.name,
          total,
          open: item.open,
          done: item.done,
          pct,
          isActive,
        };
      });
    }

    if (chartMode === "weekly") {
      const weekMap = new Map<
        string,
        { rawKey: string; name: string; open: number; done: number }
      >();
      for (const task of tasks) {
        if (!task.dueDate) continue;
        const wk = getWeekStart(task.dueDate);
        const entry = weekMap.get(wk) ?? {
          rawKey: wk,
          name: formatShortDayMonth(wk),
          open: 0,
          done: 0,
        };
        if (task.statusCategory === "done") entry.done += 1;
        else entry.open += 1;
        weekMap.set(wk, entry);
      }
      const list = Array.from(weekMap.values())
        .sort((a, b) => a.rawKey.localeCompare(b.rawKey))
        .slice(-10);
      const maxItem = [...list].sort(
        (a, b) => b.open + b.done - (a.open + a.done)
      )[0];
      return list.map((item) => {
        const total = item.open + item.done;
        const pct = total > 0 ? Math.round((item.done / total) * 100) : 0;
        return {
          key: item.rawKey,
          rawKey: item.rawKey,
          name: item.name,
          total,
          open: item.open,
          done: item.done,
          pct,
          isActive: item.rawKey === maxItem?.rawKey,
        };
      });
    }

    // project mode
    const list = [...projects]
      .sort((a, b) => b.taskTotal - a.taskTotal)
      .slice(0, 10);
    const maxId = list[0]?.id;
    return list.map((proj) => {
      const total = Math.max(proj.taskTotal, 1);
      const open = Math.max(0, proj.taskTotal - proj.taskDone);
      return {
        key: proj.id,
        rawKey: proj.title,
        name: shortenProjectLabel(proj.title),
        total: proj.taskTotal,
        open,
        done: proj.taskDone,
        pct: proj.progress,
        isActive: proj.id === maxId,
      };
    });
  }, [activeDepartment, chartMode, projects, tasks]);

  // Hero completion metric
  const taskCompletionPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => t.statusCategory === "done").length;
    return Math.round((done / tasks.length) * 100);
  }, [tasks]);

  // 2. Calendar Grid Data
  const tasksByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const d = t.dueDate.slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    return map;
  }, [tasks]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calMonth.year, calMonth.month, 1);
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    // Monday-first index (0=Mon .. 6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{
      iso: string | null;
      day: number | null;
      inMonth: boolean;
      taskCount: number;
    }> = [];

    for (let i = 0; i < totalSlots; i++) {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells.push({ iso: null, day: null, inMonth: false, taskCount: 0 });
      } else {
        const mStr = String(calMonth.month + 1).padStart(2, "0");
        const dStr = String(dayNum).padStart(2, "0");
        const iso = `${calMonth.year}-${mStr}-${dStr}`;
        cells.push({
          iso,
          day: dayNum,
          inMonth: true,
          taskCount: tasksByDate.get(iso) ?? 0,
        });
      }
    }
    return cells;
  }, [calMonth, tasksByDate]);

  function shiftMonth(delta: number) {
    setCalMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  // 3. Donut Data
  const statusBreakdown = useMemo(() => {
    const items = pieScope === "tasks" ? tasks : projects;
    const counts: Record<StatusCategory, number> = {
      done: 0,
      in_progress: 0,
      todo: 0,
    };
    for (const item of items) {
      counts[item.statusCategory] += 1;
    }
    const total = items.length;
    const allLegend = STATUS_META.map((meta) => ({
      key: meta.key,
      name: meta.label,
      value: counts[meta.key],
      color: meta.color,
      percent: total > 0 ? Math.round((counts[meta.key] / total) * 100) : 0,
    }));
    return {
      total,
      data: allLegend.filter((d) => d.value > 0),
      allLegend,
      topCategory: [...allLegend].sort((a, b) => b.value - a.value)[0],
    };
  }, [pieScope, projects, tasks]);

  // 4. Priority Tasks & Completion Score
  const priorityTasks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return [...tasks]
      .filter((t) => t.statusCategory !== "done")
      .sort((a, b) => {
        const aOverdue = a.dueDate && a.dueDate.slice(0, 10) < today ? 0 : 1;
        const bOverdue = b.dueDate && b.dueDate.slice(0, 10) < today ? 0 : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return a.title.localeCompare(b.title);
      })
      .slice(0, 4);
  }, [tasks]);

  const topDept = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tasks) {
      if (t.statusCategory === "done") continue;
      const d = t.department || "อื่นๆ";
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
  }, [tasks]);

  const totalTicks = 32;
  const filledTicks = Math.round((taskCompletionPct / 100) * totalTicks);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <section className="space-y-4">
      {/* ROW 1: Primary Bar Chart (8 cols) + Calendar & Mini KPI (4 cols) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Primary Bar Chart Card (Revenue-style) */}
        <div className="flex flex-col justify-between rounded-[24px] bento-card p-5 sm:p-6 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[15px] font-medium text-slate-700 dark:text-[#F5F6F8]">
                Task Overview
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white sm:text-[34px]">
                  {tasks.length}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-[#22C55E]">
                  ▲ {taskCompletionPct}% เสร็จ
                </span>
                <span className="text-xs text-slate-500 dark:text-[#8E929B]">
                  จาก {allTasksCount} งาน · {summary.activeProjects} โปรเจกต์กำลังทำ
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
                {(
                  [
                    { id: "department", label: "แผนก" },
                    { id: "weekly", label: "รายสัปดาห์" },
                    { id: "project", label: "โปรเจกต์" },
                  ] as const
                ).map((tab) => {
                  const active = chartMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartMode(tab.id)}
                      className={`rounded-full px-3 py-1 font-medium transition ${
                        active
                          ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                          : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleFilters}
                title="สลับแถบตัวกรอง"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-900/10 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#1A1C21] dark:text-[#8E929B] dark:hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="h-[235px] w-full min-w-0">
            {barChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400 dark:text-[#5E626B]">
                ไม่มีข้อมูลสำหรับแสดงกราฟ
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={235}>
                <BarChart
                  data={barChartData}
                  margin={{ top: 10, right: 6, left: -24, bottom: 0 }}
                  barCategoryGap="22%"
                >
                  <defs>
                    <pattern
                      id="barHatchDark"
                      width="8"
                      height="8"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(-45)"
                    >
                      <rect width="8" height="8" fill="#181A20" />
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="8"
                        stroke="rgba(255,255,255,0.065)"
                        strokeWidth="2.5"
                      />
                    </pattern>
                    <pattern
                      id="barHatchLight"
                      width="8"
                      height="8"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(-45)"
                    >
                      <rect width="8" height="8" fill="#EEF1F6" />
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="8"
                        stroke="rgba(15,23,42,0.06)"
                        strokeWidth="2.5"
                      />
                    </pattern>
                    <linearGradient
                      id="activeBarBlue"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#7AB5FF" />
                      <stop offset="100%" stopColor="#4B8BF5" />
                    </linearGradient>
                    <filter
                      id="blueBarGlow"
                      x="-20%"
                      y="-20%"
                      width="140%"
                      height="140%"
                    >
                      <feDropShadow
                        dx="0"
                        dy="6"
                        stdDeviation="6"
                        floodColor="#4B8BF5"
                        floodOpacity="0.32"
                      />
                    </filter>
                  </defs>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<BentoTooltip />}
                    cursor={{ fill: cursorFill, radius: 10 }}
                  />
                  <Bar
                    dataKey="total"
                    name="งานทั้งหมด"
                    maxBarSize={46}
                    shape={(barProps: unknown) => (
                      <CustomCapsuleBar
                        {...(barProps as CustomBarProps)}
                        isDark={isDark}
                      />
                    )}
                    onClick={(entry) => {
                      if (chartMode !== "department") return;
                      const raw = (entry as { rawKey?: string })?.rawKey;
                      if (!raw || raw === "ไม่ระบุแผนก") return;
                      onSelectDepartment(
                        activeDepartment === raw ? "all" : raw
                      );
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right: Calendar + Embedded Mini KPI Card */}
        <div className="flex flex-col justify-between rounded-[24px] bento-card p-5 xl:col-span-4">
          <div>
            <div className="mb-3.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="เดือนก่อนหน้า"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-900/10 text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-xs font-medium text-slate-800 dark:text-[#F5F6F8]">
                {MONTH_NAMES[calMonth.month]}, {calMonth.year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="เดือนถัดไป"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-900/10 text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-medium text-slate-400 dark:text-[#5E626B]">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.inMonth || !cell.iso) {
                  return (
                    <div
                      key={idx}
                      className="h-8 rounded-lg bg-hatch opacity-70"
                    />
                  );
                }

                const isSelected = selectedDate === cell.iso;
                const isToday = cell.iso === todayIso;
                const highlight = isSelected || (!selectedDate && isToday);

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() =>
                      onSelectDate(isSelected ? null : cell.iso)
                    }
                    title={
                      cell.taskCount > 0
                        ? `${cell.iso}: ${cell.taskCount} งาน`
                        : cell.iso
                    }
                    className={`relative flex h-8 flex-col items-center justify-center rounded-lg text-[11px] font-medium tabular-nums transition ${
                      highlight
                        ? "bg-gradient-to-b from-[#78B2FF] to-[#4B8BF5] text-white shadow-[0_4px_14px_rgba(75,139,245,0.4)]"
                        : "bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 dark:bg-[#1A1C21] dark:text-[#9BA0AA] dark:hover:bg-[#23262E] dark:hover:text-white"
                    }`}
                  >
                    <span>{cell.day}</span>
                    {(highlight || cell.taskCount > 0) && (
                      <span
                        className={`mt-0.5 h-1 w-1 rounded-full ${
                          highlight
                            ? "bg-white"
                            : "bg-[#4B8BF5]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Embedded Bottom Mini-KPI Tile */}
          <div className="mt-4 flex items-center justify-between rounded-[16px] bento-subcard px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs dark:bg-[#22252C] dark:text-[#F5F6F8]">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {summary.openTasks}
                  </span>
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-[#22C55E]">
                    ▲ {summary.dueThisWeekTasks} ใน 7 วัน
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                  งานค้าง · เกินกำหนด {summary.overdueTasks}
                </p>
              </div>
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => onSelectDate(null)}
                className="rounded-full bg-blue-500/15 px-2.5 py-1 text-[10px] font-medium text-blue-600 hover:bg-blue-500/25 dark:text-[#78B2FF]"
              >
                {formatShortDayMonth(selectedDate)} ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ROW 2: 3 Bento Cards (Summary | Donut | Priority Tasks & Score) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Card 1: Workspace Summary ("How can I help you?"-style) */}
        <div className="flex flex-col justify-between rounded-[24px] bento-card p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#68A4FF]" />
                <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                  สรุปภาพรวมงาน
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onViewTeam}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-900/10 bg-slate-100/80 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200/80 dark:border-white/10 dark:bg-[#1A1C21] dark:text-[#9BA0AA] dark:hover:text-white"
                >
                  ทีม {teamCount} คน
                  <ArrowUpRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setSummaryExpanded((v) => !v)}
                  aria-label="ขยายสรุป"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-900/10 text-slate-500 transition hover:bg-slate-100 dark:border-white/10 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#5E626B]">
              Workspace Summary
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#8E929B]">
              มีโปรเจกต์ทั้งหมด {summary.totalProjects} งาน (กำลังทำ{" "}
              {summary.activeProjects}) และงานค้าง {summary.openTasks} รายการ
              {summary.overdueTasks > 0
                ? ` พบงานเกินกำหนด ${summary.overdueTasks} งาน`
                : " ไม่มีงานเกินกำหนด"}
              {topDept
                ? ` แผนกที่โหลดสูงสุดคือ ${shortenDeptLabel(topDept[0])} (${topDept[1]} งาน)`
                : ""}
              {summaryExpanded &&
                ` · อัตราปิดงานรวมอยู่ที่ ${taskCompletionPct}% และมีงานครบกำหนดใน 7 วันอีก ${summary.dueThisWeekTasks} งาน`}{" "}
              <button
                type="button"
                onClick={() => setSummaryExpanded((v) => !v)}
                className="font-medium text-[#4F8BFF] hover:underline"
              >
                {summaryExpanded ? "ย่อลง" : "...ดูเพิ่ม"}
              </button>
            </p>

            {/* 2 Recessed Sub-KPI Tiles (click to open Projects) */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onViewProjects}
                className="rounded-[16px] bento-subcard p-3 text-left transition hover:border-slate-900/20 dark:hover:border-white/15"
              >
                <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                  กำลังดำเนินการ
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    {summary.activeProjects}
                  </span>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                    Active
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={onViewProjects}
                className="rounded-[16px] bento-subcard p-3 text-left transition hover:border-slate-900/20 dark:hover:border-white/15"
              >
                <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                  โปรเจกต์เสร็จแล้ว
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    {summary.completedProjects}
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-[#22C55E]">
                    Done
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Recessed Quick Search Pill */}
          <div className="relative mt-4">
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหา Project, Task, PM..."
              className="w-full rounded-full bento-input py-2 pr-9 pl-4 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="ล้างคำค้นหา"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#8E929B] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Send className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
            )}
          </div>
        </div>

        {/* Card 2: Status Breakdown Donut ("Spending"-style) */}
        <div className="flex flex-col justify-between rounded-[24px] bento-card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
              สัดส่วนสถานะ
            </h3>
            <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-[11px] dark:bg-[#1A1C21]">
              <button
                type="button"
                onClick={() => setPieScope("tasks")}
                className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                  pieScope === "tasks"
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                Tasks
              </button>
              <button
                type="button"
                onClick={() => setPieScope("projects")}
                className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                  pieScope === "projects"
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                Projects
              </button>
            </div>
          </div>

          <div className="my-2 grid grid-cols-12 items-center gap-2">
            <div className="relative col-span-7 h-[170px] min-w-0">
              {statusBreakdown.total === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  ไม่มีข้อมูล
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={170}>
                    <PieChart>
                      <Pie
                        data={statusBreakdown.data}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={72}
                        paddingAngle={4}
                        cornerRadius={6}
                        stroke="none"
                      >
                        {statusBreakdown.data.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={entry.color}
                            opacity={
                              activeStatus === "all" || activeStatus === entry.key
                                ? 1
                                : 0.3
                            }
                            className="cursor-pointer transition-opacity"
                            onClick={() =>
                              onSelectStatus(
                                activeStatus === entry.key ? "all" : entry.key
                              )
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<BentoTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                      {statusBreakdown.total}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400 dark:text-[#5E626B]">
                      Total
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="col-span-5 space-y-2">
              {statusBreakdown.allLegend.map((item) => {
                const isSelected = activeStatus === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      onSelectStatus(isSelected ? "all" : item.key)
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[11px] transition tabular-nums ${
                      isSelected
                        ? "bg-slate-900/10 font-semibold text-slate-900 dark:bg-white/10 dark:text-white"
                        : "text-slate-600 hover:bg-slate-100 dark:text-[#8E929B] dark:hover:bg-[#1A1C21]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {item.value}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-[14px] bento-subcard px-3 py-2.5 text-[11px] text-slate-600 dark:text-[#8E929B]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#5E626B]" />
            <span>
              {statusBreakdown.topCategory
                ? `กลุ่ม "${statusBreakdown.topCategory.name}" มีสัดส่วนสูงสุด ${statusBreakdown.topCategory.percent}% ของ ${pieScope === "tasks" ? "Tasks" : "Projects"} ที่แสดง`
                : "ยังไม่มีข้อมูลสถานะ"}
            </span>
          </div>
        </div>

        {/* Card 3: Priority Tasks & Completion Score ("Invoices"-style) */}
        <div className="flex flex-col justify-between rounded-[24px] bento-card p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                งานใกล้ครบกำหนด
              </h3>
              <button
                type="button"
                onClick={onViewAllTasks}
                aria-label="ดูงานทั้งหมด"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-900/10 text-slate-500 transition hover:bg-slate-100 dark:border-white/10 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Completion Score Segmented Tick Gauge */}
            <div className="mb-4 flex items-center justify-between gap-3 rounded-[14px] bento-subcard px-3.5 py-2.5">
              <span className="shrink-0 text-[11px] text-slate-500 dark:text-[#8E929B]">
                Completion Score
              </span>
              <div className="flex flex-1 items-center justify-center gap-[3px]">
                {Array.from({ length: totalTicks }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-3.5 w-[2.5px] rounded-full ${
                      idx < filledTicks
                        ? "bg-amber-400"
                        : "bg-slate-300 dark:bg-[#2A2D35]"
                    }`}
                  />
                ))}
              </div>
              <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums dark:text-white">
                {taskCompletionPct}
              </span>
            </div>

            {/* Priority Task Rows */}
            <div className="space-y-2.5">
              {priorityTasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400 dark:text-[#5E626B]">
                  ไม่มีงานค้างที่ต้องติดตาม
                </p>
              ) : (
                priorityTasks.map((task) => {
                  const isOverdue =
                    Boolean(task.dueDate) &&
                    task.dueDate!.slice(0, 10) < todayIso;
                  const dotColor = isOverdue
                    ? "bg-[#EF4444]"
                    : task.statusCategory === "in_progress"
                    ? "bg-[#4B8BF5]"
                    : "bg-[#F59E0B]";
                  const pillLabel = isOverdue ? "Overdue" : task.status;

                  return (
                    <div
                      key={task.id}
                      className="grid grid-cols-12 items-center gap-2 text-xs"
                    >
                      <div className="col-span-3 truncate">
                        <p className="font-medium text-slate-800 tabular-nums dark:text-[#F5F6F8]">
                          {formatMonthDay(task.dueDate)}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-[#5E626B]">
                          {formatRelativeDue(task.dueDate)}
                        </p>
                      </div>
                      <div className="col-span-4">
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`}
                          />
                          <span className="truncate">{pillLabel}</span>
                        </span>
                      </div>
                      <div className="col-span-5 truncate text-right">
                        {task.url ? (
                          <a
                            href={task.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-slate-700 hover:text-[#4B8BF5] dark:text-[#9BA0AA] dark:hover:text-white"
                            title={task.title}
                          >
                            {task.title}
                          </a>
                        ) : (
                          <span
                            className="font-medium text-slate-700 dark:text-[#9BA0AA]"
                            title={task.title}
                          >
                            {task.title}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onViewAllTasks}
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-700 transition hover:text-[#4B8BF5] dark:text-[#F5F6F8] dark:hover:text-[#78B2FF]"
          >
            ดูงานทั้งหมด
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
