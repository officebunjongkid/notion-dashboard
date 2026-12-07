"use client";

import { cloneElement, isValidElement, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getReadableTextColor, updateColorHex } from "@/lib/brand/color-engine";
import {
  getEffectiveColorRatios,
  PRESENTATION_TEMPLATES,
  resolveTemplateConfig,
} from "@/lib/brand/deck-slides";
import {
  ensureGoogleFontLoaded,
  FONT_PAIRINGS,
  getFontPairingById,
} from "@/lib/brand/typography";
import type {
  BrandColor,
  BrandProject,
  ChapterDividerOverride,
  CustomTemplateConfig,
  LogoAsset,
  PatternStyle,
  SlideContentOverride,
  TemplateDividerMode,
  TemplateLayoutMode,
} from "@/lib/brand/types";
import { EditorialSlideFrame } from "./EditorialSlideFrame";
import { LogoLockupsCard } from "./LogoLockupsCard";
import { MockupsGrid } from "./MockupsGrid";
import { TypographySpecCard } from "./TypographySpecCard";

export type BookChapterKey =
  | "cover"
  | "ch01"
  | "ch02"
  | "ch03"
  | "ch04"
  | "ch05"
  | "ch06";

interface MolaBookChapterViewProps {
  chapter: BookChapterKey;
  project: BrandProject;
  locale: Locale;
  onJumpChapter: (ch: BookChapterKey) => void;
  onUpdateProject: (patch: Partial<BrandProject>) => void;
  onUpdateColor: (colorId: string, hex: string) => void;
  onUpdatePalette: (palette: BrandColor[]) => void;
  onReplacePrimary: () => void;
  onUpdateLockup: (
    slot: "secondaryLogo" | "iconLogo",
    asset: LogoAsset | undefined
  ) => void;
}

function mixHex(hex1: string, hex2: string, weight: number): string {
  const c1 = hex1.replace("#", "");
  const c2 = hex2.replace("#", "");
  if (c1.length !== 6 || c2.length !== 6) return hex1;
  const r = Math.round(
    parseInt(c1.slice(0, 2), 16) * (1 - weight) +
      parseInt(c2.slice(0, 2), 16) * weight
  );
  const g = Math.round(
    parseInt(c1.slice(2, 4), 16) * (1 - weight) +
      parseInt(c2.slice(2, 4), 16) * weight
  );
  const b = Math.round(
    parseInt(c1.slice(4, 6), 16) * (1 - weight) +
      parseInt(c2.slice(4, 6), 16) * weight
  );
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) =>
    lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

async function compressMoodPhoto(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image"));
    el.src = dataUrl;
  });
  const maxSide = 480;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

