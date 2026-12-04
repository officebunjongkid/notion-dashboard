"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Lock, Shuffle, Unlock } from "lucide-react";
import type { Locale } from "@/lib/settings";
import {
  getContrastRatio,
  getReadableTextColor,
  updateColorHex,
} from "@/lib/brand/color-engine";
import type { BrandColor, BrandProject } from "@/lib/brand/types";

interface ColorsStudioTabProps {
  project: BrandProject;
  locale: Locale;
  onUpdateColor: (colorId: string, hex: string) => void;
  onUpdatePalette: (palette: BrandColor[]) => void;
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

export function ColorsStudioTab({
  project,
  locale,
  onUpdateColor,
  onUpdatePalette,
}: ColorsStudioTabProps) {
  const [lockedIds, setLockedIds] = useState<Record<string, boolean>>({});
  const [selectedColorId, setSelectedColorId] = useState<string>(
    project.palette[0]?.id ?? ""
  );
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const visiblePalette = project.palette.slice(0, 5);
  const activeColor =
    visiblePalette.find((c) => c.id === selectedColorId) ?? visiblePalette[0];

  const handleShuffle = useCallback(() => {
    const baseHue = Math.floor(Math.random() * 360);
    const next = project.palette.map((c, idx) => {
      if (lockedIds[c.id]) return c;
      if (c.role === "dark") {
        return updateColorHex(c, hslToHex(baseHue, 24, 11));
      }
      if (c.role === "light") {
        return updateColorHex(c, hslToHex(baseHue, 25, 97));
      }
      const hueOffsets = [0, 32, 165, 210, 45];
      const sat = idx === 0 ? 74 : 62;
      const lig = idx === 0 ? 52 : 58;
      return updateColorHex(
        c,
        hslToHex(baseHue + (hueOffsets[idx] ?? idx * 45), sat, lig)
      );
    });
    onUpdatePalette(next);
  }, [lockedIds, onUpdatePalette, project.palette]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        tag === "BUTTON"
      ) {
        return;
      }
      e.preventDefault();
      handleShuffle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleShuffle]);

  function copyHex(hex: string) {
    void navigator.clipboard?.writeText(hex);
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1500);
  }

  const tints = activeColor
    ? [
        { label: "+60%", hex: mixHex(activeColor.hex, "#FFFFFF", 0.6) },
        { label: "+30%", hex: mixHex(activeColor.hex, "#FFFFFF", 0.3) },
        { label: "Base", hex: activeColor.hex },
        { label: "-25%", hex: mixHex(activeColor.hex, "#000000", 0.25) },
        { label: "-50%", hex: mixHex(activeColor.hex, "#000000", 0.5) },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-5 py-3.5">
        <div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {locale === "th"
              ? "ชุดสีแบรนด์เต็มจอ (Brand Color Studio)"
              : "Brand Color Palette Studio"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            {locale === "th"
              ? "คลิกที่แท่งสีเพื่อแก้ค่า · ล็อกสีที่ชอบแล้วกด Spacebar เพื่อสุ่มคู่สีใหม่"
              : "Click any swatch to edit · Lock favorites and press Spacebar to shuffle harmony"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex items-center gap-2 rounded-xl bg-[#111316] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90 dark:bg-white dark:text-[#111316]"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>
            {locale === "th" ? "สุ่มชุดสี (Spacebar)" : "Shuffle (Spacebar)"}
          </span>
        </button>
      </div>

      {/* 5 Tall Swatch Columns */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {visiblePalette.map((color) => {
          const isLocked = Boolean(lockedIds[color.id]);
          const isSelected = activeColor?.id === color.id;
          const fg = getReadableTextColor(color.hex);
          return (
            <div
              key={color.id}
              onClick={() => setSelectedColorId(color.id)}
              className={`group cursor-pointer overflow-hidden rounded-2xl bento-card transition ${
                isSelected
                  ? "ring-2 ring-slate-900 dark:ring-white"
                  : "hover:opacity-95"
              }`}
            >
              <div
                className="relative flex h-44 sm:h-56 flex-col justify-between p-3.5"
                style={{ backgroundColor: color.hex, color: fg }}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLockedIds((prev) => ({
                        ...prev,
                        [color.id]: !prev[color.id],
                      }));
                    }}
                    title={isLocked ? "Unlock" : "Lock"}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 backdrop-blur-xs transition hover:bg-black/20"
                  >
                    {isLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5 opacity-70" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyHex(color.hex);
                    }}
                    title="Copy HEX"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 backdrop-blur-xs transition hover:bg-black/20"
                  >
                    {copiedHex === color.hex ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 opacity-70" />
                    )}
                  </button>
                </div>

                <label
                  onClick={(e) => e.stopPropagation()}
                  className="cursor-pointer space-y-0.5"
                >
                  <span className="block font-mono text-base font-bold tracking-tight">
                    {color.hex}
                  </span>
                  <span className="block font-mono text-[10px] uppercase opacity-75">
                    {locale === "th" ? "คลิกแก้สี" : "Click to pick"}
                  </span>
                  <input
                    type="color"
                    value={color.hex}
                    onChange={(e) => onUpdateColor(color.id, e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1 p-3 text-slate-900 dark:text-[#F5F6F8]">
                <div className="flex items-center justify-between gap-1">
                  <p className="truncate text-xs font-semibold">{color.name}</p>
                  <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-500 dark:bg-white/[0.08] dark:text-[#8E929B]">
                    {color.role}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E929B] tabular-nums">
                  RGB {color.rgb.join(", ")}
                </p>
                <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E929B] tabular-nums">
                  CMYK {color.cmyk.map((v) => `${v}%`).join(" / ")}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 5-Step Tints & Shades */}
      {activeColor && (
        <div className="rounded-2xl bento-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              Tints & Shades · {activeColor.name} ({activeColor.hex})
            </span>
            <span className="text-[11px] text-slate-400 dark:text-[#787D87]">
              {locale === "th" ? "คลิกเพื่อคัดลอกรหัสสี" : "Click any step to copy HEX"}
            </span>
          </div>
          <div className="grid grid-cols-5 overflow-hidden rounded-xl border border-slate-900/10 dark:border-white/10">
            {tints.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => copyHex(t.hex)}
                className="flex h-20 flex-col items-start justify-between p-3 text-left transition hover:opacity-90"
                style={{
                  backgroundColor: t.hex,
                  color: getReadableTextColor(t.hex),
                }}
              >
                <span className="font-mono text-[10px] opacity-75">{t.label}</span>
                <span className="font-mono text-xs font-semibold">
                  {copiedHex === t.hex ? "Copied!" : t.hex}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* WCAG Logo Pairings */}
      <div className="rounded-2xl bento-card p-5 space-y-3">
        <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
          {locale === "th"
            ? "การจับคู่โลโก้บนพื้นสีแบรนด์ (WCAG Contrast)"
            : "Logo Pairings & WCAG Contrast"}
        </h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {visiblePalette.map((color) => {
            const readable = getReadableTextColor(color.hex);
            const ratio = getContrastRatio(color.hex, readable);
            const logoSrc =
              readable === "#FFFFFF"
                ? project.logo.variants.white
                : project.logo.variants.black;
            return (
              <div
                key={color.id}
                className="flex flex-col items-center justify-between gap-2 rounded-xl border border-black/10 p-4"
                style={{ backgroundColor: color.hex, color: readable }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoSrc}
                  alt={color.name}
                  className="h-10 w-10 object-contain"
                />
                <span className="font-mono text-[10px] font-semibold">
                  {ratio.toFixed(1)}:1 · {ratio >= 4.5 ? "AA Pass" : "Large"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
