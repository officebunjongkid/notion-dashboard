"use client";

import { useRef, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { Locale } from "@/lib/settings";
import { processUploadedLogo } from "@/lib/brand/logo-processor";
import type { BrandProject, LogoAsset } from "@/lib/brand/types";

interface LogoLockupsCardProps {
  project: BrandProject;
  locale: Locale;
  onReplacePrimary: () => void;
  onUpdateProject: (patch: Partial<BrandProject>) => void;
  onUpdateLockup: (
    slot: "secondaryLogo" | "iconLogo",
    asset: LogoAsset | undefined
  ) => void;
}

export function LogoLockupsCard({
  project,
  locale,
  onReplacePrimary,
  onUpdateProject,
  onUpdateLockup,
}: LogoLockupsCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [activeSlot, setActiveSlot] = useState<
    "secondaryLogo" | "iconLogo" | null
  >(null);
  const [uploading, setUploading] = useState(false);
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";

  async function handleFile(file: File | undefined) {
    if (!file || !activeSlot) return;
    setUploading(true);
    try {
      const asset = await processUploadedLogo(file);
      onUpdateLockup(activeSlot, asset);
    } finally {
      setUploading(false);
      setActiveSlot(null);
    }
  }

  const slots: Array<{
    key: "primary" | "secondaryLogo" | "iconLogo";
    titleTh: string;
    titleEn: string;
    noteTh: string;
    noteEn: string;
    asset?: LogoAsset;
  }> = [
    {
      key: "primary",
      titleTh: "Primary Logo (หลัก)",
      titleEn: "Primary Logo",
      noteTh: "โลโก้หลักแนวนอน ใช้ในสไลด์และเอกสารทั้งหมด",
      noteEn: "Main horizontal lockup used across slides and documents",
      asset: project.logo,
    },
    {
      key: "secondaryLogo",
      titleTh: "Secondary / แนวตั้ง (Stacked)",
      titleEn: "Secondary / Stacked",
      noteTh: "เวอร์ชันรองสำหรับพื้นที่แคบหรือแนวตั้ง (ไม่บังคับ)",
      noteEn: "Compact or vertical alternate lockup (optional)",
      asset: project.secondaryLogo,
    },
    {
      key: "iconLogo",
      titleTh: "Icon / Monogram (สัญลักษณ์เดี่ยว)",
      titleEn: "Icon / Monogram",
      noteTh: "ใช้ทำ Favicon, App Icon, สติกเกอร์ และ Pattern อัตโนมัติ",
      noteEn: "Auto-used for Favicon, App Icon, stickers and patterns",
      asset: project.iconLogo,
    },
  ];

  return (
    <div className="rounded-2xl bento-card p-5 space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          if (inputRef.current) inputRef.current.value = "";
        }}
      />

      <div>
        <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
          {locale === "th"
            ? "ชุดโลโก้หลายเวอร์ชัน (Logo Lockups)"
            : "Logo Lockups (Primary · Secondary · Icon)"}
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#8E929B]">
          {locale === "th"
            ? "อัปโลโก้เวอร์ชันรองและไอคอนเดี่ยวเพิ่มได้ ระบบจะนำไปใช้ใน Brand Deck, Mockups และไฟล์ ZIP ให้อัตโนมัติ"
            : "Add secondary and icon-only marks; they flow into the Brand Deck, Mockups and ZIP exports automatically"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {slots.map((slot) => (
          <div
            key={slot.key}
            className="flex flex-col justify-between rounded-xl bento-subcard p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  {locale === "th" ? slot.titleTh : slot.titleEn}
                </p>
                <p className="text-[11px] leading-snug text-slate-500 dark:text-[#8E929B]">
                  {locale === "th" ? slot.noteTh : slot.noteEn}
                </p>
              </div>
              {slot.asset && (
                <span className="shrink-0 rounded-md bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-500 dark:bg-white/[0.08] dark:text-[#8E929B]">
                  {slot.asset.isSvg ? "SVG" : "PNG"}
                </span>
              )}
            </div>

            {slot.asset ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="flex h-20 items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slot.asset.variants.full}
                    alt={slot.titleEn}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div
                  className="flex h-20 items-center justify-center rounded-lg p-2"
                  style={{ backgroundColor: dark }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slot.asset.variants.white}
                    alt={slot.titleEn}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setActiveSlot(slot.key as "secondaryLogo" | "iconLogo");
                  inputRef.current?.click();
                }}
                className="flex h-20 flex-col items-center justify-center rounded-lg border border-dashed border-slate-900/15 text-center transition hover:border-slate-900/35 dark:border-white/15 dark:hover:border-white/35"
              >
                {uploading && activeSlot === slot.key ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-slate-400" />
                    <span className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      {locale === "th" ? "อัป SVG / PNG" : "Upload SVG / PNG"}
                    </span>
                  </>
                )}
              </button>
            )}

            <div className="flex items-center gap-2">
              {slot.key === "primary" ? (
                <button
                  type="button"
                  onClick={onReplacePrimary}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-900/10 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
                >
                  {locale === "th" ? "เปลี่ยนไฟล์" : "Replace file"}
                </button>
              ) : slot.asset ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlot(slot.key as "secondaryLogo" | "iconLogo");
                      inputRef.current?.click();
                    }}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-900/10 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
                  >
                    {locale === "th" ? "เปลี่ยนไฟล์" : "Replace file"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLockup(
                        slot.key as "secondaryLogo" | "iconLogo",
                        undefined
                      )
                    }
                    title={locale === "th" ? "ลบ" : "Remove"}
                    className="rounded-lg border border-slate-900/10 p-1.5 text-slate-400 hover:text-rose-500 dark:border-white/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <span className="text-[11px] text-slate-400 dark:text-[#787D87]">
                  {locale === "th" ? "ยังไม่ได้อัป (ไม่บังคับ)" : "Not added (optional)"}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Per-Brand Logo Rules (Clear Space & Min Size) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
            Clear Space:
          </span>
          <div className="flex items-center gap-1 rounded-lg border border-slate-900/10 p-0.5 dark:border-white/10">
            {(["0.5X", "1X", "1.5X"] as const).map((u) => {
              const active = (project.clearSpaceUnit ?? "1X") === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateProject({ clearSpaceUnit: u })}
                  className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  {u}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#B4B8C2]">
            <span className="font-mono text-[10px] uppercase text-slate-400">
              Online Min (px)
            </span>
            <input
              type="number"
              min={16}
              max={400}
              value={project.minSizeDigitalPx ?? 100}
              onChange={(e) =>
                onUpdateProject({
                  minSizeDigitalPx: Math.max(16, Number(e.target.value) || 100),
                })
              }
              className="w-16 rounded-lg border border-slate-900/10 bg-white/60 px-2 py-1 font-mono text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8]"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#B4B8C2]">
            <span className="font-mono text-[10px] uppercase text-slate-400">
              Print Min (mm)
            </span>
            <input
              type="number"
              min={5}
              max={150}
              value={project.minSizePrintMm ?? 35}
              onChange={(e) =>
                onUpdateProject({
                  minSizePrintMm: Math.max(5, Number(e.target.value) || 35),
                })
              }
              className="w-16 rounded-lg border border-slate-900/10 bg-white/60 px-2 py-1 font-mono text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
