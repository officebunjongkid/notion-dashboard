"use client";

import { useState } from "react";
import { Eye, Grid3X3 } from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getContrastRatio, getReadableTextColor } from "@/lib/brand/color-engine";
import type { BrandProject } from "@/lib/brand/types";

interface LogoStressTestsProps {
  project: BrandProject;
  locale: Locale;
}

function getWcagLabel(ratio: number): { label: string; pass: boolean } {
  if (ratio >= 7) return { label: "AAA", pass: true };
  if (ratio >= 4.5) return { label: "AA", pass: true };
  if (ratio >= 3) return { label: "AA Large", pass: true };
  return { label: "Low", pass: false };
}

export function LogoStressTests({ project, locale }: LogoStressTestsProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [blurPx, setBlurPx] = useState(0);

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const cleanSlug =
    project.brandName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "brand";

  return (
    <div className="space-y-4">
      {/* 1. Optical Alignment + Blur/Squint + Small Size Strip */}
      <div className="rounded-2xl bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "ทดสอบความคมชัด สัดส่วนสายตา & ย่อขนาด (Stress Tests)"
                : "Optical Alignment, Squint & Small-Size Stress Tests"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "เช็กทรงโลโก้เมื่อหรี่ตา (Blur), เส้นกริดศูนย์ถ่วง และความชัดเจนที่ 16px–96px"
                : "Test silhouette recognition under blur, optical centering, and 16px–96px legibility"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showGrid
                  ? "border-slate-900 bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                  : "border-slate-900/10 text-slate-600 dark:border-white/10 dark:text-[#B4B8C2]"
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>Optical Grid</span>
            </button>

            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-900/10 px-2.5 py-1 text-xs text-slate-600 dark:border-white/10 dark:text-[#B4B8C2]">
              <Eye className="h-3.5 w-3.5" />
              <span>Squint: {blurPx}px</span>
              <input
                type="range"
                min={0}
                max={6}
                step={0.5}
                value={blurPx}
                onChange={(e) => setBlurPx(Number(e.target.value))}
                className="w-20 accent-[#111316] dark:accent-white"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Optical Alignment & Squint Stage */}
          <div className="lg:col-span-5 relative flex h-48 items-center justify-center overflow-hidden rounded-xl border border-slate-900/10 bg-white p-6">
            {showGrid && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-x-0 top-1/2 h-px bg-sky-500/35" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-sky-500/35" />
                <div className="absolute inset-6 rounded-md border border-dashed border-sky-500/30" />
              </div>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.logo.variants.full}
              alt="Optical & Squint test"
              className="relative z-10 max-h-28 max-w-[180px] object-contain transition-[filter] duration-150"
              style={{ filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined }}
            />
          </div>

          {/* 16px - 96px Pixel Strip + B&W */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-3">
            <div className="rounded-xl border border-slate-900/10 bg-white p-3.5 text-slate-900">
              <p className="mb-2.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Small Size Legibility (Light)
              </p>
              <div className="flex flex-wrap items-end justify-between gap-3">
                {[16, 24, 32, 48, 72].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-1.5">
                    <div className="flex h-20 items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.full}
                        alt={`${sz}px`}
                        style={{
                          width: sz,
                          height: sz,
                          filter: blurPx > 0 ? `blur(${Math.min(2, blurPx * 0.4)}px)` : undefined,
                        }}
                        className="object-contain"
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">
                      {sz}px
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-slate-900">
                <span className="font-mono text-[10px] text-slate-500">
                  B&W · ON WHITE
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.black}
                  alt="Black on white"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-white"
                style={{ backgroundColor: dark }}
              >
                <span className="font-mono text-[10px] text-white/60">
                  B&W · ON DARK
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.white}
                  alt="White on dark"
                  className="h-8 w-8 object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Real-World Micro Contexts (SERP + Navbar) & 3. WCAG Contrast Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* SERP + Website Navbar */}
        <div className="lg:col-span-6 rounded-2xl bento-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "ตัวอย่างบน Google Search & Website Header"
                : "Google SERP & Website Header Context"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              Favicon 16px + Navbar Lockup
            </p>
          </div>

          {/* Google SERP Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-left text-slate-900">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.full}
                  alt="SERP favicon"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-medium text-slate-900">
                  {project.brandName}
                </p>
                <p className="text-[10px] text-slate-500">
                  https://www.{cleanSlug}.com
                </p>
              </div>
            </div>
            <p className="mt-2 text-sm font-medium text-[#1a0dab]">
              {project.brandName} — {project.tagline || "Official Brand Site"}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
              {project.description ||
                "Explore our brand identity, products, and services."}
            </p>
          </div>

          {/* Website Header Bar */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-900">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.logo.variants.full}
                alt="Navbar logo"
                className="h-6 w-6 object-contain"
              />
              <span className="text-xs font-semibold">{project.brandName}</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span>Work</span>
              <span>About</span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-medium text-white"
                style={{ backgroundColor: primary }}
              >
                Contact
              </span>
            </div>
          </div>
        </div>

        {/* WCAG Contrast Matrix */}
        <div className="lg:col-span-6 rounded-2xl bento-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "ตารางเช็กค่า Contrast (WCAG Matcher)"
                : "WCAG Logo & Color Contrast Matcher"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "ค่าความต่างสีจริงบนพื้นขาว-ดำ และคู่โลโก้ที่แนะนำต่อสีพื้น"
                : "Measured contrast ratios against white/dark and recommended mark variant"}
            </p>
          </div>

          <div className="space-y-2">
            {project.palette.slice(0, 5).map((color) => {
              const onWhite = getContrastRatio(color.hex, "#FFFFFF");
              const onDark = getContrastRatio(color.hex, "#111316");
              const best = Math.max(onWhite, onDark);
              const badge = getWcagLabel(best);
              const readable = getReadableTextColor(color.hex);
              const logoSrc =
                readable === "#FFFFFF"
                  ? project.logo.variants.white
                  : project.logo.variants.black;

              return (
                <div
                  key={color.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/[0.08] bg-white/60 px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/10 p-1"
                      style={{ backgroundColor: color.hex }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logoSrc}
                        alt={color.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                        {color.name}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E929B]">
                        {color.hex} · Use {readable === "#FFFFFF" ? "White" : "Black"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-[#B4B8C2]">
                      {best.toFixed(1)}:1
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        badge.pass
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
