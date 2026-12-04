"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileArchive,
  FileText,
  FolderDown,
  Loader2,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { getReadableTextColor } from "@/lib/brand/color-engine";
import {
  generateBrandKitZip,
  generateLogoSheetPdf,
  generatePresentationPdf,
  triggerDownload,
} from "@/lib/brand/export-engine";
import {
  ensureGoogleFontLoaded,
  getFontPairingById,
} from "@/lib/brand/typography";
import {
  DEFAULT_EXPORT_OPTIONS,
  type BrandProject,
} from "@/lib/brand/types";
import { LogoStressTests } from "./LogoStressTests";
import { MockupsGrid } from "./MockupsGrid";
import { TypographySpecCard } from "./TypographySpecCard";

interface SharedBrandViewProps {
  project: BrandProject;
}

export function SharedBrandView({ project }: SharedBrandViewProps) {
  const [isDark, setIsDark] = useState(true);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [downloadingType, setDownloadingType] = useState<
    "pdf" | "sheet" | "zip" | null
  >(null);
  const [filesDrawerOpen, setFilesDrawerOpen] = useState(false);

  const pairing = getFontPairingById(project.fontPairingId);
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? "#06B6D4";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#0E1117";

  useEffect(() => {
    void ensureGoogleFontLoaded(pairing);
  }, [pairing]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  function handleCopyHex(hex: string) {
    void navigator.clipboard?.writeText(hex);
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1500);
  }

  function getBrandSlug(): string {
    return (
      project.brandName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9ก-๙]+/g, "-")
        .replace(/^-+|-+$/g, "") || "brand"
    );
  }

  async function handleDownloadPdf() {
    setDownloadingType("pdf");
    try {
      const blob = await generatePresentationPdf(project, "th");
      triggerDownload(blob, `${getBrandSlug()}-brand-presentation.pdf`);
    } finally {
      setDownloadingType(null);
    }
  }

  async function handleDownloadSheet() {
    setDownloadingType("sheet");
    try {
      const blob = await generateLogoSheetPdf(project);
      triggerDownload(blob, `${getBrandSlug()}-logo-print-sheet.pdf`);
    } finally {
      setDownloadingType(null);
    }
  }

  async function handleDownloadZip() {
    setDownloadingType("zip");
    try {
      const blob = await generateBrandKitZip(
        project,
        DEFAULT_EXPORT_OPTIONS,
        "th"
      );
      triggerDownload(blob, `${getBrandSlug()}-brand-kit.zip`);
    } finally {
      setDownloadingType(null);
    }
  }

  return (
    <div
      className="min-h-screen px-4 py-6 pb-28 sm:px-8 sm:py-10 sm:pb-28"
      style={{ fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif` }}
    >
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Sticky Client Header */}
        <header className="sticky top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bento-card px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bento-subcard p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.logo.variants.full}
                alt={project.brandName}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div>
              <h1
                className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8] sm:text-base"
                style={{
                  fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
                }}
              >
                {project.brandName}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                Prepared by {project.studioName || "Bunjongkid Space"} •{" "}
                {project.createdDate}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark((p) => !p)}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-full bento-subcard text-slate-600 dark:text-[#F5F6F8]"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingType !== null}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: primary }}
            >
              {downloadingType === "pdf" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Download PDF</span>
            </button>
          </div>
        </header>

        {/* 1. Hero Cover */}
        <section
          id="sec-cover"
          className="scroll-mt-24 overflow-hidden rounded-[28px] p-8 text-white shadow-2xl sm:p-12"
          style={{
            background: `radial-gradient(circle at 82% 20%, ${primary}55, transparent 48%), radial-gradient(circle at 18% 85%, ${secondary}33, transparent 45%), linear-gradient(135deg, ${dark} 0%, #141923 100%)`,
          }}
        >
          <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
            <div className="md:col-span-4 mx-auto flex aspect-square w-full max-w-[240px] items-center justify-center rounded-3xl border border-white/15 bg-white/[0.06] p-7 backdrop-blur-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.logo.variants.full}
                alt={project.brandName}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div className="md:col-span-8 space-y-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">
                BRAND IDENTITY
              </p>
              <h2
                className="text-4xl font-bold tracking-tight sm:text-6xl"
                style={{
                  fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
                }}
              >
                {project.brandName}
              </h2>
              {project.tagline && (
                <p className="text-base text-white/85 sm:text-xl">
                  {project.tagline}
                </p>
              )}
              {project.description && (
                <p className="max-w-2xl text-xs leading-relaxed text-white/60 sm:text-sm">
                  {project.description}
                </p>
              )}
              <div className="flex items-center gap-2 pt-2">
                {[primary, secondary, accent].map((hex, i) => (
                  <span
                    key={i}
                    className="h-2.5 w-14 rounded-full"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Logo Variants */}
        <section id="sec-logo" className="scroll-mt-24 rounded-[26px] bento-card p-6 sm:p-8 space-y-5">
          <div>
            <h3
              className="text-xl font-semibold text-slate-900 dark:text-[#F5F6F8]"
              style={{
                fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
              }}
            >
              Logo Variations
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              Full color, reversed white, and monochrome black versions
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-slate-900">
              <div className="flex h-36 items-center justify-center p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.full}
                  alt="Full Color"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="mt-4">
                <p className="text-sm font-semibold">Full Color</p>
                <p className="text-xs text-slate-500">Light backgrounds</p>
              </div>
            </div>

            <div
              className="flex flex-col justify-between rounded-2xl p-6 text-white"
              style={{ backgroundColor: dark }}
            >
              <div className="flex h-36 items-center justify-center p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.white}
                  alt="White Reversed"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="mt-4">
                <p className="text-sm font-semibold">White Reversed</p>
                <p className="text-xs text-white/60">Dark & photo surfaces</p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-300 bg-slate-100 p-6 text-slate-900">
              <div className="flex h-36 items-center justify-center p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.black}
                  alt="Monochrome Black"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="mt-4">
                <p className="text-sm font-semibold">Monochrome Black</p>
                <p className="text-xs text-slate-500">Single-ink & stamp</p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Color Palette */}
        <section id="sec-colors" className="scroll-mt-24 rounded-[26px] bento-card p-6 sm:p-8 space-y-5">
          <div>
            <h3
              className="text-xl font-semibold text-slate-900 dark:text-[#F5F6F8]"
              style={{
                fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
              }}
            >
              Color Palette
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              Click any swatch to copy HEX code
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {project.palette.map((color) => {
              const copied = copiedHex === color.hex;
              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => handleCopyHex(color.hex)}
                  className="rounded-2xl bento-subcard p-3 text-left transition hover:scale-[1.01]"
                >
                  <div
                    className="flex h-24 w-full items-end justify-between rounded-xl p-3"
                    style={{
                      backgroundColor: color.hex,
                      color: getReadableTextColor(color.hex),
                    }}
                  >
                    <span className="text-sm font-bold">{color.hex}</span>
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4 opacity-70" />
                    )}
                  </div>
                  <div className="mt-2.5 px-1 space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      {color.name}{" "}
                      <span className="text-[10px] uppercase text-slate-400">
                        ({color.role})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B] tabular-nums">
                      RGB: {color.rgb.join(", ")}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B] tabular-nums">
                      CMYK: {color.cmyk.map((v) => `${v}%`).join(" / ")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Typography & Logo Score */}
        <section id="sec-type" className="scroll-mt-24 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-[26px] bento-card p-6 sm:p-8 space-y-4">
            <span
              className="text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: primary }}
            >
              Typography • {pairing.label}
            </span>
            <div
              className="text-5xl font-bold text-slate-900 dark:text-white"
              style={{
                fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
              }}
            >
              Aa กข
            </div>
            <p
              className="text-lg font-medium text-slate-800 dark:text-[#F5F6F8]"
              style={{
                fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
              }}
            >
              {pairing.sampleThai}
            </p>
            <p className="text-sm text-slate-500 dark:text-[#8E929B]">
              {pairing.sampleLatin}
            </p>
          </div>

          <div className="lg:col-span-6 rounded-[26px] bento-card p-6 sm:p-8 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3
                className="text-xl font-semibold text-slate-900 dark:text-[#F5F6F8]"
                style={{
                  fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
                }}
              >
                Logo Readiness
              </h3>
              <span className="text-2xl font-bold" style={{ color: primary }}>
                {project.analysis.overallScore}/100
              </span>
            </div>
            <div className="space-y-3">
              {project.analysis.metrics.map((m) => (
                <div key={m.key} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
                    <span>{m.labelEn}</span>
                    <span>{m.score}/100</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${m.score}%`,
                        backgroundColor: primary,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Technical Specs & Stress Tests */}
        <section id="sec-specs" className="scroll-mt-24 space-y-4">
          <TypographySpecCard project={project} locale="th" />
          <LogoStressTests project={project} locale="th" />
        </section>

        {/* 6. Mockups */}
        <section id="sec-mockups" className="scroll-mt-24">
          <MockupsGrid project={project} locale="th" />
        </section>

        <footer className="pb-6 text-center text-xs text-slate-400 dark:text-[#5E626B]">
          Presented via Bunjongkid Space • Brand Identity Studio
        </footer>
      </div>

      {/* Floating Bottom Studio Dock */}
      <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 max-w-[95vw]">
        {filesDrawerOpen && (
          <div className="mb-2.5 w-80 rounded-2xl border border-slate-900/10 bg-white/95 p-4 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-[#16181D]/95 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E929B]">
                FILES TO DOWNLOAD
              </span>
              <button
                type="button"
                onClick={() => setFilesDrawerOpen(false)}
                className="rounded p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              disabled={downloadingType !== null}
              onClick={() => void handleDownloadPdf()}
              className="flex w-full items-center justify-between rounded-xl border border-slate-900/10 px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/[0.06]"
            >
              <span className="inline-flex items-center gap-2">
                <FileText className="h-3.5 w-3.5" />
                Brand Presentation (16-Slide PDF)
              </span>
              {downloadingType === "pdf" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
            </button>
            <button
              type="button"
              disabled={downloadingType !== null}
              onClick={() => void handleDownloadSheet()}
              className="flex w-full items-center justify-between rounded-xl border border-slate-900/10 px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/[0.06]"
            >
              <span className="inline-flex items-center gap-2">
                <FileText className="h-3.5 w-3.5" />
                Print Logo & Color Sheet (PDF)
              </span>
              {downloadingType === "sheet" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
            </button>
            <button
              type="button"
              disabled={downloadingType !== null}
              onClick={() => void handleDownloadZip()}
              className="flex w-full items-center justify-between rounded-xl bg-[#111316] px-3 py-2 text-left text-xs font-medium text-white hover:opacity-90 dark:bg-white dark:text-[#111316]"
            >
              <span className="inline-flex items-center gap-2">
                <FileArchive className="h-3.5 w-3.5" />
                Complete Brand Kit (ZIP)
              </span>
              {downloadingType === "zip" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
            </button>
          </div>
        )}

        <div className="flex items-center gap-1 rounded-full border border-slate-900/10 bg-white/90 px-2.5 py-1.5 shadow-xl backdrop-blur-md dark:border-white/15 dark:bg-[#16181D]/90">
          {[
            { id: "sec-cover", label: "Cover" },
            { id: "sec-logo", label: "Logo" },
            { id: "sec-colors", label: "Colors" },
            { id: "sec-type", label: "Type" },
            { id: "sec-specs", label: "Specs" },
            { id: "sec-mockups", label: "Mockups" },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="hidden sm:inline-block rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-[#B4B8C2] dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => setFilesDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-white transition hover:opacity-90"
            style={{ backgroundColor: primary }}
          >
            <FolderDown className="h-3.5 w-3.5" />
            <span>Files</span>
          </button>
        </div>
      </div>
    </div>
  );
}
