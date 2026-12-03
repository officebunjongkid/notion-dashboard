"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  ListTodo,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Users,
  X,
} from "lucide-react";
import { AnalyticsSection } from "@/components/AnalyticsSection";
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
      return "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/25";
    case "in_progress":
      return "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300 dark:ring-sky-400/25";
    default:
      return "bg-slate-500/12 text-slate-700 ring-slate-500/25 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15";
  }
}

function statusDotClass(category: StatusCategory): string {
  switch (category) {
    case "done":
      return "bg-emerald-500";
    case "in_progress":
      return "bg-sky-500";
    default:
      return "bg-slate-400";
  }
}

function progressBarClass(progress: number): string {
  if (progress >= 100) {
    return "bg-gradient-to-r from-emerald-400 to-teal-500";
  }
  if (progress >= 60) {
    return "bg-gradient-to-r from-sky-400 to-indigo-500";
  }
  if (progress >= 30) {
    return "bg-gradient-to-r from-amber-400 to-orange-400";
  }
  return "bg-gradient-to-r from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-500";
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

  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusCategory>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [pmFilter, setPmFilter] = useState<string>("all");
  const [taskScope, setTaskScope] = useState<"open" | "all">("open");

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const initialTheme: "light" | "dark" =
      saved === "dark" || (!saved && prefersDark) ? "dark" : "light";
    setTheme(initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  }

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

  const tasksForCharts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks.filter((task: TaskItem) => {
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
  }, [data.tasks, departmentFilter, search, statusFilter]);

  const filteredTasks = useMemo(() => {
    return tasksForCharts.filter((task: TaskItem) => {
      if (taskScope === "open" && task.statusCategory === "done") {
        return false;
      }
      return true;
    });
  }, [taskScope, tasksForCharts]);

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

  const modeBadgeLabel =
    data.mode === "live"
      ? "Live Notion"
      : data.mode === "snapshot"
      ? "Notion Sync"
      : "Demo Mode";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Floating Sticky macOS 27 Glass Toolbar */}
      <header className="sticky top-4 z-20 mb-6 flex flex-col gap-3 rounded-[24px] glass-toolbar px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {/* Refined macOS traffic-light dots */}
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/85 ring-1 ring-rose-500/25" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/85 ring-1 ring-amber-500/25" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/85 ring-1 ring-emerald-500/25" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-slate-900 dark:text-white sm:text-2xl">
              {appTitle}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset backdrop-blur-md ${
                data.mode === "demo"
                  ? "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300"
                  : "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  data.mode === "demo"
                    ? "bg-amber-500"
                    : "animate-pulse bg-emerald-500"
                }`}
              />
              {modeBadgeLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
          <p className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            อัปเดตล่าสุด {fetchedTime} (cache 60s)
          </p>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "เปิด Dark Mode" : "เปิด Light Mode"}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-900/[0.08] backdrop-blur-md transition hover:bg-white dark:bg-white/10 dark:text-slate-200 dark:ring-white/15 dark:hover:bg-white/20"
          >
            {theme === "light" ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                Dark
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                Light
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900/90 px-4 py-1.5 text-xs font-medium text-white shadow-sm backdrop-blur-md transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/90 dark:text-slate-900 dark:hover:bg-white sm:text-sm"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "กำลังโหลด..." : "รีเฟรชข้อมูล"}
          </button>
        </div>
      </header>

      {/* Frosted Alerts / Warnings */}
      {error && (
        <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-rose-200/70 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-800 backdrop-blur-md dark:border-rose-400/25 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {data.warnings?.map((warn, idx) => (
        <div
          key={idx}
          className="mb-5 flex items-center gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-900 backdrop-blur-md dark:border-amber-400/25 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{warn}</span>
        </div>
      ))}

      {/* 4 KPI Summary Cards */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[24px] glass-card glass-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Projects ทั้งหมด
            </span>
            <span className="rounded-2xl bg-slate-900/[0.05] p-2 text-slate-600 dark:bg-white/10 dark:text-slate-300">
              <FolderKanban className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-900 tabular-nums dark:text-white">
            {data.summary.totalProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            เสร็จแล้ว {data.summary.completedProjects} โปรเจกต์
          </p>
        </div>

        <div className="rounded-[24px] glass-card glass-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              กำลังดำเนินการ
            </span>
            <span className="rounded-2xl bg-sky-500/10 p-2 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-sky-700 tabular-nums dark:text-sky-300">
            {data.summary.activeProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active projects
          </p>
        </div>

        <div className="rounded-[24px] glass-card glass-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Tasks ค้างอยู่
            </span>
            <span className="rounded-2xl bg-indigo-500/10 p-2 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300">
              <ListTodo className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-900 tabular-nums dark:text-white">
            {data.summary.openTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            จากทั้งหมด {data.summary.totalTasks} งาน
          </p>
        </div>

        <div className="rounded-[24px] glass-card glass-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              เกินกำหนด / สัปดาห์นี้
            </span>
            <span className="rounded-2xl bg-rose-500/10 p-2 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-rose-600 tabular-nums dark:text-rose-400">
            {data.summary.overdueTasks}
            <span className="ml-1.5 text-lg font-medium text-slate-400 dark:text-slate-500">
              / {data.summary.dueThisWeekTasks}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            เกินกำหนด / ครบกำหนดใน 7 วัน
          </p>
        </div>
      </section>

      {/* Floating Pill Filter Toolbar */}
      <section className="mb-7 flex flex-wrap items-center gap-2.5 rounded-[22px] glass-card p-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหา Project, Task, PM, ผู้รับผิดชอบ..."
            className="w-full rounded-full glass-input py-1.5 pr-4 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | StatusCategory)
          }
          className="rounded-full glass-input px-3.5 py-1.5 text-sm text-slate-700 focus:outline-none dark:text-slate-200 dark:[&>option]:bg-slate-900"
        >
          <option value="all">ทุกสถานะ</option>
          <option value="in_progress">กำลังทำ (In progress)</option>
          <option value="todo">ยังไม่เริ่ม (To-do)</option>
          <option value="done">เสร็จแล้ว (Done)</option>
        </select>

        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="rounded-full glass-input px-3.5 py-1.5 text-sm text-slate-700 focus:outline-none dark:text-slate-200 dark:[&>option]:bg-slate-900"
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
          className="rounded-full glass-input px-3.5 py-1.5 text-sm text-slate-700 focus:outline-none dark:text-slate-200 dark:[&>option]:bg-slate-900"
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
            className="inline-flex items-center gap-1 rounded-full bg-slate-900/[0.06] px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
            ล้างตัวกรอง
          </button>
        )}
      </section>

      {/* Analytics Overview (Donut, Bar, Line Charts) */}
      <AnalyticsSection
        projects={filteredProjects}
        tasks={tasksForCharts}
        activeStatus={statusFilter}
        activeDepartment={departmentFilter}
        isDark={theme === "dark"}
        onSelectStatus={setStatusFilter}
        onSelectDepartment={setDepartmentFilter}
      />

      {/* Team Workload Section */}
      {data.team.length > 0 && (
        <section className="mb-8">
          <div className="mb-3.5 flex items-center justify-between px-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              ทีม & Workload
              <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-900/[0.06] dark:bg-white/10 dark:text-slate-300 dark:ring-white/10">
                {data.team.length}
              </span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              คลิกชื่อเพื่อกรองงาน
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {data.team.map((member) => {
              const shortName = member.name.split(" - ")[0].trim();
              const isSelected =
                search.trim().toLowerCase() === shortName.toLowerCase();
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSearch(isSelected ? "" : shortName)}
                  className={`flex flex-col justify-between rounded-[20px] glass-card glass-card-hover p-3.5 text-left ${
                    isSelected
                      ? "ring-2 ring-sky-500/70 dark:ring-sky-400/70"
                      : ""
                  }`}
                >
                  <div>
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {shortName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {member.departments.join(", ") || "Team"}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                    <span className="rounded-full bg-sky-500/12 px-2 py-0.5 font-medium text-sky-700 dark:text-sky-300">
                      ค้าง {member.openTasks}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">
                      รวม {member.totalTasks}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Projects Section */}
      <section className="mb-8">
        <div className="mb-3.5 flex items-center justify-between px-1">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
            Projects
            <span className="ml-2 rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-900/[0.06] dark:bg-white/10 dark:text-slate-300 dark:ring-white/10">
              {filteredProjects.length}
            </span>
          </h2>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-[26px] glass-card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            ไม่พบ Project ที่ตรงกับตัวกรอง
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredProjects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-[26px] glass-card glass-card-hover p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                      {project.url ? (
                        <a
                          href={project.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 transition hover:text-sky-700 dark:hover:text-sky-300"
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
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(
                          project.statusCategory
                        )}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                            project.statusCategory
                          )}`}
                        />
                        {project.statusPrimary}
                      </span>
                    )}
                  </div>

                  {/* Secondary status & PMs */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {project.pms.map((pm) => (
                      <span
                        key={pm}
                        className="rounded-full bg-slate-900/[0.05] px-2.5 py-0.5 font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200"
                      >
                        PM: {pm}
                      </span>
                    ))}
                    {project.statusStrategy && (
                      <span className="rounded-full bg-white/70 px-2.5 py-0.5 ring-1 ring-slate-900/[0.06] dark:bg-white/[0.07] dark:ring-white/10">
                        Strat: {project.statusStrategy}
                      </span>
                    )}
                    {project.statusComm && (
                      <span className="rounded-full bg-white/70 px-2.5 py-0.5 ring-1 ring-slate-900/[0.06] dark:bg-white/[0.07] dark:ring-white/10">
                        Comm: {project.statusComm}
                      </span>
                    )}
                  </div>

                  {/* Work types */}
                  {project.workTypes.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {project.workTypes.map((wt) => (
                        <span
                          key={wt}
                          className="rounded-full bg-indigo-500/[0.08] px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-500/15 dark:bg-indigo-400/15 dark:text-indigo-300 dark:ring-indigo-400/20"
                        >
                          {wt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Progress & Dates */}
                <div className="mt-5 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/10">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      ความคืบหน้า
                      {project.taskTotal > 0 &&
                        ` (${project.taskDone}/${project.taskTotal} tasks)`}
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                      {project.progress}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.06] dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${progressBarClass(
                        project.progress
                      )}`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-400 tabular-nums dark:text-slate-500">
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
        <div className="mb-3.5 flex items-center justify-between px-1">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
            Tasks
            <span className="ml-2 rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-900/[0.06] dark:bg-white/10 dark:text-slate-300 dark:ring-white/10">
              {filteredTasks.length}
            </span>
          </h2>

          {/* macOS Segmented Control */}
          <div className="inline-flex rounded-full bg-slate-900/[0.06] p-1 text-xs backdrop-blur-md dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setTaskScope("open")}
              className={`rounded-full px-3.5 py-1 font-medium transition ${
                taskScope === "open"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-white/20 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              งานค้าง
            </button>
            <button
              type="button"
              onClick={() => setTaskScope("all")}
              className={`rounded-full px-3.5 py-1 font-medium transition ${
                taskScope === "all"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-white/20 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              ทั้งหมด
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="rounded-[26px] glass-card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            ไม่พบ Task ที่ตรงกับตัวกรอง
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[26px] glass-card">
            <table className="min-w-full divide-y divide-slate-900/[0.06] text-left text-sm dark:divide-white/10">
              <thead className="bg-white/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-4 py-3.5">สถานะ</th>
                  <th className="px-4 py-3.5">แผนก</th>
                  <th className="px-4 py-3.5">Project</th>
                  <th className="px-4 py-3.5">ผู้รับผิดชอบ</th>
                  <th className="px-5 py-3.5">กำหนดส่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/10">
                {filteredTasks.map((task) => {
                  const overdue = isOverdue(task);
                  return (
                    <tr
                      key={task.id}
                      className="transition-colors hover:bg-white/60 dark:hover:bg-white/[0.05]"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                        {task.url ? (
                          <a
                            href={task.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 transition hover:text-sky-700 dark:hover:text-sky-300"
                          >
                            {task.title}
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </a>
                        ) : (
                          task.title
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(
                            task.statusCategory
                          )}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                              task.statusCategory
                            )}`}
                          />
                          {task.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {task.department ?? "-"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {task.projectTitles.length > 0
                          ? task.projectTitles.join(", ")
                          : "-"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {task.assignees.length > 0
                          ? task.assignees.join(", ")
                          : "-"}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium tabular-nums">
                        {overdue ? (
                          <span className="inline-flex items-center rounded-full bg-rose-500/12 px-2.5 py-0.5 text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300">
                            {formatDate(task.dueDate)} · เกินกำหนด
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">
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
        )}
      </section>
    </div>
  );
}
