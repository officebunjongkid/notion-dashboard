"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Gauge,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
  Wand2,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import {
  AE_STYLE_RECIPES,
  DEFAULT_ADVANCED_FX,
  LOGO_FX_OPTIONS,
  MOCKUP_FX_OPTIONS,
  PACING_OPTIONS,
  PALETTE_FX_OPTIONS,
  TRANSITION_FX_OPTIONS,
  TYPO_FX_OPTIONS,
  countCustomAdvancedFx,
  type AdvancedMotionFx,
  type AdvancedOverlayFlags,
  type FxOptionMeta,
} from "@/lib/motion/types";
import { FxMiniPreview, FxPreviewStyleTag } from "./FxMiniPreview";

interface AdvancedMotionFxPanelProps {
  value: AdvancedMotionFx;
  onChange: (next: AdvancedMotionFx) => void;
  locale: Locale;
  defaultOpen?: boolean;
  compact?: boolean;
}

type FxTabId =
  | "logo"
  | "typo"
  | "palette"
  | "mockup"
  | "transition"
  | "pacing"
  | "overlays";

const OVERLAY_ITEMS: Array<{
  key: keyof AdvancedOverlayFlags;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
}> = [
  {
    key: "filmGrain",
    labelTh: "Film Grain 35mm",
    labelEn: "35mm Film Grain",
    descTh: "เม็ดเกรนฟิล์มบางๆ ให้ความรู้สึกภาพยนตร์",
    descEn: "Subtle 35mm analog film grain texture",
  },
  {
    key: "vignette",
    labelTh: "Vignette ขอบมืด",
    labelEn: "Optical Vignette",
    descTh: "ขอบเฟรมไล่เงามืดดึงสายตาเข้ากลางจอ",
    descEn: "Soft cinematic lens vignette",
  },
  {
    key: "edgeTickers",
    labelTh: "แถบอักษรขอบ 90°",
    labelEn: "90° Edge Tickers",
    descTh: "ตัวอักษรแนวตั้งวิ่งสวนทางขอบซ้าย-ขวา",
    descEn: "Dual vertical scrolling edge strips",
  },
  {
    key: "hudGuides",
    labelTh: "HUD + Timecode",
    labelEn: "Studio HUD + TC",
    descTh: "เส้นกากบาทมุมจอ + ตัวเลข Timecode วิ่งจริง",
    descEn: "Corner crosshairs + live REC timecode",
  },
  {
    key: "chromaticPop",
    labelTh: "RGB Chromatic Pop",
    labelEn: "RGB Chromatic Pop",
    descTh: "แฟลชแยกสีแดง-ฟ้าทุกจังหวะตัดฉาก",
    descEn: "RGB split flash synced to shot cuts",
  },
  {
    key: "scanlines",
    labelTh: "CRT Scanlines",
    labelEn: "Monitor Scanlines",
    descTh: "เส้นสแกนแนวนอนสไตล์จอมอนิเตอร์สตูดิโอ",
    descEn: "Subtle studio monitor scanlines",
  },
  {
    key: "ambientAurora",
    labelTh: "Aurora Light Leak",
    labelEn: "Aurora Light Leak",
    descTh: "แสงฟุ้งสีแบรนด์เคลื่อนไหวช้าๆ รอบจอ",
    descEn: "Breathing brand-colored light leak",
  },
];

