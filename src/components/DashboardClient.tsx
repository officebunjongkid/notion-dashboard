"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Film,
  FolderKanban,
  Home,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Palette,
  Presentation,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Users,
  X,
} from "lucide-react";
import { AnalyticsSection } from "@/components/AnalyticsSection";
import {
  ProjectsDetailView,
  TasksDetailView,
  TeamDetailView,
} from "@/components/DetailViews";
import { MyOverviewView } from "@/components/MyOverviewView";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { OfficeNotification } from "@/components/office/VirtualOfficeView";
import { OnlinePresenceBar } from "@/components/OnlinePresenceBar";
import { SectionAccessButton } from "@/components/SectionAccessButton";

const TabLoader = () => (
  <div className="bento-card flex min-h-[260px] items-center justify-center p-8 text-xs text-slate-500 dark:text-[#8E929B]">
    กำลังโหลดโมดูล...
  </div>
);

const ExecutiveDashboardView = dynamic(
  () =>
    import("@/components/ExecutiveDashboardView").then(
      (m) => m.ExecutiveDashboardView
    ),
  { ssr: false, loading: TabLoader }
);
const CompanyHubView = dynamic(
  () => import("@/components/CompanyHubView").then((m) => m.CompanyHubView),
  { ssr: false, loading: TabLoader }
);
const VirtualOfficeView = dynamic(
  () =>
    import("@/components/office/VirtualOfficeView").then(
      (m) => m.VirtualOfficeView
    ),
  { ssr: false, loading: TabLoader }
);
const SettingsView = dynamic(
  () => import("@/components/SettingsView").then((m) => m.SettingsView),
  { ssr: false, loading: TabLoader }
);
const SlideStudioView = dynamic(
  () =>
    import("@/components/slides/SlideStudioView").then(
      (m) => m.SlideStudioView
    ),
  { ssr: false, loading: TabLoader }
);
const SubmitWorkView = dynamic(
  () => import("@/components/SubmitWorkView").then((m) => m.SubmitWorkView),
  { ssr: false, loading: TabLoader }
);
const BrandStudioView = dynamic(
  () =>
    import("@/components/brand/BrandStudioView").then((m) => m.BrandStudioView),
  { ssr: false, loading: TabLoader }
);
const MotionStudioView = dynamic(
  () =>
    import("@/components/motion/MotionStudioView").then(
      (m) => m.MotionStudioView
    ),
  { ssr: false, loading: TabLoader }
);
const VideoStudioView = dynamic(
  () =>
    import("@/components/video/VideoStudioView").then((m) => m.VideoStudioView),
  { ssr: false, loading: TabLoader }
);
const DepartmentWorkspaceView = dynamic(
  () =>
    import("@/components/workspace/DepartmentWorkspaceView").then(
      (m) => m.DepartmentWorkspaceView
    ),
  { ssr: false, loading: TabLoader }
);
const StaffPerformanceView = dynamic(
  () =>
    import("@/components/performance/StaffPerformanceView").then(
      (m) => m.StaffPerformanceView
    ),
  { ssr: false, loading: TabLoader }
);
import type { StatusCategory } from "@/config/notion.config";
import { formatBangkokTime, toBangkokDateIso } from "@/lib/date";
import { getDict } from "@/lib/i18n";
import {
  canAccessBrandTools,
  canAccessSlideStudio,
  canAccessVideoStudio,
  canViewExecutiveStats,
} from "@/lib/rbac";
import {
  DEFAULT_ADVANCED_THEME,
  DEFAULT_SETTINGS,
  lightenHex,
  loadBgImage,
  loadSettings,
  saveBgImage,
  saveSettings,
  type DashboardSettings,
  type NavTab,
  type OverviewLayout,
} from "@/lib/settings";
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  type AppUser,
} from "@/types/auth";
import type { DashboardData, ProjectItem, TaskItem } from "@/types/dashboard";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface DashboardClientProps {
  appTitle: string;
  currentUser: AppUser;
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
  currentUser: initialUser,
  initialData,
  initialError,
}: DashboardClientProps) {
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(
    initialUser.avatarUrl ?? null
  );
  const currentUser = useMemo(
    () => ({ ...initialUser, avatarUrl: userAvatarUrl }),
    [initialUser, userAvatarUrl]
  );
  const router = useRouter();
  const [data, setData] = useState<DashboardData>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [officeUnread, setOfficeUnread] = useState(0);
  const [officeToast, setOfficeToast] = useState<OfficeNotification | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const handleOfficeNotify = useCallback((notice: OfficeNotification) => {
    setOfficeToast(notice);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setOfficeToast(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  async function executeLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
    }
  }

  function handleLogout() {
    setLogoutConfirmOpen(true);
  }

  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_SETTINGS);
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [resolvedDark, setResolvedDark] = useState(true);
  const initialTab: NavTab = canViewExecutiveStats(currentUser)
    ? "executive"
    : "my_overview";
  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [visitedTabs, setVisitedTabs] = useState<Set<NavTab>>(
    () => new Set([initialTab])
  );
  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("bjk_sidebar_collapsed_v1", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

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
    const allowedIds = new Set<NavTab>([
      "my_overview",
      "office",
      "overview",
      "performance",
      "projects",
      "tasks",
      "team",
      "submit",
      "hub",
      "settings",
    ]);
    if (canViewExecutiveStats(currentUser)) allowedIds.add("executive");
    allowedIds.add("workspace");
    if (canAccessSlideStudio(currentUser)) allowedIds.add("slides");
    if (canAccessBrandTools(currentUser)) {
      allowedIds.add("brand");
      allowedIds.add("motion");
    }
    if (canAccessVideoStudio(currentUser)) allowedIds.add("video");
    const fallbackTab: NavTab = canViewExecutiveStats(currentUser)
      ? "executive"
      : "my_overview";
    const resolvedTab =
      loaded.defaultTab && allowedIds.has(loaded.defaultTab)
        ? loaded.defaultTab === "overview" && !canViewExecutiveStats(currentUser)
          ? "my_overview"
          : loaded.defaultTab
        : fallbackTab;
    setActiveTab(resolvedTab);
    setBgImage(loadBgImage());
    try {
      if (window.localStorage.getItem("bjk_sidebar_collapsed_v1") === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }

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

  // Apply themeMode, accentColor, surfaceStyle, and glassmorphism vars to DOM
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

    const glassOp = Math.max(0.25, Math.min(1, settings.glassOpacity / 100));
    const subOp = Math.max(0.2, Math.min(1, (settings.glassOpacity - 6) / 100));
    document.documentElement.style.setProperty("--glass-opacity", String(glassOp));
    document.documentElement.style.setProperty("--glass-sub-opacity", String(subOp));
    document.documentElement.style.setProperty(
      "--glass-blur",
      `${settings.glassBlur}px`
    );

    document.body.classList.remove("surface-grid", "surface-glow", "surface-image");
    if (settings.surfaceStyle === "grid") {
      document.body.classList.add("surface-grid");
    } else if (settings.surfaceStyle === "glow") {
      document.body.classList.add("surface-glow");
    } else if (settings.surfaceStyle === "image" && bgImage) {
      document.body.classList.add("surface-image");
    }

    const adv = { ...DEFAULT_ADVANCED_THEME, ...(settings.advanced ?? {}) };
    const rootStyle = document.documentElement.style;
    const bodyClass = document.body.classList;

    const setOrClearColor = (
      cssVar: string,
      className: string,
      val: string
    ) => {
      const trimmed = val.trim();
      if (trimmed) {
        rootStyle.setProperty(cssVar, trimmed);
        bodyClass.add(className);
      } else {
        rootStyle.removeProperty(cssVar);
        bodyClass.remove(className);
      }
    };

    setOrClearColor("--custom-canvas-bg", "has-custom-canvas", adv.canvasBg);
    setOrClearColor("--custom-card-bg", "has-custom-card", adv.cardBg);
    setOrClearColor("--custom-subcard-bg", "has-custom-subcard", adv.subcardBg);
    setOrClearColor("--custom-border-color", "has-custom-border", adv.borderColor);
    setOrClearColor("--custom-input-bg", "has-custom-input", adv.inputBg);
    setOrClearColor("--custom-text-color", "has-custom-text", adv.textColor);
    setOrClearColor("--custom-glow-color", "has-custom-glow", adv.glowColor);

    rootStyle.setProperty("--card-radius", `${adv.cardRadius}px`);
    bodyClass.toggle("custom-radius", adv.cardRadius !== DEFAULT_ADVANCED_THEME.cardRadius);

    rootStyle.setProperty("--card-border-width", `${adv.borderWidth}px`);
    bodyClass.toggle("custom-border-width", adv.borderWidth !== DEFAULT_ADVANCED_THEME.borderWidth);

    rootStyle.setProperty("--glass-saturate", `${adv.glassSaturate}%`);
    bodyClass.toggle("custom-glass-sat", adv.glassSaturate !== DEFAULT_ADVANCED_THEME.glassSaturate);

    rootStyle.fontSize =
      adv.fontScale === 100
        ? ""
        : `${((14.5 * adv.fontScale) / 100).toFixed(2)}px`;

    return () => {
      mq.removeEventListener("change", applyTheme);
    };
  }, [
    bgImage,
    settings.accentColor,
    settings.advanced,
    settings.glassBlur,
    settings.glassOpacity,
    settings.surfaceStyle,
    settings.themeMode,
  ]);

  function updateSettings(patch: Partial<DashboardSettings>) {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }

  function handleBgImageChange(dataUrl: string | null) {
    setBgImage(dataUrl);
    saveBgImage(dataUrl);
    if (dataUrl) {
      updateSettings({
        surfaceStyle: "image",
        ...(settings.glassOpacity >= 95
          ? { glassOpacity: 68, glassBlur: 18 }
          : {}),
      });
    } else if (settings.surfaceStyle === "image") {
      updateSettings({ surfaceStyle: "solid" });
    }
  }

  function resetSettings() {
    setSettings(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
    setBgImage(null);
    saveBgImage(null);
  }

  function toggleQuickTheme() {
    updateSettings({ themeMode: resolvedDark ? "light" : "dark" });
  }

  const refreshAbortRef = useRef<AbortController | null>(null);
  const refreshInFlightRef = useRef(false);

  const handleRefresh = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard?refresh=1", {
        cache: "no-store",
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Refresh failed");
      }
      setData(json as DashboardData);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof Error ? err.message : "ไม่สามารถรีเฟรชข้อมูลได้"
      );
    } finally {
      refreshInFlightRef.current = false;
      setRefreshing(false);
    }
  }, []);

  // Auto-refresh interval (only when tab is visible)
  useEffect(() => {
    if (settings.autoRefreshSeconds <= 0) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void handleRefresh();
      }
    }, settings.autoRefreshSeconds * 1000);
    return () => {
      window.clearInterval(id);
      refreshAbortRef.current?.abort();
    };
  }, [handleRefresh, settings.autoRefreshSeconds]);

  const dict = getDict(settings.locale);
  const canAccessStudios = canAccessBrandTools(currentUser);
  const canUseSlides = canAccessSlideStudio(currentUser);
  const canUseVideoStudio = canAccessVideoStudio(currentUser);
  const canUseExecutive = canViewExecutiveStats(currentUser);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof Home;
    group: "daily" | "ops" | "studio" | "system";
  }> = useMemo(
    () => [
      { id: "my_overview", label: dict.nav.my_overview, icon: User, group: "daily" },
      { id: "workspace", label: dict.nav.workspace, icon: Briefcase, group: "daily" },
      { id: "overview", label: dict.nav.overview, icon: Home, group: "ops" },
      ...(canUseExecutive
        ? [
            {
              id: "executive" as NavTab,
              label: dict.nav.executive,
              icon: ShieldCheck,
              group: "ops" as const,
            },
          ]
        : []),
      { id: "performance", label: dict.nav.performance, icon: Award, group: "ops" },
      { id: "hub", label: dict.nav.hub, icon: BookOpen, group: "ops" },
      ...(canUseSlides
        ? [
            {
              id: "slides" as NavTab,
              label: dict.nav.slides,
              icon: Presentation,
              group: "studio" as const,
            },
          ]
        : []),
      ...(canAccessStudios
        ? [
            { id: "brand" as NavTab, label: dict.nav.brand, icon: Palette, group: "studio" as const },
            { id: "motion" as NavTab, label: dict.nav.motion, icon: Film, group: "studio" as const },
          ]
        : []),
      ...(canUseVideoStudio
        ? [
            {
              id: "video" as NavTab,
              label: dict.nav.video,
              icon: Clapperboard,
              group: "studio" as const,
            },
          ]
        : []),
      { id: "office", label: dict.nav.office, icon: Building2, group: "system" },
      { id: "submit", label: dict.nav.submit, icon: Send, group: "system" },
      { id: "settings", label: dict.nav.settings, icon: Settings, group: "system" },
    ],
    [canAccessStudios, canUseExecutive, canUseSlides, canUseVideoStudio, dict]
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

  const todayIso = useMemo(
    () => toBangkokDateIso(data.fetchedAt),
    [data.fetchedAt]
  );

  const fetchedTime = formatBangkokTime(data.fetchedAt, settings.locale);

  const modeBadgeLabel =
    data.mode === "live"
      ? "Live Notion"
      : data.mode === "snapshot"
      ? "Notion Sync"
      : "Demo Mode";

  const isOverviewGroup =
    activeTab === "overview" ||
    activeTab === "tasks" ||
    activeTab === "projects" ||
    activeTab === "team";

  const activeNavTitle =
    dict.nav[activeTab] ??
    navItems.find((item) => item.id === activeTab)?.label ??
    "Overview";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] gap-4 p-3 sm:px-5 sm:py-3.5">
      {settings.surfaceStyle === "image" && bgImage && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${bgImage})` }}
        >
          <div
            className="h-full w-full transition-colors duration-200"
            style={{
              backgroundColor: resolvedDark
                ? `rgba(11, 12, 14, ${settings.bgDimOpacity / 100})`
                : `rgba(244, 245, 247, ${settings.bgDimOpacity / 100})`,
            }}
          />
        </div>
      )}
      {/* Left Pill Sidebar (Smooth Collapse Rail <-> Expanded Pill Nav) */}
      <aside
        className={`sticky top-3.5 hidden h-[calc(100vh-1.75rem)] shrink-0 flex-col justify-between bento-card py-5 transition-[width,border-radius,padding] duration-300 ease-out md:flex ${
          sidebarCollapsed
            ? "w-[74px] items-center rounded-[37px] px-2.5"
            : "w-[232px] rounded-[28px] px-3.5"
        }`}
        style={{
          backgroundImage: `radial-gradient(120% 45% at 30% 0%, ${settings.accentColor}${resolvedDark ? "2E" : "1C"} 0%, transparent 72%)`,
        }}
      >
        {/* Top Brand + Collapse/Expand Toggle */}
        <div
          className={`relative flex w-full items-center ${
            sidebarCollapsed ? "flex-col gap-3" : "justify-between px-1"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt={appTitle}
              className="h-10 w-10 shrink-0 rounded-full object-cover shadow-md ring-2 ring-slate-900/10 dark:ring-white/20"
            />
            {!sidebarCollapsed && (
              <p className="truncate text-xs font-semibold tracking-tight text-slate-900 dark:text-[#F5F6F8]">
                {appTitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={toggleSidebar}
            title={
              sidebarCollapsed
                ? settings.locale === "th"
                  ? "ขยายแถบเมนู"
                  : "Expand sidebar"
                : settings.locale === "th"
                ? "ย่อแถบเมนู"
                : "Collapse sidebar"
            }
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.06] text-slate-600 transition hover:bg-slate-900/[0.12] hover:text-slate-900 dark:bg-white/[0.12] dark:text-[#E2E4E9] dark:hover:bg-white/[0.22] dark:hover:text-white"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Main Pill Navigation with Liquid-Spring Sliding Indicator */}
        {(() => {
          const mainNavItems = navItems.filter(
            (item) =>
              item.id !== "settings" &&
              item.id !== "submit" &&
              item.id !== "office"
          );
          const groups: Array<{
            key: "daily" | "ops" | "studio";
            label: string;
          }> = [
            { key: "daily", label: settings.locale === "th" ? "งานประจำวัน" : "Daily" },
            { key: "ops", label: settings.locale === "th" ? "บริษัท & บริหาร" : "Company" },
            { key: "studio", label: "Creative Studio" },
          ];
          return (
            <nav
              className={`mt-8 mb-4 flex w-full flex-1 flex-col overflow-y-auto overflow-x-visible ${
                sidebarCollapsed ? "items-center" : "pr-0.5"
              }`}
              aria-label="Main"
            >
              <div
                className={`flex w-full flex-col gap-4 ${
                  sidebarCollapsed ? "items-center" : ""
                }`}
              >
                {groups.map((grp) => {
                  const items = mainNavItems.filter((i) => i.group === grp.key);
                  if (items.length === 0) return null;
                  return (
                    <div
                      key={grp.key}
                      className={`flex w-full flex-col gap-1.5 ${
                        sidebarCollapsed ? "items-center" : ""
                      }`}
                    >
                      {!sidebarCollapsed && (
                        <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#6B707B]">
                          {grp.label}
                        </p>
                      )}
                      {items.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.id === "overview"
                            ? isOverviewGroup
                            : activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveTab(item.id)}
                            title={item.label}
                            aria-label={item.label}
                            className={`group relative flex shrink-0 items-center rounded-xl ${
                              sidebarCollapsed
                                ? "bjk-nav-btn-icon h-10 w-10 justify-center"
                                : "bjk-nav-btn h-10 w-full gap-3 px-3.5 text-left text-xs"
                            } ${
                              isActive
                                ? "bg-[#111316] font-semibold text-white shadow-sm dark:bg-white dark:text-[#111316]"
                                : "font-medium text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-[#C8CCD4] dark:hover:bg-white/[0.08] dark:hover:text-white"
                            }`}
                          >
                            <Icon
                              key={isActive ? `${item.id}-active` : item.id}
                              className={`h-[17px] w-[17px] shrink-0 ${
                                isActive ? "bjk-icon-pop" : ""
                              }`}
                            />
                            {!sidebarCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </nav>
          );
        })()}

        {/* Virtual Office & Submit Work pinned directly above the bottom divider */}
        <div
          className={`mb-2.5 flex w-full flex-col gap-1.5 ${
            sidebarCollapsed ? "items-center" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab("office")}
            title={dict.nav.office}
            aria-label={dict.nav.office}
            className={`group relative flex items-center rounded-xl ${
              sidebarCollapsed
                ? "bjk-nav-btn-icon h-10 w-10 justify-center"
                : "bjk-nav-btn h-10 w-full gap-3 px-3.5 text-left text-xs font-medium"
            } ${
              activeTab === "office"
                ? "bg-[#111316] font-semibold text-white shadow-sm dark:bg-white dark:text-[#111316]"
                : "text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-[#C8CCD4] dark:hover:bg-white/[0.08] dark:hover:text-white"
            }`}
          >
            <Building2
              key={activeTab === "office" ? "office-active" : "office"}
              className={`h-[17px] w-[17px] shrink-0 ${
                activeTab === "office" ? "bjk-icon-pop" : ""
              }`}
            />
            {!sidebarCollapsed && (
              <span className="truncate">{dict.nav.office}</span>
            )}
            {officeUnread > 0 && (
              <span
                className={
                  sidebarCollapsed
                    ? "absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white"
                    : "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white"
                }
              >
                {officeUnread > 9 ? "9+" : officeUnread}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("submit")}
            title={dict.nav.submit}
            aria-label={dict.nav.submit}
            className={`flex items-center rounded-xl ${
              sidebarCollapsed
                ? "bjk-nav-btn-icon h-10 w-10 justify-center"
                : "bjk-nav-btn h-10 w-full gap-3 px-3.5 text-left text-xs font-medium"
            } ${
              activeTab === "submit"
                ? "bg-slate-900/[0.08] font-semibold text-slate-900 dark:bg-white/[0.12] dark:text-white"
                : "text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-[#C8CCD4] dark:hover:bg-white/[0.08] dark:hover:text-white"
            }`}
          >
            <Send
              key={activeTab === "submit" ? "submit-active" : "submit"}
              className={`h-[17px] w-[17px] shrink-0 ${
                activeTab === "submit" ? "bjk-icon-pop" : ""
              }`}
            />
            {!sidebarCollapsed && <span className="truncate">{dict.nav.submit}</span>}
          </button>
        </div>

        {/* Bottom Utility Pills */}
        <div
          className={`flex w-full flex-col gap-2 border-t border-slate-200/70 pt-4 dark:border-white/10 ${
            sidebarCollapsed ? "items-center" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            title={dict.nav.settings}
            aria-label={dict.nav.settings}
            className={`flex items-center rounded-full transition-all duration-200 ${
              sidebarCollapsed
                ? "h-10 w-10 justify-center"
                : "h-10 w-full gap-3 px-3.5 text-left text-xs font-medium"
            } ${
              activeTab === "settings"
                ? "bg-[#111316] text-white shadow-md dark:bg-white dark:text-[#111316]"
                : "bg-slate-900/[0.035] text-slate-600 hover:bg-slate-900/[0.08] hover:text-slate-900 dark:bg-white/[0.055] dark:text-[#C8CCD4] dark:hover:bg-white/[0.12] dark:hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{dict.nav.settings}</span>}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title={dict.header.refresh}
            aria-label={dict.header.refresh}
            className={`flex items-center rounded-full bg-slate-900/[0.035] text-slate-600 transition hover:bg-slate-900/[0.08] hover:text-slate-900 disabled:opacity-50 dark:bg-white/[0.055] dark:text-[#C8CCD4] dark:hover:bg-white/[0.12] dark:hover:text-white ${
              sidebarCollapsed
                ? "h-10 w-10 justify-center"
                : "h-10 w-full gap-3 px-3.5 text-left text-xs font-medium"
            }`}
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${refreshing ? "animate-spin" : ""}`}
            />
            {!sidebarCollapsed && <span>{dict.header.refresh}</span>}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={settings.locale === "th" ? "ออกจากระบบ" : "Log out"}
            aria-label={settings.locale === "th" ? "ออกจากระบบ" : "Log out"}
            className={`flex items-center rounded-full bg-slate-900/[0.035] text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-500 disabled:opacity-50 dark:bg-white/[0.055] dark:text-[#8E929B] dark:hover:bg-rose-500/15 dark:hover:text-rose-400 ${
              sidebarCollapsed
                ? "h-10 w-10 justify-center"
                : "h-10 w-full gap-3 px-3.5 text-left text-xs font-medium"
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && (
              <span>{settings.locale === "th" ? "ออกจากระบบ" : "Log out"}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex min-w-0 flex-1 flex-col xl:min-h-[calc(100vh-1.75rem)]">
        {/* Top Header Bar */}
        <header className="mb-2.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl bento-card text-slate-700 transition hover:text-slate-900 md:hidden dark:text-[#F5F6F8] dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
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
            {isOverviewGroup && (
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
            )}

            <OnlinePresenceBar
              currentUser={currentUser}
              accentColor={settings.accentColor}
            />

            <button
              type="button"
              onClick={() => setActiveTab("my_overview")}
              className="hidden items-center gap-2.5 rounded-full bento-card px-3 py-1.5 text-left transition hover:border-slate-900/20 dark:hover:border-white/15 sm:inline-flex"
            >
              {currentUser.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="h-7 w-7 rounded-full object-cover ring-1 ring-slate-200 dark:ring-white/15"
                />
              ) : (
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    currentUser.role === "executive"
                      ? "bg-amber-500/15 text-amber-500"
                      : "bg-blue-500/15 text-blue-500"
                  }`}
                >
                  {currentUser.role === "executive" ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                </span>
              )}
              <div className="pr-1">
                <p className="text-xs font-medium leading-tight text-slate-900 dark:text-[#F5F6F8]">
                  {currentUser.fullName}
                </p>
                <p className="text-[10px] leading-tight text-slate-400 dark:text-[#8E929B]">
                  {ROLE_LABELS[currentUser.role][settings.locale] ===
                  DEPARTMENT_LABELS[currentUser.department][settings.locale]
                    ? ROLE_LABELS[currentUser.role][settings.locale]
                    : `${ROLE_LABELS[currentUser.role][settings.locale]} • ${DEPARTMENT_LABELS[currentUser.department][settings.locale]}`}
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
                setStatusFilter("all");
              }}
              title={
                settings.locale === "th"
                  ? `งานเลยกำหนด ${data.summary.overdueTasks} รายการ — คลิกเพื่อดูรายการงาน`
                  : `${data.summary.overdueTasks} overdue tasks`
              }
              className="relative flex h-9 items-center justify-center gap-1 rounded-full bento-card px-2.5 text-slate-600 transition hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {settings.showOverdueBadge && data.summary.overdueTasks > 0 && (
                <span className="rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                  {data.summary.overdueTasks}
                </span>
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

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex h-full w-64 max-w-[80vw] flex-col justify-between overflow-hidden rounded-r-[24px] bento-card p-4">
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <div className="flex shrink-0 items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/logo-icon.png"
                      alt={appTitle}
                      className="h-9 w-9 rounded-full object-cover shadow-sm"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                        {appTitle}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-[#8E929B]">
                        {currentUser.fullName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="flex h-11 w-11 items-center justify-center rounded-xl bento-subcard text-slate-500 dark:text-[#8E929B]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1" aria-label="Mobile Main">
                  {(
                    [
                      { key: "daily", label: settings.locale === "th" ? "งานประจำวัน" : "Daily" },
                      { key: "ops", label: settings.locale === "th" ? "บริษัท & บริหาร" : "Company" },
                      { key: "studio", label: "Creative Studio" },
                      { key: "system", label: settings.locale === "th" ? "ระบบ" : "System" },
                    ] as const
                  ).map((grp) => {
                    const items = navItems.filter((i) => i.group === grp.key);
                    if (items.length === 0) return null;
                    return (
                      <div key={grp.key} className="space-y-1">
                        <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#6B707B]">
                          {grp.label}
                        </p>
                        {items.map((item) => {
                          const Icon = item.icon;
                          const isActive =
                            item.id === "overview"
                              ? isOverviewGroup
                              : activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(item.id);
                                setMobileMenuOpen(false);
                              }}
                              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition ${
                                isActive
                                  ? "bg-[#111316] font-semibold text-white shadow-sm dark:bg-white dark:text-[#111316]"
                                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-[#1A1C21] dark:hover:text-[#F5F6F8]"
                              }`}
                            >
                              <Icon className="h-4 w-4 shrink-0" />
                              <span>{item.label}</span>
                              {item.id === "office" && officeUnread > 0 && (
                                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                                  {officeUnread > 9 ? "9+" : officeUnread}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </nav>
              </div>

              <div className="flex items-center gap-2 border-t border-slate-900/[0.06] pt-3 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bento-subcard py-2 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  {resolvedDark ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-300" />
                      <span>Light</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" />
                      <span>Dark</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleRefresh();
                    setMobileMenuOpen(false);
                  }}
                  disabled={refreshing}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bento-subcard py-2 text-xs font-medium text-slate-700 disabled:opacity-50 dark:text-[#F5F6F8]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                  <span>{dict.header.refresh}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{settings.locale === "th" ? "ออกจากระบบ" : "Log out"}</span>
              </button>
            </aside>
          </div>
        )}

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

        {/* Sub-Tabs for Company Overview (Overview | Projects | Tasks | Team) */}
        {isOverviewGroup && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {(
              [
                { id: "overview", label: dict.nav.overview, icon: Home },
                {
                  id: "projects",
                  label: `${dict.nav.projects} (${filteredProjects.length})`,
                  icon: FolderKanban,
                },
                {
                  id: "tasks",
                  label: `${dict.nav.tasks} (${tasksForCharts.length})`,
                  icon: ListTodo,
                },
                {
                  id: "team",
                  label: `${dict.nav.team} (${data.team.length})`,
                  icon: Users,
                },
              ] as Array<{ id: NavTab; label: string; icon: typeof Home }>
            ).map((sub) => {
              const SubIcon = sub.icon;
              const active = activeTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveTab(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    active
                      ? "text-white shadow-sm"
                      : "bento-card text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  }`}
                  style={active ? { backgroundColor: settings.accentColor } : undefined}
                >
                  <SubIcon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Always-Visible Filter Bar (shown only on Overview, Tasks, Projects & Team) */}
        {isOverviewGroup && (
          <section className="mb-3 flex flex-wrap items-center gap-2 rounded-[20px] bento-card px-2.5 py-2">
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

            {(hasActiveFilters || activeTab === "overview") && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-900/5 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/15"
                  >
                    <X className="h-3.5 w-3.5" />
                    {dict.filters.clearFilters}
                  </button>
                )}

                {activeTab === "overview" && (
                  <div className="inline-flex rounded-full bg-slate-100 p-1 text-[11px] dark:bg-[#1A1C21]">
                    {(
                      [
                        { id: "bento", label: dict.overview.layoutBento },
                        { id: "split", label: dict.overview.layoutSplit },
                        { id: "compact", label: dict.overview.layoutCompact },
                      ] as Array<{ id: OverviewLayout; label: string }>
                    ).map((opt) => {
                      const active = settings.overviewLayout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ overviewLayout: opt.id })}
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
                )}
              </div>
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
            todayIso={todayIso}
            isDark={resolvedDark}
            locale={settings.locale}
            layout={settings.overviewLayout}
            accentColor={settings.accentColor}
            density={settings.density}
            onSelectStatus={setStatusFilter}
            onSelectDepartment={setDepartmentFilter}
            onSelectDate={setSelectedDate}
            onSearchChange={setSearch}
            onViewAllTasks={() => setActiveTab("tasks")}
            onViewProjects={() => setActiveTab("projects")}
            onViewTeam={() => setActiveTab("team")}
          />
        )}

        {/* MY OVERVIEW (Personal Workspace) */}
        {activeTab === "my_overview" && (
          <MyOverviewView
            currentUser={currentUser}
            tasks={data.tasks}
            projects={data.projects}
            todayIso={todayIso}
            locale={settings.locale}
            accentColor={settings.accentColor}
            isDark={resolvedDark}
            onGoSubmit={() => setActiveTab("submit")}
          />
        )}

        {/* VIRTUAL OFFICE (always mounted on login so avatar joins office immediately; canvas & WebRTC pause when hidden) */}
        <div className={activeTab === "office" ? "block" : "hidden"}>
          <VirtualOfficeView
            currentUser={currentUser}
            accentColor={settings.accentColor}
            isActive={activeTab === "office"}
            onUnreadChange={setOfficeUnread}
            onNotify={handleOfficeNotify}
          />
        </div>

        {/* TASKS DETAIL */}
        {activeTab === "tasks" && (
          <TasksDetailView
            tasksForOverview={tasksForCharts}
            filteredTasks={filteredTasks}
            taskScope={taskScope}
            todayIso={todayIso}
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

        {/* EXECUTIVE DASHBOARD (Executive + Granted Members) */}
        {activeTab === "executive" && canUseExecutive && (
          <ExecutiveDashboardView
            currentUser={currentUser}
            projects={data.projects}
            tasks={data.tasks}
            team={data.team}
            todayIso={todayIso}
            accentColor={settings.accentColor}
            isDark={resolvedDark}
          />
        )}

        {/* STAFF PERFORMANCE & EVIDENCE SCORECARD */}
        {activeTab === "performance" && (
          <StaffPerformanceView
            currentUser={currentUser}
            todayIso={todayIso}
            accentColor={settings.accentColor}
            isDark={resolvedDark}
          />
        )}

        {/* DEPARTMENT WORKSPACE */}
        {activeTab === "workspace" && (
          <DepartmentWorkspaceView
            currentUser={currentUser}
            projects={data.projects}
            todayIso={todayIso}
            accentColor={settings.accentColor}
            onNavigateTab={setActiveTab}
          />
        )}

        {/* COMPANY HUB: LEAVES/WFH, CAPACITY & SOP RESOURCES */}
        {activeTab === "hub" && (
          <CompanyHubView
            currentUser={currentUser}
            tasks={data.tasks}
            team={data.team}
            todayIso={todayIso}
            accentColor={settings.accentColor}
          />
        )}

        {/* SLIDE STUDIO (Creative / AE / Executive / Granted) */}
        {canUseSlides && activeTab === "slides" && (
          <div className="space-y-3">
            {currentUser.role === "executive" && (
              <div className="flex justify-end">
                <SectionAccessButton section="slides" currentUser={currentUser} />
              </div>
            )}
            <SlideStudioView
              projects={data.projects}
              accentColor={settings.accentColor}
            />
          </div>
        )}

        {/* SUBMIT WORK (mounted on first visit, then kept mounted to preserve drafts) */}
        {visitedTabs.has("submit") && (
          <div className={activeTab === "submit" ? "bjk-view-enter block" : "hidden"}>
            <SubmitWorkView
              currentUser={currentUser}
              tasks={data.tasks}
              team={data.team}
              todayIso={todayIso}
              locale={settings.locale}
              accentColor={settings.accentColor}
              density={settings.density}
              lineCardBg={settings.lineCardBg || "#FFFFFF"}
              lineCardStyle={settings.lineCardStyle}
              onSubmitted={handleRefresh}
            />
          </div>
        )}

        {/* BRAND KIT STUDIO (mounted on first visit, then kept mounted; paste gated by isActive) */}
        {canAccessStudios && visitedTabs.has("brand") && (
          <div className={activeTab === "brand" ? "bjk-view-enter block space-y-3" : "hidden"}>
            {currentUser.role === "executive" && (
              <div className="flex justify-end">
                <SectionAccessButton section="brand_kit" currentUser={currentUser} />
              </div>
            )}
            <BrandStudioView
              locale={settings.locale}
              accentColor={settings.accentColor}
              isDark={resolvedDark}
              isActive={activeTab === "brand"}
            />
          </div>
        )}

        {/* STANDALONE BRAND MOTION STUDIO */}
        {canAccessStudios && activeTab === "motion" && (
          <div className="bjk-view-enter space-y-3">
            {currentUser.role === "executive" && (
              <div className="flex justify-end">
                <SectionAccessButton section="brand_kit" currentUser={currentUser} />
              </div>
            )}
            <MotionStudioView locale={settings.locale} />
          </div>
        )}

        {/* VIDEO STUDIO (mounted on first visit, then kept mounted to preserve local media & timeline) */}
        {canUseVideoStudio && visitedTabs.has("video") && (
          <div className={activeTab === "video" ? "bjk-view-enter block space-y-3" : "hidden"}>
            {currentUser.role === "executive" && (
              <div className="flex justify-end">
                <SectionAccessButton
                  section="video_studio"
                  currentUser={currentUser}
                />
              </div>
            )}
            <VideoStudioView
              projects={data.projects}
              accentColor={settings.accentColor}
              isActive={activeTab === "video"}
            />
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === "settings" && (
          <div className="bjk-view-enter">
            <SettingsView
              currentUser={currentUser}
              settings={settings}
              data={data}
              filteredTasks={filteredTasks}
              bgImage={bgImage}
              onUpdate={updateSettings}
              onBgImageChange={handleBgImageChange}
              onAvatarChange={setUserAvatarUrl}
              onReset={resetSettings}
            />
          </div>
        )}
      </main>
      {officeToast && (
        <div className="fixed right-4 top-4 z-50 flex max-w-xs items-start gap-2.5 rounded-2xl border border-[#806b3e] bg-[#19191b]/95 p-3.5 text-[#f8f3e8] shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              setActiveTab("office");
              setOfficeToast(null);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-xs font-bold text-[#ffd43a]">
              {officeToast.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-[#f8f3e8]">
              {officeToast.body}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setOfficeToast(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="text-[#bab5a9] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <ConfirmDialog
        open={logoutConfirmOpen}
        title={
          settings.locale === "th"
            ? "ออกจากระบบ Bunjongkid OS?"
            : "Log out of Bunjongkid OS?"
        }
        description={
          settings.locale === "th"
            ? "คุณสามารถเข้าสู่ระบบกลับมาได้ทุกเมื่อ"
            : "You can sign back in at any time."
        }
        confirmLabel={settings.locale === "th" ? "ออกจากระบบ" : "Log out"}
        cancelLabel={settings.locale === "th" ? "ยกเลิก" : "Cancel"}
        danger
        loading={loggingOut}
        onConfirm={() => void executeLogout()}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
