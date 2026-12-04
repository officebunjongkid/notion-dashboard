export type ThemeMode = "dark" | "light" | "system";
export type Locale = "th" | "en";
export type OverviewLayout = "bento" | "split" | "compact";
export type SurfaceStyle = "solid" | "grid" | "glow";
export type DensityMode = "comfortable" | "compact";
export type AutoRefreshSeconds = 0 | 60 | 300 | 900;
export type NavTab = "overview" | "tasks" | "projects" | "team" | "settings";

export interface DashboardSettings {
  themeMode: ThemeMode;
  accentColor: string;
  surfaceStyle: SurfaceStyle;
  density: DensityMode;
  locale: Locale;
  defaultTab: Exclude<NavTab, "settings">;
  overviewLayout: OverviewLayout;
  autoRefreshSeconds: AutoRefreshSeconds;
  showOverdueBadge: boolean;
}

export const ACCENT_PRESETS: Array<{ name: string; hex: string }> = [
  { name: "Cobalt", hex: "#4B8BF5" },
  { name: "Emerald", hex: "#10B981" },
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Amber", hex: "#F59E0B" },
  { name: "Rose", hex: "#F43F5E" },
  { name: "Cyan", hex: "#06B6D4" },
];

export const DEFAULT_SETTINGS: DashboardSettings = {
  themeMode: "dark",
  accentColor: "#4B8BF5",
  surfaceStyle: "solid",
  density: "comfortable",
  locale: "th",
  defaultTab: "overview",
  overviewLayout: "bento",
  autoRefreshSeconds: 0,
  showOverdueBadge: true,
};

const STORAGE_KEY = "notion_dashboard_settings_v1";

export function loadSettings(): DashboardSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DashboardSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: DashboardSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function lightenHex(hex: string, amount = 0.28): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#78B2FF";
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return "#78B2FF";
  const r = Math.min(255, Math.round(((num >> 16) & 0xff) + (255 - ((num >> 16) & 0xff)) * amount));
  const g = Math.min(255, Math.round(((num >> 8) & 0xff) + (255 - ((num >> 8) & 0xff)) * amount));
  const b = Math.min(255, Math.round((num & 0xff) + (255 - (num & 0xff)) * amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
}
