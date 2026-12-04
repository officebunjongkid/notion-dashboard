"use client";

import {
  Check,
  Database,
  Download,
  Globe,
  Palette,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { getDict } from "@/lib/i18n";
import {
  ACCENT_PRESETS,
  DEFAULT_SETTINGS,
  type AutoRefreshSeconds,
  type DashboardSettings,
  type DensityMode,
  type Locale,
  type OverviewLayout,
  type SurfaceStyle,
  type ThemeMode,
} from "@/lib/settings";
import type { DashboardData, TaskItem } from "@/types/dashboard";

interface SettingsViewProps {
  settings: DashboardSettings;
  data: DashboardData;
  filteredTasks: TaskItem[];
  onUpdate: (patch: Partial<DashboardSettings>) => void;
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
  settings,
  data,
  filteredTasks,
  onUpdate,
  onReset,
}: SettingsViewProps) {
  const t = getDict(settings.locale).settings;
  const nav = getDict(settings.locale).nav;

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
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-[#8E929B]">
              {t.surfaceStyle}
            </label>
            <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs dark:bg-[#1A1C21]">
              {(
                [
                  { id: "solid", label: t.surfaceSolid },
                  { id: "grid", label: t.surfaceGrid },
                  { id: "glow", label: t.surfaceGlow },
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
                  <option value="overview">{nav.overview}</option>
                  <option value="tasks">{nav.tasks}</option>
                  <option value="projects">{nav.projects}</option>
                  <option value="team">{nav.team}</option>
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
            onClick={onReset}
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
    </section>
  );
}
