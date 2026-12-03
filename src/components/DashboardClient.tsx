"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  ListTodo,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { StatusCategory } from "@/config/notion.config";
import type { DashboardData, ProjectItem, TaskItem } from "@/types/dashboard";

interface DashboardClientProps {
  appTitle: string;
  initialData: DashboardData;
  initialError: string | null;
}

function statusBadgeClass(category: StatusCategory): string {
  switch (category) {
    case "done":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "in_progress":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
}

function progressBarClass(progress: number): string {
  if (progress >= 100) return "bg-emerald-500";
  if (progress >= 60) return "bg-sky-500";
  if (progress >= 30) return "bg-amber-500";
  return "bg-slate-400";
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return datePart;
  return `${d}/${m}/${y}`;
}

function isOverdue(task: TaskItem): boolean {
  if (task.statusCategory === "done" || !task.dueDate) return false;
  const today = new Date().toISOString().slice(0, 10);
  return task.dueDate.slice(0, 10) < today;
}

export function DashboardClient({
  appTitle,
  initialData,
  initialError,
}: DashboardClientProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusCategory>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [pmFilter, setPmFilter] = useState<string>("all");
  const [taskScope, setTaskScope] = useState<"open" | "all">("open");

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of data.tasks) {
      if (t.department) set.add(t.department);
    }
    return Array.from(set).sort();
  }, [data.tasks]);

  const pmOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of data.projects) {
      for (const pm of p.pms) set.add(pm);
    }
    return Array.from(set).sort();
  }, [data.projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.projects.filter((project: ProjectItem) => {
      if (statusFilter !== "all" && project.statusCategory !== statusFilter) {
        return false;
      }
      if (pmFilter !== "all" && !project.pms.includes(pmFilter)) {
        return false;
      }
      if (q) {
        const haystack = [
          project.title,
          ...project.pms,
          ...project.workTypes,
          project.statusPrimary ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.projects, pmFilter, search, statusFilter]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks.filter((task: TaskItem) => {
      if (taskScope === "open" && task.statusCategory === "done") {
        return false;
      }
      if (statusFilter !== "all" && task.statusCategory !== statusFilter) {
        return false;
      }
      if (
        departmentFilter !== "all" &&
        task.department !== departmentFilter
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          task.title,
          task.status,
          task.department ?? "",
          ...task.projectTitles,
          ...task.assignees,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.tasks, departmentFilter, search, statusFilter, taskScope]);

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "all" ||
    departmentFilter !== "all" ||
    pmFilter !== "all";

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setDepartmentFilter("all");
    setPmFilter("all");
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard?refresh=1", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Refresh failed");
      }
      setData(json as DashboardData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถรีเฟรชข้อมูลได้"
      );
    } finally {
      setRefreshing(false);
    }
  }

  const fetchedTime = new Date(data.fetchedAt).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {appTitle}
            </h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                data.mode === "live"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-amber-50 text-amber-700 ring-amber-200"
              }`}
            >
              {data.mode === "live" ? "Live Notion" : "Demo Mode"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            อัปเดตล่าสุด {fetchedTime} (cache 60s)
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "กำลังโหลด..." : "รีเฟรชข้อมูล"}
        </button>
      </header>

      {/* Alerts / Warnings */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data.warnings?.map((warn, idx) => (
        <div
          key={idx}
          className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{warn}</span>
        </div>
      ))}

      {/* KPI Summary Cards */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wide">
              Projects ทั้งหมด
            </span>
            <FolderKanban className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.summary.totalProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            เสร็จแล้ว {data.summary.completedProjects} โปรเจกต์
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wide">
              กำลังดำเนินการ
            </span>
            <CheckCircle2 className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700">
            {data.summary.activeProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active projects</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wide">
              Tasks ค้างอยู่
            </span>
            <ListTodo className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.summary.openTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            จากทั้งหมด {data.summary.totalTasks} งาน
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wide">
              เกินกำหนด / สัปดาห์นี้
            </span>
            <CalendarClock className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600">
            {data.summary.overdueTasks}
            <span className="ml-1.5 text-base font-medium text-slate-500">
              / {data.summary.dueThisWeekTasks}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            เกินกำหนด / ครบกำหนดใน 7 วัน
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหา Project, Task, PM, ผู้รับผิดชอบ..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | StatusCategory)
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
        >
          <option value="all">ทุกสถานะ</option>
          <option value="in_progress">กำลังทำ (In progress)</option>
          <option value="todo">ยังไม่เริ่ม (To-do)</option>
          <option value="done">เสร็จแล้ว (Done)</option>
        </select>

        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
        >
          <option value="all">ทุกแผนก (Tasks)</option>
          {departmentOptions.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        <select
          value={pmFilter}
          onChange={(e) => setPmFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
        >
          <option value="all">ทุก PM</option>
          {pmOptions.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" />
            ล้างตัวกรอง
          </button>
        )}
      </section>

      {/* Projects Section */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Projects ({filteredProjects.length})
          </h2>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            ไม่พบ Project ที่ตรงกับตัวกรอง
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredProjects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {project.url ? (
                        <a
                          href={project.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-sky-700 hover:underline"
                        >
                          {project.title}
                          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                        </a>
                      ) : (
                        project.title
                      )}
                    </h3>
                    {project.statusPrimary && (
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(
                          project.statusCategory
                        )}`}
                      >
                        {project.statusPrimary}
                      </span>
                    )}
                  </div>

                  {/* Secondary status & PMs */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    {project.pms.map((pm) => (
                      <span
                        key={pm}
                        className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700"
                      >
                        PM: {pm}
                      </span>
                    ))}
                    {project.statusStrategy && (
                      <span className="rounded-md bg-slate-50 px-2 py-0.5 ring-1 ring-slate-200">
                        Strat: {project.statusStrategy}
                      </span>
                    )}
                    {project.statusComm && (
                      <span className="rounded-md bg-slate-50 px-2 py-0.5 ring-1 ring-slate-200">
                        Comm: {project.statusComm}
                      </span>
                    )}
                  </div>

                  {/* Work types */}
                  {project.workTypes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {project.workTypes.map((wt) => (
                        <span
                          key={wt}
                          className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700"
                        >
                          {wt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Progress & Dates */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">
                      ความคืบหน้า
                      {project.taskTotal > 0 &&
                        ` (${project.taskDone}/${project.taskTotal} tasks)`}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {project.progress}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${progressBarClass(
                        project.progress
                      )}`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>เริ่ม: {formatDate(project.startDate)}</span>
                    <span>จบ: {formatDate(project.endDate)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Tasks Section */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Tasks ({filteredTasks.length})
          </h2>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTaskScope("open")}
              className={`rounded-md px-3 py-1 font-medium transition ${
                taskScope === "open"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              งานค้าง
            </button>
            <button
              type="button"
              onClick={() => setTaskScope("all")}
              className={`rounded-md px-3 py-1 font-medium transition ${
                taskScope === "all"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ทั้งหมด
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            ไม่พบ Task ที่ตรงกับตัวกรอง
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3">แผนก</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">ผู้รับผิดชอบ</th>
                  <th className="px-4 py-3">กำหนดส่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => {
                  const overdue = isOverdue(task);
                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {task.url ? (
                          <a
                            href={task.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:text-sky-700 hover:underline"
                          >
                            {task.title}
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </a>
                        ) : (
                          task.title
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(
                            task.statusCategory
                          )}`}
                        >
                          {task.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {task.department ?? "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {task.projectTitles.length > 0
                          ? task.projectTitles.join(", ")
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {task.assignees.length > 0
                          ? task.assignees.join(", ")
                          : "-"}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-medium ${
                          overdue ? "text-rose-600" : "text-slate-600"
                        }`}
                      >
                        {formatDate(task.dueDate)}
                        {overdue && " (เกินกำหนด)"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
