"use client";

import { useMemo, useState } from "react";
import {
  BarChart2,
  ChevronDown,
  ChevronRight,
  Columns3,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  Table2,
} from "lucide-react";
import type { StatusCategory } from "@/config/notion.config";
import { diffDaysIso } from "@/lib/date";
import { getDict } from "@/lib/i18n";
import type { DensityMode, Locale } from "@/lib/settings";
import type {
  ProjectItem,
  TaskItem,
  TeamMemberWorkload,
} from "@/types/dashboard";

function statusDotColor(category: StatusCategory, accentColor: string): string {
  switch (category) {
    case "done":
      return "#22C55E";
    case "in_progress":
      return accentColor;
    default:
      return "#F59E0B";
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return datePart;
  return `${d}/${m}/${y}`;
}

function isOverdue(task: TaskItem, todayIso: string): boolean {
  if (task.statusCategory === "done" || !task.dueDate) return false;
  return task.dueDate.slice(0, 10) < todayIso;
}

function isDueThisWeek(task: TaskItem, todayIso: string): boolean {
  if (task.statusCategory === "done" || !task.dueDate) return false;
  const diff = diffDaysIso(task.dueDate, todayIso);
  return diff >= 0 && diff <= 7;
}

// ============================================================================
// 1. TASKS DETAIL VIEW
// ============================================================================
interface TasksDetailViewProps {
  tasksForOverview: TaskItem[];
  filteredTasks: TaskItem[];
  taskScope: "open" | "all";
  todayIso: string;
  locale: Locale;
  accentColor: string;
  density: DensityMode;
  onTaskScopeChange: (scope: "open" | "all") => void;
}

function processRank(task: TaskItem): number {
  if (task.statusCategory === "done") return 3;
  const s = task.status.trim().toLowerCase();
  if (s.includes("feedback") || s.includes("review")) return 2;
  if (task.statusCategory === "in_progress") return 1;
  return 0;
}

export function TasksDetailView({
  tasksForOverview,
  filteredTasks,
  taskScope,
  todayIso,
  locale,
  accentColor,
  density,
  onTaskScopeChange,
}: TasksDetailViewProps) {
  const dict = getDict(locale).detail;
  const [viewMode, setViewMode] = useState<
    "by_project" | "table" | "cards" | "board"
  >("by_project");
  const [expandedProjects, setExpandedProjects] = useState<
    Record<string, boolean>
  >({});
  const cardPad = density === "compact" ? "p-3.5" : "p-4";

  const stats = useMemo(() => {
    const total = tasksForOverview.length;
    const done = tasksForOverview.filter((t) => t.statusCategory === "done").length;
    const open = total - done;
    const overdue = tasksForOverview.filter((t) => isOverdue(t, todayIso)).length;
    const dueWeek = tasksForOverview.filter((t) =>
      isDueThisWeek(t, todayIso)
    ).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, open, overdue, dueWeek, pct };
  }, [tasksForOverview, todayIso]);

  const boardColumns: Array<{
    key: StatusCategory;
    label: string;
    items: TaskItem[];
  }> = useMemo(() => {
    return [
      {
        key: "todo",
        label: "To-do",
        items: filteredTasks.filter((t) => t.statusCategory === "todo"),
      },
      {
        key: "in_progress",
        label: "In Progress",
        items: filteredTasks.filter((t) => t.statusCategory === "in_progress"),
      },
      {
        key: "done",
        label: "Done",
        items: filteredTasks.filter((t) => t.statusCategory === "done"),
      },
    ];
  }, [filteredTasks]);

  const unassignedLabel =
    locale === "th" ? "ไม่ระบุโปรเจกต์" : "Unassigned Project";

  const projectGroups = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of filteredTasks) {
      const key = task.projectTitles[0]?.trim() || unassignedLabel;
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }

    return Array.from(map.entries())
      .map(([projectName, items]) => {
        const sorted = [...items].sort((a, b) => {
          const rankDiff = processRank(a) - processRank(b);
          if (rankDiff !== 0) return rankDiff;
          if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          if (a.dueDate) return -1;
          if (b.dueDate) return 1;
          return a.title.localeCompare(b.title);
        });
        const total = sorted.length;
        const done = sorted.filter((t) => t.statusCategory === "done").length;
        const open = total - done;
        const overdue = sorted.filter((t) => isOverdue(t, todayIso)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return { projectName, items: sorted, total, done, open, overdue, pct };
      })
      .sort((a, b) => {
        const aUnassigned = a.projectName === unassignedLabel ? 1 : 0;
        const bUnassigned = b.projectName === unassignedLabel ? 1 : 0;
        if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
        if (b.open !== a.open) return b.open - a.open;
        if (b.total !== a.total) return b.total - a.total;
        return a.projectName.localeCompare(b.projectName);
      });
  }, [filteredTasks, todayIso, unassignedLabel]);

  function toggleProjectExpand(projectName: string) {
    setExpandedProjects((prev) => ({
      ...prev,
      [projectName]: !prev[projectName],
    }));
  }

  const allExpanded =
    projectGroups.length > 0 &&
    projectGroups.every((g) => Boolean(expandedProjects[g.projectName]));

  function toggleAllProjects() {
    if (allExpanded) {
      setExpandedProjects({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of projectGroups) next[g.projectName] = true;
      setExpandedProjects(next);
    }
  }

  return (
    <section className="space-y-4">
      {/* Overview Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.totalTasks}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {stats.total}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.openTasks}
          </p>
          <p
            className="mt-1.5 text-2xl font-semibold tabular-nums"
            style={{ color: accentColor }}
          >
            {stats.open}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.doneTasks}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[#22C55E] tabular-nums">
              {stats.done}
            </span>
            <span className="text-xs text-slate-400 dark:text-[#5E626B]">
              ({stats.pct}%)
            </span>
          </div>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.overdueTasks}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[#EF4444] tabular-nums">
              {stats.overdue}
            </span>
            <span className="text-xs text-slate-400 dark:text-[#5E626B]">
              / {stats.dueWeek}
            </span>
          </div>
        </div>
      </div>

      {/* Toolbar: Count + Scope + Multi-View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            Tasks
          </span>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#1A1C21] dark:text-[#8E929B]">
            {filteredTasks.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
            <button
              type="button"
              onClick={() => onTaskScopeChange("open")}
              className={`rounded-full px-3 py-1 font-medium transition ${
                taskScope === "open"
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
              }`}
            >
              {dict.openTasks}
            </button>
            <button
              type="button"
              onClick={() => onTaskScopeChange("all")}
              className={`rounded-full px-3 py-1 font-medium transition ${
                taskScope === "all"
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
              }`}
            >
              {dict.allTasks}
            </button>
          </div>

          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
            {(
              [
                { id: "by_project", label: dict.viewByProject, icon: FolderKanban },
                { id: "table", label: dict.viewTable, icon: Table2 },
                { id: "cards", label: dict.viewCards, icon: LayoutGrid },
                { id: "board", label: dict.viewBoard, icon: Columns3 },
              ] as const
            ).map((vm) => {
              const Icon = vm.icon;
              const active = viewMode === vm.id;
              return (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => setViewMode(vm.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{vm.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-[24px] bento-card p-10 text-center text-sm text-slate-400 dark:text-[#5E626B]">
          {dict.noTasks}
        </div>
      ) : viewMode === "by_project" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>
              {projectGroups.length} {locale === "th" ? "โปรเจกต์" : "projects"}
            </span>
            <button
              type="button"
              onClick={toggleAllProjects}
              className="rounded-full bento-subcard px-3 py-1 font-medium text-slate-600 transition hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
            >
              {allExpanded
                ? locale === "th"
                  ? "พับทั้งหมด"
                  : "Collapse all"
                : locale === "th"
                ? "กางทั้งหมด"
                : "Expand all"}
            </button>
          </div>

          {projectGroups.map((group) => {
            const isExpanded = Boolean(expandedProjects[group.projectName]);
            return (
              <div
                key={group.projectName}
                className="overflow-hidden rounded-[24px] bento-card"
              >
                <button
                  type="button"
                  onClick={() => toggleProjectExpand(group.projectName)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50/70 dark:hover:bg-[#1A1C21]/50"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#5E626B]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#5E626B]" />
                    )}
                    <FolderKanban
                      className="h-4 w-4 shrink-0"
                      style={{ color: accentColor }}
                    />
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      {group.projectName}
                    </span>
                    <span className="rounded-full bento-subcard px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums dark:text-[#8E929B]">
                      {group.total} {locale === "th" ? "งาน" : "tasks"}
                    </span>
                    {group.overdue > 0 && (
                      <span className="rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#EF4444] tabular-nums">
                        {group.overdue} {locale === "th" ? "เกินกำหนด" : "overdue"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-[#8E929B]">
                      {group.done}/{group.total} ({group.pct}%)
                    </span>
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-hatch">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${group.pct}%`,
                          backgroundColor:
                            group.pct >= 100 ? "#22C55E" : accentColor,
                        }}
                      />
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="divide-y divide-slate-900/[0.05] border-t border-slate-900/[0.06] dark:divide-white/[0.05] dark:border-white/[0.06]">
                    {group.items.map((task, idx) => {
                      const overdue = isOverdue(task, todayIso);
                      return (
                        <div
                          key={task.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs transition-colors hover:bg-slate-50/70 dark:hover:bg-[#1A1C21]/40"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bento-subcard text-[11px] font-semibold text-slate-500 tabular-nums dark:text-[#8E929B]">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                                {task.url ? (
                                  <a
                                    href={task.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 hover:underline"
                                  >
                                    <span className="truncate">{task.title}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400 dark:text-[#5E626B]" />
                                  </a>
                                ) : (
                                  <span className="truncate">{task.title}</span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#8E929B]">
                                {[
                                  task.department,
                                  task.assignees.length > 0
                                    ? task.assignees.join(", ")
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "-"}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{
                                  backgroundColor: statusDotColor(
                                    task.statusCategory,
                                    accentColor
                                  ),
                                }}
                              />
                              {task.status}
                            </span>
                            {overdue ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#EF4444] tabular-nums">
                                {formatDate(task.dueDate)}
                              </span>
                            ) : (
                              <span className="w-20 text-right text-[11px] text-slate-500 tabular-nums dark:text-[#8E929B]">
                                {formatDate(task.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-[24px] bento-card">
          <table className="min-w-full divide-y divide-slate-900/[0.06] text-left text-sm dark:divide-white/[0.06]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-[#1A1C21]/70 dark:text-[#5E626B]">
              <tr>
                <th className="px-5 py-3.5">{dict.colTask}</th>
                <th className="px-4 py-3.5">{dict.colStatus}</th>
                <th className="px-4 py-3.5">{dict.colDept}</th>
                <th className="px-4 py-3.5">{dict.colProject}</th>
                <th className="px-4 py-3.5">{dict.colAssignee}</th>
                <th className="px-5 py-3.5 text-right">{dict.colDue}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.05]">
              {filteredTasks.map((task) => {
                const overdue = isOverdue(task, todayIso);
                return (
                  <tr
                    key={task.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-[#1A1C21]/60"
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {task.url ? (
                        <a
                          href={task.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 transition hover:opacity-80"
                        >
                          {task.title}
                          <ExternalLink className="h-3 w-3 text-slate-400 dark:text-[#5E626B]" />
                        </a>
                      ) : (
                        task.title
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: statusDotColor(
                              task.statusCategory,
                              accentColor
                            ),
                          }}
                        />
                        {task.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-[#8E929B]">
                      {task.department ?? "-"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-[#8E929B]">
                      {task.projectTitles.length > 0
                        ? task.projectTitles.join(", ")
                        : "-"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-[#8E929B]">
                      {task.assignees.length > 0
                        ? task.assignees.join(", ")
                        : "-"}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-medium tabular-nums">
                      {overdue ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-[#EF4444]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                          {formatDate(task.dueDate)}
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-[#8E929B]">
                          {formatDate(task.dueDate)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredTasks.map((task) => {
            const overdue = isOverdue(task, todayIso);
            return (
              <div
                key={task.id}
                className="flex flex-col justify-between rounded-[20px] bento-card bento-card-hover p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: statusDotColor(
                            task.statusCategory,
                            accentColor
                          ),
                        }}
                      />
                      {task.status}
                    </span>
                    {task.department && (
                      <span className="rounded-full bento-subcard px-2 py-0.5 text-[10px] text-slate-500 dark:text-[#8E929B]">
                        {task.department}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2.5 text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {task.url ? (
                      <a
                        href={task.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 hover:underline"
                      >
                        {task.title}
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </a>
                    ) : (
                      task.title
                    )}
                  </h4>
                  {task.projectTitles.length > 0 && (
                    <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-[#8E929B]">
                      {task.projectTitles.join(", ")}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-900/[0.06] pt-2.5 text-[11px] dark:border-white/[0.06]">
                  <span className="truncate text-slate-500 dark:text-[#8E929B]">
                    {task.assignees.join(", ") || "-"}
                  </span>
                  <span
                    className={`shrink-0 tabular-nums font-medium ${
                      overdue
                        ? "text-[#EF4444]"
                        : "text-slate-400 dark:text-[#5E626B]"
                    }`}
                  >
                    {formatDate(task.dueDate)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {boardColumns.map((col) => (
            <div
              key={col.key}
              className="flex flex-col rounded-[24px] bento-card p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: statusDotColor(col.key, accentColor),
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {col.label}
                  </span>
                </div>
                <span className="rounded-full bento-subcard px-2 py-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                  {col.items.length}
                </span>
              </div>
              <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                {col.items.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-[16px] bento-subcard p-3 text-xs"
                  >
                    <p className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {task.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500 dark:text-[#8E929B]">
                      <span className="truncate">
                        {task.assignees[0] ?? task.department ?? "-"}
                      </span>
                      <span className="tabular-nums">
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ============================================================================
// 2. PROJECTS DETAIL VIEW
// ============================================================================
interface ProjectsDetailViewProps {
  projects: ProjectItem[];
  locale: Locale;
  accentColor: string;
  density: DensityMode;
}

export function ProjectsDetailView({
  projects,
  locale,
  accentColor,
  density,
}: ProjectsDetailViewProps) {
  const dict = getDict(locale).detail;
  const [viewMode, setViewMode] = useState<"grid" | "table" | "board">("grid");
  const cardPad = density === "compact" ? "p-3.5" : "p-4";

  const stats = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.statusCategory === "in_progress").length;
    const done = projects.filter((p) => p.statusCategory === "done").length;
    const avg =
      total > 0
        ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / total)
        : 0;
    return { total, active, done, avg };
  }, [projects]);

  const boardColumns: Array<{
    key: StatusCategory;
    label: string;
    items: ProjectItem[];
  }> = useMemo(
    () => [
      {
        key: "todo",
        label: "To-do",
        items: projects.filter((p) => p.statusCategory === "todo"),
      },
      {
        key: "in_progress",
        label: "In Progress",
        items: projects.filter((p) => p.statusCategory === "in_progress"),
      },
      {
        key: "done",
        label: "Done",
        items: projects.filter((p) => p.statusCategory === "done"),
      },
    ],
    [projects]
  );

  return (
    <section className="space-y-4">
      {/* Overview Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.totalProjects}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {stats.total}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.activeProjects}
          </p>
          <p
            className="mt-1.5 text-2xl font-semibold tabular-nums"
            style={{ color: accentColor }}
          >
            {stats.active}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.completedProjects}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#22C55E] tabular-nums">
            {stats.done}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.avgProgress}
          </p>
          <div className="mt-1.5 flex items-center gap-3">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
              {stats.avg}%
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-hatch">
              <div
                className="h-full rounded-full"
                style={{ width: `${stats.avg}%`, backgroundColor: accentColor }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            Projects
          </span>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#1A1C21] dark:text-[#8E929B]">
            {projects.length}
          </span>
        </div>

        <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
          {(
            [
              { id: "grid", label: dict.viewGrid, icon: LayoutGrid },
              { id: "table", label: dict.viewTable, icon: Table2 },
              { id: "board", label: dict.viewBoard, icon: Columns3 },
            ] as const
          ).map((vm) => {
            const Icon = vm.icon;
            const active = viewMode === vm.id;
            return (
              <button
                key={vm.id}
                type="button"
                onClick={() => setViewMode(vm.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                  active
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{vm.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-[24px] bento-card p-10 text-center text-sm text-slate-400 dark:text-[#5E626B]">
          {dict.noProjects}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <article
              key={project.id}
              className="flex flex-col justify-between rounded-[24px] bento-card bento-card-hover p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {project.url ? (
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 hover:underline"
                      >
                        {project.title}
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400 dark:text-[#5E626B]" />
                      </a>
                    ) : (
                      project.title
                    )}
                  </h3>
                  {project.statusPrimary && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: statusDotColor(
                            project.statusCategory,
                            accentColor
                          ),
                        }}
                      />
                      {project.statusPrimary}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                  {project.pms.map((pm) => (
                    <span
                      key={pm}
                      className="rounded-full bento-subcard px-2.5 py-0.5 font-medium text-slate-700 dark:text-[#F5F6F8]"
                    >
                      PM: {pm}
                    </span>
                  ))}
                  {project.workTypes.map((wt) => (
                    <span
                      key={wt}
                      className="rounded-full px-2.5 py-0.5 font-medium"
                      style={{
                        backgroundColor: `${accentColor}20`,
                        color: accentColor,
                      }}
                    >
                      {wt}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/[0.06]">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-[#8E929B]">
                    {dict.colProgress}
                    {project.taskTotal > 0 &&
                      ` (${project.taskDone}/${project.taskTotal})`}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                    {project.progress}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-hatch">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${project.progress}%`,
                      backgroundColor:
                        project.progress >= 100 ? "#22C55E" : accentColor,
                    }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums dark:text-[#5E626B]">
                  <span>{formatDate(project.startDate)}</span>
                  <span>{formatDate(project.endDate)}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-[24px] bento-card">
          <table className="min-w-full divide-y divide-slate-900/[0.06] text-left text-sm dark:divide-white/[0.06]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-[#1A1C21]/70 dark:text-[#5E626B]">
              <tr>
                <th className="px-5 py-3.5">{dict.colProject}</th>
                <th className="px-4 py-3.5">{dict.colStatus}</th>
                <th className="px-4 py-3.5">{dict.colPm}</th>
                <th className="px-4 py-3.5">{dict.colProgress}</th>
                <th className="px-5 py-3.5 text-right">{dict.colDates}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.05]">
              {projects.map((project) => (
                <tr
                  key={project.id}
                  className="transition-colors hover:bg-slate-50 dark:hover:bg-[#1A1C21]/60"
                >
                  <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {project.title}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#1A1C21] dark:text-[#F5F6F8]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: statusDotColor(
                            project.statusCategory,
                            accentColor
                          ),
                        }}
                      />
                      {project.statusPrimary ?? "-"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-[#8E929B]">
                    {project.pms.join(", ") || "-"}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-hatch">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${project.progress}%`,
                            backgroundColor:
                              project.progress >= 100 ? "#22C55E" : accentColor,
                          }}
                        />
                      </div>
                      <span className="text-xs font-medium tabular-nums text-slate-700 dark:text-[#F5F6F8]">
                        {project.progress}%
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs text-slate-500 tabular-nums dark:text-[#8E929B]">
                    {formatDate(project.startDate)} – {formatDate(project.endDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {boardColumns.map((col) => (
            <div
              key={col.key}
              className="flex flex-col rounded-[24px] bento-card p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: statusDotColor(col.key, accentColor),
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {col.label}
                  </span>
                </div>
                <span className="rounded-full bento-subcard px-2 py-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                  {col.items.length}
                </span>
              </div>
              <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                {col.items.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-[16px] bento-subcard p-3 text-xs"
                  >
                    <p className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {proj.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500 dark:text-[#8E929B]">
                      <span>{proj.pms[0] ?? "-"}</span>
                      <span className="font-semibold tabular-nums">
                        {proj.progress}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ============================================================================
// 3. TEAM DETAIL VIEW
// ============================================================================
interface TeamDetailViewProps {
  team: TeamMemberWorkload[];
  search: string;
  locale: Locale;
  accentColor: string;
  density: DensityMode;
  onSelectMember: (name: string) => void;
}

export function TeamDetailView({
  team,
  search,
  locale,
  accentColor,
  density,
  onSelectMember,
}: TeamDetailViewProps) {
  const dict = getDict(locale).detail;
  const [viewMode, setViewMode] = useState<"grid" | "bars" | "table">("grid");
  const cardPad = density === "compact" ? "p-3.5" : "p-4";

  const stats = useMemo(() => {
    const count = team.length;
    const totalOpen = team.reduce((s, m) => s + m.openTasks, 0);
    const avgOpen = count > 0 ? (totalOpen / count).toFixed(1) : "0";
    const top = [...team].sort((a, b) => b.openTasks - a.openTasks)[0];
    const maxTotal = Math.max(1, ...team.map((m) => m.totalTasks));
    return { count, totalOpen, avgOpen, top, maxTotal };
  }, [team]);

  return (
    <section className="space-y-4">
      {/* Overview Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.totalMembers}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {stats.count}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.totalOpenWorkload}
          </p>
          <p
            className="mt-1.5 text-2xl font-semibold tabular-nums"
            style={{ color: accentColor }}
          >
            {stats.totalOpen}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.avgPerMember}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {stats.avgOpen}
          </p>
        </div>
        <div className={`rounded-[20px] bento-card ${cardPad}`}>
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            {dict.topWorkload}
          </p>
          <p className="mt-1.5 truncate text-base font-semibold text-slate-900 dark:text-white">
            {stats.top
              ? `${stats.top.name.split(" - ")[0]} (${stats.top.openTasks})`
              : "-"}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs text-slate-500 dark:text-[#8E929B]">
          {dict.clickMemberHint}
        </span>

        <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
          {(
            [
              { id: "grid", label: dict.viewGrid, icon: LayoutGrid },
              { id: "bars", label: dict.viewBars, icon: BarChart2 },
              { id: "table", label: dict.viewTable, icon: Table2 },
            ] as const
          ).map((vm) => {
            const Icon = vm.icon;
            const active = viewMode === vm.id;
            return (
              <button
                key={vm.id}
                type="button"
                onClick={() => setViewMode(vm.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                  active
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{vm.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {team.map((member) => {
            const shortName = member.name.split(" - ")[0].trim();
            const isSelected =
              search.trim().toLowerCase() === shortName.toLowerCase();
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectMember(isSelected ? "" : shortName)}
                style={
                  isSelected
                    ? { outline: `2px solid ${accentColor}` }
                    : undefined
                }
                className="flex flex-col justify-between rounded-[20px] bento-card bento-card-hover p-4 text-left"
              >
                <div>
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {shortName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#8E929B]">
                    {member.departments.join(", ") || "Team"}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] tabular-nums">
                  <span
                    className="rounded-full px-2 py-0.5 font-medium"
                    style={{
                      backgroundColor: `${accentColor}20`,
                      color: accentColor,
                    }}
                  >
                    {dict.colOpen} {member.openTasks}
                  </span>
                  <span className="text-slate-400 dark:text-[#5E626B]">
                    {dict.colTotal} {member.totalTasks}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : viewMode === "bars" ? (
        <div className="space-y-3 rounded-[24px] bento-card p-5">
          {[...team]
            .sort((a, b) => b.openTasks - a.openTasks)
            .map((member) => {
              const shortName = member.name.split(" - ")[0].trim();
              const openW = Math.round(
                (member.openTasks / stats.maxTotal) * 100
              );
              const doneW = Math.round(
                (member.doneTasks / stats.maxTotal) * 100
              );
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSelectMember(shortName)}
                  className="block w-full rounded-[14px] bento-subcard p-3 text-left transition hover:border-slate-900/20 dark:hover:border-white/15"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {shortName}{" "}
                      <span className="text-[11px] font-normal text-slate-400 dark:text-[#5E626B]">
                        · {member.departments.join(", ") || "Team"}
                      </span>
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-[#8E929B]">
                      {member.openTasks} {dict.colOpen} / {member.doneTasks}{" "}
                      {dict.colDone}
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-hatch">
                    <div
                      className="h-full"
                      style={{
                        width: `${openW}%`,
                        backgroundColor: accentColor,
                      }}
                    />
                    <div
                      className="h-full bg-[#22C55E]"
                      style={{ width: `${doneW}%` }}
                    />
                  </div>
                </button>
              );
            })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[24px] bento-card">
          <table className="min-w-full divide-y divide-slate-900/[0.06] text-left text-sm dark:divide-white/[0.06]">
            <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-[#1A1C21]/70 dark:text-[#5E626B]">
              <tr>
                <th className="px-5 py-3.5">{dict.colMember}</th>
                <th className="px-4 py-3.5">{dict.colDept}</th>
                <th className="px-4 py-3.5 text-right">{dict.colOpen}</th>
                <th className="px-4 py-3.5 text-right">{dict.colDone}</th>
                <th className="px-4 py-3.5 text-right">{dict.colTotal}</th>
                <th className="px-5 py-3.5 text-right">{dict.colRate}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.05]">
              {team.map((member) => {
                const shortName = member.name.split(" - ")[0].trim();
                const rate =
                  member.totalTasks > 0
                    ? Math.round((member.doneTasks / member.totalTasks) * 100)
                    : 0;
                return (
                  <tr
                    key={member.id}
                    onClick={() => onSelectMember(shortName)}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-[#1A1C21]/60"
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {shortName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-[#8E929B]">
                      {member.departments.join(", ") || "-"}
                    </td>
                    <td
                      className="px-4 py-3.5 text-right font-semibold tabular-nums"
                      style={{ color: accentColor }}
                    >
                      {member.openTasks}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#22C55E]">
                      {member.doneTasks}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-600 dark:text-[#8E929B]">
                      {member.totalTasks}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-medium tabular-nums text-slate-700 dark:text-[#F5F6F8]">
                      {rate}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
