"use client";

import { useMemo, useState } from "react";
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
import type { ProjectItem, TaskItem } from "@/types/dashboard";

interface AnalyticsSectionProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  activeStatus: "all" | StatusCategory;
  activeDepartment: string;
  isDark: boolean;
  onSelectStatus: (status: "all" | StatusCategory) => void;
  onSelectDepartment: (dept: string) => void;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function GlassTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-2xl border border-white/80 bg-white/90 px-3 py-2 text-xs text-slate-800 shadow-lg backdrop-blur-md tabular-nums dark:border-white/15 dark:bg-slate-900/90 dark:text-slate-100">
      {label && (
        <p className="mb-1 font-semibold text-slate-900 dark:text-white">
          {label}
        </p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || "#64748b" }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATUS_META: Array<{
  key: StatusCategory;
  label: string;
  color: string;
}> = [
  { key: "done", label: "เสร็จแล้ว", color: "#10b981" },
  { key: "in_progress", label: "กำลังทำ", color: "#0ea5e9" },
  { key: "todo", label: "ยังไม่เริ่ม", color: "#94a3b8" },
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

export function AnalyticsSection({
  projects,
  tasks,
  activeStatus,
  activeDepartment,
  isDark,
  onSelectStatus,
  onSelectDepartment,
}: AnalyticsSectionProps) {
  const [pieScope, setPieScope] = useState<"tasks" | "projects">("tasks");

  const gridStroke = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.06)";
  const axisTickColor = isDark ? "#94a3b8" : "#64748b";
  const yTickColor = isDark ? "#64748b" : "#94a3b8";
  const cursorFill = isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.04)";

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
    return {
      total,
      data: STATUS_META.map((meta) => ({
        key: meta.key,
        name: meta.label,
        value: counts[meta.key],
        color: meta.color,
        percent: total > 0 ? Math.round((counts[meta.key] / total) * 100) : 0,
      })).filter((d) => d.value > 0),
      allLegend: STATUS_META.map((meta) => ({
        key: meta.key,
        name: meta.label,
        value: counts[meta.key],
        color: meta.color,
        percent: total > 0 ? Math.round((counts[meta.key] / total) * 100) : 0,
      })),
    };
  }, [pieScope, projects, tasks]);

  const departmentData = useMemo(() => {
    const map = new Map<
      string,
      { rawDept: string; name: string; open: number; done: number }
    >();

    for (const task of tasks) {
      const rawDept = task.department || "ไม่ระบุแผนก";
      const existing = map.get(rawDept) ?? {
        rawDept,
        name: shortenDeptLabel(rawDept),
        open: 0,
        done: 0,
      };
      if (task.statusCategory === "done") {
        existing.done += 1;
      } else {
        existing.open += 1;
      }
      map.set(rawDept, existing);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.open + b.done - (a.open + a.done)
    );
  }, [tasks]);

  const weeklyTrendData = useMemo(() => {
    const weekMap = new Map<
      string,
      { weekKey: string; label: string; total: number; done: number }
    >();

    const useTasks = tasks.some((t) => Boolean(t.dueDate));
    if (useTasks) {
      for (const task of tasks) {
        if (!task.dueDate) continue;
        const weekKey = getWeekStart(task.dueDate);
        const entry = weekMap.get(weekKey) ?? {
          weekKey,
          label: formatShortDayMonth(weekKey),
          total: 0,
          done: 0,
        };
        entry.total += 1;
        if (task.statusCategory === "done") entry.done += 1;
        weekMap.set(weekKey, entry);
      }
    } else {
      for (const proj of projects) {
        if (!proj.endDate) continue;
        const weekKey = getWeekStart(proj.endDate);
        const entry = weekMap.get(weekKey) ?? {
          weekKey,
          label: formatShortDayMonth(weekKey),
          total: 0,
          done: 0,
        };
        entry.total += 1;
        if (proj.statusCategory === "done") entry.done += 1;
        weekMap.set(weekKey, entry);
      }
    }

    return Array.from(weekMap.values()).sort((a, b) =>
      a.weekKey.localeCompare(b.weekKey)
    );
  }, [projects, tasks]);

  return (
    <section className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 1. Donut Chart — Status Breakdown */}
      <div className="flex flex-col justify-between rounded-[26px] glass-card p-5 lg:col-span-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              สัดส่วนสถานะ
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              คลิกเพื่อกรองตามสถานะ
            </p>
          </div>

          <div className="inline-flex rounded-full bg-slate-900/[0.06] p-0.5 text-[11px] dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setPieScope("tasks")}
              className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                pieScope === "tasks"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-white/20 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Tasks
            </button>
            <button
              type="button"
              onClick={() => setPieScope("projects")}
              className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                pieScope === "projects"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-white/20 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Projects
            </button>
          </div>
        </div>

        <div className="relative h-[190px] w-full min-w-0">
          {statusBreakdown.total === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              ไม่มีข้อมูล
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={statusBreakdown.data}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={74}
                    paddingAngle={4}
                    cornerRadius={8}
                    stroke="none"
                  >
                    {statusBreakdown.data.map((entry) => (
                      <Cell
                        key={entry.key}
                        fill={entry.color}
                        opacity={
                          activeStatus === "all" || activeStatus === entry.key
                            ? 1
                            : 0.35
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
                  <Tooltip content={<GlassTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                  {statusBreakdown.total}
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {pieScope === "tasks" ? "Tasks" : "Projects"}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {statusBreakdown.allLegend.map((item) => {
            const isSelected = activeStatus === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  onSelectStatus(isSelected ? "all" : item.key)
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition tabular-nums ${
                  isSelected
                    ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900"
                    : "bg-white/65 text-slate-700 ring-1 ring-slate-900/[0.06] hover:bg-white dark:bg-white/[0.08] dark:text-slate-200 dark:ring-white/10 dark:hover:bg-white/15"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name} {item.value} ({item.percent}%)
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Bar Chart — Tasks by Department */}
      <div className="flex flex-col justify-between rounded-[26px] glass-card p-5 lg:col-span-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              งานแยกตามแผนก
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              คลิกแท่งกราฟเพื่อกรองแผนก
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              ค้าง
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              เสร็จ
            </span>
          </div>
        </div>

        <div className="h-[220px] w-full min-w-0">
          {departmentData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              ไม่มีข้อมูลแผนก
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={departmentData}
                margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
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
                  tick={{ fontSize: 11, fill: yTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<GlassTooltip />}
                  cursor={{ fill: cursorFill, radius: 8 }}
                />
                <Bar
                  dataKey="open"
                  name="งานค้าง"
                  stackId="dept"
                  fill="#38bdf8"
                  radius={[0, 0, 6, 6]}
                  className="cursor-pointer"
                  onClick={(barData) => {
                    const raw = (barData as { rawDept?: string })?.rawDept;
                    if (!raw || raw === "ไม่ระบุแผนก") return;
                    onSelectDepartment(
                      activeDepartment === raw ? "all" : raw
                    );
                  }}
                />
                <Bar
                  dataKey="done"
                  name="เสร็จแล้ว"
                  stackId="dept"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(barData) => {
                    const raw = (barData as { rawDept?: string })?.rawDept;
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

      {/* 3. Line Chart — Weekly Trend */}
      <div className="flex flex-col justify-between rounded-[26px] glass-card p-5 lg:col-span-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              แนวโน้มรายสัปดาห์
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              เทียบปริมาณงานทั้งหมด vs เสร็จแล้ว
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-indigo-500" />
              ทั้งหมด
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              เสร็จ
            </span>
          </div>
        </div>

        <div className="h-[220px] w-full min-w-0">
          {weeklyTrendData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              ยังไม่มีข้อมูลวันที่กำหนดส่ง
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={weeklyTrendData}
                margin={{ top: 8, right: 10, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridStroke}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: axisTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: yTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<GlassTooltip />} />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="งานทั้งหมด"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#6366f1", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="done"
                  name="เสร็จแล้ว"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#10b981", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
