export type ThemeMode = "dark" | "light" | "system";
export type Locale = "th" | "en";
export type OverviewLayout = "bento" | "split" | "compact";
export type SurfaceStyle = "solid" | "grid" | "glow" | "image";
export type DensityMode = "comfortable" | "compact";
export type AutoRefreshSeconds = 0 | 60 | 300 | 900;
export type NavTab =
  | "my_overview"
  | "overview"
  | "executive"
  | "workspace"
  | "hub"
  | "tasks"
  | "projects"
  | "team"
  | "submit"
  | "slides"
  | "brand"
  | "motion"
  | "video"
  | "settings";

export interface AdvancedThemeSettings {
  canvasBg: string; // "" = auto
  cardBg: string; // "" = auto
  subcardBg: string; // "" = auto
  borderColor: string; // "" = auto
  inputBg: string; // "" = auto
  textColor: string; // "" = auto
  glowColor: string; // "" = auto
  cardRadius: number; // 8..32 (default 24)
  borderWidth: number; // 0..2 (default 1)
  glassSaturate: number; // 100..240 (default 165)
  fontScale: number; // 90..115 (default 100)
}

export const DEFAULT_ADVANCED_THEME: AdvancedThemeSettings = {
  canvasBg: "",
  cardBg: "",
  subcardBg: "",
  borderColor: "",
  inputBg: "",
  textColor: "",
  glowColor: "",
  cardRadius: 24,
  borderWidth: 1,
  glassSaturate: 165,
  fontScale: 100,
};

export interface DashboardSettings {
  themeMode: ThemeMode;
  accentColor: string;
  surfaceStyle: SurfaceStyle;
  glassOpacity: number;
  glassBlur: number;
  bgDimOpacity: number;
  density: DensityMode;
  locale: Locale;
  defaultTab: Exclude<NavTab, "settings">;
  overviewLayout: OverviewLayout;
  autoRefreshSeconds: AutoRefreshSeconds;
  showOverdueBadge: boolean;
  lineCardBg?: string;
  advanced?: AdvancedThemeSettings;
}

export const LINE_CARD_BG_PRESETS: Array<{ name: string; hex: string }> = [
  { name: "ขาวคลีน", hex: "#FFFFFF" },
  { name: "ครีมละมุน", hex: "#FAF7F2" },
  { name: "มืดโมเดิร์น", hex: "#16181C" },
  { name: "กรมท่า", hex: "#0F172A" },
  { name: "เขียวมัทฉะ", hex: "#F0FDF4" },
  { name: "ฟ้าพาสเทล", hex: "#EFF6FF" },
  { name: "ชมพูอ่อน", hex: "#FFF1F2" },
  { name: "เหลืองบรรจงคิด", hex: "#FEFCE8" },
];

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
  surfaceStyle: "glow",
  glassOpacity: 50,
  glassBlur: 10,
  bgDimOpacity: 45,
  density: "comfortable",
  locale: "th",
  defaultTab: "overview",
  overviewLayout: "bento",
  autoRefreshSeconds: 0,
  showOverdueBadge: true,
  lineCardBg: "#FFFFFF",
  advanced: { ...DEFAULT_ADVANCED_THEME },
};

const LEGACY_STORAGE_KEY_V1 = "notion_dashboard_settings_v1";
const LEGACY_STORAGE_KEY_V2 = "notion_dashboard_settings_v2";
const STORAGE_KEY = "notion_dashboard_settings_v3";
const BG_IMAGE_STORAGE_KEY = "notion_dashboard_bg_image_v1";

export function loadBgImage(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(BG_IMAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveBgImage(dataUrl: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!dataUrl) {
      window.localStorage.removeItem(BG_IMAGE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BG_IMAGE_STORAGE_KEY, dataUrl);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function resizeImageToDataUrl(
  file: File,
  maxDim: number,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function loadSettings(): DashboardSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const rawV3 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<DashboardSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        advanced: {
          ...DEFAULT_ADVANCED_THEME,
          ...(parsed.advanced ?? {}),
        },
      };
    }

    const rawPrev =
      window.localStorage.getItem(LEGACY_STORAGE_KEY_V2) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawPrev) {
      const parsed = JSON.parse(rawPrev) as Partial<DashboardSettings>;
      const upgraded: DashboardSettings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        surfaceStyle:
          parsed.surfaceStyle === "solid" || !parsed.surfaceStyle
            ? "glow"
            : parsed.surfaceStyle,
        glassOpacity: 50,
        glassBlur: 10,
      };
      saveSettings(upgraded);
      return upgraded;
    }

    return DEFAULT_SETTINGS;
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
