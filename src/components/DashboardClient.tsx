"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  ExternalLink,
  FolderKanban,
  Home,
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

type NavTab = "overview" | "tasks" | "projects" | "team";

function statusDotClass(category: StatusCategory): string {
  switch (category) {
    case "done":
      return "bg-[#22C55E]";
    case "in_progress":
      return "bg-[#4B8BF5]";
    default:
      return "bg-[#F59E0B]";
  }
}

function progressBarClass(progress: number): string {
  if (progress >= 100) {
    return "bg-gradient-to-r from-[#22C55E] to-emerald-400";
  }
  if (progress >= 60) {
    return "bg-gradient-to-r from-[#78B2FF] to-[#4B8BF5]";
  }
  if (progress >= 30) {
    return "bg-gradient-to-r from-amber-400 to-orange-400";
  }
  return "bg-slate-400 dark:bg-[#3B3F4A]";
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

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "team", label: "Team & Workload", icon: Users },
];

export function DashboardClient({
  appTitle,
  initialData,
  initialError,
}: DashboardClientProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);

  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusCategory>(
    "all"
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [pmFilter, setPmFilter] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [taskScope, setTaskScope] = useState<"open" | "all">("open");

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const initialTheme: "light" | "dark" =
      saved === "light" ? "light" : "dark";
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
      if (selectedDate && task.dueDate?.slice(0, 10) !== selectedDate) {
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
  }, [data.tasks, departmentFilter, search, selectedDate, statusFilter]);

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
    pmFilter !== "all" ||
    selectedDate !== null;

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setDepartmentFilter("all");
    setPmFilter("all");
    setSelectedDate(null);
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
  });

  const modeBadgeLabel =
    data.mode === "live"
      ? "Live Notion"
      : data.mode === "snapshot"
      ? "Notion Sync"
      : "Demo Mode";

  const activeNavTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? "Overview";

  return (
    <div className="mx-auto flex min-h-screen max-w-[1600px] gap-4 p-3 sm:p-5">
      {/* Left Icon-Only Sidebar Rail */}
      <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[68px] shrink-0 flex-col items-center justify-between rounded-[24px] bento-card py-5 md:flex">
        {/* Top Brand Mark */}
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-[#1E2026] dark:text-white"
          title={appTitle}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M5 6.5L11.2 12 5 17.5V6.5ZM19 6.5L12.8 12 19 17.5V6.5Z" />
          </svg>
        </div>

        {/* Navigation Icons */}
        <nav className="flex flex-col items-center gap-2.5" aria-label="Main">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                  isActive
                    ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:text-[#5E626B] dark:hover:bg-[#1A1C21] dark:hover:text-[#F5F6F8]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </nav>

        {/* Bottom Pinned Controls */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "light" ? "เปิด Dark Mode" : "เปิด Light Mode"}
            aria-label={theme === "light" ? "เปิด Dark Mode" : "เปิด Light Mode"}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:text-[#5E626B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="รีเฟรชข้อมูล"
            aria-label="รีเฟรชข้อมูล"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-[#5E626B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="min-w-0 flex-1">
        {/* Top Header Bar */}
        <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-medium tracking-[-0.02em] text-slate-900 dark:text-[#F5F6F8] sm:text-2xl">
              {activeNavTitle}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                data.mode === "demo"
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-[#22C55E]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  data.mode === "demo"
                    ? "bg-amber-500"
                    : "animate-pulse bg-[#22C55E]"
                }`}
              />
              {modeBadgeLabel}
            </span>
            <span className="text-xs text-slate-400 tabular-nums dark:text-[#5E626B]">
              อัปเดต {fetchedTime}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Pill */}
            <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-full rounded-full bento-input py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="ล้างคำค้นหา"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#8E929B] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Workspace Profile Pill (click to refresh) */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="hidden items-center gap-2.5 rounded-full bento-card px-3 py-1.5 text-left transition hover:border-slate-900/20 dark:hover:border-white/15 sm:inline-flex"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#78B2FF] to-[#4B8BF5] text-xs font-semibold text-white">
                B
              </div>
              <div className="pr-1">
                <p className="text-xs font-medium leading-tight text-slate-900 dark:text-[#F5F6F8]">
                  Bunjongkid
                </p>
                <p className="text-[10px] leading-tight text-slate-400 dark:text-[#8E929B]">
                  {refreshing ? "Syncing..." : appTitle}
                </p>
              </div>
            </button>

            {/* Notification Bell (overdue shortcut) */}
            <button
              type="button"
              onClick={() => {
                setActiveTab("tasks");
                setTaskScope("open");
              }}
              title={
                data.summary.overdueTasks > 0
                  ? `${data.summary.overdueTasks} งานเกินกำหนด`
                  : "ดูงานค้าง"
              }
              className="relative flex h-9 w-9 items-center justify-center rounded-full bento-card text-slate-600 transition hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {data.summary.overdueTasks > 0 && (
                <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#131417]" />
              )}
            </button>

            {/* Mobile Theme & Refresh */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full bento-card text-slate-600 md:hidden dark:text-[#8E929B]"
              aria-label="สลับธีม"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-300" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "bento-card text-slate-500 dark:text-[#8E929B]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Alerts / Warnings */}
        {error && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data.warnings?.map((warn, idx) => (
          <div
            key={idx}
            className="mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{warn}</span>
          </div>
        ))}

        {/* Collapsible / Active Filter Strip */}
        {(showFilters || hasActiveFilters || activeTab !== "overview") && (
          <section className="mb-5 flex flex-wrap items-center gap-2.5 rounded-[20px] bento-card p-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | StatusCategory)
              }
              className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="in_progress">กำลังทำ (In progress)</option>
              <option value="todo">ยังไม่เริ่ม (To-do)</option>
              <option value="done">เสร็จแล้ว (Done)</option>
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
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
              className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="all">ทุก PM</option>
              {pmOptions.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>

            {selectedDate && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-600 dark:text-[#78B2FF]">
                วันที่ {formatDate(selectedDate)}
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label="ล้างวันที่"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-full bg-slate-900/5 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/15"
              >
                <X className="h-3.5 w-3.5" />
                ล้างตัวกรอง
              </button>
            )}
          </section>
        )}

        {/* OVERVIEW BENTO GRID */}
        {activeTab === "overview" && (
          <AnalyticsSection
            projects={filteredProjects}
            tasks={tasksForCharts}
            allTasksCount={data.summary.totalTasks}
            teamCount={data.team.length}
            summary={data.summary}
            search={search}
            activeStatus={statusFilter}
            activeDepartment={departmentFilter}
            selectedDate={selectedDate}
            isDark={theme === "dark"}
            onSelectStatus={setStatusFilter}
            onSelectDepartment={setDepartmentFilter}
            onSelectDate={setSelectedDate}
            onSearchChange={setSearch}
            onToggleFilters={() => setShowFilters((v) => !v)}
            onViewAllTasks={() => setActiveTab("tasks")}
            onViewProjects={() => setActiveTab("projects")}
            onViewTeam={() => setActiveTab("team")}
          />
        )}

        {/* TEAM & WORKLOAD */}
        {activeTab === "team" && data.team.length > 0 && (
            <section className="mb-6">
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 text-base font-medium text-slate-900 dark:text-[#F5F6F8]">
                  <Users className="h-4 w-4 text-slate-400 dark:text-[#8E929B]" />
                  ทีม & Workload
                  <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#1A1C21] dark:text-[#8E929B]">
                    {data.team.length}
                  </span>
                </h2>
                <span className="text-[11px] text-slate-400 dark:text-[#5E626B]">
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
                      className={`flex flex-col justify-between rounded-[20px] bento-card bento-card-hover p-4 text-left ${
                        isSelected
                          ? "ring-2 ring-[#4B8BF5]"
                          : ""
                      }`}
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
                        <span className="rounded-full bg-[#4B8BF5]/15 px-2 py-0.5 font-medium text-[#4B8BF5] dark:text-[#78B2FF]">
                          ค้าง {member.openTasks}
                        </span>
                        <span className="text-slate-400 dark:text-[#5E626B]">
                          รวม {member.totalTasks}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

        {/* PROJECTS */}
        {activeTab === "projects" && (
          <section className="mb-6">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="flex items-center gap-2 text-base font-medium text-slate-900 dark:text-[#F5F6F8]">
                Projects
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#1A1C21] dark:text-[#8E929B]">
                  {filteredProjects.length}
                </span>
              </h2>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="rounded-[24px] bento-card p-10 text-center text-sm text-slate-400 dark:text-[#5E626B]">
                ไม่พบ Project ที่ตรงกับตัวกรอง
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredProjects.map((project) => (
                  <article
                    key={project.id}
                    className="flex flex-col justify-between rounded-[24px] bento-card bento-card-hover p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[15px] font-medium tracking-[-0.01em] text-slate-900 dark:text-[#F5F6F8]">
                          {project.url ? (
                            <a
                              href={project.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 transition hover:text-[#4B8BF5] dark:hover:text-[#78B2FF]"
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
                              className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                                project.statusCategory
                              )}`}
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
                        {project.statusStrategy && (
                          <span className="rounded-full bento-subcard px-2.5 py-0.5">
                            Strat: {project.statusStrategy}
                          </span>
                        )}
                        {project.statusComm && (
                          <span className="rounded-full bento-subcard px-2.5 py-0.5">
                            Comm: {project.statusComm}
                          </span>
                        )}
                      </div>

                      {project.workTypes.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {project.workTypes.map((wt) => (
                            <span
                              key={wt}
                              className="rounded-full bg-[#4B8BF5]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#4B8BF5] dark:text-[#78B2FF]"
                            >
                              {wt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/[0.06]">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-[#8E929B]">
                          ความคืบหน้า
                          {project.taskTotal > 0 &&
                            ` (${project.taskDone}/${project.taskTotal} tasks)`}
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                          {project.progress}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-hatch">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressBarClass(
                            project.progress
                          )}`}
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums dark:text-[#5E626B]">
                        <span>เริ่ม: {formatDate(project.startDate)}</span>
                        <span>จบ: {formatDate(project.endDate)}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TASKS TABLE */}
        {activeTab === "tasks" && (
          <section>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="flex items-center gap-2 text-base font-medium text-slate-900 dark:text-[#F5F6F8]">
                Tasks
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#1A1C21] dark:text-[#8E929B]">
                  {filteredTasks.length}
                </span>
              </h2>

              <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
                <button
                  type="button"
                  onClick={() => setTaskScope("open")}
                  className={`rounded-full px-3.5 py-1 font-medium transition ${
                    taskScope === "open"
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  งานค้าง
                </button>
                <button
                  type="button"
                  onClick={() => setTaskScope("all")}
                  className={`rounded-full px-3.5 py-1 font-medium transition ${
                    taskScope === "all"
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  ทั้งหมด
                </button>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-[24px] bento-card p-10 text-center text-sm text-slate-400 dark:text-[#5E626B]">
                ไม่พบ Task ที่ตรงกับตัวกรอง
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[24px] bento-card">
                <table className="min-w-full divide-y divide-slate-900/[0.06] text-left text-sm dark:divide-white/[0.06]">
                  <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-[#1A1C21]/70 dark:text-[#5E626B]">
                    <tr>
                      <th className="px-5 py-3.5">Task</th>
                      <th className="px-4 py-3.5">สถานะ</th>
                      <th className="px-4 py-3.5">แผนก</th>
                      <th className="px-4 py-3.5">Project</th>
                      <th className="px-4 py-3.5">ผู้รับผิดชอบ</th>
                      <th className="px-5 py-3.5 text-right">กำหนดส่ง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.05]">
                    {filteredTasks.map((task) => {
                      const overdue = isOverdue(task);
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
                                className="inline-flex items-center gap-1.5 transition hover:text-[#4B8BF5] dark:hover:text-[#78B2FF]"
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
                                className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                                  task.statusCategory
                                )}`}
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
                                {formatDate(task.dueDate)} · เกินกำหนด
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
            )}
          </section>
        )}
      </main>
    </div>
  );
}
