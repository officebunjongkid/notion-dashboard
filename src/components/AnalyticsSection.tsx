"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Info,
  LineChart as LineChartIcon,
  ListTodo,
  PieChart as PieChartIcon,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatusCategory } from "@/config/notion.config";
import { getDict } from "@/lib/i18n";
import {
  lightenHex,
  type DensityMode,
  type Locale,
  type OverviewLayout,
} from "@/lib/settings";
import type {
  DashboardSummary,
  ProjectItem,
  TaskItem,
  TeamMemberWorkload,
} from "@/types/dashboard";

interface AnalyticsSectionProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  allTasksCount: number;
  summary: DashboardSummary;
  search: string;
  activeStatus: "all" | StatusCategory;
  activeDepartment: string;
  selectedDate: string | null;
  isDark: boolean;
  locale: Locale;
  layout: OverviewLayout;
  accentColor: string;
  density: DensityMode;
  onLayoutChange: (layout: OverviewLayout) => void;
  onSelectStatus: (status: "all" | StatusCategory) => void;
  onSelectDepartment: (dept: string) => void;
  onSelectDate: (isoDate: string | null) => void;
  onSearchChange: (val: string) => void;
  onViewAllTasks: () => void;
  onViewProjects: () => void;
  onViewTeam: () => void;
}

type ChartMode = "department" | "weekly" | "project";
type ChartType = "bar" | "line" | "pie";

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
  payload?: BarPoint;
}

const PIE_PALETTE = [
  "#4B8BF5",
  "#22C55E",
  "#F59E0B",
  "#8B5CF6",
  "#F43F5E",
  "#06B6D4",
  "#EC4899",
  "#84CC16",
  "#64748B",
  "#A855F7",
];