function FxVisualCardGrid<T extends string>({
  value,
  options,
  locale,
  onSelect,
}: {
  value: T;
  options: FxOptionMeta<T>[];
  locale: Locale;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
              active
                ? "border-emerald-500 bg-emerald-500/[0.06] ring-1 ring-emerald-500/40 dark:border-emerald-400 dark:bg-emerald-400/[0.08]"
                : "border-slate-900/10 bg-white/70 hover:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25"
            }`}
          >
            {/* Live Animated Visual Preview Stage */}
            <div className="relative h-16 w-full overflow-hidden border-b border-slate-900/[0.08] dark:border-white/[0.08]">
              <FxMiniPreview id={opt.id} />
              {opt.badge && (
                <span className="absolute top-1.5 left-1.5 rounded bg-emerald-500 px-1.5 py-0.5 font-mono text-[8px] font-bold text-[#07110B] shadow-xs">
                  {opt.badge}
                </span>
              )}
              {active && (
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
            </div>

            {/* Label & Description */}
            <div className="flex flex-1 flex-col justify-between p-2">
              <p className="text-[11px] font-semibold leading-tight text-slate-900 dark:text-white">
                {locale === "th" ? opt.labelTh : opt.labelEn}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? opt.descTh : opt.descEn}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function AdvancedMotionFxPanel({
  value,
  onChange,
  locale,
  defaultOpen = false,
  compact = false,
}: AdvancedMotionFxPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<FxTabId>("logo");
  const customCount = countCustomAdvancedFx(value);

  const tabs: Array<{
    id: FxTabId;
    labelTh: string;
    labelEn: string;
    icon: React.ReactNode;
    isCustom: boolean;
  }> = [
    {
      id: "logo",
      labelTh: "โลโก้",
      labelEn: "Logo",
      icon: <Sparkles className="h-3 w-3" />,
      isCustom: value.logoFx !== "auto",
    },
    {
      id: "typo",
      labelTh: "ตัวอักษร",
      labelEn: "Type",
      icon: <Type className="h-3 w-3" />,
      isCustom: value.typoFx !== "auto",
    },
    {
      id: "palette",
      labelTh: "คู่สี",
      labelEn: "Palette",
      icon: <Palette className="h-3 w-3" />,
      isCustom: value.paletteFx !== "auto",
    },
    {
      id: "mockup",
      labelTh: "Mockup",
      labelEn: "Mockup",
      icon: <ImageIcon className="h-3 w-3" />,
      isCustom: value.mockupFx !== "auto",
    },
    {
      id: "transition",
      labelTh: "Transition",
      labelEn: "Cuts",
      icon: <Wand2 className="h-3 w-3" />,
      isCustom: value.transitionFx !== "auto",
    },
    {
      id: "pacing",
      labelTh: "จังหวะ",
      labelEn: "Pacing",
      icon: <Gauge className="h-3 w-3" />,
      isCustom: value.pacing !== "auto",
    },
    {
      id: "overlays",
      labelTh: "Overlays",
      labelEn: "Post-FX",
      icon: <Layers className="h-3 w-3" />,
      isCustom:
        value.overlays.vignette ||
        value.overlays.scanlines ||
        value.overlays.edgeTickers ||
        value.overlays.hudGuides ||
        value.overlays.chromaticPop ||
        value.overlays.ambientAurora,
    },
  ];

  function toggleOverlay(key: keyof AdvancedOverlayFlags) {
    onChange({
      ...value,
      overlays: {
        ...value.overlays,
        [key]: !value.overlays[key],
      },
    });
  }

  function handleResetAll() {
    onChange({
      ...DEFAULT_ADVANCED_FX,
      overlays: { ...DEFAULT_ADVANCED_FX.overlays },
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-900/[0.02] dark:border-white/10 dark:bg-white/[0.03]">
      <FxPreviewStyleTag />

      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.02]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                {locale === "th"
                  ? "Advanced · ปรับแต่งลูกเล่น Animation"
                  : "Advanced · Custom Motion FX Studio"}
              </span>
              {customCount > 0 ? (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                  CUSTOM · {customCount} FX
                </span>
              ) : (
                <span className="rounded-full bg-slate-900/[0.06] px-2 py-0.5 font-mono text-[9px] font-medium text-slate-500 dark:bg-white/[0.08] dark:text-[#9DA2AE]">
                  {locale === "th" ? "มีพรีวิวทุกท่า" : "LIVE PREVIEWS"}
                </span>
              )}
            </div>
            {!compact && (
              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-[#8E929B]">
                {locale === "th"
                  ? "ดูพรีวิวลูกเล่นแต่ละแบบแล้วเลือกผสมเองได้อิสระ (โลโก้ · ตัวอักษร · คู่สี · Mockup · Transition · Overlay)"
                  : "Preview & mix granular Logo, Type, Palette, Mockup, Transition & Post-FX"}
              </p>
            )}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="space-y-3.5 border-t border-slate-900/[0.08] p-3.5 dark:border-white/[0.08]">
          {/* Section A: 1-Click AE Reference Recipes with Live Visual Thumbnails */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#9DA2AE]">
                <Sparkles className="h-3 w-3 text-emerald-500" />
                <span>
                  {locale === "th"
                    ? "สูตรลูกเล่น AE สำเร็จรูป (กดเพื่อโหลดแล้วปรับต่อได้)"
                    : "1-Click AE Reference Recipes"}
                </span>
              </span>
              {customCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2 py-0.5 text-[10px] font-medium text-slate-500 transition hover:border-slate-900/30 hover:text-slate-900 dark:border-white/10 dark:text-[#9DA2AE] dark:hover:border-white/30 dark:hover:text-white"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>{locale === "th" ? "รีเซ็ตทั้งหมด" : "Reset All"}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {AE_STYLE_RECIPES.map((recipe) => {
                const isMatched =
                  value.logoFx === recipe.fx.logoFx &&
                  value.typoFx === recipe.fx.typoFx &&
                  value.paletteFx === recipe.fx.paletteFx &&
                  value.mockupFx === recipe.fx.mockupFx;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...recipe.fx,
                        overlays: { ...recipe.fx.overlays },
                      })
                    }
                    className={`flex items-center gap-2.5 overflow-hidden rounded-xl border p-1.5 text-left transition ${
                      isMatched
                        ? "border-emerald-500 bg-emerald-500/[0.07] dark:border-emerald-400"
                        : "border-slate-900/10 bg-white/75 hover:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/30"
                    }`}
                  >
                    <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-black/10 dark:border-white/10">
                      <FxMiniPreview id={recipe.id} />
                    </div>
                    <div className="min-w-0 flex-1 pr-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-semibold text-slate-900 dark:text-white">
                          {recipe.name}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-500 dark:text-[#8E929B]">
                        {locale === "th" ? recipe.descTh : recipe.descEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section B: Clean Category Tabs */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.05]">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                      active
                        ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                        : "text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                    }`}
                  >
                    {tab.icon}
                    <span>{locale === "th" ? tab.labelTh : tab.labelEn}</span>
                    {tab.isCustom && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? "bg-emerald-400 dark:bg-emerald-600" : "bg-emerald-500"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Visual Preview Grid */}
            <div>
              {activeTab === "logo" && (
                <FxVisualCardGrid
                  value={value.logoFx}
                  options={LOGO_FX_OPTIONS}
                  locale={locale}
                  onSelect={(logoFx) => onChange({ ...value, logoFx })}
                />
              )}
              {activeTab === "typo" && (
                <FxVisualCardGrid
                  value={value.typoFx}
                  options={TYPO_FX_OPTIONS}
                  locale={locale}
                  onSelect={(typoFx) => onChange({ ...value, typoFx })}
                />
              )}
              {activeTab === "palette" && (
                <FxVisualCardGrid
                  value={value.paletteFx}
                  options={PALETTE_FX_OPTIONS}
                  locale={locale}
                  onSelect={(paletteFx) => onChange({ ...value, paletteFx })}
                />
              )}
              {activeTab === "mockup" && (
                <FxVisualCardGrid
                  value={value.mockupFx}
                  options={MOCKUP_FX_OPTIONS}
                  locale={locale}
                  onSelect={(mockupFx) => onChange({ ...value, mockupFx })}
                />
              )}
              {activeTab === "transition" && (
                <FxVisualCardGrid
                  value={value.transitionFx}
                  options={TRANSITION_FX_OPTIONS}
                  locale={locale}
                  onSelect={(transitionFx) => onChange({ ...value, transitionFx })}
                />
              )}
              {activeTab === "pacing" && (
                <FxVisualCardGrid
                  value={value.pacing}
                  options={PACING_OPTIONS}
                  locale={locale}
                  onSelect={(pacing) => onChange({ ...value, pacing })}
                />
              )}
              {activeTab === "overlays" && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {OVERLAY_ITEMS.map((item) => {
                    const active = value.overlays[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleOverlay(item.key)}
                        className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
                          active
                            ? "border-emerald-500 bg-emerald-500/[0.06] ring-1 ring-emerald-500/40 dark:border-emerald-400 dark:bg-emerald-400/[0.08]"
                            : "border-slate-900/10 bg-white/70 hover:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25"
                        }`}
                      >
                        <div className="relative h-14 w-full overflow-hidden border-b border-slate-900/[0.08] dark:border-white/[0.08]">
                          <FxMiniPreview id={item.key} />
                          {active && (
                            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <p className="text-[11px] font-semibold leading-tight text-slate-900 dark:text-white">
                            {locale === "th" ? item.labelTh : item.labelEn}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-500 dark:text-[#8E929B]">
                            {locale === "th" ? item.descTh : item.descEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Section C: Active Custom FX Summary Strip */}
          {customCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-2.5 py-2">
              <span className="font-mono text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                {locale === "th" ? "กำลังใช้งาน:" : "ACTIVE:"}
              </span>
              {value.logoFx !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("logo")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Logo: {value.logoFx}
                </button>
              )}
              {value.typoFx !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("typo")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Type: {value.typoFx}
                </button>
              )}
              {value.paletteFx !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("palette")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Palette: {value.paletteFx}
                </button>
              )}
              {value.mockupFx !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("mockup")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Mockup: {value.mockupFx}
                </button>
              )}
              {value.transitionFx !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("transition")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Cut: {value.transitionFx}
                </button>
              )}
              {value.pacing !== "auto" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("pacing")}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 shadow-2xs dark:bg-white/10 dark:text-white"
                >
                  Pace: {value.pacing}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
