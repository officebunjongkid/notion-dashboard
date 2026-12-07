"use client";

import type { ReactNode } from "react";
import { getReadableTextColor } from "@/lib/brand/color-engine";
import {
  getEffectiveColorRatios,
  resolveTemplateConfig,
} from "@/lib/brand/deck-slides";
import type { BrandProject, SlideContentOverride } from "@/lib/brand/types";

interface EditorialSlideFrameProps {
  project: BrandProject;
  slideId?: string;
  slideNumber: number;
  chapterLabel: string;
  title: string;
  description: string;
  footnote?: string;
  headingFont: string;
  theme?: "light" | "dark";
  onUpdateSlide?: (patch: Partial<SlideContentOverride>) => void;
  children: ReactNode;
}

export function EditorialSlideFrame({
  project,
  slideId,
  slideNumber,
  chapterLabel,
  title,
  description,
  footnote,
  headingFont,
  theme = "light",
  onUpdateSlide,
  children,
}: EditorialSlideFrameProps) {
  const tpl = resolveTemplateConfig(project);
  const override = slideId ? project.slideOverrides?.[slideId] : undefined;

  const effectiveTitle = override?.title ?? title;
  const effectiveDesc = override?.description ?? description;
  const effectiveFootnote = override?.footnote ?? footnote ?? "";

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? primary;
  const darkHex = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const topPalette = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);

  const effectiveThemeMode = override?.themeOverride ?? "auto";
  const computedBg =
    override?.customBg ||
    (effectiveThemeMode === "dark"
      ? darkHex
      : effectiveThemeMode === "brand"
      ? primary
      : effectiveThemeMode === "light"
      ? "#FFFFFF"
      : theme === "dark"
      ? darkHex
      : tpl.canvasBg);

  const readableInk = getReadableTextColor(computedBg);
  const isDarkSurface = readableInk === "#FFFFFF";
  const inkColor =
    override?.customBg || effectiveThemeMode !== "auto" || theme === "dark"
      ? isDarkSurface
        ? "#F7F5F0"
        : "#141619"
      : tpl.inkColor;

  const borderClass = isDarkSurface
    ? "border-white/15"
    : tpl.layoutMode === "architectural-grid"
    ? "border-slate-900/25"
    : tpl.layoutMode === "heritage-frame"
    ? "border-amber-900/15"
    : "border-slate-900/12";
  const mutedTextClass = isDarkSurface ? "text-white/60" : "text-slate-500";
  const bodyTextClass = isDarkSurface ? "text-white/80" : "text-slate-600";

  const editableTitle = onUpdateSlide ? (
    <input
      type="text"
      value={effectiveTitle}
      onChange={(e) => onUpdateSlide({ title: e.target.value })}
      aria-label="Slide title"
      className={`w-full bg-transparent outline-none rounded px-1 -mx-1 transition hover:bg-black/[0.04] focus:bg-black/[0.06] ${
        isDarkSurface ? "hover:bg-white/[0.08] focus:bg-white/[0.12]" : ""
      }`}
      style={{ fontFamily: `"${headingFont}", "Kanit", sans-serif` }}
    />
  ) : (
    effectiveTitle
  );

  const editableDesc = onUpdateSlide ? (
    <textarea
      value={effectiveDesc}
      onChange={(e) => onUpdateSlide({ description: e.target.value })}
      rows={3}
      aria-label="Slide description"
      className={`w-full resize-none bg-transparent outline-none rounded px-1 -mx-1 leading-relaxed transition hover:bg-black/[0.04] focus:bg-black/[0.06] ${
        isDarkSurface ? "hover:bg-white/[0.08] focus:bg-white/[0.12]" : ""
      }`}
    />
  ) : (
    effectiveDesc
  );

  const editableFootnote = onUpdateSlide ? (
    <input
      type="text"
      value={effectiveFootnote}
      onChange={(e) => onUpdateSlide({ footnote: e.target.value })}
      placeholder="*คลิกเพิ่มหมายเหตุ..."
      aria-label="Slide footnote"
      className={`w-full bg-transparent outline-none rounded px-1 -mx-1 transition hover:bg-black/[0.04] focus:bg-black/[0.06] ${
        isDarkSurface ? "hover:bg-white/[0.08] focus:bg-white/[0.12]" : ""
      }`}
    />
  ) : (
    effectiveFootnote
  );

  // 1. SERENE SPLIT (Sukhara style): Crisp white top band over tinted lower canvas
  if (tpl.layoutMode === "serene-split" && !isDarkSurface) {
    return (
      <div
        className="flex h-full w-full flex-col overflow-hidden"
        style={{ backgroundColor: computedBg, color: inkColor }}
      >
        <div
          className="border-b border-slate-900/8 px-5 py-3.5 sm:px-7 sm:py-4"
          style={{ backgroundColor: tpl.railBg || "#FFFFFF" }}
        >
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.2em] text-slate-400">
            <span>
              {(project.brandName || "BRAND").toUpperCase()} · {chapterLabel}
            </span>
            <span className="font-mono tabular-nums">
              P.{String(slideNumber).padStart(2, "0")}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-12 items-start gap-3">
            <h2
              className="col-span-5 text-sm sm:text-lg font-semibold italic tracking-tight"
              style={{
                color: primary,
                fontFamily: `"${headingFont}", "Kanit", sans-serif`,
              }}
            >
              {editableTitle}
            </h2>
            <div className="col-span-7 text-[10px] sm:text-[11px] leading-relaxed text-slate-500">
              {editableDesc}
            </div>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col justify-between p-4 sm:p-6">
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="w-full">{children}</div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-900/8 pt-2 text-[9px] text-slate-400">
            <div className="min-w-0 flex-1">{editableFootnote}</div>
            <div className="flex items-center gap-1.5 shrink-0">
              {topPalette.map((color) => (
                <span
                  key={color.id}
                  className="h-2.5 w-2.5 rounded-full border border-black/10"
                  style={{ backgroundColor: color.hex }}
                  title={color.hex}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. POP RIBBON (KorEekChin style): Tinted outer frame + crisp rounded white card + bold bottom brand ribbon
  if (tpl.layoutMode === "pop-ribbon") {
    const ribbonInk = getReadableTextColor(primary);
    return (
      <div
        className="flex h-full w-full flex-col overflow-hidden"
        style={{ backgroundColor: computedBg, color: inkColor }}
      >
        <div className="grid min-h-0 flex-1 grid-cols-12 gap-3 p-4 sm:p-5">
          {/* Left Bold Two-Tone Rail */}
          <aside className="col-span-3 flex flex-col justify-between pr-1">
            <div className="space-y-2">
              <p
                className="text-base sm:text-xl font-black leading-none tracking-tight"
                style={{
                  color: primary,
                  fontFamily: `"${headingFont}", "Kanit", sans-serif`,
                }}
              >
                {chapterLabel.replace(/\.$/, "")}
              </p>
              <div className="text-xs sm:text-sm font-bold leading-snug">
                <span style={{ color: secondary }}>/ </span>
                {editableTitle}
              </div>
              <div className={`text-[9px] sm:text-[10px] ${bodyTextClass}`}>
                {editableDesc}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className={`text-[8px] sm:text-[9px] ${mutedTextClass}`}>
                {editableFootnote}
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full border border-black/10">
                {topPalette.map((color, idx) => (
                  <div
                    key={color.id}
                    style={{
                      width: `${ratios[idx] ?? 20}%`,
                      backgroundColor: color.hex,
                    }}
                  />
                ))}
              </div>
            </div>
          </aside>

          {/* Right Rounded White Artboard Card */}
          <section className="col-span-9 flex min-h-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-4 sm:p-6 shadow-xs border border-black/[0.06] text-slate-900">
            <div className="w-full">{children}</div>
          </section>
        </div>

        {/* Signature Bottom Brand Ribbon (KorEekChin) */}
        <div
          className="flex items-center justify-between px-5 py-2 sm:px-7 sm:py-2.5 text-[10px] font-bold tracking-wide"
          style={{ backgroundColor: primary, color: ribbonInk }}
        >
          <span>Brand Guidelines · {(project.brandName || "BRAND").toUpperCase()}</span>
          <span className="font-mono opacity-85">
            {String(slideNumber).padStart(2, "0")}
          </span>
        </div>
      </div>
    );
  }

  // 3. NOCTURNE RAIL (NOVA), HERITAGE FRAME (Jinling), ARCHITECTURAL GRID (Ginggaanbai), & WARM EDITORIAL (Mola Mola)
  const isNocturne = tpl.layoutMode === "nocturne-rail";
  const railBgColor =
    isNocturne && !isDarkSurface ? tpl.railBg || "#CCBFA5" : undefined;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: computedBg, color: inkColor }}
    >
      {/* Heritage Craft (Jinling style): subtle double-line inner frame */}
      {tpl.layoutMode === "heritage-frame" && !isDarkSurface && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-md border"
          style={{ borderColor: `${accent}45` }}
        />
      )}

      {/* Top Hairline Header */}
      <div
        className={`relative z-10 grid grid-cols-12 items-center border-b px-5 py-2.5 text-[9px] sm:px-7 sm:py-3 sm:text-[10px] tracking-[0.18em] uppercase ${borderClass} ${mutedTextClass}`}
        style={railBgColor ? { backgroundColor: railBgColor } : undefined}
      >
        <div className="col-span-5 truncate font-medium">
          {tpl.layoutMode === "heritage-frame"
            ? `BRAND GUIDELINE | ${(project.brandName || "BRAND").toUpperCase()}`
            : tpl.layoutMode === "architectural-grid"
            ? `STUDIO // ${(project.brandName || "BRAND").toUpperCase()}`
            : isNocturne
            ? `BRAND GUIDELINES · ${(project.brandName || "BRAND").toUpperCase()}`
            : `${(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES`}
        </div>
        <div className="col-span-5 truncate font-semibold">
          {chapterLabel}
        </div>
        <div className="col-span-2 text-right font-mono tabular-nums">
          {isNocturne
            ? `PAGE . ${String(slideNumber).padStart(2, "0")}`
            : tpl.layoutMode === "heritage-frame"
            ? `P.${String(slideNumber).padStart(2, "0")}`
            : `${String(slideNumber).padStart(2, "0")} /`}
        </div>
      </div>

      {/* 2-Column Editorial Grid */}
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-12">
        {/* Left Metadata Rail (~25%) */}
        <aside
          className={`col-span-3 flex flex-col justify-between border-r p-4 sm:p-6 ${borderClass}`}
          style={railBgColor ? { backgroundColor: railBgColor } : undefined}
        >
          <div className="space-y-2.5">
            <h2
              className={`text-xs font-bold uppercase sm:text-base leading-tight ${
                tpl.layoutMode === "architectural-grid"
                  ? "tracking-[0.14em]"
                  : "tracking-[0.08em]"
              }`}
              style={{
                fontFamily: `"${headingFont}", "Kanit", sans-serif`,
                color:
                  tpl.layoutMode === "heritage-frame" && !isDarkSurface
                    ? primary
                    : undefined,
              }}
            >
              {editableTitle}
            </h2>

            {/* Subtle Brand Motif Divider */}
            <div className="flex items-center gap-1.5">
              <span
                className={`h-0.5 ${
                  tpl.layoutMode === "architectural-grid"
                    ? "w-10"
                    : "w-6 rounded-full"
                }`}
                style={{
                  backgroundColor:
                    tpl.layoutMode === "architectural-grid" && !isDarkSurface
                      ? "#1D1D1D"
                      : primary,
                }}
              />
              {isNocturne ? (
                <span className="text-[10px]" style={{ color: primary }}>
                  ✦
                </span>
              ) : (
                tpl.layoutMode !== "architectural-grid" && (
                  <span
                    className="h-0.5 w-2 rounded-full opacity-45"
                    style={{
                      backgroundColor:
                        tpl.layoutMode === "heritage-frame" ? accent : primary,
                    }}
                  />
                )
              )}
            </div>

            <div className={`text-[9px] sm:text-[11px] leading-relaxed ${bodyTextClass}`}>
              {editableDesc}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className={`text-[8px] sm:text-[9px] leading-snug ${mutedTextClass}`}>
              {editableFootnote}
            </div>

            {/* Persistent Mini Color-Ratio Bar + HEX list */}
            <div className="space-y-1.5 pt-1">
              <div className="flex h-2 w-full overflow-hidden rounded-sm border border-black/10 dark:border-white/10">
                {topPalette.map((color, idx) => (
                  <div
                    key={color.id}
                    style={{
                      width: `${ratios[idx] ?? 20}%`,
                      backgroundColor: color.hex,
                    }}
                    title={`${color.name}: ${color.hex} (${ratios[idx] ?? 20}%)`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[8px] sm:text-[9px] tabular-nums">
                {topPalette.map((color) => (
                  <span key={color.id} className={mutedTextClass}>
                    {color.hex}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Right Showcase Canvas (~75%) */}
        <section className="col-span-9 flex min-h-0 flex-col justify-center overflow-hidden p-4 sm:p-7">
          {children}
        </section>
      </div>
    </div>
  );
}
