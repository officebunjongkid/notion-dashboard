"use client";

import { useEffect, useRef } from "react";
import { Check, Trash2, Upload } from "lucide-react";
import type { Locale } from "@/lib/settings";
import {
  ensureGoogleFontLoaded,
  FONT_PAIRINGS,
  getFontPairingById,
} from "@/lib/brand/typography";
import type { BrandProject, PatternStyle } from "@/lib/brand/types";
import { TypographySpecCard } from "./TypographySpecCard";

interface TypographyStudioTabProps {
  project: BrandProject;
  locale: Locale;
  onUpdateProject: (patch: Partial<BrandProject>) => void;
}

export function TypographyStudioTab({
  project,
  locale,
  onUpdateProject,
}: TypographyStudioTabProps) {
  const activePairing = getFontPairingById(project.fontPairingId);
  const elementInputRef = useRef<HTMLInputElement | null>(null);
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";
  const patternStyle = project.patternStyle ?? "grid";
  const patternOpacity = project.patternOpacity ?? 85;
  const tileSrc =
    project.brandElementDataUrl ??
    (project.iconLogo ?? project.logo).variants.full;
  const tileDarkSrc =
    project.brandElementDataUrl ??
    (project.iconLogo ?? project.logo).variants.white;

  async function handleElementUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUpdateProject({ brandElementDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    void Promise.all(FONT_PAIRINGS.map((fp) => ensureGoogleFontLoaded(fp)));
  }, []);

  return (
    <div className="space-y-5">
      {/* Visual Font Pairing Selector */}
      <div className="rounded-2xl bento-card p-5 space-y-4">
        <div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {locale === "th"
              ? "เลือกคู่ฟอนต์ไทย-อังกฤษ (Typography Pairing)"
              : "Choose Thai + Latin Typography Pairing"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            {locale === "th"
              ? "คลิกเลือกคู่ฟอนต์เพื่ออัปเดตทั้งหน้า Presentation, Mockups และ PDF อัตโนมัติ"
              : "Select a pairing to update Presentation slides, Mockups, and PDF exports live"}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FONT_PAIRINGS.map((fp) => {
            const active = fp.id === project.fontPairingId;
            return (
              <button
                key={fp.id}
                type="button"
                onClick={() => onUpdateProject({ fontPairingId: fp.id })}
                className={`relative flex flex-col justify-between rounded-xl p-4 text-left transition bento-subcard ${
                  active
                    ? "ring-2 ring-slate-900 dark:ring-white"
                    : "hover:opacity-90"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-slate-900/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-white/[0.08] dark:text-[#B4B8C2]">
                    {fp.category}
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#111316] text-white dark:bg-white dark:text-[#111316]">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>

                <div
                  className="my-3 text-3xl font-bold text-slate-900 dark:text-white"
                  style={{ fontFamily: `"${fp.headingFont}", "Kanit", sans-serif` }}
                >
                  Aa กข
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {fp.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    Heading: {fp.headingFont} · Body: {fp.bodyFont}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Annotated Spec + Copy CSS */}
      <TypographySpecCard project={project} locale={locale} />

      {/* Full Specimen & Weight Ladder */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl bento-card p-5 space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
            LATIN CHARACTER SET · {activePairing.headingFont}
          </span>
          <p
            className="text-lg font-semibold text-slate-900 dark:text-[#F5F6F8]"
            style={{ fontFamily: `"${activePairing.headingFont}", sans-serif` }}
          >
            ABCDEFGHIJKLMNOPQRSTUVWXYZ
          </p>
          <p
            className="text-sm text-slate-600 dark:text-[#B4B8C2]"
            style={{ fontFamily: `"${activePairing.bodyFont}", sans-serif` }}
          >
            abcdefghijklmnopqrstuvwxyz · 0123456789 !@#$%&*
          </p>
        </div>

        <div className="rounded-2xl bento-card p-5 space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
            THAI CHARACTER SET · {activePairing.bodyFont}
          </span>
          <p
            className="text-base font-medium leading-relaxed text-slate-900 dark:text-[#F5F6F8]"
            style={{ fontFamily: `"${activePairing.headingFont}", "Kanit", sans-serif` }}
          >
            ก ข ฃ ค ฅ ฆ ง จ ฉ ช ซ ฌ ญ ฎ ฏ ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป ผ ฝ พ ฟ ภ ม ย ร ล ว ศ ษ ส ห ฬ อ ฮ
          </p>
        </div>
      </div>

      {/* Brand Element & Pattern Studio (Chapter 04) */}
      <div className="rounded-2xl bento-card p-5 space-y-4">
        <input
          ref={elementInputRef}
          type="file"
          accept=".svg,.png,.webp,image/svg+xml,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void handleElementUpload(e.target.files?.[0]);
            if (elementInputRef.current) elementInputRef.current.value = "";
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "องค์ประกอบกราฟิก & แพทเทิร์นแบรนด์ (Brand Element & Pattern)"
                : "Brand Graphic Element & Pattern Studio"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "อัปไอคอน/เส้นตกแต่งเสริมของแบรนด์ และปรับสไตล์ Pattern สำหรับสไลด์ 04 Brand Element"
                : "Upload an optional brand motif (SVG/PNG) and customize Pattern style for Slide 12"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => elementInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {project.brandElementDataUrl
                  ? locale === "th"
                    ? "เปลี่ยน Element"
                    : "Replace Element"
                  : locale === "th"
                  ? "อัป Graphic Element"
                  : "Upload Element"}
              </span>
            </button>
            {project.brandElementDataUrl && (
              <button
                type="button"
                onClick={() => onUpdateProject({ brandElementDataUrl: undefined })}
                className="rounded-xl border border-slate-900/10 p-1.5 text-slate-400 hover:text-rose-500 dark:border-white/10"
                title="Reset to Logo Icon"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-slate-900/10 p-0.5 dark:border-white/10">
            {(
              [
                { id: "grid", label: "Grid Tile" },
                { id: "diagonal", label: "Diagonal Wrap" },
                { id: "minimal", label: "Minimal Sparse" },
              ] as Array<{ id: PatternStyle; label: string }>
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onUpdateProject({ patternStyle: st.id })}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  patternStyle === st.id
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#B4B8C2]">
            <span className="font-mono text-[11px]">Opacity {patternOpacity}%</span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={patternOpacity}
              onChange={(e) =>
                onUpdateProject({ patternOpacity: Number(e.target.value) })
              }
              className="w-24 accent-[#111316] dark:accent-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div
            className="overflow-hidden rounded-xl border border-slate-900/10 p-5"
            style={{ backgroundColor: light }}
          >
            <div
              className={`grid ${
                patternStyle === "minimal" ? "grid-cols-3 gap-8" : "grid-cols-4 gap-4"
              } ${patternStyle === "diagonal" ? "-rotate-12 scale-110" : ""}`}
              style={{ opacity: patternOpacity / 100 }}
            >
              {Array.from({ length: patternStyle === "minimal" ? 6 : 12 }).map(
                (_, idx) => (
                  <div key={idx} className="flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tileSrc}
                      alt=""
                      className="h-7 w-7 object-contain"
                    />
                  </div>
                )
              )}
            </div>
          </div>

          <div
            className="overflow-hidden rounded-xl p-5"
            style={{ backgroundColor: dark }}
          >
            <div
              className={`grid ${
                patternStyle === "minimal" ? "grid-cols-3 gap-8" : "grid-cols-4 gap-4"
              } ${patternStyle === "diagonal" ? "-rotate-12 scale-110" : ""}`}
              style={{ opacity: patternOpacity / 100 }}
            >
              {Array.from({ length: patternStyle === "minimal" ? 6 : 12 }).map(
                (_, idx) => (
                  <div key={idx} className="flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tileDarkSrc}
                      alt=""
                      className="h-7 w-7 object-contain"
                    />
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
