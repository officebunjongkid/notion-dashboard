"use client";

import { useRef, useState } from "react";
import { Check, Eye, Plus, Trash2 } from "lucide-react";
import type { Locale } from "@/lib/settings";
import { processUploadedLogo } from "@/lib/brand/logo-processor";
import type { BrandProject, LogoAsset } from "@/lib/brand/types";

interface LogoCompareViewProps {
  project: BrandProject;
  locale: Locale;
  onPromoteLogo: (logo: LogoAsset) => Promise<void>;
}

interface ConceptSlot {
  id: "B" | "C";
  logo: LogoAsset | null;
}

export function LogoCompareView({
  project,
  locale,
  onPromoteLogo,
}: LogoCompareViewProps) {
  const [slots, setSlots] = useState<ConceptSlot[]>([
    { id: "B", logo: null },
    { id: "C", logo: null },
  ]);
  const [squint, setSquint] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<"B" | "C" | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";

  async function handleSlotUpload(file: File | undefined) {
    if (!file || !activeSlot) return;
    try {
      const processed = await processUploadedLogo(file);
      setSlots((prev) =>
        prev.map((s) => (s.id === activeSlot ? { ...s, logo: processed } : s))
      );
    } finally {
      setActiveSlot(null);
    }
  }

  async function handlePromote(slot: ConceptSlot) {
    if (!slot.logo) return;
    setPromotingId(slot.id);
    try {
      await onPromoteLogo(slot.logo);
    } finally {
      setPromotingId(null);
    }
  }

  const allColumns: Array<{
    id: string;
    title: string;
    isCurrent: boolean;
    logo: LogoAsset | null;
    slotRef?: ConceptSlot;
  }> = [
    {
      id: "A",
      title: locale === "th" ? "Concept A (หลัก)" : "Concept A (Current)",
      isCurrent: true,
      logo: project.logo,
    },
    ...slots.map((s) => ({
      id: s.id,
      title: `Concept ${s.id}`,
      isCurrent: false,
      logo: s.logo,
      slotRef: s,
    })),
  ];

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={(e) => {
          void handleSlotUpload(e.target.files?.[0]);
          if (inputRef.current) inputRef.current.value = "";
        }}
      />

      {/* Compare Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-3">
        <div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {locale === "th"
              ? "เปรียบเทียบแบบโลโก้ (Logo Compare)"
              : "Side-by-Side Logo Concept Comparison"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            {locale === "th"
              ? "อัปโหลดแบบที่ B / C มาเทียบขนาดเล็ก Header นามบัตร แล้วกดเลือกเป็นโลโก้หลักได้ทันที"
              : "Compare up to 3 concepts across 16px, header, social, and card views; promote the winner"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSquint((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
            squint
              ? "border-slate-900 bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
              : "border-slate-900/10 text-slate-600 dark:border-white/10 dark:text-[#B4B8C2]"
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{squint ? "Blur On (3px)" : "Squint Test"}</span>
        </button>
      </div>

      {/* 3-Column Comparison Matrix */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {allColumns.map((col) => (
          <div
            key={col.id}
            className="rounded-2xl bento-card p-4 space-y-3 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-slate-800 dark:text-[#F5F6F8]">
                {col.title}
              </span>
              {col.isCurrent ? (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  ACTIVE
                </span>
              ) : (
                col.logo && (
                  <button
                    type="button"
                    onClick={() =>
                      setSlots((prev) =>
                        prev.map((s) =>
                          s.id === col.id ? { ...s, logo: null } : s
                        )
                      )
                    }
                    className="rounded-md p-1 text-slate-400 hover:text-rose-500"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </div>

            {!col.logo ? (
              <button
                type="button"
                onClick={() => {
                  setActiveSlot(col.id as "B" | "C");
                  inputRef.current?.click();
                }}
                className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-900/15 bg-slate-900/[0.02] p-6 text-center transition hover:border-slate-900/35 dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-white/35"
              >
                <Plus className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                  {locale === "th"
                    ? `เพิ่มโลโก้แบบ ${col.id}`
                    : `Upload Concept ${col.id}`}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  SVG · PNG
                </p>
              </button>
            ) : (
              <div className="space-y-3">
                {/* Light + Dark Stage */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={col.logo.variants.full}
                      alt={col.title}
                      className="max-h-full max-w-full object-contain transition"
                      style={{ filter: squint ? "blur(3px)" : undefined }}
                    />
                  </div>
                  <div
                    className="flex h-28 items-center justify-center rounded-xl p-3"
                    style={{ backgroundColor: dark }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={col.logo.variants.white}
                      alt={col.title}
                      className="max-h-full max-w-full object-contain transition"
                      style={{ filter: squint ? "blur(3px)" : undefined }}
                    />
                  </div>
                </div>

                {/* Small size strip */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900">
                  <span className="font-mono text-[10px] text-slate-400">
                    16 · 32 · 48
                  </span>
                  <div className="flex items-center gap-2.5">
                    {[16, 28, 40].map((sz) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={sz}
                        src={col.logo!.variants.full}
                        alt=""
                        style={{ width: sz, height: sz }}
                        className="object-contain"
                      />
                    ))}
                  </div>
                </div>

                {/* Website Header Mini */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900">
                  <div className="flex items-center gap-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={col.logo.variants.full}
                      alt=""
                      className="h-5 w-5 object-contain"
                    />
                    <span className="text-[11px] font-semibold">
                      {project.brandName}
                    </span>
                  </div>
                  <span
                    className="rounded-full px-2 py-0.5 text-[9px] font-medium text-white"
                    style={{ backgroundColor: primary }}
                  >
                    CTA
                  </span>
                </div>

                {!col.isCurrent && col.slotRef && (
                  <button
                    type="button"
                    disabled={promotingId === col.id}
                    onClick={() => void handlePromote(col.slotRef!)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#111316] py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#111316]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {locale === "th"
                        ? "เลือกเป็นโลโก้หลัก"
                        : "Promote to Primary"}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
