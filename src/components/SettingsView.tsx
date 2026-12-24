"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Globe,
  ImagePlus,
  KeyRound,
  Loader2,
  Palette,
  RotateCcw,
  Sliders,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getDict } from "@/lib/i18n";
import {
  canAccessBrandTools,
  canAccessSlideStudio,
  canAccessVideoStudio,
  canViewExecutiveStats,
} from "@/lib/rbac";
import type { AppUser } from "@/types/auth";
import {
  ACCENT_PRESETS,
  DEFAULT_ADVANCED_THEME,
  DEFAULT_LINE_CARD_STYLE,
  DEFAULT_SETTINGS,
  LINE_CARD_BG_PRESETS,
  LINE_CARD_BORDER_PRESETS,
  LINE_CARD_GRADIENT_PRESETS,
  loadLineCardBgImage,
  resizeImageToDataUrl,
  saveLineCardBgImage,
  type AdvancedThemeSettings,
  type AutoRefreshSeconds,
  type DashboardSettings,
  type DensityMode,
  type LineCardStyle,
  type Locale,
  type OverviewLayout,
  type SurfaceStyle,
  type ThemeMode,
} from "@/lib/settings";
import type { DashboardData, TaskItem } from "@/types/dashboard";

interface SettingsViewProps {
  currentUser: AppUser;
  settings: DashboardSettings;
  data: DashboardData;
  filteredTasks: TaskItem[];
  bgImage: string | null;
  onUpdate: (patch: Partial<DashboardSettings>) => void;
  onBgImageChange: (dataUrl: string | null) => void;
  onAvatarChange: (avatarUrl: string | null) => void;
  onReset: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function SettingsView({
  currentUser,
  settings,
  data,
  filteredTasks,
  bgImage,
  onUpdate,
  onBgImageChange,
  onAvatarChange,
  onReset,
}: SettingsViewProps) {
  const t = getDict(settings.locale).settings;
  const nav = getDict(settings.locale).nav;
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const lineBgInputRef = useRef<HTMLInputElement | null>(null);
  const [lineCardBgImg, setLineCardBgImg] = useState<string | null>(null);
  const [lineCardBgError, setLineCardBgError] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    setLineCardBgImg(loadLineCardBgImage());
  }, []);

  const currentLineCardStyle: LineCardStyle = {
    ...DEFAULT_LINE_CARD_STYLE,
    bgColor: settings.lineCardBg || DEFAULT_LINE_CARD_STYLE.bgColor,
    ...(settings.lineCardStyle ?? {}),
  };

  function updateLineCardStyle(patch: Partial<LineCardStyle>) {
    const next: LineCardStyle = { ...currentLineCardStyle, ...patch };
    onUpdate({
      lineCardBg: next.bgColor,
      lineCardStyle: next,
    });
  }

  async function handleLineCardBgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLineCardBgError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 960, 0.8);
      saveLineCardBgImage(dataUrl);
      setLineCardBgImg(dataUrl);
      updateLineCardStyle({
        bgMode: "image",
        glassStyle:
          currentLineCardStyle.glassStyle === "none"
            ? "dark"
            : currentLineCardStyle.glassStyle,
      });
    } catch {
      setLineCardBgError("อัปโหลดรูปไม่สำเร็จ กรุณาใช้ไฟล์ JPG หรือ PNG");
    } finally {
      e.target.value = "";
    }
  }

  // Self-service avatar upload state
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const adv: AdvancedThemeSettings = {
    ...DEFAULT_ADVANCED_THEME,
    ...(settings.advanced ?? {}),
  };

  const hasAdvancedOverrides =
    JSON.stringify(adv) !== JSON.stringify(DEFAULT_ADVANCED_THEME);

  function updateAdvanced(patch: Partial<AdvancedThemeSettings>) {
    onUpdate({ advanced: { ...adv, ...patch } });
  }

  function resetAdvanced() {
    onUpdate({ advanced: { ...DEFAULT_ADVANCED_THEME } });
  }

  async function saveAvatarToServer(nextUrl: string | null) {
    setAvatarSaving(true);
    setAvatarError(null);
    setAvatarSuccess(null);
    try {
      const res = await fetch(`/api/admin/members/${currentUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: nextUrl }),
      });
      const json = (await res.json()) as {
        member?: { avatarUrl?: string | null };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "อัปเดตรูปโปรไฟล์ไม่สำเร็จ");
      }
      onAvatarChange(json.member?.avatarUrl ?? nextUrl);
      setAvatarSuccess(
        nextUrl ? "อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว" : "ลบรูปโปรไฟล์เรียบร้อยแล้ว"
      );
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "อัปเดตรูปโปรไฟล์ไม่สำเร็จ"
      );
    } finally {
      setAvatarSaving(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256, 0.82);
      await saveAvatarToServer(dataUrl);
    } catch {
      setAvatarError("ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองไฟล์ JPG หรือ PNG");
    } finally {
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  // Self-service password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError("กรุณากรอกรหัสผ่านปัจจุบัน");
      return;
    }
    if (newPassword.length < 6) {
      setPwError("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }
    if (newPassword === currentPassword) {
      setPwError("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(json.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwSuccess("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว (ใช้รหัสใหม่ในการล็อกอินครั้งถัดไป)");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleBgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 1600, 0.78);
      onBgImageChange(dataUrl);
    } catch {
      // Ignore invalid image errors
    } finally {
      if (bgInputRef.current) bgInputRef.current.value = "";
    }
  }

  function handleExportCsv() {
    const header = ["Task", "Status", "Department", "Projects", "Assignees", "DueDate"];
    const rows = filteredTasks.map((task) => [
      escapeCsvCell(task.title),
      escapeCsvCell(task.status),
      escapeCsvCell(task.department ?? ""),
      escapeCsvCell(task.projectTitles.join("; ")),
      escapeCsvCell(task.assignees.join("; ")),
      escapeCsvCell(task.dueDate ? task.dueDate.slice(0, 10) : ""),
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    downloadFile(
      `notion-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  }

  function handleExportJson() {
    downloadFile(
      `notion-snapshot-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(data, null, 2),
      "application/json"
    );
  }

  return (
    <section className="space-y-4">
      <div className="rounded-[24px] bento-card p-5">
        <h2 className="text-base font-medium text-slate-900 dark:text-[#F5F6F8]">
          {t.title}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#8E929B]">
          {t.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 1. Appearance & Custom Theme */}
        <div className="rounded-[24px] bento-card p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4" style={{ color: settings.accentColor }} />
            <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
              {t.appearanceTitle}
            </h3>
          </div>

          {/* Theme Mode */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {t.themeMode}
            </label>
            <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
              {(
                [
                  { id: "dark", label: t.themeDark },
                  { id: "light", label: t.themeLight },
                  { id: "system", label: t.themeSystem },
                ] as Array<{ id: ThemeMode; label: string }>
              ).map((opt) => {
                const active = settings.themeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ themeMode: opt.id })}
                    className={`rounded-full px-3.5 py-1.5 font-medium transition ${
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

          {/* Accent Color Presets + Custom Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {t.accentColor}
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const active =
                  settings.accentColor.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => onUpdate({ accentColor: preset.hex })}
                    title={preset.name}
                    className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/15 transition hover:scale-105"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                  </button>
                );
              })}

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bento-subcard px-3 py-1.5 text-xs text-slate-700 dark:text-[#F5F6F8]">
                <input
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => onUpdate({ accentColor: e.target.value })}
                  className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span>{t.customColor}</span>
                <span className="font-mono text-[11px] text-slate-400 dark:text-[#8E929B]">
                  {settings.accentColor.toUpperCase()}
                </span>
              </label>
            </div>
          </div>

          {/* Surface Style */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {t.surfaceStyle}
            </label>
            <div className="inline-flex flex-wrap rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
              {(
                [
                  { id: "solid", label: t.surfaceSolid },
                  { id: "grid", label: t.surfaceGrid },
                  { id: "glow", label: t.surfaceGlow },
                  { id: "image", label: t.surfaceImage },
                ] as Array<{ id: SurfaceStyle; label: string }>
              ).map((opt) => {
                const active = settings.surfaceStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ surfaceStyle: opt.id })}
                    className={`rounded-full px-3.5 py-1.5 font-medium transition ${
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

            {/* Custom Background Image Upload */}
            <div className="rounded-[16px] bento-subcard p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
                  {t.bgImageLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={bgInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleBgUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => bgInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-[#111316]"
                  >
                    <ImagePlus className="h-3 w-3" />
                    {t.uploadBg}
                  </button>
                  {bgImage && (
                    <button
                      type="button"
                      onClick={() => onBgImageChange(null)}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t.removeBg}
                    </button>
                  )}
                </div>
              </div>

              {bgImage && (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bgImage}
                    alt="Background preview"
                    className="h-12 w-20 shrink-0 rounded-lg border border-white/10 object-cover"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>{t.bgDim}</span>
                      <span className="tabular-nums">{settings.bgDimOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={settings.bgDimOpacity}
                      onChange={(e) =>
                        onUpdate({ bgDimOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Glassmorphism Opacity & Blur */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#8E929B]">
                {t.glassTitle}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onUpdate({ glassOpacity: 100, glassBlur: 0 })}
                  className="rounded-full bento-subcard px-2.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                >
                  {t.glassPresetSolid}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ glassOpacity: 55, glassBlur: 16 })}
                  className="rounded-full bento-subcard px-2.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                >
                  {t.glassPresetClear}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ glassOpacity: 72, glassBlur: 24 })}
                  className="rounded-full bento-subcard px-2.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                >
                  {t.glassPresetFrosted}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-[16px] bento-subcard p-3 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                  <span>{t.glassOpacity}</span>
                  <span className="tabular-nums">{settings.glassOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  value={settings.glassOpacity}
                  onChange={(e) =>
                    onUpdate({ glassOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-blue-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                  <span>{t.glassBlur}</span>
                  <span className="tabular-nums">{settings.glassBlur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={32}
                  value={settings.glassBlur}
                  onChange={(e) =>
                    onUpdate({ glassBlur: Number(e.target.value) })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Density */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {t.density}
            </label>
            <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
              {(
                [
                  { id: "comfortable", label: t.densityComfortable },
                  { id: "compact", label: t.densityCompact },
                ] as Array<{ id: DensityMode; label: string }>
              ).map((opt) => {
                const active = settings.density === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ density: opt.id })}
                    className={`rounded-full px-3.5 py-1.5 font-medium transition ${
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

          {/* Collapsible Advance Theme Customizer */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-white/10">
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 rounded-xl bento-subcard px-3.5 py-2.5 text-left text-xs font-medium text-slate-800 transition hover:border-slate-900/20 dark:text-[#F5F6F8] dark:hover:border-white/20 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5" style={{ color: settings.accentColor }} />
                <span>Advance (ตั้งค่าระดับสูง)</span>
                {hasAdvancedOverrides && (
                  <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-300">
                    กำหนดเอง
                  </span>
                )}
              </span>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {advancedOpen && (
              <div className="mt-3 space-y-4 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-black/20">
                {/* Quick Pro Presets */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                      พรีเซ็ตโทนสีด่วน
                    </span>
                    {hasAdvancedOverrides && (
                      <button
                        type="button"
                        onClick={resetAdvanced}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        รีเซ็ต Advance
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          label: "Default",
                          apply: () => resetAdvanced(),
                        },
                        {
                          label: "Midnight Carbon",
                          apply: () =>
                            onUpdate({
                              themeMode: "dark",
                              accentColor: "#3B82F6",
                              advanced: {
                                ...DEFAULT_ADVANCED_THEME,
                                canvasBg: "#050608",
                                cardBg: "#111318",
                                subcardBg: "#1A1D24",
                                borderColor: "#262A34",
                                inputBg: "#0B0D12",
                                glowColor: "#2563EB",
                                cardRadius: 20,
                              },
                            }),
                        },
                        {
                          label: "Warm Paper",
                          apply: () =>
                            onUpdate({
                              themeMode: "light",
                              accentColor: "#D97706",
                              advanced: {
                                ...DEFAULT_ADVANCED_THEME,
                                canvasBg: "#F6F3EC",
                                cardBg: "#FFFDF9",
                                subcardBg: "#F1ECE1",
                                borderColor: "#E4DCCB",
                                inputBg: "#FFFFFF",
                                textColor: "#1F1D1A",
                                glowColor: "#F59E0B",
                                cardRadius: 18,
                              },
                            }),
                        },
                        {
                          label: "Nordic Slate",
                          apply: () =>
                            onUpdate({
                              themeMode: "dark",
                              accentColor: "#06B6D4",
                              advanced: {
                                ...DEFAULT_ADVANCED_THEME,
                                canvasBg: "#0B1220",
                                cardBg: "#132036",
                                subcardBg: "#1B2B46",
                                borderColor: "#2A3E5E",
                                inputBg: "#0E182A",
                                glowColor: "#0EA5E9",
                                cardRadius: 22,
                              },
                            }),
                        },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={preset.apply}
                        className="rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-900/20 dark:text-[#D1D5DB] dark:hover:border-white/20 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Per-Element Color Pickers */}
                <div className="space-y-2">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    ปรับสีเฉพาะจุด (ว่าง = Auto ตามธีม)
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        { key: "canvasBg", label: "พื้นหลังหลัก (Canvas)", fallback: "#0B0C0E" },
                        { key: "cardBg", label: "พื้นการ์ดหลัก (Card)", fallback: "#22252D" },
                        { key: "subcardBg", label: "การ์ดย่อย / ปุ่มรอง", fallback: "#363A44" },
                        { key: "borderColor", label: "เส้นขอบการ์ด (Border)", fallback: "#3F4452" },
                        { key: "inputBg", label: "ช่องกรอกข้อมูล (Input)", fallback: "#14161C" },
                        { key: "textColor", label: "สีตัวอักษรหลัก (Text)", fallback: "#F5F6F8" },
                        { key: "glowColor", label: "สีแสงฟุ้งรอง (Glow)", fallback: settings.accentColor },
                      ] as Array<{
                        key: keyof Pick<
                          AdvancedThemeSettings,
                          | "canvasBg"
                          | "cardBg"
                          | "subcardBg"
                          | "borderColor"
                          | "inputBg"
                          | "textColor"
                          | "glowColor"
                        >;
                        label: string;
                        fallback: string;
                      }>
                    ).map((item) => {
                      const val = adv[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/70 px-2.5 py-1.5 dark:border-white/10 dark:bg-white/5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <input
                              type="color"
                              value={val || item.fallback}
                              onChange={(e) =>
                                updateAdvanced({ [item.key]: e.target.value })
                              }
                              aria-label={item.label}
                              className="h-6 w-6 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-medium text-slate-800 dark:text-[#F5F6F8]">
                                {item.label}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400">
                                {val || "Auto"}
                              </p>
                            </div>
                          </div>
                          {val && (
                            <button
                              type="button"
                              onClick={() => updateAdvanced({ [item.key]: "" })}
                              className="rounded-md px-1.5 py-0.5 text-[10px] text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                            >
                              Auto
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Shape, Glass & Font Scale Sliders */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>ความโค้งมนการ์ด (Radius)</span>
                      <span className="tabular-nums">{adv.cardRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={32}
                      value={adv.cardRadius}
                      onChange={(e) =>
                        updateAdvanced({ cardRadius: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>ความหนาเส้นขอบ (Border)</span>
                      <span className="tabular-nums">{adv.borderWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.5}
                      value={adv.borderWidth}
                      onChange={(e) =>
                        updateAdvanced({ borderWidth: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>ความอิ่มสีกระจก (Saturate)</span>
                      <span className="tabular-nums">{adv.glassSaturate}%</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={240}
                      step={5}
                      value={adv.glassSaturate}
                      onChange={(e) =>
                        updateAdvanced({ glassSaturate: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>ขนาดตัวอักษรรวม (Scale)</span>
                      <span className="tabular-nums">{adv.fontScale}%</span>
                    </div>
                    <input
                      type="range"
                      min={90}
                      max={115}
                      step={1}
                      value={adv.fontScale}
                      onChange={(e) =>
                        updateAdvanced({ fontScale: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Language & Behavior */}
        <div className="space-y-4">
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4" style={{ color: settings.accentColor }} />
              <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                {t.languageTitle}
              </h3>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 dark:text-[#8E929B]">
                {t.language}
              </span>
              <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
                {(
                  [
                    { id: "th", label: "ภาษาไทย (TH)" },
                    { id: "en", label: "English (EN)" },
                  ] as Array<{ id: Locale; label: string }>
                ).map((opt) => {
                  const active = settings.locale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdate({ locale: opt.id })}
                      className={`rounded-full px-3.5 py-1.5 font-medium transition ${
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
          </div>

          <div className="rounded-[24px] bento-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4" style={{ color: settings.accentColor }} />
              <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                {t.behaviorTitle}
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs text-slate-500 dark:text-[#8E929B]">
                  {t.defaultTab}
                </label>
                <select
                  value={settings.defaultTab}
                  onChange={(e) =>
                    onUpdate({
                      defaultTab: e.target.value as DashboardSettings["defaultTab"],
                    })
                  }
                  className="w-full rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="my_overview">{nav.my_overview}</option>
                  <option value="office">{nav.office}</option>
                  <option value="overview">{nav.overview}</option>
                  <option value="submit">{nav.submit}</option>
                  <option value="hub">{nav.hub}</option>
                  {canViewExecutiveStats(currentUser) && (
                    <option value="executive">{nav.executive}</option>
                  )}
                  <option value="workspace">{nav.workspace}</option>
                  {canAccessSlideStudio(currentUser) && (
                    <option value="slides">{nav.slides}</option>
                  )}
                  {canAccessBrandTools(currentUser) && (
                    <option value="brand">{nav.brand}</option>
                  )}
                  {canAccessVideoStudio(currentUser) && (
                    <option value="video">{nav.video}</option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-500 dark:text-[#8E929B]">
                  {t.defaultLayout}
                </label>
                <select
                  value={settings.overviewLayout}
                  onChange={(e) =>
                    onUpdate({
                      overviewLayout: e.target.value as OverviewLayout,
                    })
                  }
                  className="w-full rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="bento">Bento</option>
                  <option value="split">Split</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 dark:text-[#8E929B]">
                {t.autoRefresh}
              </span>
              <select
                value={settings.autoRefreshSeconds}
                onChange={(e) =>
                  onUpdate({
                    autoRefreshSeconds: Number(
                      e.target.value
                    ) as AutoRefreshSeconds,
                  })
                }
                className="rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-700 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                <option value={0}>{t.refreshOff}</option>
                <option value={60}>1 min</option>
                <option value={300}>5 min</option>
                <option value={900}>15 min</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] bento-subcard px-3.5 py-2.5 text-xs text-slate-700 dark:text-[#F5F6F8]">
              <span>{t.showOverdueBadge}</span>
              <input
                type="checkbox"
                checked={settings.showOverdueBadge}
                onChange={(e) =>
                  onUpdate({ showOverdueBadge: e.target.checked })
                }
                className="h-4 w-4 rounded accent-blue-500"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 2.5 Account Profile & Security — Avatar + Change Password */}
      <div className="rounded-[24px] bento-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" style={{ color: settings.accentColor }} />
            <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
              โปรไฟล์ & ความปลอดภัยบัญชี
            </h3>
          </div>
          <span className="rounded-full bento-subcard px-3 py-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
            {currentUser.email}
          </span>
        </div>

        {/* Profile Avatar Upload */}
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200/70 pb-4 dark:border-white/10">
          {currentUser.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.fullName}
              className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-200/80 dark:ring-white/15"
            />
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-full text-xl font-semibold text-white shadow-sm"
              style={{ backgroundColor: settings.accentColor }}
            >
              {(currentUser.fullName || currentUser.email).slice(0, 1).toUpperCase()}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
              รูปโปรไฟล์ ({currentUser.fullName})
            </p>
            <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              รองรับ JPG / PNG / WebP ระบบจะย่อขนาดอัตโนมัติและแสดงบนแถบเมนูและตารางทีม
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAvatarUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={avatarSaving}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-800 transition hover:border-slate-900/20 disabled:opacity-50 dark:text-[#F5F6F8]"
              >
                {avatarSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                {avatarSaving ? "กำลังอัปโหลด..." : "เปลี่ยนรูปโปรไฟล์"}
              </button>
              {currentUser.avatarUrl && (
                <button
                  type="button"
                  disabled={avatarSaving}
                  onClick={() => void saveAvatarToServer(null)}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ลบรูป
                </button>
              )}
            </div>
            {avatarError && (
              <p className="text-[11px] text-rose-500">{avatarError}</p>
            )}
            {avatarSuccess && (
              <p className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                <Check className="h-3 w-3" />
                {avatarSuccess}
              </p>
            )}
          </div>
        </div>

        {/* Personal LINE Submission Card Studio (Solid / Gradient / Photo BG + Glassmorphism + Border + Badge) */}
        {(() => {
          const st = currentLineCardStyle;
          const alphaHex = Math.round((Math.max(40, Math.min(98, st.glassOpacity)) / 100) * 255)
            .toString(16)
            .padStart(2, "0")
            .toUpperCase();
          const glassBase =
            st.glassStyle === "dark"
              ? "#0F172A"
              : st.glassStyle === "violet"
              ? "#1E1B4B"
              : st.glassStyle === "light"
              ? "#FFFFFF"
              : "";
          const effectiveHex = glassBase
            ? glassBase
            : st.bgMode === "gradient"
            ? st.gradientStart
            : st.bgColor;
          const h = effectiveHex.replace("#", "");
          const r = parseInt(h.slice(0, 2), 16) || 255;
          const g = parseInt(h.slice(2, 4), 16) || 255;
          const b = parseInt(h.slice(4, 6), 16) || 255;
          const isDarkSurface = (r * 299 + g * 587 + b * 114) / 1000 < 145;

          const previewOuterStyle: React.CSSProperties = {
            ...(st.bgMode === "image" && lineCardBgImg
              ? {
                  backgroundImage: `url(${lineCardBgImg})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : st.bgMode === "gradient"
              ? {
                  backgroundImage: `linear-gradient(${st.gradientAngle}deg, ${st.gradientStart}, ${st.gradientEnd})`,
                }
              : { backgroundColor: st.bgColor }),
            ...(st.borderColor && st.borderWidth > 0
              ? {
                  borderColor: st.borderColor,
                  borderWidth: `${st.borderWidth}px`,
                  borderStyle: "solid",
                }
              : {}),
          };

          return (
            <div className="space-y-3.5 border-b border-slate-200/70 pb-5 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                    แต่งการ์ดส่งงาน LINE ของฉัน (LINE Card Studio)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    ใส่รูปพื้นหลัง, ไล่สี, การ์ดรองข้อความแนว Glassmorphism, กรอบสีนีออน และป้ายแท็กส่วนตัวได้ (LINE Flex รองรับ JPG/PNG นิ่ง — ไม่รองรับ GIF/ไฟวิ่ง)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    saveLineCardBgImage(null);
                    setLineCardBgImg(null);
                    updateLineCardStyle({ ...DEFAULT_LINE_CARD_STYLE });
                  }}
                  className="rounded-full bento-subcard px-3 py-1 text-[11px] text-slate-500 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                >
                  รีเซ็ตการ์ด
                </button>
              </div>

              {/* Background Mode Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "solid", label: "สีพื้น (Solid)" },
                    { id: "gradient", label: "ไล่สี (Gradient)" },
                    { id: "image", label: "รูปพื้นหลัง (Photo BG)" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateLineCardStyle({ bgMode: m.id })}
                    className={`rounded-full px-3.5 py-1.5 text-[11px] font-medium transition ${
                      st.bgMode === m.id
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Mode-Specific Controls */}
              {st.bgMode === "solid" && (
                <div className="flex flex-wrap items-center gap-2">
                  {LINE_CARD_BG_PRESETS.map((preset) => {
                    const active = st.bgColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => updateLineCardStyle({ bgColor: preset.hex })}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? "border-slate-900 bg-slate-900/10 text-slate-900 dark:border-white dark:bg-white/15 dark:text-white"
                            : "border-slate-200/80 text-slate-600 dark:border-white/10 dark:text-[#A1A6B0]"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/80 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:text-[#A1A6B0]">
                    <input
                      type="color"
                      value={st.bgColor}
                      onChange={(e) => updateLineCardStyle({ bgColor: e.target.value })}
                      className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span>{st.bgColor.toUpperCase()}</span>
                  </label>
                </div>
              )}

              {st.bgMode === "gradient" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {LINE_CARD_GRADIENT_PRESETS.map((gp) => (
                      <button
                        key={gp.name}
                        type="button"
                        onClick={() =>
                          updateLineCardStyle({
                            gradientStart: gp.start,
                            gradientEnd: gp.end,
                            gradientAngle: gp.angle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-400 dark:border-white/10 dark:text-[#E2E4E9]"
                      >
                        <span
                          className="h-3.5 w-5 rounded-full"
                          style={{
                            backgroundImage: `linear-gradient(${gp.angle}deg, ${gp.start}, ${gp.end})`,
                          }}
                        />
                        <span>{gp.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-[#A1A6B0]">
                    <label className="inline-flex items-center gap-1.5">
                      <span>สีเริ่ม</span>
                      <input
                        type="color"
                        value={st.gradientStart}
                        onChange={(e) => updateLineCardStyle({ gradientStart: e.target.value })}
                        className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <span>สีปลาย</span>
                      <input
                        type="color"
                        value={st.gradientEnd}
                        onChange={(e) => updateLineCardStyle({ gradientEnd: e.target.value })}
                        className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <span>องศา {st.gradientAngle}°</span>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={15}
                        value={st.gradientAngle}
                        onChange={(e) =>
                          updateLineCardStyle({ gradientAngle: Number(e.target.value) })
                        }
                        className="w-24 accent-blue-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              {st.bgMode === "image" && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={lineBgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLineCardBgUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => lineBgInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-[#F5F6F8]"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {lineCardBgImg ? "เปลี่ยนรูปพื้นหลังการ์ด" : "อัปโหลดรูปพื้นหลัง (JPG/PNG)"}
                  </button>
                  {lineCardBgImg && (
                    <button
                      type="button"
                      onClick={() => {
                        saveLineCardBgImage(null);
                        setLineCardBgImg(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบรูปพื้นหลัง
                    </button>
                  )}
                  {lineCardBgError && (
                    <span className="text-[11px] text-rose-500">{lineCardBgError}</span>
                  )}
                </div>
              )}

              {/* Glassmorphism Inner Card + Opacity */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    การ์ดรองข้อความด้านใน (Glassmorphism)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "dark", label: "Glass มืด" },
                        { id: "light", label: "Glass สว่าง" },
                        { id: "violet", label: "Glass ม่วง" },
                        { id: "none", label: "ไม่ใส่การ์ดรอง" },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => updateLineCardStyle({ glassStyle: g.id })}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          st.glassStyle === g.id
                            ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                            : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {st.glassStyle !== "none" && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                      ความทึบการ์ดรองข้อความ: {st.glassOpacity}%
                    </p>
                    <input
                      type="range"
                      min={50}
                      max={95}
                      step={5}
                      value={st.glassOpacity}
                      onChange={(e) =>
                        updateLineCardStyle({ glassOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                )}
              </div>

              {/* Border Frame & Personal Badge Tag */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    กรอบรอบการ์ด (Border Frame)
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {LINE_CARD_BORDER_PRESETS.map((bp) => {
                      const active =
                        st.borderColor.toLowerCase() === bp.hex.toLowerCase();
                      return (
                        <button
                          key={bp.name}
                          type="button"
                          onClick={() =>
                            updateLineCardStyle({
                              borderColor: bp.hex,
                              borderWidth: bp.hex ? (st.borderWidth || 2) : 0,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                            active
                              ? "border-slate-900 bg-slate-900/10 text-slate-900 dark:border-white dark:bg-white/15 dark:text-white"
                              : "border-slate-200/80 text-slate-600 dark:border-white/10 dark:text-[#A1A6B0]"
                          }`}
                        >
                          {bp.hex && (
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: bp.hex }}
                            />
                          )}
                          <span>{bp.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    ป้ายแท็กหัวการ์ด (ไม่บังคับ)
                  </p>
                  <input
                    type="text"
                    maxLength={28}
                    value={st.badgeText}
                    onChange={(e) => updateLineCardStyle({ badgeText: e.target.value })}
                    placeholder="เช่น GRAPHIC TEAM · BUNJONGKID"
                    className="w-full rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8]"
                  />
                </div>
              </div>

              {/* Live LINE Card Preview */}
              <div className="flex items-start gap-2.5 rounded-2xl bg-slate-900/5 p-3.5 dark:bg-black/35">
                {currentUser.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/20"
                  />
                ) : (
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: settings.accentColor }}
                  >
                    {(currentUser.fullName || "U").slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-[#8E929B]">
                    {currentUser.fullName}
                  </p>
                  <div
                    className="max-w-xs overflow-hidden rounded-2xl p-3 shadow-md"
                    style={previewOuterStyle}
                  >
                    <div
                      className={
                        glassBase
                          ? "rounded-xl border p-3 backdrop-blur-sm"
                          : "p-0.5"
                      }
                      style={
                        glassBase
                          ? {
                              backgroundColor: `${glassBase}${alphaHex}`,
                              borderColor: isDarkSurface
                                ? "rgba(255,255,255,0.22)"
                                : "rgba(15,23,42,0.12)",
                              color: isDarkSurface ? "#F8FAFC" : "#1E293B",
                            }
                          : { color: isDarkSurface ? "#F8FAFC" : "#1E293B" }
                      }
                    >
                      {st.badgeText.trim() && (
                        <span
                          className="mb-1.5 inline-block rounded-full px-2.5 py-0.5 text-[9px] font-semibold"
                          style={{
                            backgroundColor: isDarkSurface
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(15,23,42,0.08)",
                          }}
                        >
                          {st.badgeText.trim()}
                        </span>
                      )}
                      <p className="text-[11px] font-semibold">[สรุปส่งงานวันนี้]</p>
                      <p className="mt-1 text-[11px] opacity-90">
                        1) ตัวอย่างงานโปรเจกต์ — [In progress]
                      </p>
                      <p
                        className="mt-1.5 text-[10px]"
                        style={{ color: isDarkSurface ? "#CBD5E1" : "#64748B" }}
                      >
                        ตัวอย่างการ์ดที่จะเด้งในกลุ่ม LINE
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        <p className="text-xs font-medium text-slate-700 dark:text-[#D1D5DB]">
          เปลี่ยนรหัสผ่านบัญชีของฉัน
        </p>

        {currentUser.isDemo ? (
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            กำลังใช้งานโหมด Demo — ฟีเจอร์เปลี่ยนรหัสผ่านเองใช้งานได้บนบัญชี Supabase จริง
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500 dark:text-[#8E929B]">
                  รหัสผ่านปัจจุบัน
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="กรอกรหัสผ่านเดิม"
                  required
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500 dark:text-[#8E929B]">
                  รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="ตั้งรหัสผ่านใหม่"
                  minLength={6}
                  required
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500 dark:text-[#8E929B]">
                  ยืนยันรหัสผ่านใหม่
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="กรอกรหัสใหม่อีกครั้ง"
                  minLength={6}
                  required
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
            </div>

            {pwError && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                {pwError}
              </p>
            )}
            {pwSuccess && (
              <p className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5 shrink-0" />
                {pwSuccess}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={pwSaving}
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: settings.accentColor }}
              >
                {pwSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
                {pwSaving ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3. Data & Export */}
      <div className="rounded-[24px] bento-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4" style={{ color: settings.accentColor }} />
            <h3 className="text-[15px] font-medium text-slate-900 dark:text-[#F5F6F8]">
              {t.dataTitle}
            </h3>
          </div>
          <span className="rounded-full bento-subcard px-3 py-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
            {t.dataMode}: <strong className="text-slate-800 dark:text-white">{data.mode}</strong> ·{" "}
            {data.projects.length} projects · {data.tasks.length} tasks · {data.team.length} team
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-full bento-subcard px-4 py-2 text-xs font-medium text-slate-800 transition hover:border-slate-900/20 dark:text-[#F5F6F8] dark:hover:border-white/15"
          >
            <Download className="h-3.5 w-3.5" />
            {t.exportCsv}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-full bento-subcard px-4 py-2 text-xs font-medium text-slate-800 transition hover:border-slate-900/20 dark:text-[#F5F6F8] dark:hover:border-white/15"
          >
            <Download className="h-3.5 w-3.5" />
            {t.exportJson}
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            disabled={
              JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS)
            }
            className="ml-auto inline-flex items-center gap-2 rounded-full border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetDefaults}
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={resetConfirmOpen}
        title={
          settings.locale === "th"
            ? "คืนค่าการตั้งค่าทั้งหมด?"
            : "Reset all dashboard settings?"
        }
        description={
          settings.locale === "th"
            ? "การตั้งค่าธีม สี และเลย์เอาต์ทั้งหมดจะกลับเป็นค่าเริ่มต้น"
            : "All theme, color, and layout preferences will return to defaults."
        }
        confirmLabel={settings.locale === "th" ? "คืนค่าเริ่มต้น" : "Reset"}
        cancelLabel={settings.locale === "th" ? "ยกเลิก" : "Cancel"}
        danger
        onConfirm={() => {
          setResetConfirmOpen(false);
          onReset();
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </section>
  );
}
