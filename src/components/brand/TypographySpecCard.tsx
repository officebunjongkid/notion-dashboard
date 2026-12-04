"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getFontPairingById } from "@/lib/brand/typography";
import type { BrandProject } from "@/lib/brand/types";

interface TypographySpecCardProps {
  project: BrandProject;
  locale: Locale;
}

export function TypographySpecCard({
  project,
  locale,
}: TypographySpecCardProps) {
  const [copiedCss, setCopiedCss] = useState(false);
  const pairing = getFontPairingById(project.fontPairingId);
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? "#06B6D4";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";

  const cssSnippet = `/* ${project.brandName || "Brand"} — Typography & Color Tokens */
@import url("${pairing.googleFontsUrl}");

:root {
  --brand-primary: ${primary};
  --brand-secondary: ${secondary};
  --brand-accent: ${accent};
  --brand-dark: ${dark};
  --brand-light: ${light};
  --font-heading: "${pairing.headingFont}", "Kanit", sans-serif;
  --font-body: "${pairing.bodyFont}", "Kanit", sans-serif;
}

.brand-h1 {
  font-family: var(--font-heading);
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.brand-body {
  font-family: var(--font-body);
  font-size: 1rem;
  line-height: 1.6;
}`;

  function handleCopyCss() {
    void navigator.clipboard?.writeText(cssSnippet);
    setCopiedCss(true);
    window.setTimeout(() => setCopiedCss(false), 1800);
  }

  return (
    <div className="rounded-2xl bento-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {locale === "th"
              ? "สเปกฟอนต์พร้อมขนาดใช้งานจริง (Annotated Type Spec + CSS)"
              : "Annotated Typography Spec & Developer CSS"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            {pairing.label} · {locale === "th" ? "คัดลอก CSS Tokens ให้ Dev ใช้ได้ทันที" : "One-click CSS tokens for production handoff"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyCss}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
        >
          {copiedCss ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copiedCss ? "Copied CSS" : "Copy Brand CSS"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Annotated Web Hero */}
        <div
          className="lg:col-span-7 rounded-xl border border-slate-900/10 p-5 space-y-3"
          style={{ backgroundColor: light, color: dark }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider opacity-60">
              WEBSITE HERO SPEC
            </span>
            <span className="rounded border border-black/10 bg-white/80 px-2 py-0.5 font-mono text-[10px] text-slate-600">
              H1 · 48px / LH 1.15
            </span>
          </div>
          <h4
            className="text-2xl sm:text-3xl font-bold tracking-tight leading-[1.15]"
            style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
          >
            {project.brandName}
          </h4>

          <div className="flex items-center gap-2 pt-1">
            <span className="rounded border border-black/10 bg-white/80 px-2 py-0.5 font-mono text-[10px] text-slate-600">
              Body · 15px / LH 1.6 · {pairing.bodyFont}
            </span>
          </div>
          <p
            className="text-xs sm:text-sm leading-relaxed opacity-80"
            style={{ fontFamily: `"${pairing.bodyFont}", "Kanit", sans-serif` }}
          >
            {locale === "th" ? pairing.sampleThai : pairing.sampleLatin}
          </p>
        </div>

        {/* Annotated Social 1080x1350 Spec */}
        <div
          className="lg:col-span-5 flex flex-col justify-between rounded-xl p-5 text-white"
          style={{ backgroundColor: dark }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-white/55">
              SOCIAL 1080×1350
            </span>
            <span className="rounded border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
              Display · 36px
            </span>
          </div>
          <p
            className="my-3 text-xl font-bold leading-snug"
            style={{
              fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif`,
              color: primary,
            }}
          >
            {project.tagline || project.brandName}
          </p>
          <span className="font-mono text-[10px] text-white/55">
            Tracking: -0.02em · Margin: 72px
          </span>
        </div>
      </div>
    </div>
  );
}