function BentoTooltip({
  active,
  payload,
  label,
  accentColor,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  accentColor: string;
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
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              ทั้งหมด
            </span>
            <span className="font-semibold">{point.total}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              ค้าง
            </span>
            <span className="font-semibold">{point.open}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-[#8E929B]">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              เสร็จ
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
          fill="url(#activeBarAccent)"
          filter={isDark ? "url(#accentBarGlow)" : undefined}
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

function formatRelativeDue(isoDate: string | null, locale: Locale): string {
  if (!isoDate) return locale === "th" ? "ไม่มีกำหนด" : "No due date";
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return locale === "th" ? "วันนี้" : "Today";
  if (diffDays > 0)
    return locale === "th" ? `ใน ${diffDays} วัน` : `in ${diffDays}d`;
  return locale === "th"
    ? `ช้า ${Math.abs(diffDays)} วัน`
    : `${Math.abs(diffDays)}d late`;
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
  team,
  allTasksCount,
  summary,
  search,
  activeStatus,
  activeDepartment,
  selectedDate,
  isDark,
  locale,
  layout,
  accentColor,
  density,
  onLayoutChange,
  onSelectStatus,
  onSelectDepartment,
  onSelectDate,
  onSearchChange,
  onViewAllTasks,
  onViewProjects,
  onViewTeam,
}: AnalyticsSectionProps) {
  const dict = getDict(locale).overview;
  const [chartMode, setChartMode] = useState<ChartMode>("department");
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [pieScope, setPieScope] = useState<"tasks" | "projects">("tasks");
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  const accentLight = useMemo(() => lightenHex(accentColor, 0.28), [accentColor]);
  const cardPad = density === "compact" ? "p-4" : "p-5";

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
  const gridStroke = isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)";
  const cursorFill = isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)";

  const STATUS_META = useMemo(
    () => [
      {
        key: "done" as StatusCategory,
        label: locale === "th" ? "เสร็จแล้ว" : "Done",
        color: "#22C55E",
      },
      {
        key: "in_progress" as StatusCategory,
        label: locale === "th" ? "กำลังทำ" : "In Progress",
        color: accentColor,
      },
      {
        key: "todo" as StatusCategory,
        label: locale === "th" ? "ยังไม่เริ่ม" : "To-do",
        color: "#F59E0B",
      },
    ],
    [accentColor, locale]
  );

  // 1. Primary Chart Data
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

    const list = [...projects]
      .sort((a, b) => b.taskTotal - a.taskTotal)
      .slice(0, 10);
    const maxId = list[0]?.id;
    return list.map((proj) => {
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

  const taskCompletionPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => t.statusCategory === "done").length;
    return Math.round((done / tasks.length) * 100);
  }, [tasks]);

  const avgProjectProgress = useMemo(() => {
    if (projects.length === 0) return 0;
    const sum = projects.reduce((acc, p) => acc + p.progress, 0);
    return Math.round(sum / projects.length);
  }, [projects]);

  const topTeamMember = useMemo(() => {
    if (team.length === 0) return null;
    return [...team].sort((a, b) => b.openTasks - a.openTasks)[0];
  }, [team]);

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
  }, [STATUS_META, pieScope, projects, tasks]);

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
  const chartHeight = layout === "compact" ? 200 : 235;

  // Reusable Cards
  const mainChartCard = (
    <div className={`flex flex-col justify-between rounded-[24px] bento-card ${cardPad}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-medium text-slate-700 dark:text-[#F5F6F8]">
            {dict.taskOverview}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {tasks.length}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-[#22C55E]">
              ▲ {taskCompletionPct}% {dict.completed}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#8E929B]">
              / {allTasksCount} · {summary.activeProjects} {dict.active}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Type Switcher (Bar / Line / Pie) */}
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
            {(
              [
                { id: "bar", label: dict.chartBar, icon: BarChart3 },
                { id: "line", label: dict.chartLine, icon: LineChartIcon },
                { id: "pie", label: dict.chartPie, icon: PieChartIcon },
              ] as const
            ).map((ct) => {
              const Icon = ct.icon;
              const active = chartType === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setChartType(ct.id)}
                  title={ct.label}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{ct.label}</span>
                </button>
              );
            })}
          </div>

          {/* Dimension Switcher */}
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
            {(
              [
                { id: "department", label: dict.byDept },
                { id: "weekly", label: dict.byWeek },
                { id: "project", label: dict.byProject },
              ] as const
            ).map((tab) => {
              const active = chartMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMode(tab.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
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
        </div>
      </div>

      <div className="w-full min-w-0" style={{ height: chartHeight }}>
        {barChartData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400 dark:text-[#5E626B]">
            {locale === "th" ? "ไม่มีข้อมูลสำหรับแสดงกราฟ" : "No chart data"}
          </div>
        ) : chartType === "bar" ? (
          <ResponsiveContainer width="100%" height={chartHeight}>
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
                <linearGradient id="activeBarAccent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accentLight} />
                  <stop offset="100%" stopColor={accentColor} />
                </linearGradient>
                <filter
                  id="accentBarGlow"
                  x="-20%"
                  y="-20%"
                  width="140%"
                  height="140%"
                >
                  <feDropShadow
                    dx="0"
                    dy="6"
                    stdDeviation="6"
                    floodColor={accentColor}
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
                content={<BentoTooltip accentColor={accentColor} />}
                cursor={{ fill: cursorFill, radius: 10 }}
              />
              <Bar
                dataKey="total"
                name="Total"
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
                  onSelectDepartment(activeDepartment === raw ? "all" : raw);
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : chartType === "line" ? (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <LineChart
              data={barChartData}
              margin={{ top: 10, right: 12, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={gridStroke}
              />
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
              <Tooltip content={<BentoTooltip accentColor={accentColor} />} />
              <Line
                type="monotone"
                dataKey="total"
                name={locale === "th" ? "ทั้งหมด" : "Total"}
                stroke={accentColor}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: accentColor, strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="done"
                name={locale === "th" ? "เสร็จแล้ว" : "Done"}
                stroke="#22C55E"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: "#22C55E", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full grid-cols-12 items-center gap-3">
            <div className="col-span-7 h-full min-w-0">
              <ResponsiveContainer width="100%" height={chartHeight}>
                <PieChart>
                  <Pie
                    data={barChartData}
                    dataKey="total"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    cornerRadius={6}
                    stroke="none"
                  >
                    {barChartData.map((entry, idx) => (
                      <Cell
                        key={entry.key}
                        fill={
                          idx === 0
                            ? accentColor
                            : PIE_PALETTE[idx % PIE_PALETTE.length]
                        }
                        className="cursor-pointer"
                        onClick={() => {
                          if (chartMode !== "department") return;
                          if (!entry.rawKey || entry.rawKey === "ไม่ระบุแผนก")
                            return;
                          onSelectDepartment(
                            activeDepartment === entry.rawKey
                              ? "all"
                              : entry.rawKey
                          );
                        }}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<BentoTooltip accentColor={accentColor} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="col-span-5 max-h-full space-y-1.5 overflow-y-auto pr-1">
              {barChartData.map((item, idx) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                >
                  <span className="flex items-center gap-1.5 truncate text-slate-600 dark:text-[#8E929B]">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          idx === 0
                            ? accentColor
                            : PIE_PALETTE[idx % PIE_PALETTE.length],
                      }}
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {item.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const calendarCard = (
    <div className={`flex flex-col justify-between rounded-[24px] bento-card ${cardPad}`}>
      <div>
        <div className="mb-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Prev month"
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
            aria-label="Next month"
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
                <div key={idx} className="h-8 rounded-lg bg-hatch opacity-70" />
              );
            }

            const isSelected = selectedDate === cell.iso;
            const isToday = cell.iso === todayIso;
            const highlight = isSelected || (!selectedDate && isToday);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => onSelectDate(isSelected ? null : cell.iso)}
                title={
                  cell.taskCount > 0
                    ? `${cell.iso}: ${cell.taskCount}`
                    : cell.iso
                }
                style={
                  highlight
                    ? {
                        background: `linear-gradient(180deg, ${accentLight}, ${accentColor})`,
                        boxShadow: `0 4px 14px ${accentColor}55`,
                      }
                    : undefined
                }
                className={`relative flex h-8 flex-col items-center justify-center rounded-lg text-[11px] font-medium tabular-nums transition ${
                  highlight
                    ? "text-white"
                    : "bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 dark:bg-[#1A1C21] dark:text-[#9BA0AA] dark:hover:bg-[#23262E] dark:hover:text-white"
                }`}
              >
                <span>{cell.day}</span>
                {(highlight || cell.taskCount > 0) && (
                  <span
                    className="mt-0.5 h-1 w-1 rounded-full"
                    style={{
                      backgroundColor: highlight ? "#FFFFFF" : accentColor,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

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
                ▲ {summary.dueThisWeekTasks} {dict.dueThisWeek}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              {dict.open} · {dict.overdue} {summary.overdueTasks}
            </p>
          </div>
        </div>
        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="rounded-full px-2.5 py-1 text-[10px] font-medium text-white"
            style={{ backgroundColor: accentColor }}
          >
            {formatShortDayMonth(selectedDate)} ✕
          </button>
        )}
      </div>
    </div>
  );

  const summaryCard = (
    <div className={`flex flex-col justify-between rounded-[24px] bento-card ${cardPad}`}>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: accentLight }} />
            <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
              {dict.workspaceSummary}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onViewTeam}
              className="inline-flex items-center gap-1 rounded-full border border-slate-900/10 bg-slate-100/80 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200/80 dark:border-white/10 dark:bg-[#1A1C21] dark:text-[#9BA0AA] dark:hover:text-white"
            >
              {dict.sectionTeam} {team.length}
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-[#8E929B]">
          {locale === "th" ? (
            <>
              โปรเจกต์ทั้งหมด {summary.totalProjects} งาน (กำลังทำ{" "}
              {summary.activeProjects}) และงานค้าง {summary.openTasks} รายการ
              {summary.overdueTasks > 0
                ? ` พบเกินกำหนด ${summary.overdueTasks} งาน`
                : " ไม่มีงานเกินกำหนด"}
              {topDept
                ? ` · แผนกโหลดสุด: ${shortenDeptLabel(topDept[0])} (${topDept[1]})`
                : ""}
              {summaryExpanded &&
                ` · ปิดงานรวม ${taskCompletionPct}% · ครบ 7 วันอีก ${summary.dueThisWeekTasks} งาน`}{" "}
            </>
          ) : (
            <>
              {summary.totalProjects} projects ({summary.activeProjects} active)
              and {summary.openTasks} open tasks.{" "}
              {summary.overdueTasks > 0
                ? `${summary.overdueTasks} overdue.`
                : "No overdue tasks."}
              {topDept
                ? ` Top dept: ${shortenDeptLabel(topDept[0])} (${topDept[1]}).`
                : ""}
              {summaryExpanded &&
                ` Completion rate ${taskCompletionPct}%, ${summary.dueThisWeekTasks} due in 7d.`}{" "}
            </>
          )}
          <button
            type="button"
            onClick={() => setSummaryExpanded((v) => !v)}
            className="font-medium hover:underline"
            style={{ color: accentLight }}
          >
            {summaryExpanded
              ? locale === "th"
                ? "ย่อลง"
                : "Less"
              : locale === "th"
              ? "...ดูเพิ่ม"
              : "...Read more"}
          </button>
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onViewProjects}
            className="rounded-[16px] bento-subcard p-3 text-left transition hover:border-slate-900/20 dark:hover:border-white/15"
          >
            <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              {dict.active}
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
              {dict.completed}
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

      <div className="relative mt-4">
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={getDict(locale).header.searchPlaceholder}
          className="w-full rounded-full bento-input py-2 pr-9 pl-4 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
        />
        {search ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#8E929B] dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <Send className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
        )}
      </div>
    </div>
  );

  const donutCard = (
    <div className={`flex flex-col justify-between rounded-[24px] bento-card ${cardPad}`}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
          {dict.statusBreakdown}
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
        <div className="relative col-span-7 h-[165px] min-w-0">
          {statusBreakdown.total === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              -
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={165}>
                <PieChart>
                  <Pie
                    data={statusBreakdown.data}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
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
                  <Tooltip content={<BentoTooltip accentColor={accentColor} />} />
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
                onClick={() => onSelectStatus(isSelected ? "all" : item.key)}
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
            ? locale === "th"
              ? `กลุ่ม "${statusBreakdown.topCategory.name}" สูงสุด ${statusBreakdown.topCategory.percent}%`
              : `"${statusBreakdown.topCategory.name}" leads at ${statusBreakdown.topCategory.percent}%`
            : "-"}
        </span>
      </div>
    </div>
  );

  const upcomingCard = (
    <div className={`flex flex-col justify-between rounded-[24px] bento-card ${cardPad}`}>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
            {dict.upcomingTasks}
          </h3>
          <button
            type="button"
            onClick={onViewAllTasks}
            aria-label={dict.viewAllTasks}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-900/10 text-slate-500 transition hover:bg-slate-100 dark:border-white/10 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3 rounded-[14px] bento-subcard px-3.5 py-2.5">
          <span className="shrink-0 text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.completionScore}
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

        <div className="space-y-2.5">
          {priorityTasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 dark:text-[#5E626B]">
              -
            </p>
          ) : (
            priorityTasks.map((task) => {
              const overdue =
                Boolean(task.dueDate) && task.dueDate!.slice(0, 10) < todayIso;
              const dotColor = overdue
                ? "#EF4444"
                : task.statusCategory === "in_progress"
                ? accentColor
                : "#F59E0B";
              const pillLabel = overdue ? "Overdue" : task.status;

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
                      {formatRelativeDue(task.dueDate, locale)}
                    </p>
                  </div>
                  <div className="col-span-4">
                    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: dotColor }}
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
                        className="font-medium text-slate-700 hover:underline dark:text-[#9BA0AA] dark:hover:text-white"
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
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-700 transition hover:opacity-80 dark:text-[#F5F6F8]"
      >
        {dict.viewAllTasks}
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  return (
    <section className="space-y-4">
      {/* Top Bar: All-Sections Overview Heading + Layout Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
          {dict.allSectionsTitle}
        </span>
        <div className="inline-flex rounded-full bg-slate-100 p-1 text-[11px] dark:bg-[#131417]">
          {(
            [
              { id: "bento", label: dict.layoutBento },
              { id: "split", label: dict.layoutSplit },
              { id: "compact", label: dict.layoutCompact },
            ] as Array<{ id: OverviewLayout; label: string }>
          ).map((opt) => {
            const active = layout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onLayoutChange(opt.id)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  active
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Section Quick Overview Strip (Projects | Tasks | Team | Schedule) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={onViewProjects}
          className="rounded-[20px] bento-card bento-card-hover p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {dict.sectionProjects}
            </span>
            <FolderKanban className="h-4 w-4" style={{ color: accentColor }} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
              {summary.totalProjects}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-[#22C55E]">
              {avgProjectProgress}% avg
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {summary.activeProjects} {dict.active} · {summary.completedProjects}{" "}
            {dict.completed}
          </p>
        </button>

        <button
          type="button"
          onClick={onViewAllTasks}
          className="rounded-[20px] bento-card bento-card-hover p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {dict.sectionTasks}
            </span>
            <ListTodo className="h-4 w-4" style={{ color: accentColor }} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
              {summary.openTasks}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              / {summary.totalTasks}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {dict.open} · {taskCompletionPct}% {dict.completed}
          </p>
        </button>

        <button
          type="button"
          onClick={onViewTeam}
          className="rounded-[20px] bento-card bento-card-hover p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {dict.sectionTeam}
            </span>
            <Users className="h-4 w-4" style={{ color: accentColor }} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
              {team.length}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              {dict.members}
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-400 dark:text-[#5E626B]">
            {topTeamMember
              ? `${topTeamMember.name.split(" - ")[0]} (${topTeamMember.openTasks} ${dict.open})`
              : "-"}
          </p>
        </button>

        <button
          type="button"
          onClick={onViewAllTasks}
          className="rounded-[20px] bento-card bento-card-hover p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {dict.sectionSchedule}
            </span>
            <CalendarClock className="h-4 w-4 text-[#EF4444]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[#EF4444] tabular-nums">
              {summary.overdueTasks}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              / {summary.dueThisWeekTasks} {dict.dueThisWeek}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-[#5E626B]">
            {dict.overdue} / {dict.dueThisWeek}
          </p>
        </button>
      </div>

      {/* Layout Modes */}
      {layout === "bento" && (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-8">{mainChartCard}</div>
            <div className="xl:col-span-4">{calendarCard}</div>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {summaryCard}
            {donutCard}
            {upcomingCard}
          </div>
        </>
      )}

      {layout === "split" && (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {mainChartCard}
            {calendarCard}
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {donutCard}
            {upcomingCard}
          </div>
          <div>{summaryCard}</div>
        </>
      )}

      {layout === "compact" && (
        <>
          {mainChartCard}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {calendarCard}
            {summaryCard}
            {donutCard}
            {upcomingCard}
          </div>
        </>
      )}
    </section>
  );
}
