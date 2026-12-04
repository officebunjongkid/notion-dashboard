"use client";

import {
  CheckSquare,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Loader2,
  Square,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import type { ExportOptions } from "@/lib/brand/types";

interface ExportPanelProps {
  options: ExportOptions;
  locale: Locale;
  accentColor: string;
  exporting: boolean;
  progress: { percent: number; label: string } | null;
  onChangeOptions: (patch: Partial<ExportOptions>) => void;
  onExportZip: () => void;
  onExportPdfDeck: () => void;
  onExportPdfSheet: () => void;
}

export function ExportPanel({
  options,
  locale,
  accentColor,
  exporting,
  progress,
  onChangeOptions,
  onExportZip,
  onExportPdfDeck,
  onExportPdfSheet,
}: ExportPanelProps) {
  const items: Array<{
    key: keyof ExportOptions;
    title: string;
    desc: string;
  }> = [
    {
      key: "includeSvg",
      title: "01-SVG (Vector)",
      desc: "Full Color, White Reversed, Black Mono (.svg)",
    },
    {
      key: "includePng",
      title: "02-PNG (Transparent)",
      desc: "512px, 1024px, 2048px — Full, White, Black",
    },
    {
      key: "includeJpg",
      title: "03-JPG (Solid Background)",
      desc: "1024px, 2048px — Full/White, White/Dark, Black/White",
    },
    {
      key: "includePdfDeck",
      title: "04-PDF Brand Presentation",
      desc: "6-Slide 16:9 Client Deck (.pdf)",
    },
    {
      key: "includePdfSheet",
      title: "04-PDF Print Logo Sheet",
      desc: "1-Page Print Spec Sheet (HEX/RGB/CMYK)",
    },
    {
      key: "includeFaviconSocial",
      title: "05-Favicon & Social Pack",
      desc: "favicon.ico, 16/32/48/180px, Avatar 1080, Cover 1200×630, Banner 1500×500",
    },
    {
      key: "includeSpecsJson",
      title: "brand-specs.json",
      desc: "Design tokens, color codes, font pairing & review data",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bento-card p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "ส่งออกไฟล์แบรนด์ (Multi-Format)"
                : "Multi-Format Export"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "รวมไฟล์โลโก้ Full / White / Black พร้อมสไลด์ PDF"
                : "Package Full / White / Black logo variants and PDF deck"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportPdfDeck}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/[0.06]"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF Deck</span>
            </button>

            <button
              type="button"
              onClick={onExportPdfSheet}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/[0.06]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Print Sheet</span>
            </button>

            <button
              type="button"
              onClick={onExportZip}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111316] px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#111316]"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileArchive className="h-3.5 w-3.5" />
              )}
              <span>
                {locale === "th"
                  ? "ดาวน์โหลด ZIP"
                  : "Download ZIP"}
              </span>
            </button>
          </div>
        </div>

        {progress && (
          <div className="rounded-2xl bento-subcard p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-[#F5F6F8]">
                {progress.label}
              </span>
              <span className="tabular-nums text-slate-500 dark:text-[#8E929B]">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const checked = options[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangeOptions({ [item.key]: !checked })}
                className={`flex items-start gap-3 rounded-2xl p-3.5 text-left transition ${
                  checked
                    ? "bento-subcard border-slate-900/15 dark:border-white/20"
                    : "rounded-2xl border border-slate-900/[0.06] opacity-60 dark:border-white/[0.06]"
                }`}
              >
                {checked ? (
                  <CheckSquare
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: accentColor }}
                  />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
