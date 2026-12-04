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
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const darkHex = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const topPalette = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);

  const bgStyle = isDark
    ? { backgroundColor: darkHex, color: "#F7F5F0" }
    : { backgroundColor: "#FAF9F6", color: "#141619" };

  const borderClass = isDark ? "border-white/12" : "border-slate-900/12";
  const mutedTextClass = isDark ? "text-white/55" : "text-slate-500";
  const bodyTextClass = isDark ? "text-white/75" : "text-slate-600";

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={bgStyle}
    >
      {/* Top Hairline Header */}
      <div
        className={`grid grid-cols-12 items-center border-b px-5 py-2.5 text-[9px] sm:px-7 sm:py-3 sm:text-[10px] tracking-[0.18em] uppercase ${borderClass} ${mutedTextClass}`}
      >
        <div className="col-span-5 truncate font-medium">
          {(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES
        </div>
        <div className="col-span-5 truncate font-semibold">
          {chapterLabel}
        </div>
        <div className="col-span-2 text-right font-mono tabular-nums">
          {String(slideNumber).padStart(2, "0")} /
        </div>
      </div>

      {/* 2-Column Swiss Editorial Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-12">
        {/* Left Metadata Rail (~25%) */}
        <aside
          className={`col-span-3 flex flex-col justify-between border-r p-4 sm:p-6 ${borderClass}`}
        >
          <div className="space-y-2.5">
            <h2
              className="text-xs font-bold uppercase tracking-[0.08em] sm:text-base leading-tight"
              style={{
                fontFamily: `"${headingFont}", "Kanit", sans-serif`,
              }}
            >
              {title}
            </h2>

            {/* Subtle Brand Motif Divider */}
            <div className="flex items-center gap-1">
              <span
                className="h-0.5 w-6 rounded-full"
                style={{ backgroundColor: primary }}
              />
              <span
                className="h-0.5 w-2 rounded-full opacity-45"
                style={{ backgroundColor: primary }}
              />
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
