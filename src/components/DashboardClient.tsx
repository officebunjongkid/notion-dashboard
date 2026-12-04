"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Download,
  FolderKanban,
  Home,
  ListTodo,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";
import { AnalyticsSection } from "@/components/AnalyticsSection";
import {
  ProjectsDetailView,
  TasksDetailView,
  TeamDetailView,
} from "@/components/DetailViews";
import { SettingsView } from "@/components/SettingsView";
import type { StatusCategory } from "@/config/notion.config";
import { getDict } from "@/lib/i18n";
import {
  DEFAULT_SETTINGS,
  lightenHex,
  loadSettings,
  saveSettings,
  type DashboardSettings,
  type NavTab,
} from "@/lib/settings";
import type { DashboardData, ProjectItem, TaskItem } from "@/types/dashboard";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface DashboardClientProps {
  appTitle: string;
  initialData: DashboardData;
  initialError: string | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return datePart;
  return `${d}/${m}/${y}`;
}

export function DashboardClient({
  appTitle,
  initialData,
  initialError,
}: DashboardClientProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);

  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_SETTINGS);
  const [resolvedDark, setResolvedDark] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusCategory>(
    "all"
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [pmFilter, setPmFilter] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [taskScope, setTaskScope] = useState<"open" | "all">("open");
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Load persisted settings on mount & register PWA Service Worker
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setActiveTab(loaded.defaultTab);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW registration errors in dev
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  // Apply themeMode, accentColor, and surfaceStyle to DOM
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const isDark =
        settings.themeMode === "dark" ||
        (settings.themeMode === "system" && mq.matches);
      setResolvedDark(isDark);
      document.documentElement.classList.toggle("dark", isDark);
    };
    applyTheme();
    mq.addEventListener("change", applyTheme);

    document.documentElement.style.setProperty("--accent", settings.accentColor);
    document.documentElement.style.setProperty(
      "--accent-light",
      lightenHex(settings.accentColor, 0.28)
    );

    document.body.classList.remove("surface-grid", "surface-glow");
    if (settings.surfaceStyle === "grid") {
      document.body.classList.add("surface-grid");
    } else if (settings.surfaceStyle === "glow") {
      document.body.classList.add("surface-glow");
    }

    return () => {
      mq.removeEventListener("change", applyTheme);
    };
  }, [settings.accentColor, settings.surfaceStyle, settings.themeMode]);

  function updateSettings(patch: Partial<DashboardSettings>) {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }

  function resetSettings() {
    setSettings(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
  }

  function toggleQuickTheme() {
    updateSettings({ themeMode: resolvedDark ? "light" : "dark" });
  }

  const handleRefresh = useCallback(async () => {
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
  }, []);

  // Auto-refresh interval
  useEffect(() => {
    if (settings.autoRefreshSeconds <= 0) return;
    const id = window.setInterval(() => {
      void handleRefresh();
    }, settings.autoRefreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [handleRefresh, settings.autoRefreshSeconds]);

  const dict = getDict(settings.locale);

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Home }> =
    useMemo(
      () => [
        { id: "overview", label: dict.nav.overview, icon: Home },
        { id: "tasks", label: dict.nav.tasks, icon: ListTodo },
        { id: "projects", label: dict.nav.projects, icon: FolderKanban },
        { id: "team", label: dict.nav.team, icon: Users },
        { id: "settings", label: dict.nav.settings, icon: Settings },
      ],
      [dict]
    );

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

  const fetchedTime = new Date(data.fetchedAt).toLocaleTimeString(
    settings.locale === "th" ? "th-TH" : "en-US",
    { hour: "2-digit", minute: "2-digit" }
  );

  const modeBadgeLabel =
    data.mode === "live"
      ? "Live Notion"
      : data.mode === "snapshot"
      ? "Notion Sync"
      : "Demo Mode";

  const activeNavTitle =
    navItems.find((item) => item.id === activeTab)?.label ?? "Overview";

  return (
    <div className="mx-auto flex min-h-screen max-w-[1600px] gap-4 p-3 sm:p-5">
      {/* Left Icon-Only Sidebar Rail */}
      <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[68px] shrink-0 flex-col items-center justify-between rounded-[24px] bento-card py-5 md:flex">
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

        <nav className="flex flex-col items-center gap-2.5" aria-label="Main">
          {navItems.map((item) => {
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

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={toggleQuickTheme}
            title={resolvedDark ? "Light Mode" : "Dark Mode"}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:text-[#5E626B] dark:hover:bg-[#1A1C21] dark:hover:text-white"
          >
            {resolvedDark ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title={dict.header.refresh}
            aria-label={dict.header.refresh}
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
        <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              {dict.header.updatedAt} {fetchedTime}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.header.searchPlaceholder}
                className="w-full rounded-full bento-input py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#8E929B] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="hidden items-center gap-2.5 rounded-full bento-card px-3 py-1.5 text-left transition hover:border-slate-900/20 dark:hover:border-white/15 sm:inline-flex"
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{
                  background: `linear-gradient(135deg, ${lightenHex(
                    settings.accentColor,
                    0.28
                  )}, ${settings.accentColor})`,
                }}
              >
                B
              </div>
              <div className="pr-1">
                <p className="text-xs font-medium leading-tight text-slate-900 dark:text-[#F5F6F8]">
                  Bunjongkid
                </p>
                <p className="text-[10px] leading-tight text-slate-400 dark:text-[#8E929B]">
                  {refreshing ? dict.header.syncing : appTitle}
                </p>
              </div>
            </button>

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: settings.accentColor }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{settings.locale === "th" ? "ติดตั้งแอป" : "Install App"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setActiveTab("tasks");
                setTaskScope("open");
              }}
              title={`${data.summary.overdueTasks} overdue`}
              className="relative flex h-9 w-9 items-center justify-center rounded-full bento-card text-slate-600 transition hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {settings.showOverdueBadge && data.summary.overdueTasks > 0 && (
                <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#131417]" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleQuickTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full bento-card text-slate-600 md:hidden dark:text-[#8E929B]"
              aria-label="Toggle theme"
            >
              {resolvedDark ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden">
          {navItems.map((item) => {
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

        {/* Always-Visible Filter Bar (hidden only on Settings) */}
        {activeTab !== "settings" && (
          <section className="mb-4 flex flex-wrap items-center gap-2.5 rounded-[20px] bento-card p-2.5">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | StatusCategory)
              }
              className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="all">{dict.filters.allStatuses}</option>
              <option value="in_progress">{dict.filters.inProgress}</option>
              <option value="todo">{dict.filters.todo}</option>
              <option value="done">{dict.filters.done}</option>
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="all">{dict.filters.allDepartments}</option>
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
              <option value="all">{dict.filters.allPms}</option>
              {pmOptions.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>

            {selectedDate && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: settings.accentColor }}
              >
                {dict.filters.dateLabel} {formatDate(selectedDate)}
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label="Clear date"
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
                {dict.filters.clearFilters}
              </button>
            )}
          </section>
        )}

        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <AnalyticsSection
            projects={filteredProjects}
            tasks={tasksForCharts}
            team={data.team}
            allTasksCount={data.summary.totalTasks}
            summary={data.summary}
            search={search}
            activeStatus={statusFilter}
            activeDepartment={departmentFilter}
            selectedDate={selectedDate}
            isDark={resolvedDark}
            locale={settings.locale}
            layout={settings.overviewLayout}
            accentColor={settings.accentColor}
            density={settings.density}
            onLayoutChange={(layout) => updateSettings({ overviewLayout: layout })}
            onSelectStatus={setStatusFilter}
            onSelectDepartment={setDepartmentFilter}
            onSelectDate={setSelectedDate}
            onSearchChange={setSearch}
            onViewAllTasks={() => setActiveTab("tasks")}
            onViewProjects={() => setActiveTab("projects")}
            onViewTeam={() => setActiveTab("team")}
          />
        )}

        {/* TASKS DETAIL */}
        {activeTab === "tasks" && (
          <TasksDetailView
            tasksForOverview={tasksForCharts}
            filteredTasks={filteredTasks}
            taskScope={taskScope}
            locale={settings.locale}
            accentColor={settings.accentColor}
            density={settings.density}
            onTaskScopeChange={setTaskScope}
          />
        )}

        {/* PROJECTS DETAIL */}
        {activeTab === "projects" && (
          <ProjectsDetailView
            projects={filteredProjects}
            locale={settings.locale}
            accentColor={settings.accentColor}
            density={settings.density}
          />
        )}

        {/* TEAM DETAIL */}
        {activeTab === "team" && (
          <TeamDetailView
            team={data.team}
            search={search}
            locale={settings.locale}
            accentColor={settings.accentColor}
            density={settings.density}
            onSelectMember={(name) => {
              setSearch(name);
              if (name) setActiveTab("tasks");
            }}
          />
        )}

        {/* SETTINGS */}
        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            data={data}
            filteredTasks={filteredTasks}
            onUpdate={updateSettings}
            onReset={resetSettings}
          />
        )}
      </main>
    </div>
  );
}
