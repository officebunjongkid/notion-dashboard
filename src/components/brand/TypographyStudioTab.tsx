"use client";

import { useEffect } from "react";
import { Check } from "lucide-react";
import type { Locale } from "@/lib/settings";
import {
  ensureGoogleFontLoaded,
  FONT_PAIRINGS,
  getFontPairingById,
} from "@/lib/brand/typography";
import type { BrandProject } from "@/lib/brand/types";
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
    </div>
  );
}
