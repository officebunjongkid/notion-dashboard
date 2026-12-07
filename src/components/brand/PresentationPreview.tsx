"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Loader2,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getReadableTextColor } from "@/lib/brand/color-engine";
import {
  DECK_CHAPTERS,
  DECK_SLIDES,
  getEffectiveColorRatios,
} from "@/lib/brand/deck-slides";
import {
  ensureGoogleFontLoaded,
  FONT_PAIRINGS,
  getFontPairingById,
} from "@/lib/brand/typography";
import type { BrandProject } from "@/lib/brand/types";
import { EditorialSlideFrame } from "./EditorialSlideFrame";

interface PresentationPreviewProps {
  project: BrandProject;
  locale: Locale;
  accentColor: string;
  exportingPdf: boolean;
  onUpdateProject: (patch: Partial<BrandProject>) => void;
  onUpdateColor: (colorId: string, hex: string) => void;
  onExportPdfDeck: () => void;
}

function mixHex(hex1: string, hex2: string, weight: number): string {
  const clean1 = hex1.replace("#", "");
  const clean2 = hex2.replace("#", "");
  if (clean1.length !== 6 || clean2.length !== 6) return hex1;
  const r1 = parseInt(clean1.slice(0, 2), 16);
  const g1 = parseInt(clean1.slice(2, 4), 16);
  const b1 = parseInt(clean1.slice(4, 6), 16);
  const r2 = parseInt(clean2.slice(0, 2), 16);
  const g2 = parseInt(clean2.slice(2, 4), 16);
  const b2 = parseInt(clean2.slice(4, 6), 16);
  const r = Math.round(r1 * (1 - weight) + r2 * weight);
  const g = Math.round(g1 * (1 - weight) + g2 * weight);
  const b = Math.round(b1 * (1 - weight) + b2 * weight);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function PresentationPreview({
  project,
  locale,
  exportingPdf,
  onUpdateProject,
  onUpdateColor,
  onExportPdfDeck,
}: PresentationPreviewProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const pairing = getFontPairingById(project.fontPairingId);
  const currentSlide = DECK_SLIDES[slideIdx] ?? DECK_SLIDES[0];

  useEffect(() => {
    void ensureGoogleFontLoaded(pairing);
  }, [pairing]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        setSlideIdx((prev) => Math.min(DECK_SLIDES.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        setSlideIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? "#06B6D4";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";
  const top5 = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);
  const minPx = project.minSizeDigitalPx ?? 100;
  const minMm = project.minSizePrintMm ?? 35;
  const clearSpace = project.clearSpaceUnit ?? "1X";
  const preset = project.industryPreset ?? "universal";
  const hiddenSlideIds = project.hiddenSlideIds ?? [];
  const isCurrentHidden =
    currentSlide.index > 0 && hiddenSlideIds.includes(currentSlide.id);
  const patternOpacity = (project.patternOpacity ?? 85) / 100;

  function toggleSlideHidden() {
    if (currentSlide.index === 0) return;
    const next = hiddenSlideIds.includes(currentSlide.id)
      ? hiddenSlideIds.filter((id) => id !== currentSlide.id)
      : [...hiddenSlideIds, currentSlide.id];
    onUpdateProject({ hiddenSlideIds: next });
  }

  const chapterSlides = DECK_SLIDES.filter(
    (s) => s.chapterId === currentSlide.chapterId
  );

  function pickLogoForBg(hex: string): string {
    return getReadableTextColor(hex) === "#FFFFFF"
      ? project.logo.variants.white
      : project.logo.variants.black;
  }

  const iconAsset = project.iconLogo ?? project.logo;
  function pickIconForBg(hex: string): string {
    return getReadableTextColor(hex) === "#FFFFFF"
      ? iconAsset.variants.white
      : iconAsset.variants.black;
  }

  return (
    <div className="space-y-3">
      {/* Chapter + Slide Toolbar */}
      <div className="rounded-2xl bento-card px-3.5 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Chapters */}
          <div className="flex flex-wrap items-center gap-1">
            {DECK_CHAPTERS.map((ch) => {
              const firstSlide = DECK_SLIDES.find((s) => s.chapterId === ch.id);
              const active = currentSlide.chapterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => firstSlide && setSlideIdx(firstSlide.index)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {ch.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Prev/Next + Export PDF */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                disabled={slideIdx === 0}
                aria-label="Previous slide"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-900/10 text-slate-600 disabled:opacity-35 dark:border-white/10 dark:text-[#F5F6F8]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[46px] text-center font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#8E929B]">
                {slideIdx + 1}/{DECK_SLIDES.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSlideIdx((p) => Math.min(DECK_SLIDES.length - 1, p + 1))
                }
                disabled={slideIdx === DECK_SLIDES.length - 1}
                aria-label="Next slide"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-900/10 text-slate-600 disabled:opacity-35 dark:border-white/10 dark:text-[#F5F6F8]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {currentSlide.index > 0 && (
              <button
                type="button"
                onClick={toggleSlideHidden}
                title={
                  isCurrentHidden
                    ? locale === "th"
                      ? "แสดงสไลด์นี้ใน PDF"
                      : "Include slide in PDF"
                    : locale === "th"
                    ? "ซ่อนสไลด์นี้จาก PDF"
                    : "Exclude slide from PDF"
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  isCurrentHidden
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "border-slate-900/10 text-slate-600 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
                }`}
              >
                {isCurrentHidden ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {isCurrentHidden
                    ? locale === "th"
                      ? "ซ่อนใน PDF"
                      : "Hidden"
                    : locale === "th"
                    ? "แสดงใน PDF"
                    : "Visible"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportPdfDeck}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-60 dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Sub-slides within active chapter */}
        {chapterSlides.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 border-t border-slate-900/[0.06] pt-2 dark:border-white/[0.08]">
            {chapterSlides.map((s) => {
              const active = s.index === slideIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(s.index)}
                  className={`rounded-md px-2 py-0.5 text-[11px] transition ${
                    active
                      ? "bg-slate-900/10 font-medium text-slate-900 dark:bg-white/15 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  <span className="mr-1 font-mono text-[10px] opacity-60">
                    {String(s.index + 1).padStart(2, "0")}
                  </span>
                  {locale === "th" ? s.titleTh : s.titleEn}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 16:9 Editorial Presentation Stage */}
      <div className="relative overflow-hidden rounded-[24px] bento-card p-3 sm:p-4">
        <div
          className="relative aspect-[16/9] w-full overflow-hidden rounded-[18px] shadow-2xl transition-all"
          style={{
            fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif`,
          }}
        >
          {/* 01 COVER */}
          {slideIdx === 0 && (
            <div
              className="flex h-full w-full flex-col justify-between p-6 sm:p-10 text-white"
              style={{
                background: `radial-gradient(circle at 80% 20%, ${primary}55, transparent 48%), radial-gradient(circle at 18% 88%, ${secondary}33, transparent 45%), linear-gradient(135deg, ${dark} 0%, #141923 100%)`,
              }}
            >
              <div className="flex items-center justify-between border-b border-white/12 pb-3 text-[10px] uppercase tracking-[0.2em] text-white/55">
                <span>{(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES</span>
                <span className="font-mono">01 / {DECK_SLIDES.length}</span>
              </div>

              <div className="grid grid-cols-12 items-center gap-6">
                <div className="col-span-4 flex aspect-square max-h-[240px] w-full items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] p-6 backdrop-blur-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.logo.variants.full}
                    alt={project.brandName}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <div className="col-span-8 space-y-3">
                  <p
                    className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]"
                    style={{ color: primary }}
                  >
                    BRAND IDENTITY GUIDELINES
                  </p>
                  <input
                    type="text"
                    value={project.brandName}
                    onChange={(e) =>
                      onUpdateProject({ brandName: e.target.value })
                    }
                    className="w-full rounded-lg bg-transparent px-1 -mx-1 text-2xl font-bold tracking-tight text-white outline-none focus:ring-1 focus:ring-white/30 sm:text-5xl"
                    style={{
                      fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
                    }}
                  />
                  <input
                    type="text"
                    value={project.tagline}
                    onChange={(e) =>
                      onUpdateProject({ tagline: e.target.value })
                    }
                    placeholder={
                      locale === "th"
                        ? "เพิ่ม Tagline ของแบรนด์..."
                        : "Add brand tagline..."
                    }
                    className="w-full rounded-lg bg-transparent px-1 -mx-1 text-xs text-white/80 outline-none focus:ring-1 focus:ring-white/30 sm:text-base"
                  />

                  <div className="flex items-center gap-2 pt-2">
                    {top5.map((c) => (
                      <span
                        key={c.id}
                        className="h-2 w-10 rounded-full"
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-white/50">
                <span>Prepared by {project.studioName || "Bunjongkid"}</span>
                <span className="font-mono">{project.createdDate}</span>
              </div>
            </div>
          )}

          {/* 02 CONTENTS */}
          {slideIdx === 1 && (
            <div
              className="flex h-full w-full flex-col justify-between p-6 sm:p-8"
              style={{ backgroundColor: "#FAF9F6", color: "#141619" }}
            >
              <div className="flex items-center justify-between border-b border-slate-900/12 pb-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                <span>{(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES</span>
                <span>CONTENTS.</span>
                <span className="font-mono">02 /</span>
              </div>

              <div className="grid grid-cols-12 gap-6 items-center my-auto">
                <div className="col-span-4 space-y-2 border-r border-slate-900/12 pr-6">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                    INDEX
                  </p>
                  <h2
                    className="text-2xl sm:text-3xl font-bold tracking-tight"
                    style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                  >
                    {locale === "th" ? "สารบัญคู่มือแบรนด์" : "Table of Contents"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {locale === "th"
                      ? "คลิกที่หมวดเพื่อข้ามไปยังหน้านั้นทันที"
                      : "Click any chapter to jump directly."}
                  </p>
                </div>

                <div className="col-span-8 grid grid-cols-2 gap-3">
                  {DECK_CHAPTERS.filter((c) => c.id !== "00").map((ch) => {
                    const first = DECK_SLIDES.find((s) => s.chapterId === ch.id);
                    const count = DECK_SLIDES.filter((s) => s.chapterId === ch.id).length;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => first && setSlideIdx(first.index)}
                        className="flex items-center justify-between rounded-xl border border-slate-900/10 bg-white px-4 py-3 text-left transition hover:border-slate-900/30"
                      >
                        <div>
                          <span
                            className="font-mono text-[10px] font-semibold"
                            style={{ color: primary }}
                          >
                            {ch.id} /
                          </span>
                          <p
                            className="text-xs sm:text-sm font-semibold text-slate-900"
                            style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                          >
                            {locale === "th" ? ch.labelTh : ch.labelEn}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {count} {count > 1 ? "slides" : "slide"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="text-[10px] text-slate-400">
                {project.studioName || "Bunjongkid"} • {project.createdDate}
              </div>
            </div>
          )}

          {/* 03 LOGO CLEAR SPACE */}
          {slideIdx === 2 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={3}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="flex h-full items-center justify-center">
                <div className="relative flex items-center justify-center border border-dashed border-slate-400 bg-white p-8 sm:p-12 shadow-sm">
                  {/* Clear Space markers */}
                  <span className="absolute top-2 left-1/2 -translate-x-1/2 font-mono text-[10px] text-slate-500">
                    {clearSpace}
                  </span>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 font-mono text-[10px] text-slate-500">
                    {clearSpace}
                  </span>
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                    {clearSpace}
                  </span>
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                    {clearSpace}
                  </span>

                  {/* 5X x 3X Inner Logo Box */}
                  <div
                    className="relative flex h-28 w-48 sm:h-36 sm:w-64 items-center justify-center border border-dashed p-5"
                    style={{ borderColor: primary, backgroundColor: `${primary}08` }}
                  >
                    <span
                      className="absolute -top-4 right-0 font-mono text-[9px] font-semibold"
                      style={{ color: primary }}
                    >
                      5X × 3X
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.full}
                      alt="Clear space"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 04 LOGO USAGE & MIN SIZE */}
          {slideIdx === 3 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={4}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="space-y-4">
                {(project.secondaryLogo || project.iconLogo) && (
                  <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-900/10 bg-white p-3">
                    {[
                      { label: "Primary", asset: project.logo },
                      { label: "Secondary", asset: project.secondaryLogo },
                      { label: "Icon", asset: project.iconLogo },
                    ].map((lk) => (
                      <div key={lk.label} className="flex flex-col items-center gap-1.5">
                        <div className="flex h-12 w-full items-center justify-center">
                          {lk.asset ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={lk.asset.variants.full}
                              alt={lk.label}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-300">—</span>
                          )}
                        </div>
                        <span className="font-mono text-[9px] uppercase text-slate-400">
                          {lk.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="flex flex-col justify-between rounded-xl border border-slate-900/10 bg-white p-4">
                    <div className="flex h-24 sm:h-32 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.full}
                        alt="Full Color"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">Full Color</p>
                      <p className="text-[10px] text-slate-500">Light background</p>
                    </div>
                  </div>

                  <div
                    className="flex flex-col justify-between rounded-xl p-4 text-white"
                    style={{ backgroundColor: dark }}
                  >
                    <div className="flex h-24 sm:h-32 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.white}
                        alt="White Reversed"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">White Reversed</p>
                      <p className="text-[10px] text-white/60">Dark & photo</p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-slate-300 bg-slate-100 p-4">
                    <div className="flex h-24 sm:h-32 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.black}
                        alt="Monochrome Black"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">Mono Black</p>
                      <p className="text-[10px] text-slate-500">Single-ink print</p>
                    </div>
                  </div>
                </div>

                {/* Minimum Size Spec Strip */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-900/10 bg-white px-4 py-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.full}
                      alt="Min digital"
                      className="h-7 w-7 object-contain"
                    />
                    <div>
                      <p className="font-mono text-[10px] uppercase text-slate-400">
                        Online / Digital Min
                      </p>
                      <p className="text-xs font-semibold">{minPx} px width</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 border-l border-slate-900/10 pl-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.black}
                      alt="Min print"
                      className="h-7 w-7 object-contain"
                    />
                    <div>
                      <p className="font-mono text-[10px] uppercase text-slate-400">
                        Offline / Print Min
                      </p>
                      <p className="text-xs font-semibold">{minMm} mm width</p>
                    </div>
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 05 LOGO PLACEMENT (6-GRID) */}
          {slideIdx === 4 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={5}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {[
                  { code: "01", label: "Top-Left", pos: "items-start justify-start" },
                  { code: "02", label: "Top-Center", pos: "items-start justify-center" },
                  { code: "03", label: "Top-Right", pos: "items-start justify-end" },
                  { code: "04", label: "Bottom-Left", pos: "items-end justify-start" },
                  { code: "05", label: "Bottom-Center", pos: "items-end justify-center" },
                  { code: "06", label: "Bottom-Right", pos: "items-end justify-end" },
                ].map((cell) => (
                  <div key={cell.code} className="space-y-1">
                    <div className="relative aspect-[4/3] rounded-lg border border-slate-900/12 bg-white p-2.5">
                      <div
                        className={`flex h-full w-full border border-dashed border-slate-300 p-2 ${cell.pos}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.logo.variants.full}
                          alt={cell.label}
                          className="h-6 w-6 sm:h-8 sm:w-8 object-contain"
                        />
                      </div>
                    </div>
                    <p className="font-mono text-[10px] text-slate-500">
                      <span className="font-semibold text-slate-900">{cell.code}</span>{" "}
                      {cell.label}
                    </p>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}

          {/* 06 LOGO COLOR & 0-100% TINT */}
          {slideIdx === 5 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={6}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="space-y-4">
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    On Brand Palette Surfaces
                  </p>
                  <div className="grid grid-cols-5 gap-2.5">
                    {top5.map((color) => (
                      <div
                        key={color.id}
                        className="flex aspect-square flex-col items-center justify-between rounded-xl border border-black/10 p-3"
                        style={{
                          backgroundColor: color.hex,
                          color: getReadableTextColor(color.hex),
                        }}
                      >
                        <div className="flex flex-1 items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pickLogoForBg(color.hex)}
                            alt={color.name}
                            className="max-h-10 sm:max-h-12 object-contain"
                          />
                        </div>
                        <span className="font-mono text-[9px] font-medium">
                          {color.hex}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    0% – 100% Background Tint Scale
                  </p>
                  <div className="grid grid-cols-6 overflow-hidden rounded-xl border border-slate-900/10">
                    {[0, 0.2, 0.4, 0.6, 0.8, 1].map((w, idx) => {
                      const tintHex = mixHex("#FFFFFF", primary, w);
                      return (
                        <div
                          key={idx}
                          className="flex flex-col items-center justify-center gap-2 py-4 px-2"
                          style={{
                            backgroundColor: tintHex,
                            color: getReadableTextColor(tintHex),
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pickLogoForBg(tintHex)}
                            alt={`Tint ${Math.round(w * 100)}%`}
                            className="h-8 w-8 object-contain"
                          />
                          <span className="font-mono text-[9px]">
                            {Math.round(w * 100)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 07 LOGO DON'T (6 RULES) */}
          {slideIdx === 6 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={7}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {[
                  {
                    label: locale === "th" ? "ห้ามหมุนเอียง" : "Don't Rotate",
                    cls: "rotate-[18deg]",
                  },
                  {
                    label: locale === "th" ? "ห้ามเปลี่ยนสีนอกชุด" : "Don't Recolor",
                    cls: "hue-rotate-180 saturate-200",
                  },
                  {
                    label: locale === "th" ? "ห้ามใส่เส้นขอบ" : "Don't Add Outline",
                    cls: "drop-shadow-[0_0_2px_#ef4444]",
                  },
                  {
                    label: locale === "th" ? "ห้ามยืดหดผิดสัดส่วน" : "Don't Stretch",
                    cls: "scale-x-150 scale-y-75",
                  },
                  {
                    label: locale === "th" ? "ห้ามใส่เงา/เอฟเฟกต์" : "Don't Drop Shadow",
                    cls: "drop-shadow-[0_6px_6px_rgba(0,0,0,0.65)]",
                  },
                  {
                    label: locale === "th" ? "ห้ามลดความทึบ" : "Don't Low Opacity",
                    cls: "opacity-25",
                  },
                ].map((rule, idx) => (
                  <div
                    key={idx}
                    className="relative flex flex-col items-center justify-between rounded-xl border border-rose-500/25 bg-white p-3 sm:p-4"
                  >
                    <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white">
                      <X className="h-3 w-3" />
                    </span>
                    <div className="flex h-16 sm:h-20 items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.full}
                        alt={rule.label}
                        className={`max-h-12 sm:max-h-14 object-contain ${rule.cls}`}
                      />
                    </div>
                    <p className="mt-1 text-[10px] sm:text-[11px] font-medium text-rose-700">
                      {rule.label}
                    </p>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}

          {/* 08 COLOR PALETTE (5 PILLARS) */}
          {slideIdx === 7 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={8}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid h-full max-h-[340px] grid-cols-5 gap-2.5 sm:gap-3">
                {top5.map((color) => (
                  <div
                    key={color.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-900/10 bg-white"
                  >
                    <label className="relative flex-1 cursor-pointer">
                      <div
                        className="flex h-full w-full items-end p-2.5"
                        style={{
                          backgroundColor: color.hex,
                          color: getReadableTextColor(color.hex),
                        }}
                      >
                        <span className="font-mono text-[10px] sm:text-xs font-bold">
                          {color.hex}
                        </span>
                      </div>
                      <input
                        type="color"
                        value={color.hex}
                        onChange={(e) => onUpdateColor(color.id, e.target.value)}
                        className="sr-only"
                      />
                    </label>
                    <div className="space-y-0.5 p-2.5 text-[9px] sm:text-[10px]">
                      <p className="truncate font-semibold text-slate-900">
                        {color.name}
                      </p>
                      <p className="font-mono uppercase text-slate-400">
                        {color.role}
                      </p>
                      <p className="font-mono text-slate-500 tabular-nums">
                        R:{color.rgb[0]} G:{color.rgb[1]} B:{color.rgb[2]}
                      </p>
                      <p className="font-mono text-slate-500 tabular-nums">
                        C{color.cmyk[0]} M{color.cmyk[1]} Y{color.cmyk[2]} K{color.cmyk[3]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}

          {/* 09 COLOR RATIO & USAGE */}
          {slideIdx === 8 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={9}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="space-y-4">
                {/* Master Proportional Ratio Bar */}
                <div className="space-y-1.5">
                  <div className="flex h-12 sm:h-16 w-full overflow-hidden rounded-xl border border-black/10">
                    {top5.map((color, idx) => (
                      <div
                        key={color.id}
                        className="flex items-center justify-center font-mono text-xs font-bold"
                        style={{
                          width: `${ratios[idx] ?? 20}%`,
                          backgroundColor: color.hex,
                          color: getReadableTextColor(color.hex),
                        }}
                      >
                        {ratios[idx]}%
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    {top5.map((c, idx) => (
                      <span key={c.id}>
                        {c.name}: {ratios[idx]}%
                      </span>
                    ))}
                  </div>
                </div>

                {/* 3 Composition Examples */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { title: "Social Post", bg: light, fg: dark, bar: primary },
                    { title: "Hero Banner", bg: dark, fg: "#FFFFFF", bar: accent },
                    { title: "Promo Card", bg: primary, fg: getReadableTextColor(primary), bar: secondary },
                  ].map((ex, i) => (
                    <div
                      key={i}
                      className="flex flex-col justify-between rounded-xl border border-slate-900/10 p-3.5 h-36 sm:h-44"
                      style={{ backgroundColor: ex.bg, color: ex.fg }}
                    >
                      <span className="font-mono text-[9px] uppercase opacity-70">
                        {ex.title}
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pickLogoForBg(ex.bg)}
                          alt={ex.title}
                          className="h-9 w-9 object-contain"
                        />
                        <span
                          className="h-2 w-12 rounded-full"
                          style={{ backgroundColor: ex.bar }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 10 ENGLISH TYPOGRAPHY */}
          {slideIdx === 9 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={10}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 space-y-2 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span
                    className="font-mono text-[9px] uppercase tracking-widest"
                    style={{ color: primary }}
                  >
                    HEADING • {pairing.headingFont}
                  </span>
                  <div
                    className="text-4xl sm:text-5xl font-bold"
                    style={{ fontFamily: `"${pairing.headingFont}", sans-serif` }}
                  >
                    AaBbCc
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ABCDEFGHIJKLMNOPQRSTUVWXYZ
                    <br />
                    abcdefghijklmnopqrstuvwxyz 0123456789
                  </p>
                  <div className="pt-2">
                    <select
                      value={project.fontPairingId}
                      onChange={(e) =>
                        onUpdateProject({ fontPairingId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-900/12 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-800 outline-none"
                    >
                      {FONT_PAIRINGS.map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="col-span-7 space-y-3 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
                    BODY • {pairing.bodyFont}
                  </span>
                  <p
                    className="text-xl sm:text-2xl font-bold text-slate-900"
                    style={{ fontFamily: `"${pairing.headingFont}", sans-serif` }}
                  >
                    {project.brandName || "Brand Headline"}
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                    {pairing.sampleLatin}
                  </p>
                  <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span className="font-light">Light 300</span>
                    <span className="font-normal">Regular 400</span>
                    <span className="font-medium">Medium 500</span>
                    <span className="font-semibold">SemiBold 600</span>
                    <span className="font-bold">Bold 700</span>
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 11 THAI TYPOGRAPHY */}
          {slideIdx === 10 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={11}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 space-y-2 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span
                    className="font-mono text-[9px] uppercase tracking-widest"
                    style={{ color: primary }}
                  >
                    THAI HEADING • {pairing.headingFont}
                  </span>
                  <div
                    className="text-4xl sm:text-5xl font-bold"
                    style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                  >
                    กขคง
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    ก ข ฃ ค ฅ ฆ ง จ ฉ ช ซ ฌ ญ ฎ ฏ ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป ผ ฝ พ ฟ ภ ม ย ร ล ว ศ ษ ส ห ฬ อ ฮ
                  </p>
                </div>

                <div className="col-span-7 space-y-3 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
                    THAI BODY • {pairing.bodyFont}
                  </span>
                  <p
                    className="text-lg sm:text-xl font-bold text-slate-900"
                    style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                  >
                    {pairing.sampleThai}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    อัตลักษณ์แบรนด์ที่ชัดเจนช่วยให้ลูกค้าจดจำได้ตั้งแต่แรกเห็น ทั้งบนสื่อสิ่งพิมพ์ บรรจุภัณฑ์ และหน้าจอดิจิทัล
                  </p>
                  <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span className="font-light">บาง 300</span>
                    <span className="font-normal">ปกติ 400</span>
                    <span className="font-medium">กลาง 500</span>
                    <span className="font-semibold">กึ่งหนา 600</span>
                    <span className="font-bold">หนา 700</span>
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 12 BRAND PATTERN SYSTEM */}
          {slideIdx === 11 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={12}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid h-full max-h-[320px] grid-cols-2 gap-4">
                {/* Pattern 1: Grid Scatter */}
                <div
                  className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-900/10 p-4"
                  style={{ backgroundColor: light }}
                >
                  <div
                    className="grid grid-cols-4 gap-4"
                    style={{ opacity: patternOpacity }}
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.brandElementDataUrl ?? iconAsset.variants.full}
                          alt=""
                          className="h-7 w-7 object-contain"
                        />
                      </div>
                    ))}
                  </div>
                  <span className="mt-2 inline-block rounded bg-white/90 px-2 py-0.5 font-mono text-[10px] text-slate-700 w-fit">
                    Pattern 01 · Grid Tile
                  </span>
                </div>

                {/* Pattern 2: Diagonal Monogram */}
                <div
                  className="relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-white"
                  style={{ backgroundColor: dark }}
                >
                  <div
                    className="grid grid-cols-4 gap-4 -rotate-12 scale-110"
                    style={{ opacity: patternOpacity }}
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.brandElementDataUrl ?? iconAsset.variants.white}
                          alt=""
                          className="h-7 w-7 object-contain"
                        />
                      </div>
                    ))}
                  </div>
                  <span className="relative z-10 mt-2 inline-block rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white w-fit">
                    Pattern 02 · Diagonal Wrap
                  </span>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 13 ASSET: PACKAGING & MERCH */}
          {slideIdx === 12 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={13}
              chapterLabel={currentSlide.chapterLabel}
              title={
                project.mockupOverrides?.packaging?.title?.toUpperCase() ||
                (preset === "fnb"
                  ? "CUP & PACKAGING SPEC"
                  : preset === "beauty"
                  ? "SKINCARE & BOX SPEC"
                  : preset === "fashion"
                  ? "SHOPPING BAG & TAG SPEC"
                  : preset === "digital"
                  ? "APP & MERCH SPEC"
                  : "PACKAGING & STATIONERY")
              }
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={
                project.mockupOverrides?.packaging?.spec ||
                (preset === "fnb"
                  ? "Hot Cup 8oz · Box 220×170×65 mm"
                  : preset === "beauty"
                  ? "Serum 30 ml · Box 45×45×115 mm"
                  : preset === "fashion"
                  ? "Bag 300×400 mm · Hangtag 50×90 mm"
                  : "Card 90×55 mm · Tote 380×420 mm")
              }
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-stretch">
                {/* Left: Lifestyle / Uploaded Photo or Studio Visual */}
                <div className="col-span-6 overflow-hidden rounded-xl border border-slate-900/10 bg-white flex items-center justify-center p-4">
                  {project.customMockupPhotos?.packaging ||
                  project.generatedMockups?.[0]?.imageDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={
                        project.customMockupPhotos?.packaging ??
                        project.generatedMockups?.[0]?.imageDataUrl
                      }
                      alt="Custom Packaging"
                      className="h-56 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3 py-4">
                      <div
                        className="flex h-36 w-28 flex-col items-center justify-center rounded-b-2xl rounded-t-md shadow-md p-3"
                        style={{ backgroundColor: primary }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pickLogoForBg(primary)}
                          alt="Packaging Mockup"
                          className="h-12 w-12 object-contain"
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        {preset === "fnb" ? "8oz Cup / Packaging" : "Branded Carry Bag"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right: Flat Technical Spec (Front / Back) */}
                <div className="col-span-6 grid grid-rows-2 gap-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-900/10 bg-white px-4 py-3">
                    <div>
                      <p className="font-mono text-[9px] uppercase text-slate-400">
                        Front Spec
                      </p>
                      <p className="text-xs font-semibold text-slate-900">
                        {project.brandName}
                      </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.full}
                      alt="Front"
                      className="h-10 w-10 object-contain"
                    />
                  </div>
                  <div
                    className="flex items-center justify-between rounded-xl px-4 py-3"
                    style={{ backgroundColor: dark, color: "#FFFFFF" }}
                  >
                    <div>
                      <p className="font-mono text-[9px] uppercase text-white/55">
                        Back Spec
                      </p>
                      <p className="text-xs text-white/80">
                        {project.tagline || "Official Brand Spec"}
                      </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.white}
                      alt="Back"
                      className="h-10 w-10 object-contain"
                    />
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 14 ASSET: SIGNAGE & STICKERS */}
          {slideIdx === 13 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={14}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-stretch">
                {/* Lightbox Signage */}
                <div className="col-span-6 flex flex-col items-center justify-center rounded-xl border border-slate-900/10 bg-slate-900 p-5 text-white">
                  {project.customMockupPhotos?.signage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={project.customMockupPhotos.signage}
                      alt="Signage"
                      className="h-48 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <>
                      <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white/80 bg-white p-4 shadow-[0_0_32px_rgba(255,255,255,0.28)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.logo.variants.full}
                          alt="Lightbox"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <p className="mt-3 font-mono text-[10px] text-white/60">
                        Circular Lightbox · 600×600 mm
                      </p>
                    </>
                  )}
                </div>

                {/* Die-cut Sticker Sheet (4 Colorways) */}
                <div className="col-span-6 grid grid-cols-2 gap-3">
                  {top5.slice(0, 4).map((color) => (
                    <div
                      key={color.id}
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-white bg-slate-100 p-3 shadow-sm"
                    >
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white p-2.5 shadow"
                        style={{ backgroundColor: color.hex }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pickIconForBg(color.hex)}
                          alt={color.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <span className="mt-1.5 font-mono text-[9px] text-slate-500">
                        {color.hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 15 COMMUNICATION: SOCIAL BANNER & IG PROFILE */}
          {slideIdx === 14 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={15}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                {/* 3x3 IG Feed Grid */}
                <div className="col-span-7 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-900/10 bg-white p-2.5">
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const bg = [primary, light, dark, secondary, light, primary, dark, accent, light][idx];
                    return (
                      <div
                        key={idx}
                        className="flex aspect-square items-center justify-center rounded-md p-2"
                        style={{
                          backgroundColor: bg,
                          color: getReadableTextColor(bg),
                        }}
                      >
                        {idx % 2 === 0 ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={pickIconForBg(bg)}
                            alt=""
                            className="h-7 w-7 object-contain"
                          />
                        ) : (
                          <span
                            className="text-center text-[9px] font-bold leading-tight"
                            style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                          >
                            {project.brandName}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* IG Profile Header + Highlights */}
                <div className="col-span-5 space-y-3 rounded-xl border border-slate-900/10 bg-white p-3.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 p-1.5"
                      style={{ backgroundColor: light }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={iconAsset.variants.full}
                        alt="IG Avatar"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        @{project.brandName.toLowerCase().replace(/\s+/g, "") || "brand"}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">
                        {project.tagline || "Official Channel"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {top5.slice(0, 4).map((c, idx) => (
                      <div key={c.id} className="flex flex-col items-center gap-1">
                        <div
                          className="flex h-8 w-8 items-center justify-center rounded-full p-1.5"
                          style={{ backgroundColor: c.hex }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pickIconForBg(c.hex)}
                            alt=""
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <span className="text-[8px] text-slate-400">
                          {["About", "Menu", "News", "Store"][idx]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 16 COMMUNICATION: SOCIAL STORY 9:16 */}
          {slideIdx === 15 && (
            <EditorialSlideFrame
              project={project}
              slideNumber={16}
              chapterLabel={currentSlide.chapterLabel}
              title={currentSlide.titleEn}
              description={locale === "th" ? currentSlide.descTh : currentSlide.descEn}
              footnote={locale === "th" ? currentSlide.footnoteTh : currentSlide.footnoteEn}
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-3 gap-3 sm:gap-4 px-2">
                {[
                  { name: "01 Solid Brand", bg: primary, fg: getReadableTextColor(primary) },
                  { name: "02 Editorial Split", bg: light, fg: dark },
                  { name: "03 Dark Showcase", bg: dark, fg: "#FFFFFF" },
                ].map((tpl, i) => (
                  <div
                    key={i}
                    className="mx-auto flex aspect-[9/16] max-h-[290px] w-full flex-col justify-between rounded-xl border border-slate-900/10 p-3.5 shadow-sm"
                    style={{ backgroundColor: tpl.bg, color: tpl.fg }}
                  >
                    <div className="flex items-center justify-between text-[8px] font-mono opacity-65">
                      <span>{project.brandName}</span>
                      <span>9:16</span>
                    </div>
                    <div className="flex flex-col items-center gap-2 text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pickLogoForBg(tpl.bg)}
                        alt={tpl.name}
                        className="h-10 w-10 object-contain"
                      />
                      <p
                        className="text-xs font-bold leading-snug"
                        style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                      >
                        {project.tagline || project.brandName}
                      </p>
                    </div>
                    <span className="text-center font-mono text-[8px] opacity-60">
                      {tpl.name}
                    </span>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}
        </div>
      </div>
    </div>
  );
}
