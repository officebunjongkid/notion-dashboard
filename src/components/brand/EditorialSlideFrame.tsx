"use client";

import type { ReactNode } from "react";
import { getEffectiveColorRatios } from "@/lib/brand/deck-slides";
import type { BrandProject } from "@/lib/brand/types";

interface EditorialSlideFrameProps {
  project: BrandProject;
  slideNumber: number;
  chapterLabel: string;
  title: string;
  description: string;
  footnote?: string;
  headingFont: string;
  theme?: "light" | "dark";
  children: ReactNode;
}

export function EditorialSlideFrame({
  project,
  slideNumber,
  chapterLabel,
  title,
  description,
  footnote,
  headingFont,
  theme = "light",
  children,
}: EditorialSlideFrameProps) {
  const isDark = theme === "dark";
  const templateStyle = project.templateStyle ?? "editorial-warm";
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const accent = project.palette[2]?.hex ?? primary;
  const darkHex = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const topPalette = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);

  const templateCanvas =
    templateStyle === "serene-luxury"
      ? "#F3EFE7"
      : templateStyle === "heritage-craft"
      ? "#FDF5E6"
      : templateStyle === "architectural-minimal"
      ? "#FFFFFF"
      : "#FAF9F6";

  const bgStyle = isDark
    ? { backgroundColor: darkHex, color: "#F7F5F0" }
    : {
        backgroundColor: templateCanvas,
        color: templateStyle === "architectural-minimal" ? "#1D1D1D" : "#141619",
      };

  const borderClass = isDark
    ? "border-white/12"
    : templateStyle === "architectural-minimal"
    ? "border-slate-900/25"
    : templateStyle === "heritage-craft"
    ? "border-amber-900/15"
    : "border-slate-900/12";
  const mutedTextClass = isDark ? "text-white/55" : "text-slate-500";
  const bodyTextClass = isDark ? "text-white/75" : "text-slate-600";

  // Serene Split (Sukhara style): crisp white header band above tinted showcase canvas
  if (templateStyle === "serene-luxury" && !isDark) {
    return (
      <div
        className="flex h-full w-full flex-col overflow-hidden"
        style={bgStyle}
      >
        {/* Crisp White Editorial Top Band */}
        <div className="border-b border-slate-900/8 bg-white px-5 py-3.5 sm:px-7 sm:py-4">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.2em] text-slate-400">
            <span>
              {(project.brandName || "BRAND").toUpperCase()} · {chapterLabel}
            </span>
            <span className="font-mono tabular-nums">
              P.{String(slideNumber).padStart(2, "0")}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
            <h2
              className="text-sm sm:text-lg font-semibold italic tracking-tight"
              style={{
                color: primary,
                fontFamily: `"${headingFont}", "Kanit", sans-serif`,
              }}
            >
              {title}
            </h2>
            <p className="max-w-lg text-[10px] sm:text-[11px] leading-relaxed text-slate-500">
              {description}
            </p>
          </div>
        </div>

        {/* Serene Lower Canvas */}
        <div className="relative flex min-h-0 flex-1 flex-col justify-between p-4 sm:p-6">
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="w-full">{children}</div>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-900/8 pt-2 text-[9px] text-slate-400">
            <span className="truncate">{footnote || project.studioName}</span>
            <div className="flex items-center gap-1.5">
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

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={bgStyle}
    >
      {/* Heritage Craft (Jinling style): subtle double-line inner frame */}
      {templateStyle === "heritage-craft" && !isDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-md border"
          style={{ borderColor: `${accent}40` }}
        />
      )}

      {/* Top Hairline Header */}
      <div
        className={`relative z-10 grid grid-cols-12 items-center border-b px-5 py-2.5 text-[9px] sm:px-7 sm:py-3 sm:text-[10px] tracking-[0.18em] uppercase ${borderClass} ${mutedTextClass}`}
      >
        <div className="col-span-5 truncate font-medium">
          {templateStyle === "heritage-craft"
            ? `BRAND GUIDELINE | ${(project.brandName || "BRAND").toUpperCase()}`
            : templateStyle === "architectural-minimal"
            ? `STUDIO // ${(project.brandName || "BRAND").toUpperCase()}`
            : `${(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES`}
        </div>
        <div className="col-span-5 truncate font-semibold">
          {chapterLabel}
        </div>
        <div className="col-span-2 text-right font-mono tabular-nums">
          {templateStyle === "heritage-craft"
            ? `P.${String(slideNumber).padStart(2, "0")}`
            : `${String(slideNumber).padStart(2, "0")} /`}
        </div>
      </div>

      {/* 2-Column Swiss Editorial Grid */}
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-12">
        {/* Left Metadata Rail (~25%) */}
        <aside
          className={`col-span-3 flex flex-col justify-between border-r p-4 sm:p-6 ${borderClass}`}
        >
          <div className="space-y-2.5">
            <h2
              className={`text-xs font-bold uppercase sm:text-base leading-tight ${
                templateStyle === "architectural-minimal"
                  ? "tracking-[0.14em]"
                  : "tracking-[0.08em]"
              }`}
              style={{
                fontFamily: `"${headingFont}", "Kanit", sans-serif`,
                color:
                  templateStyle === "heritage-craft" && !isDark
                    ? primary
                    : undefined,
              }}
            >
              {title}
            </h2>

            {/* Subtle Brand Motif Divider */}
            <div className="flex items-center gap-1">
              <span
                className={`h-0.5 ${
                  templateStyle === "architectural-minimal" ? "w-10" : "w-6 rounded-full"
                }`}
                style={{
                  backgroundColor:
                    templateStyle === "architectural-minimal" && !isDark
                      ? "#1D1D1D"
                      : primary,
                }}
              />
              {templateStyle !== "architectural-minimal" && (
                <span
                  className="h-0.5 w-2 rounded-full opacity-45"
                  style={{
                    backgroundColor:
                      templateStyle === "heritage-craft" ? accent : primary,
                  }}
                />
              )}
            </div>

            <p className={`text-[9px] sm:text-[11px] leading-relaxed ${bodyTextClass}`}>
              {description}
            </p>
          </div>

          <div className="space-y-2.5">
            {footnote && (
              <p className={`text-[8px] sm:text-[9px] leading-snug ${mutedTextClass}`}>
                {footnote}
              </p>
            )}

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

        {/* Right Main Visual Stage (~75%) */}
        <main className="col-span-9 min-h-0 overflow-hidden p-4 sm:p-6 flex flex-col justify-center">
          {children}
        </main>
      </div>
    </div>
  );
}