/** Adaptive Section Divider Cover — supports all 6 Reference Templates + Custom Inline Editing */
function ChapterDividerBoard({
  num,
  label,
  italicWord,
  subitems,
  project,
  headingFont,
  onUpdateChapter,
}: {
  num: string;
  label: string;
  italicWord: string;
  subitems: string;
  project: BrandProject;
  headingFont: string;
  onUpdateChapter?: (patch: Partial<ChapterDividerOverride>) => void;
}) {
  const tpl = resolveTemplateConfig(project);
  const dividerMode = tpl.dividerMode;
  const cornerCls =
    tpl.cornerRadius === "sharp"
      ? "rounded-[6px]"
      : tpl.cornerRadius === "medium"
      ? "rounded-[14px]"
      : "rounded-[22px]";

  const override = project.chapterOverrides?.[num];
  const effectiveLabel = override?.label ?? label;
  const effectiveItalic = override?.italicWord ?? italicWord;
  const effectiveSubitems = override?.subitems ?? subitems;
  const bgPhoto = override?.bgPhoto;

  const primary = project.palette[0]?.hex ?? "#572814";
  const secondary = project.palette[1]?.hex ?? "#FFBE3B";
  const accent = project.palette[2]?.hex ?? "#C99747";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#1C1410";
  const iconAsset = project.iconLogo ?? project.logo;
  const photoRef = useRef<HTMLInputElement | null>(null);

  const photoTrigger = onUpdateChapter && (
    <>
      <input
        ref={photoRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const compressed = await compressMoodPhoto(f);
            onUpdateChapter({ bgPhoto: compressed });
          }
          if (photoRef.current) photoRef.current.value = "";
        }}
      />
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-black/15 px-2 py-0.5 text-[10px] font-medium backdrop-blur-xs transition hover:bg-black/25"
        >
          <ImagePlus className="h-3 w-3" />
          <span>{bgPhoto ? "เปลี่ยนภาพ" : "ใส่ภาพปกบท"}</span>
        </button>
        {bgPhoto && (
          <button
            type="button"
            onClick={() => onUpdateChapter({ bgPhoto: undefined })}
            title="ลบภาพ"
            className="rounded-lg border border-current/25 bg-black/15 p-1 backdrop-blur-xs hover:bg-black/25"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    </>
  );

  const renderEditableTitle = (className: string, style?: React.CSSProperties) =>
    onUpdateChapter ? (
      <div className={`inline-flex flex-wrap items-baseline justify-center gap-2 ${className}`} style={style}>
        <input
          type="text"
          value={effectiveLabel}
          onChange={(e) => onUpdateChapter({ label: e.target.value })}
          aria-label="Chapter label"
          size={Math.max(4, effectiveLabel.length + 1)}
          className="bg-transparent text-center outline-none rounded px-1 hover:bg-white/10 focus:bg-white/15"
        />
        <input
          type="text"
          value={effectiveItalic}
          onChange={(e) => onUpdateChapter({ italicWord: e.target.value })}
          aria-label="Chapter accent word"
          size={Math.max(4, effectiveItalic.length + 1)}
          className="bg-transparent italic font-light text-center outline-none rounded px-1 hover:bg-white/10 focus:bg-white/15"
        />
      </div>
    ) : (
      <span className={className} style={style}>
        {effectiveLabel} <span className="italic font-light">{effectiveItalic}</span>
      </span>
    );

  const renderEditableSub = (className: string) =>
    onUpdateChapter ? (
      <input
        type="text"
        value={effectiveSubitems}
        onChange={(e) => onUpdateChapter({ subitems: e.target.value })}
        aria-label="Chapter subitems"
        className={`w-full max-w-xl bg-transparent outline-none rounded px-2 py-0.5 hover:bg-white/10 focus:bg-white/15 ${className}`}
      />
    ) : (
      <p className={`max-w-xl ${className}`}>{effectiveSubitems}</p>
    );

  // NOVA Curved Split (50/50 photo left + solid brand right with curved bottom notch & ✦ star)
  if (dividerMode === "curved-split") {
    const rightInk = getReadableTextColor(primary);
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl grid grid-cols-12`}
        style={{ backgroundColor: tpl.railBg || "#CCBFA5" }}
      >
        {/* Left Mood Photo Half */}
        <div
          className="relative col-span-6 h-full overflow-hidden"
          style={{
            background: bgPhoto
              ? undefined
              : `radial-gradient(circle at 30% 35%, ${accent}55, transparent 60%), linear-gradient(150deg, ${dark} 0%, #101215 100%)`,
          }}
        >
          {bgPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={bgPhoto} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={iconAsset.variants.white}
                alt=""
                className="h-24 w-24 object-contain opacity-25"
              />
            </div>
          )}
          <div className="absolute left-5 top-5 text-white/80">{photoTrigger}</div>
        </div>

        {/* Right Solid Brand Half with Curved Corner */}
        <div
          className="relative col-span-6 flex flex-col justify-between p-7 sm:p-10 rounded-bl-[72px]"
          style={{ backgroundColor: primary, color: rightInk }}
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] opacity-70">
            <span>ESTD.</span>
            <span>✦</span>
            <span className="font-mono">{project.createdDate?.slice(0, 4) || "2026"}</span>
          </div>

          <div className="my-auto space-y-3 text-left">
            <span className="font-mono text-xs tracking-[0.25em] opacity-70">{num}</span>
            <h2
              className="text-2xl sm:text-4xl font-bold uppercase tracking-tight"
              style={{ fontFamily: `"${headingFont}", "Kanit", sans-serif` }}
            >
              {renderEditableTitle("justify-start")}
            </h2>
            <div className="h-px w-full bg-current opacity-30" />
            {renderEditableSub("text-left text-xs sm:text-sm opacity-80")}
          </div>

          <div className="flex items-center justify-between text-[10px] uppercase tracking-widest opacity-65">
            <span>{(project.brandName || "BRAND").toUpperCase()}</span>
            <span className="font-mono">{num} / 06</span>
          </div>
        </div>
      </div>
    );
  }

  // KorEekChin Bold Pop (Vibrant Primary BG + Huge Section Number + Bottom Secondary Ribbon)
  if (dividerMode === "bold-pop") {
    const mainInk = getReadableTextColor(primary);
    const ribbonInk = getReadableTextColor(secondary);
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl flex flex-col justify-between`}
        style={{ backgroundColor: primary, color: mainInk }}
      >
        {/* Decorative bold blob + giant chapter number on right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 h-[85%] aspect-square rounded-full opacity-95 flex items-center justify-center"
          style={{ backgroundColor: secondary }}
        >
          <span
            className="text-[120px] sm:text-[180px] font-black leading-none tracking-tighter select-none"
            style={{ color: primary }}
          >
            {num}
          </span>
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-between p-7 sm:p-11">
          <div className="flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconAsset.variants.white} alt="" className="max-h-full max-w-full object-contain" />
            </div>
            {photoTrigger}
          </div>

          <div className="my-auto max-w-lg space-y-3 text-left">
            <h2
              className="text-3xl sm:text-5xl font-black tracking-tight"
              style={{ fontFamily: `"${headingFont}", "Kanit", sans-serif` }}
            >
              {renderEditableTitle("justify-start")}
            </h2>
            {renderEditableSub("text-left text-xs sm:text-sm opacity-90")}
          </div>
        </div>

        {/* Bottom Bold Ribbon */}
        <div
          className="relative z-10 flex items-center justify-between px-7 py-3 text-xs font-bold uppercase tracking-wider"
          style={{ backgroundColor: secondary, color: ribbonInk }}
        >
          <span>Brand Guidelines · {(project.brandName || "BRAND").toUpperCase()}</span>
          <span className="font-mono">SECTION {num}</span>
        </div>
      </div>
    );
  }

  if (dividerMode === "organic-wave") {
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl flex flex-col justify-between p-7 sm:p-12 border border-slate-900/10`}
        style={{ backgroundColor: "#F3EFE7", color: "#1E293B" }}
      >
        {bgPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bgPhoto}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 675"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M0,440 C280,350 480,580 820,430 C1020,340 1120,380 1200,320 L1200,675 L0,675 Z"
            fill={primary}
          />
          <path
            d="M0,120 C320,210 640,40 1200,190"
            fill="none"
            stroke={primary}
            strokeWidth="2"
            strokeOpacity="0.45"
          />
        </svg>

        <div className="relative z-10 flex items-center justify-between border-b border-slate-900/10 pb-3 text-[10px] uppercase tracking-[0.22em] text-slate-500">
          <span>{(project.brandName || "BRAND").toUpperCase()} · SERENE GUIDELINES</span>
          <div className="flex items-center gap-3">
            {photoTrigger}
            <span className="font-mono">{num} / 06</span>
          </div>
        </div>

        <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-900/12 bg-white/80 p-3 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={iconAsset.variants.full}
              alt=""
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <h2
            className="text-3xl sm:text-5xl font-semibold italic tracking-tight"
            style={{
              color: primary,
              fontFamily: `"${headingFont}", "Kanit", sans-serif`,
            }}
          >
            <span className="font-mono not-italic text-slate-400 mr-3 text-2xl sm:text-3xl">
              {num}
            </span>
            {renderEditableTitle("")}
          </h2>
          {renderEditableSub("text-center text-xs sm:text-sm text-slate-600")}
        </div>

        <div className="relative z-10 flex items-center justify-between text-[10px] uppercase tracking-widest text-slate-500">
          <span>{project.studioName || "Bunjongkid"}</span>
          <span className="font-mono">{project.createdDate}</span>
        </div>
      </div>
    );
  }

  if (dividerMode === "heritage-frame") {
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl flex flex-col justify-between p-7 sm:p-12`}
        style={{
          background: `radial-gradient(circle at 18% 22%, ${accent}38, transparent 48%), #FDF2DE`,
          color: "#241914",
        }}
      >
        {bgPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bgPhoto}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-xl border"
          style={{ borderColor: `${primary}45` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-5 rounded-lg border border-dashed"
          style={{ borderColor: `${accent}60` }}
        />

        <div className="relative z-10 flex items-center justify-between px-2 text-[10px] uppercase tracking-[0.2em] text-slate-600">
          <span>BRAND GUIDELINE | {(project.brandName || "BRAND").toUpperCase()}</span>
          <div className="flex items-center gap-3">
            {photoTrigger}
            <span className="font-mono">{`{${num}.}`}</span>
          </div>
        </div>

        <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl border bg-white/80 p-3 shadow-xs"
            style={{ borderColor: `${accent}70` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={iconAsset.variants.full}
              alt=""
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <h2
            className="text-3xl sm:text-5xl font-bold tracking-tight uppercase"
            style={{
              color: primary,
              fontFamily: `"${headingFont}", "Kanit", sans-serif`,
            }}
          >
            {renderEditableTitle("")}
          </h2>
          {renderEditableSub("text-center text-xs sm:text-sm text-slate-600")}
        </div>

        <div className="relative z-10 flex items-center justify-between px-2 text-[10px] uppercase tracking-widest text-slate-500">
          <span>{project.studioName || "Bunjongkid"}</span>
          <span className="font-mono">{project.createdDate}</span>
        </div>
      </div>
    );
  }

  if (dividerMode === "dark-studio") {
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-2xl flex flex-col justify-between p-7 sm:p-12 text-white`}
        style={{ backgroundColor: "#1D1D1D" }}
      >
        {bgPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bgPhoto}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          />
        )}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 675"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
        >
          <circle
            cx="960"
            cy="340"
            r="240"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeDasharray="6 10"
          />
          <circle
            cx="960"
            cy="340"
            r="150"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeDasharray="3 8"
          />
          <line x1="0" y1="340" x2="1200" y2="340" stroke="#FFFFFF" strokeWidth="0.6" />
          <line x1="960" y1="0" x2="960" y2="675" stroke="#FFFFFF" strokeWidth="0.6" />
        </svg>

        <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-white/55">
          <span>{(project.brandName || "BRAND").toUpperCase()} // ARCHITECTURE</span>
          <div className="flex items-center gap-3">
            {photoTrigger}
            <span>SECTION {num}</span>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-2xl space-y-4 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center border border-white/20 bg-white/[0.04] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={iconAsset.variants.white}
                alt=""
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <span className="font-mono text-xs tracking-[0.28em] text-white/50">
              {num} / 06
            </span>
          </div>
          <h2
            className="text-3xl sm:text-5xl font-bold uppercase tracking-[0.06em]"
            style={{ fontFamily: `"${headingFont}", "Kanit", sans-serif` }}
          >
            {renderEditableTitle("justify-start")}
          </h2>
          {renderEditableSub("text-left text-xs sm:text-sm tracking-wide text-white/60")}
        </div>

        <div className="relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-white/40">
          <span>{project.studioName || "Bunjongkid"}</span>
          <span>{project.createdDate}</span>
        </div>
      </div>
    );
  }

  // Default: Warm Editorial Gradient (Mola Mola)
  return (
    <div
      className={`relative aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl flex flex-col justify-between p-7 sm:p-12 text-white`}
      style={{
        background: `linear-gradient(125deg, ${primary} 0%, ${dark} 100%)`,
      }}
    >
      {bgPhoto && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={bgPhoto}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          background:
            "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.22) 45%, transparent 62%)",
        }}
      />

      <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-3 text-[10px] uppercase tracking-[0.2em] text-white/60">
        <span>{(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES</span>
        <div className="flex items-center gap-3">
          {photoTrigger}
          <span className="font-mono">{num} / 06</span>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center text-center space-y-4 my-auto">
        <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-white/20 bg-white/[0.07] p-3 backdrop-blur-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={iconAsset.variants.white}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        </div>
        <h2
          className="text-3xl sm:text-5xl font-bold tracking-tight"
          style={{ fontFamily: `"${headingFont}", "Kanit", sans-serif` }}
        >
          <span className="font-mono text-white/55 mr-3">{num} /</span>
          {renderEditableTitle("")}
        </h2>
        {renderEditableSub("text-center text-xs sm:text-sm tracking-wide text-white/70")}
      </div>

      <div className="relative z-10 flex items-center justify-between text-[10px] uppercase tracking-widest text-white/45">
        <span>{project.studioName || "Bunjongkid"}</span>
        <span className="font-mono">{project.createdDate}</span>
      </div>
    </div>
  );
}

export function MolaBookChapterView({
  chapter,
  project,
  locale,
  onJumpChapter,
  onUpdateProject,
  onUpdateColor,
  onUpdatePalette,
  onReplacePrimary,
  onUpdateLockup,
}: MolaBookChapterViewProps) {
  const pairing = getFontPairingById(project.fontPairingId);
  const moodInputRef = useRef<HTMLInputElement | null>(null);
  const elementInputRef = useRef<HTMLInputElement | null>(null);
  const [moodColorId, setMoodColorId] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [showCustomizer, setShowCustomizer] = useState(
    (project.templateStyle ?? "editorial-warm") === "custom"
  );
  const resolvedTpl = resolveTemplateConfig(project);

  function updateCustomTemplate(patch: Partial<CustomTemplateConfig>) {
    onUpdateProject({
      customTemplate: {
        ...resolvedTpl,
        ...patch,
      },
    });
  }

  function updateSlideOverride(
    slideId: string,
    patch: Partial<SlideContentOverride>
  ) {
    const current = project.slideOverrides?.[slideId] ?? {};
    onUpdateProject({
      slideOverrides: {
        ...(project.slideOverrides ?? {}),
        [slideId]: {
          ...current,
          ...patch,
        },
      },
    });
  }

  function resetSlideOverride(slideId: string) {
    const next = { ...(project.slideOverrides ?? {}) };
    delete next[slideId];
    onUpdateProject({ slideOverrides: next });
  }

  function updateChapterOverride(
    chapterNum: string,
    patch: Partial<ChapterDividerOverride>
  ) {
    const current = project.chapterOverrides?.[chapterNum] ?? {};
    onUpdateProject({
      chapterOverrides: {
        ...(project.chapterOverrides ?? {}),
        [chapterNum]: {
          ...current,
          ...patch,
        },
      },
    });
  }

  useEffect(() => {
    void ensureGoogleFontLoaded(pairing);
  }, [pairing]);

  const primary = project.palette[0]?.hex ?? "#572814";
  const secondary = project.palette[1]?.hex ?? "#EBE1CC";
  const accent = project.palette[2]?.hex ?? "#D3982F";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";
  const top5 = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);
  const clearSpace = project.clearSpaceUnit ?? "1X";
  const minPx = project.minSizeDigitalPx ?? 100;
  const minMm = project.minSizePrintMm ?? 35;
  const iconAsset = project.iconLogo ?? project.logo;
  const hiddenIds = project.hiddenSlideIds ?? [];
  const patternStyle = project.patternStyle ?? "grid";
  const patternOpacity = project.patternOpacity ?? 85;
  const moodPhotos = project.colorMoodPhotos ?? {};

  const pickLogoForBg = (hex: string) =>
    getReadableTextColor(hex) === "#FFFFFF"
      ? project.logo.variants.white
      : project.logo.variants.black;
  const pickIconForBg = (hex: string) =>
    getReadableTextColor(hex) === "#FFFFFF"
      ? iconAsset.variants.white
      : iconAsset.variants.black;

  function toggleHidden(slideId: string) {
    const next = hiddenIds.includes(slideId)
      ? hiddenIds.filter((id) => id !== slideId)
      : [...hiddenIds, slideId];
    onUpdateProject({ hiddenSlideIds: next });
  }

  function renderArtboardWrap(
    slideId: string,
    children: React.ReactNode
  ) {
    const isHidden = hiddenIds.includes(slideId);
    const slideOv = project.slideOverrides?.[slideId];
    const hasOverride = Boolean(slideOv && Object.keys(slideOv).length > 0);
    const activeTheme = slideOv?.themeOverride ?? "auto";
    const cornerCls =
      resolvedTpl.cornerRadius === "sharp"
        ? "rounded-[6px]"
        : resolvedTpl.cornerRadius === "medium"
        ? "rounded-[14px]"
        : "rounded-[22px]";

    const enhancedChild = isValidElement(children)
      ? cloneElement(
          children as React.ReactElement<{
            slideId?: string;
            onUpdateSlide?: (patch: Partial<SlideContentOverride>) => void;
          }>,
          {
            slideId,
            onUpdateSlide: (patch) => updateSlideOverride(slideId, patch),
          }
        )
      : children;

    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[9px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
              {locale === "th" ? "พื้นหลังหน้านี้:" : "Slide BG:"}
            </span>
            {(["auto", "light", "dark", "brand"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  updateSlideOverride(slideId, {
                    themeOverride: mode,
                    customBg: undefined,
                  })
                }
                className={`rounded-md px-2 py-0.5 font-mono text-[10px] uppercase transition ${
                  activeTheme === mode && !slideOv?.customBg
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "border border-slate-900/10 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
            <label
              title={locale === "th" ? "เลือกสีพื้นหลังเอง" : "Custom slide background"}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-900/10 px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]"
            >
              <input
                type="color"
                value={slideOv?.customBg || resolvedTpl.canvasBg}
                onChange={(e) =>
                  updateSlideOverride(slideId, { customBg: e.target.value })
                }
                className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[9px]">HEX</span>
            </label>
            {hasOverride && (
              <button
                type="button"
                onClick={() => resetSlideOverride(slideId)}
                title={locale === "th" ? "คืนค่าเดิมหน้านี้" : "Reset slide"}
                className="inline-flex items-center gap-1 rounded-md border border-slate-900/10 px-2 py-0.5 text-[10px] text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                <span>{locale === "th" ? "รีเซ็ต" : "Reset"}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleHidden(slideId)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              isHidden
                ? "border-amber-500/40 bg-amber-500/10 text-amber-500"
                : "border-slate-900/10 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
            }`}
          >
            {isHidden ? (
              <EyeOff className="h-3 w-3" />
            ) : (
              <Eye className="h-3 w-3" />
            )}
            <span>
              {isHidden
                ? locale === "th"
                  ? "ซ่อนหน้านี้ใน PDF"
                  : "Hidden in PDF"
                : locale === "th"
                ? "รวมหน้านี้ใน PDF"
                : "Included in PDF"}
            </span>
          </button>
        </div>
        <div
          className={`aspect-[16/9] w-full overflow-hidden ${cornerCls} shadow-xl transition ${
            isHidden ? "opacity-45 grayscale" : ""
          }`}
          style={{ fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif` }}
        >
          {enhancedChild}
        </div>
      </div>
    );
  }

  function handleShufflePalette() {
    const baseHue = Math.floor(Math.random() * 360);
    const next = project.palette.map((c, idx) => {
      if (c.role === "dark") return updateColorHex(c, hslToHex(baseHue, 24, 12));
      if (c.role === "light") return updateColorHex(c, hslToHex(baseHue, 25, 96));
      const offsets = [0, 32, 165, 210, 45];
      return updateColorHex(
        c,
        hslToHex(baseHue + (offsets[idx] ?? idx * 40), idx === 0 ? 72 : 58, idx === 0 ? 48 : 56)
      );
    });
    onUpdatePalette(next);
  }

  return (
    <div className="space-y-6">
      {/* Hidden inputs for Mood Photos & Graphic Elements */}
      <input
        ref={moodInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f && moodColorId) {
            const compressed = await compressMoodPhoto(f);
            onUpdateProject({
              colorMoodPhotos: { ...moodPhotos, [moodColorId]: compressed },
            });
          }
          setMoodColorId(null);
          if (moodInputRef.current) moodInputRef.current.value = "";
        }}
      />
      <input
        ref={elementInputRef}
        type="file"
        accept=".svg,.png,.webp,image/svg+xml,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              onUpdateProject({ brandElementDataUrl: reader.result });
            }
          };
          reader.readAsDataURL(f);
          if (elementInputRef.current) elementInputRef.current.value = "";
        }}
      />

      {/* Presentation Template Style Bar (7 Styles + Live Canva/Figma Customizer) */}
      <div className="rounded-2xl bento-card p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500 dark:text-[#8E929B]">
              {locale === "th" ? "เทมเพลตพรีเซนเทชัน (คลิกแก้ข้อความได้ทุกหน้า)" : "Presentation Template (Click any text to edit)"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomizer((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showCustomizer
                ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                : "border-slate-900/12 text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/12 dark:text-[#D1D5DB] dark:hover:bg-white/[0.06]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{locale === "th" ? "ปรับแต่งเทมเพลต" : "Customize Style"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESENTATION_TEMPLATES.map((tpl) => {
            const active = (project.templateStyle ?? "editorial-warm") === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                title={locale === "th" ? tpl.descTh : tpl.descEn}
                onClick={() => {
                  onUpdateProject({
                    templateStyle: tpl.id,
                    customTemplate: tpl.id === "custom" ? resolvedTpl : undefined,
                  });
                  if (tpl.id === "custom") setShowCustomizer(true);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                    : "border-slate-900/10 bg-white/60 text-slate-600 hover:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#B4B8C2] dark:hover:border-white/25"
                }`}
              >
                <span className="flex items-center -space-x-1">
                  {tpl.previewSwatches.map((hex, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span>{locale === "th" ? tpl.nameTh : tpl.nameEn}</span>
                <span className="hidden sm:inline font-mono text-[9px] opacity-60">
                  {tpl.refTag}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Template Customizer Panel */}
        {showCustomizer && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-900/10 pt-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-white/10">
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? "สีพื้นหลัง & แถบข้าง" : "Canvas & Rail Colors"}
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-lg border border-slate-900/10 px-2 py-1 text-[11px] dark:border-white/10">
                  <input
                    type="color"
                    value={resolvedTpl.canvasBg}
                    onChange={(e) => updateCustomTemplate({ canvasBg: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Canvas</span>
                </label>
                <label className="flex items-center gap-1.5 rounded-lg border border-slate-900/10 px-2 py-1 text-[11px] dark:border-white/10">
                  <input
                    type="color"
                    value={resolvedTpl.railBg}
                    onChange={(e) => updateCustomTemplate({ railBg: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Rail</span>
                </label>
                <label className="flex items-center gap-1.5 rounded-lg border border-slate-900/10 px-2 py-1 text-[11px] dark:border-white/10">
                  <input
                    type="color"
                    value={resolvedTpl.inkColor}
                    onChange={(e) => updateCustomTemplate({ inkColor: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Ink</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? "โครงเลย์เอาต์สไลด์" : "Slide Layout"}
              </span>
              <select
                value={resolvedTpl.layoutMode}
                onChange={(e) =>
                  updateCustomTemplate({
                    layoutMode: e.target.value as TemplateLayoutMode,
                  })
                }
                className="w-full rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              >
                <option value="editorial-rail">Editorial Rail (Mola Mola)</option>
                <option value="nocturne-rail">Nocturne Sand Rail (NOVA)</option>
                <option value="pop-ribbon">Pop Card + Ribbon (KorEekChin)</option>
                <option value="serene-split">Serene Top Split (Sukhara)</option>
                <option value="heritage-frame">Heritage Double Frame (Jinling)</option>
                <option value="architectural-grid">Architectural Grid (Ginggaanbai)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? "สไตล์หน้าคั่นบท" : "Chapter Divider"}
              </span>
              <select
                value={resolvedTpl.dividerMode}
                onChange={(e) =>
                  updateCustomTemplate({
                    dividerMode: e.target.value as TemplateDividerMode,
                  })
                }
                className="w-full rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              >
                <option value="gradient">Warm Gradient (Mola Mola)</option>
                <option value="curved-split">Curved Photo Split (NOVA)</option>
                <option value="bold-pop">Bold Two-Tone Pop (KorEekChin)</option>
                <option value="organic-wave">Organic Wave (Sukhara)</option>
                <option value="heritage-frame">Heritage Frame (Jinling)</option>
                <option value="dark-studio">Dark Architectural (Ginggaanbai)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E929B]">
                  {locale === "th" ? "ความโค้งมุม" : "Corners"}
                </span>
                {project.customTemplate && (
                  <button
                    type="button"
                    onClick={() => onUpdateProject({ customTemplate: undefined })}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Reset
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1">
                {(["sharp", "medium", "rounded"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => updateCustomTemplate({ cornerRadius: r })}
                    className={`flex-1 rounded-lg border py-1.5 font-mono text-[10px] uppercase transition ${
                      resolvedTpl.cornerRadius === r
                        ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                        : "border-slate-900/10 text-slate-600 dark:border-white/10 dark:text-[#B4B8C2]"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== COVER & CONTENTS ==================== */}
      {chapter === "cover" && (
        <>
          <div
            className={`relative aspect-[16/9] w-full overflow-hidden shadow-2xl flex flex-col justify-between p-7 sm:p-12 ${
              (project.templateStyle ?? "editorial-warm") === "architectural-minimal"
                ? "rounded-[14px] text-white"
                : (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                ? "rounded-[22px] text-[#241914]"
                : (project.templateStyle ?? "editorial-warm") === "serene-luxury"
                ? "rounded-[22px] text-white"
                : "rounded-[22px] text-white"
            }`}
            style={{
              background:
                (project.templateStyle ?? "editorial-warm") === "architectural-minimal"
                  ? "#1D1D1D"
                  : (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                  ? `radial-gradient(circle at 12% 18%, ${accent}44, transparent 48%), #FDF2DE`
                  : (project.templateStyle ?? "editorial-warm") === "serene-luxury"
                  ? `radial-gradient(circle at 50% 85%, ${secondary}55, transparent 55%), linear-gradient(160deg, ${primary} 0%, ${dark} 100%)`
                  : `radial-gradient(circle at 82% 20%, ${primary}66, transparent 50%), linear-gradient(135deg, ${dark} 0%, #141923 100%)`,
              fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif`,
            }}
          >
            {(project.templateStyle ?? "editorial-warm") === "heritage-craft" && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 rounded-xl border"
                style={{ borderColor: `${primary}38` }}
              />
            )}

            <div
              className={`relative z-10 flex items-center justify-between border-b pb-3 text-[10px] uppercase tracking-[0.2em] ${
                (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                  ? "border-amber-900/15 text-slate-600"
                  : "border-white/15 text-white/60"
              }`}
            >
              <span>{(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES</span>
              <span className="font-mono">COVER</span>
            </div>

            <div className="relative z-10 grid grid-cols-12 items-center gap-6 my-auto">
              <div
                className={`col-span-4 flex aspect-square max-h-[240px] w-full items-center justify-center rounded-2xl border p-6 backdrop-blur-md ${
                  (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                    ? "border-amber-900/15 bg-white/80"
                    : "border-white/15 bg-white/[0.07]"
                }`}
              >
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
                  style={{
                    color:
                      (project.templateStyle ?? "editorial-warm") === "serene-luxury"
                        ? secondary
                        : primary,
                  }}
                >
                  BRAND IDENTITY GUIDELINES
                </p>
                <input
                  type="text"
                  value={project.brandName}
                  onChange={(e) => onUpdateProject({ brandName: e.target.value })}
                  className={`w-full rounded-lg bg-transparent px-1 -mx-1 text-3xl sm:text-5xl font-bold tracking-tight outline-none ${
                    (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                      ? "text-[#241914] focus:ring-1 focus:ring-amber-900/25"
                      : "text-white focus:ring-1 focus:ring-white/30"
                  }`}
                  style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                />
                <input
                  type="text"
                  value={project.tagline}
                  onChange={(e) => onUpdateProject({ tagline: e.target.value })}
                  placeholder={locale === "th" ? "คลิกพิมพ์ Tagline ของแบรนด์..." : "Add brand tagline..."}
                  className={`w-full rounded-lg bg-transparent px-1 -mx-1 text-xs sm:text-lg outline-none ${
                    (project.templateStyle ?? "editorial-warm") === "heritage-craft"
                      ? "text-slate-600 focus:ring-1 focus:ring-amber-900/25"
                      : "text-white/80 focus:ring-1 focus:ring-white/30"
                  }`}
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

            <div className="flex items-center justify-between text-xs text-white/50">
              <span>Prepared by {project.studioName || "Bunjongkid"}</span>
              <span className="font-mono">{project.createdDate}</span>
            </div>
          </div>

          {/* Interactive Table of Contents Artboard */}
          <div
            className="aspect-[16/9] w-full overflow-hidden rounded-[22px] shadow-xl flex flex-col justify-between p-7 sm:p-10"
            style={{
              backgroundColor: "#FAF9F6",
              color: "#141619",
              fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif`,
            }}
          >
            <div className="flex items-center justify-between border-b border-slate-900/12 pb-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
              <span>{(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES</span>
              <span>CONTENTS.</span>
              <span className="font-mono">00 /</span>
            </div>

            <div className="grid grid-cols-12 gap-6 items-center my-auto">
              <div className="col-span-4 space-y-2 border-r border-slate-900/12 pr-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                  INDEX
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold"
                  style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                >
                  Contents
                </h2>
                <p className="text-xs text-slate-500">
                  {locale === "th"
                    ? "คลิกที่หมวดเพื่อเปิดแก้ไขหน้า Editorial ได้ทันที"
                    : "Click any chapter to open and edit live."}
                </p>
              </div>

              <div className="col-span-8 grid grid-cols-2 gap-3">
                {(
                  [
                    { key: "ch01", num: "01", title: "Brand Logo", sub: "Clear Space · Usage · Placement · Tint · Don't" },
                    { key: "ch02", num: "02", title: "Brand Color", sub: "Palette & Mood · Color Ratio · Usage" },
                    { key: "ch03", num: "03", title: "Brand Typeface", sub: "English Overview · Thai Overview · CSS" },
                    { key: "ch04", num: "04", title: "Brand Element", sub: "Graphic Elements · Pattern 01 & 02" },
                    { key: "ch05", num: "05", title: "Brand Asset", sub: "Packaging · Signage · Mockups & Specs" },
                    { key: "ch06", num: "06", title: "Communication", sub: "IG Profile & 3×3 Grid · Story 9:16" },
                  ] as Array<{ key: BookChapterKey; num: string; title: string; sub: string }>
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onJumpChapter(item.key)}
                    className="rounded-xl border border-slate-900/10 bg-white px-4 py-3 text-left transition hover:border-slate-900/35"
                  >
                    <span className="font-mono text-[10px] font-bold" style={{ color: primary }}>
                      {item.num} /
                    </span>
                    <p
                      className="text-sm font-semibold text-slate-900"
                      style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">{item.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[10px] text-slate-400">
              {project.studioName || "Bunjongkid"} · {project.createdDate}
            </div>
          </div>
        </>
      )}

      {/* ==================== 01 / BRAND LOGO ==================== */}
      {chapter === "ch01" && (
        <>
          <ChapterDividerBoard
            num="01"
            label="BRAND"
            italicWord="LOGO"
            subitems="Clear Space · Logo Usage & Lockups · Minimum Size · Placement · Color & Tint · Logo Don't"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("01", patch)}
          />

          {/* Compact Live Controls for Lockups + Clear Space + Min Size */}
          <LogoLockupsCard
            project={project}
            locale={locale}
            onReplacePrimary={onReplacePrimary}
            onUpdateProject={onUpdateProject}
            onUpdateLockup={onUpdateLockup}
          />

          {/* 01-1: Clear Space */}
          {renderArtboardWrap(
            "logo-clearspace",
            <EditorialSlideFrame
              project={project}
              slideNumber={1}
              chapterLabel="01 BRAND LOGO."
              title="LOGO CLEAR SPACE"
              description={
                locale === "th"
                  ? `เว้นระยะห่างรอบโลโก้อย่างน้อย ${clearSpace} จากทุกด้าน (สัดส่วนพื้นที่ 5X × 3X) เพื่อความชัดเจนของสัญลักษณ์`
                  : `Maintain a minimum clear space of ${clearSpace} on all four sides (5X × 3X grid).`
              }
              footnote="*ปรับค่าระยะ Clear Space ได้จากแถบด้านบน"
              headingFont={pairing.headingFont}
            >
              <div className="flex h-full items-center justify-center">
                <div className="relative flex items-center justify-center border border-dashed border-slate-400 bg-white p-10 sm:p-14 shadow-sm">
                  <span className="absolute top-2.5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-slate-500">{clearSpace}</span>
                  <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-slate-500">{clearSpace}</span>
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">{clearSpace}</span>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">{clearSpace}</span>
                  <div
                    className="relative flex h-28 w-48 sm:h-36 sm:w-64 items-center justify-center border border-dashed p-5"
                    style={{ borderColor: primary, backgroundColor: `${primary}08` }}
                  >
                    <span className="absolute -top-4 right-0 font-mono text-[9px] font-semibold" style={{ color: primary }}>
                      5X × 3X
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={project.logo.variants.full} alt="" className="max-h-full max-w-full object-contain" />
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 01-2: Logo Usage & Min Size */}
          {renderArtboardWrap(
            "logo-usage",
            <EditorialSlideFrame
              project={project}
              slideNumber={2}
              chapterLabel="01 BRAND LOGO."
              title="LOGO USAGE & MIN SIZE"
              description={
                locale === "th"
                  ? "รูปแบบโลโก้หลักบนพื้นสว่าง พื้นเข้ม ขาวดำ และขนาดเล็กสุดสำหรับสื่อออนไลน์และสิ่งพิมพ์"
                  : "Approved full-color, reversed white, monochrome lockups and minimum sizes."
              }
              footnote={`*Online Min: ${minPx} px · Print Min: ${minMm} mm`}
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
                      <div key={lk.label} className="flex flex-col items-center gap-1">
                        <div className="flex h-12 w-full items-center justify-center">
                          {lk.asset ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={lk.asset.variants.full} alt={lk.label} className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-[10px] text-slate-300">—</span>
                          )}
                        </div>
                        <span className="font-mono text-[9px] uppercase text-slate-400">{lk.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="flex flex-col justify-between rounded-xl border border-slate-900/10 bg-white p-4">
                    <div className="flex h-24 sm:h-28 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={project.logo.variants.full} alt="Full" className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="text-xs font-semibold">Full Color</p>
                  </div>
                  <div className="flex flex-col justify-between rounded-xl p-4 text-white" style={{ backgroundColor: dark }}>
                    <div className="flex h-24 sm:h-28 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={project.logo.variants.white} alt="White" className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="text-xs font-semibold">White Reversed</p>
                  </div>
                  <div className="flex flex-col justify-between rounded-xl border border-slate-300 bg-slate-100 p-4">
                    <div className="flex h-24 sm:h-28 items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={project.logo.variants.black} alt="Black" className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="text-xs font-semibold">Mono Black</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-900/10 bg-white px-4 py-2.5 text-xs">
                  <span><strong>Online Min:</strong> {minPx} px</span>
                  <span className="border-l border-slate-900/10 pl-3"><strong>Print Min:</strong> {minMm} mm</span>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 01-3: Logo Placement (6-Grid) */}
          {renderArtboardWrap(
            "logo-placement",
            <EditorialSlideFrame
              project={project}
              slideNumber={3}
              chapterLabel="01 BRAND LOGO."
              title="LOGO PLACEMENT"
              description={
                locale === "th"
                  ? "ตำแหน่งมาตรฐาน 6 จุดบน Artboard โดยจัดวางภายในแนว Safe Margin เสมอ"
                  : "Six standard artboard anchor positions within safe margins."
              }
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
                    <div className="aspect-[4/3] rounded-lg border border-slate-900/12 bg-white p-2.5">
                      <div className={`flex h-full w-full border border-dashed border-slate-300 p-2 ${cell.pos}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={project.logo.variants.full} alt={cell.label} className="h-7 w-7 object-contain" />
                      </div>
                    </div>
                    <p className="font-mono text-[10px] text-slate-500">
                      <strong className="text-slate-900">{cell.code}</strong> {cell.label}
                    </p>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}

          {/* 01-4: Logo Color & 0-100% Tint */}
          {renderArtboardWrap(
            "logo-color",
            <EditorialSlideFrame
              project={project}
              slideNumber={4}
              chapterLabel="01 BRAND LOGO."
              title="LOGO COLOR & TINT"
              description={
                locale === "th"
                  ? "การวางโลโก้บนพื้นสีแบรนด์และสเกลความเข้มพื้นหลัง 0%–100%"
                  : "Logo contrast pairings on brand colors and 0%–100% tint scale."
              }
              footnote="*พื้น 0–40% ใช้โลโก้เข้ม · 60–100% ใช้โลโก้ขาว"
              headingFont={pairing.headingFont}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-5 gap-2.5">
                  {top5.map((c) => (
                    <div
                      key={c.id}
                      className="flex aspect-square flex-col items-center justify-between rounded-xl border border-black/10 p-3"
                      style={{ backgroundColor: c.hex, color: getReadableTextColor(c.hex) }}
                    >
                      <div className="flex flex-1 items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pickLogoForBg(c.hex)} alt={c.name} className="max-h-11 object-contain" />
                      </div>
                      <span className="font-mono text-[9px]">{c.hex}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-6 overflow-hidden rounded-xl border border-slate-900/10">
                  {[0, 0.2, 0.4, 0.6, 0.8, 1].map((w, idx) => {
                    const tint = mixHex("#FFFFFF", primary, w);
                    return (
                      <div
                        key={idx}
                        className="flex flex-col items-center justify-center gap-2 py-4 px-2"
                        style={{ backgroundColor: tint, color: getReadableTextColor(tint) }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pickLogoForBg(tint)} alt="" className="h-8 w-8 object-contain" />
                        <span className="font-mono text-[9px]">{Math.round(w * 100)}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 01-5: Logo Don't (6 Rules) */}
          {renderArtboardWrap(
            "logo-dont",
            <EditorialSlideFrame
              project={project}
              slideNumber={5}
              chapterLabel="01 BRAND LOGO."
              title="LOGO DON'T"
              description={
                locale === "th"
                  ? "6 ข้อห้ามสำคัญ: ห้ามหมุน เปลี่ยนสี ใส่เส้นขอบ ยืดหดผิดสัดส่วน ใส่เงา หรือลดความทึบ"
                  : "Six prohibited logo treatments to preserve brand consistency."
              }
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {[
                  { label: locale === "th" ? "ห้ามหมุนเอียง" : "Don't Rotate", cls: "rotate-[18deg]" },
                  { label: locale === "th" ? "ห้ามเปลี่ยนสี" : "Don't Recolor", cls: "hue-rotate-180 saturate-200" },
                  { label: locale === "th" ? "ห้ามใส่เส้นขอบ" : "Don't Outline", cls: "drop-shadow-[0_0_2px_#ef4444]" },
                  { label: locale === "th" ? "ห้ามยืดหด" : "Don't Stretch", cls: "scale-x-150 scale-y-75" },
                  { label: locale === "th" ? "ห้ามใส่เงา" : "Don't Shadow", cls: "drop-shadow-[0_6px_6px_rgba(0,0,0,0.65)]" },
                  { label: locale === "th" ? "ห้ามลดความทึบ" : "Don't Low Opacity", cls: "opacity-25" },
                ].map((r, idx) => (
                  <div
                    key={idx}
                    className="relative flex flex-col items-center justify-between rounded-xl border border-rose-500/25 bg-white p-3.5"
                  >
                    <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white">
                      <X className="h-3 w-3" />
                    </span>
                    <div className="flex h-16 items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={project.logo.variants.full} alt={r.label} className={`max-h-12 object-contain ${r.cls}`} />
                    </div>
                    <p className="mt-1 text-[10px] font-medium text-rose-700">{r.label}</p>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}
        </>
      )}

      {/* ==================== 02 / BRAND COLOR ==================== */}
      {chapter === "ch02" && (
        <>
          <ChapterDividerBoard
            num="02"
            label="BRAND"
            italicWord="COLOR"
            subitems="Color Palette & Mood Inspiration · Color Ratio · Color Ratio Usage"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("02", patch)}
          />

          {/* Compact Shuffle & Ratio Presets Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Color Ratio:
              </span>
              {[
                { label: "40/30/15/10/5", vals: [40, 30, 15, 10, 5] },
                { label: "60/30/10", vals: [60, 30, 10, 0, 0] },
                { label: "50/25/15/5/5", vals: [50, 25, 15, 5, 5] },
              ].map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => onUpdateProject({ colorRatios: pr.vals })}
                  className="rounded-lg border border-slate-900/10 px-2.5 py-1 font-mono text-[10px] text-slate-600 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
                >
                  {pr.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleShufflePalette}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111316] px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-[#111316]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{locale === "th" ? "สุ่มชุดสีใหม่" : "Shuffle Palette"}</span>
            </button>
          </div>

          {/* 02-1: Color Palette Pillars WITH Mood/Inspiration Photos (Mola Mola p.12) */}
          {renderArtboardWrap(
            "color-palette",
            <EditorialSlideFrame
              project={project}
              slideNumber={6}
              chapterLabel="02 BRAND COLOR."
              title="COLOR PALETTE & MOOD"
              description={
                locale === "th"
                  ? "คลิกที่แท่งสีเพื่อแก้รหัสสี คลิกแก้ชื่อสี หรือกดใส่รูป Mood/Inspiration ด้านบนแต่ละแท่งสีได้ตรงๆ"
                  : "Click any swatch to edit HEX, rename colors, or upload a Mood photo on top of each pillar."
              }
              footnote="*รองรับทั้ง HEX, RGB และ CMYK สำหรับงานพิมพ์"
              headingFont={pairing.headingFont}
            >
              <div className="grid h-full max-h-[360px] grid-cols-5 gap-2.5">
                {top5.map((color) => {
                  const mood = moodPhotos[color.id];
                  return (
                    <div
                      key={color.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-900/10 bg-white"
                    >
                      {/* Top Mood Inspiration Slot (just like Mola Mola!) */}
                      <button
                        type="button"
                        onClick={() => {
                          setMoodColorId(color.id);
                          moodInputRef.current?.click();
                        }}
                        title={locale === "th" ? "คลิกอัปรูป Mood/แรงบันดาลใจ" : "Upload mood photo"}
                        className="relative h-16 sm:h-20 w-full overflow-hidden border-b border-slate-900/10 bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
                      >
                        {mood ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mood} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[9px]">
                            <ImagePlus className="h-3 w-3" /> Mood
                          </span>
                        )}
                      </button>

                      {/* Main Swatch Pillar */}
                      <label className="relative flex-1 cursor-pointer">
                        <div
                          className="flex h-full w-full items-end justify-between p-2"
                          style={{
                            backgroundColor: color.hex,
                            color: getReadableTextColor(color.hex),
                          }}
                        >
                          <span className="font-mono text-[10px] font-bold">{color.hex}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              void navigator.clipboard?.writeText(color.hex);
                              setCopiedHex(color.hex);
                              window.setTimeout(() => setCopiedHex(null), 1200);
                            }}
                            className="opacity-75 hover:opacity-100"
                          >
                            {copiedHex === color.hex ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                        <input
                          type="color"
                          value={color.hex}
                          onChange={(e) => onUpdateColor(color.id, e.target.value)}
                          className="sr-only"
                        />
                      </label>

                      {/* Editable Name + Specs */}
                      <div className="space-y-0.5 p-2 text-[9px]">
                        <input
                          type="text"
                          value={color.name}
                          onChange={(e) =>
                            onUpdatePalette(
                              project.palette.map((c) =>
                                c.id === color.id ? { ...c, name: e.target.value } : c
                              )
                            )
                          }
                          className="w-full bg-transparent text-[10px] font-semibold text-slate-900 outline-none focus:ring-1 focus:ring-slate-300 rounded"
                        />
                        <p className="font-mono text-slate-500">RGB {color.rgb.join(",")}</p>
                        <p className="font-mono text-slate-400">
                          C{color.cmyk[0]} M{color.cmyk[1]} Y{color.cmyk[2]} K{color.cmyk[3]}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </EditorialSlideFrame>
          )}

          {/* 02-2: Color Ratio & Usage */}
          {renderArtboardWrap(
            "color-ratio",
            <EditorialSlideFrame
              project={project}
              slideNumber={7}
              chapterLabel="02 BRAND COLOR."
              title="COLOR RATIO & USAGE"
              description={
                locale === "th"
                  ? "สัดส่วนการใช้สีและตัวอย่างองค์ประกอบจริงพร้อมแถบวัดสัดส่วนสีด้านข้าง"
                  : "Proportional color hierarchy paired with composition ratio rulers."
              }
              headingFont={pairing.headingFont}
            >
              <div className="space-y-4">
                <div className="flex h-12 sm:h-14 w-full overflow-hidden rounded-xl border border-black/10">
                  {top5.map((color, idx) => {
                    const pct = ratios[idx] ?? 0;
                    if (pct <= 0) return null;
                    return (
                      <div
                        key={color.id}
                        className="flex items-center justify-center font-mono text-xs font-bold"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: color.hex,
                          color: getReadableTextColor(color.hex),
                        }}
                      >
                        {pct >= 8 ? `${pct}%` : ""}
                      </div>
                    );
                  })}
                </div>

                {/* 3 Composition Examples paired with Vertical Color Ratio Rulers */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { title: "Social Post", bg: light, fg: dark, bar: primary },
                    { title: "Hero Banner", bg: dark, fg: "#FFFFFF", bar: accent },
                    { title: "Promo Card", bg: primary, fg: getReadableTextColor(primary), bar: secondary },
                  ].map((ex, i) => (
                    <div key={i} className="flex gap-2 h-36 sm:h-40">
                      <div className="flex w-2.5 flex-col overflow-hidden rounded-full border border-black/10">
                        <div className="h-[45%]" style={{ backgroundColor: ex.bg }} />
                        <div className="h-[35%]" style={{ backgroundColor: ex.bar }} />
                        <div className="h-[20%]" style={{ backgroundColor: accent }} />
                      </div>
                      <div
                        className="flex flex-1 flex-col justify-between rounded-xl border border-slate-900/10 p-3.5"
                        style={{ backgroundColor: ex.bg, color: ex.fg }}
                      >
                        <span className="font-mono text-[9px] uppercase opacity-70">{ex.title}</span>
                        <div className="flex items-center justify-between">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={pickLogoForBg(ex.bg)} alt="" className="h-8 w-8 object-contain" />
                          <span className="h-2 w-10 rounded-full" style={{ backgroundColor: ex.bar }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </EditorialSlideFrame>
          )}
        </>
      )}

      {/* ==================== 03 / BRAND TYPEFACE ==================== */}
      {chapter === "ch03" && (
        <>
          <ChapterDividerBoard
            num="03"
            label="BRAND"
            italicWord="TYPEFACE"
            subitems="English Typography Overview · Thai Typography Overview · Developer CSS Tokens"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("03", patch)}
          />

          {/* Compact Font Switcher Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-3">
            <span className="text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
              {locale === "th" ? "เปลี่ยนคู่ฟอนต์ทั้งเล่ม:" : "Switch Book Font Pairing:"}
            </span>
            <select
              value={project.fontPairingId}
              onChange={(e) => onUpdateProject({ fontPairingId: e.target.value })}
              className="rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              {FONT_PAIRINGS.map((fp) => (
                <option key={fp.id} value={fp.id}>
                  {fp.label} ({fp.category})
                </option>
              ))}
            </select>
          </div>

          {/* 03-1: English Typography */}
          {renderArtboardWrap(
            "type-en",
            <EditorialSlideFrame
              project={project}
              slideNumber={8}
              chapterLabel="03 BRAND TYPEFACE."
              title="ENGLISH TYPOGRAPHY"
              description={
                locale === "th"
                  ? `Heading: ${pairing.headingFont} · Body: ${pairing.bodyFont} พร้อมชุดอักขระและน้ำหนักมาตรฐาน`
                  : `Heading: ${pairing.headingFont} · Body: ${pairing.bodyFont}`
              }
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 space-y-2 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: primary }}>
                    HEADING · {pairing.headingFont}
                  </span>
                  <div className="text-4xl sm:text-5xl font-bold" style={{ fontFamily: `"${pairing.headingFont}", sans-serif` }}>
                    AaBbCc
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ABCDEFGHIJKLMNOPQRSTUVWXYZ
                    <br />
                    abcdefghijklmnopqrstuvwxyz 0123456789
                  </p>
                </div>
                <div className="col-span-7 space-y-3 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
                    BODY · {pairing.bodyFont}
                  </span>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: `"${pairing.headingFont}", sans-serif` }}>
                    {project.brandName}
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600">{pairing.sampleLatin}</p>
                  <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span className="font-light">Light</span>
                    <span className="font-normal">Regular</span>
                    <span className="font-medium">Medium</span>
                    <span className="font-semibold">SemiBold</span>
                    <span className="font-bold">Bold</span>
                  </div>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          {/* 03-2: Thai Typography */}
          {renderArtboardWrap(
            "type-th",
            <EditorialSlideFrame
              project={project}
              slideNumber={9}
              chapterLabel="03 BRAND TYPEFACE."
              title="THAI TYPOGRAPHY"
              description={
                locale === "th"
                  ? "ชุดฟอนต์ภาษาไทยสำหรับพาดหัวและบทความ พร้อมชุดพยัญชนะ ก–ฮ"
                  : "Paired Thai typeface overview with full ก–ฮ character set."
              }
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 space-y-2 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: primary }}>
                    THAI · {pairing.headingFont}
                  </span>
                  <div className="text-4xl sm:text-5xl font-bold" style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}>
                    กขคง
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    ก ข ฃ ค ฅ ฆ ง จ ฉ ช ซ ฌ ญ ฎ ฏ ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป ผ ฝ พ ฟ ภ ม ย ร ล ว ศ ษ ส ห ฬ อ ฮ
                  </p>
                </div>
                <div className="col-span-7 space-y-3 rounded-xl border border-slate-900/10 bg-white p-4">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
                    EXAMPLE OF USE
                  </span>
                  <p className="text-lg sm:text-xl font-bold text-slate-900" style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}>
                    {pairing.sampleThai}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    อัตลักษณ์แบรนด์ที่ชัดเจนช่วยให้ลูกค้าจดจำได้ตั้งแต่แรกเห็น ทั้งบนสื่อสิ่งพิมพ์ บรรจุภัณฑ์ และหน้าจอดิจิทัล
                  </p>
                </div>
              </div>
            </EditorialSlideFrame>
          )}

          <TypographySpecCard project={project} locale={locale} />
        </>
      )}

      {/* ==================== 04 / BRAND ELEMENT ==================== */}
      {chapter === "ch04" && (
        <>
          <ChapterDividerBoard
            num="04"
            label="BRAND"
            italicWord="ELEMENT"
            subitems="Graphic Element · Pattern 01 (Grid Tile) · Pattern 02 (Diagonal Wrap)"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("04", patch)}
          />

          {/* Compact Element & Pattern Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => elementInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {project.brandElementDataUrl
                    ? locale === "th"
                      ? "เปลี่ยน Graphic Element"
                      : "Replace Element"
                    : locale === "th"
                    ? "อัป Graphic Element (SVG/PNG)"
                    : "Upload Graphic Element"}
                </span>
              </button>
              {project.brandElementDataUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateProject({ brandElementDataUrl: undefined })}
                  className="rounded-xl border border-slate-900/10 p-1.5 text-slate-400 hover:text-rose-500 dark:border-white/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-xl border border-slate-900/10 p-0.5 dark:border-white/10">
                {(["grid", "diagonal", "minimal"] as PatternStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateProject({ patternStyle: st })}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[10px] uppercase transition ${
                      patternStyle === st
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "text-slate-500 dark:text-[#8E929B]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#B4B8C2]">
                <span className="font-mono text-[10px]">Opacity {patternOpacity}%</span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={patternOpacity}
                  onChange={(e) => onUpdateProject({ patternOpacity: Number(e.target.value) })}
                  className="w-20 accent-[#111316] dark:accent-white"
                />
              </label>
            </div>
          </div>

          {/* 04-1: Brand Pattern 01 & 02 */}
          {renderArtboardWrap(
            "element-pattern",
            <EditorialSlideFrame
              project={project}
              slideNumber={10}
              chapterLabel="04 BRAND ELEMENT."
              title="BRAND PATTERN SYSTEM"
              description={
                locale === "th"
                  ? "ลายแพทเทิร์นของแบรนด์สำหรับกระดาษห่อ บรรจุภัณฑ์ และพื้นหลังสื่อสิ่งพิมพ์"
                  : "Seamless brand patterns for wrapping paper, packaging and backgrounds."
              }
              headingFont={pairing.headingFont}
            >
              <div className="grid h-full max-h-[340px] grid-cols-2 gap-4">
                <div
                  className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-900/10 p-4"
                  style={{ backgroundColor: light }}
                >
                  <div
                    className={`grid ${patternStyle === "minimal" ? "grid-cols-3 gap-7" : "grid-cols-4 gap-4"}`}
                    style={{ opacity: patternOpacity / 100 }}
                  >
                    {Array.from({ length: patternStyle === "minimal" ? 6 : 12 }).map((_, i) => (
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
                    Pattern 01 · Light Tile
                  </span>
                </div>

                <div
                  className="relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-white"
                  style={{ backgroundColor: dark }}
                >
                  <div
                    className={`grid ${patternStyle === "minimal" ? "grid-cols-3 gap-7" : "grid-cols-4 gap-4"} -rotate-12 scale-110`}
                    style={{ opacity: patternOpacity / 100 }}
                  >
                    {Array.from({ length: patternStyle === "minimal" ? 6 : 12 }).map((_, i) => (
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
        </>
      )}

      {/* ==================== 05 / BRAND ASSET ==================== */}
      {chapter === "ch05" && (
        <>
          <ChapterDividerBoard
            num="05"
            label="BRAND"
            italicWord="ASSET"
            subitems="Packaging & Merch · Signage & Stickers · Custom Prompt Mockups (Adaptive per Brand)"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("05", patch)}
          />

          <MockupsGrid
            project={project}
            locale={locale}
            onUpdateProject={onUpdateProject}
          />
        </>
      )}

      {/* ==================== 06 / COMMUNICATION ==================== */}
      {chapter === "ch06" && (
        <>
          <ChapterDividerBoard
            num="06"
            label="BRAND"
            italicWord="COMMUNICATION"
            subitems="Social Banner Guidelines (IG 3×3 Grid & Profile) · Social Story Guidelines (9:16)"
            project={project}
            headingFont={pairing.headingFont}
            onUpdateChapter={(patch) => updateChapterOverride("06", patch)}
          />

          {/* 06-1: Social Banner & IG Profile */}
          {renderArtboardWrap(
            "comm-social-grid",
            <EditorialSlideFrame
              project={project}
              slideNumber={14}
              chapterLabel="06 COMMUNICATION."
              title="SOCIAL BANNER & IG"
              description={
                locale === "th"
                  ? "ตัวอย่างหน้าโปรไฟล์ Instagram, ไอคอน Story Highlight สีแบรนด์ และตารางคุมโทน 3×3 Grid"
                  : "Instagram profile layout, highlight icons, and cohesive 3×3 feed grid."
              }
              footnote="*Feed 1080×1350 px · Avatar 1080×1080 px"
              headingFont={pairing.headingFont}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-7 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-900/10 bg-white p-2.5">
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const bg = [primary, light, dark, secondary, light, primary, dark, accent, light][idx];
                    return (
                      <div
                        key={idx}
                        className="flex aspect-square items-center justify-center rounded-md p-2"
                        style={{ backgroundColor: bg, color: getReadableTextColor(bg) }}
                      >
                        {idx % 2 === 0 ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={pickIconForBg(bg)} alt="" className="h-7 w-7 object-contain" />
                        ) : (
                          <span className="text-center text-[9px] font-bold leading-tight" style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}>
                            {project.brandName}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="col-span-5 space-y-3 rounded-xl border border-slate-900/10 bg-white p-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 p-1.5" style={{ backgroundColor: light }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={iconAsset.variants.full} alt="" className="max-h-full max-w-full object-contain" />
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
                        <div className="flex h-8 w-8 items-center justify-center rounded-full p-1.5" style={{ backgroundColor: c.hex }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={pickIconForBg(c.hex)} alt="" className="max-h-full max-w-full object-contain" />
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

          {/* 06-2: Social Story 9:16 */}
          {renderArtboardWrap(
            "comm-social-story",
            <EditorialSlideFrame
              project={project}
              slideNumber={15}
              chapterLabel="06 COMMUNICATION."
              title="SOCIAL STORY 9:16"
              description={
                locale === "th"
                  ? "เทมเพลต Story แนวตั้ง 9:16 จำนวน 3 รูปแบบสำหรับโปรโมชันและประกาศข่าวสาร"
                  : "Three 9:16 vertical Story templates styled in the brand palette."
              }
              footnote="*1080×1920 px · Safe zone 250 px top/bottom"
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
                      <img src={pickIconForBg(tpl.bg)} alt="" className="h-10 w-10 object-contain" />
                      <p className="text-xs font-bold leading-snug" style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}>
                        {project.tagline || project.brandName}
                      </p>
                    </div>
                    <span className="text-center font-mono text-[8px] opacity-60">{tpl.name}</span>
                  </div>
                ))}
              </div>
            </EditorialSlideFrame>
          )}
        </>
      )}
    </div>
  );
}
