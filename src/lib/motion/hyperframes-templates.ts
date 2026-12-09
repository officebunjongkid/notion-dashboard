import type { BrandColor } from "@/lib/brand/types";
import {
  ASPECT_DIMENSIONS,
  type MotionAspectRatio,
  type MotionSpecCard,
} from "@/lib/brand/motion-engine";
import type { MotionPresetId } from "@/lib/brand/motion-presets";
import type {
  AdvancedMotionFx,
  ShotMeta,
  ShotOverride,
  StagedCiAsset,
} from "./types";
import {
  buildDarkSpotlightV3,
  buildLiquidLookbookV3,
  buildVectorBlueprintV3,
  type V3Helpers,
} from "./hyperframes-v3-presets";
import {
  buildAeLogoShot,
  buildAeMockupShot,
  buildAeOverlays,
  buildAePaletteShot,
  buildAeTypoShot,
  buildTransitionJsForBeats,
} from "./hyperframes-ae-modules";
import { applyCiDirectorToBeats } from "./hyperframes-ci-director";

export interface HyperFramesFontFace {
  family: string;
  relPath: string;
  weight?: string;
  format?: string;
}

export interface HyperFramesCompositionInput {
  brandName: string;
  tagline: string;
  palette: BrandColor[];
  presetId: MotionPresetId;
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  fps: number;
  values: string[];
  headline: string;
  statementLines: [string, string, string];
  cards: MotionSpecCard[];
  headingFont: string;
  bodyFont: string;
  fontFaces?: HyperFramesFontFace[];
  logoFullRelPath?: string;
  logoWhiteRelPath?: string;
  logoBlackRelPath?: string;
  secondaryLogoRelPath?: string;
  mockupRelPaths: string[];
  ciAssets?: StagedCiAsset[];
  audioRelPath?: string;
  audioVolume?: number;
  showWatermark?: boolean;
  shotOverrides?: Record<number, ShotOverride>;
  advancedFx?: AdvancedMotionFx;
  gsapScriptSrc?: string;
  enablePreviewBridge?: boolean;
}

// ============================================================================
// COLOR, CONTRAST & ESCAPING HELPERS
// ============================================================================

function escHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16) || 0;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getLuminance(hex: string): number {
  const [rVal, gVal, bVal] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rVal + 0.7152 * gVal + 0.0722 * bVal;
}

function isDark(hex: string): boolean {
  return getLuminance(hex) < 0.42;
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function withAlpha(hex: string, alpha: number): string {
  const [rVal, gVal, bVal] = hexToRgb(hex);
  return `rgba(${rVal}, ${gVal}, ${bVal}, ${Math.max(0, Math.min(1, alpha))})`;
}

function pickInk(bgHex: string): string {
  return isDark(bgHex) ? "#FFFFFF" : "#111316";
}

function r(n: number): string {
  return Number(n.toFixed(3)).toString();
}

interface ResolvedColors {
  primary: string;
  accent: string;
  dark: string;
  light: string;
  secondary: string;
  swatches: BrandColor[];
}

function resolvePalette(palette: BrandColor[]): ResolvedColors {
  const byRole = (role: BrandColor["role"]) =>
    palette.find((c) => c.role === role)?.hex;
  const sorted = [...palette].sort(
    (a, b) => getLuminance(a.hex) - getLuminance(b.hex)
  );
  const darkest = sorted[0]?.hex || "#141816";
  const lightest = sorted[sorted.length - 1]?.hex || "#F5F4F0";
  const primary = byRole("primary") || darkest;
  const accent =
    byRole("accent") ||
    palette.find((c) => c.hex !== darkest && c.hex !== lightest)?.hex ||
    "#F97126";
  const dark = isDark(primary) ? primary : byRole("dark") || darkest;
  const light = !isDark(lightest) ? lightest : "#F5F4F0";
  const secondary = byRole("secondary") || palette[1]?.hex || accent;

  const swatches: BrandColor[] =
    palette.length > 0
      ? palette
      : [
          { id: "1", role: "primary", name: "Primary", hex: primary, rgb: hexToRgb(primary), cmyk: [0, 0, 0, 0] },
          { id: "2", role: "accent", name: "Accent", hex: accent, rgb: hexToRgb(accent), cmyk: [0, 0, 0, 0] },
          { id: "3", role: "light", name: "Light", hex: light, rgb: hexToRgb(light), cmyk: [0, 0, 0, 0] },
        ];

  return { primary, accent, dark, light, secondary, swatches };
}

// ============================================================================
// UNIVERSAL LOGO CONTRAST & SIGNATURE LOGO ANIMATION PRIMITIVES
// ============================================================================

interface LogoSpec {
  src?: string;
  filterCss: string;
}

function resolveLogoForSurface(
  input: HyperFramesCompositionInput,
  bgHex: string,
  preferColorOnLight = true
): LogoSpec {
  if (isDark(bgHex)) {
    if (input.logoWhiteRelPath) {
      return { src: input.logoWhiteRelPath, filterCss: "" };
    }
    // Guarantee crisp white legibility on dark surfaces even when only a dark PNG was provided
    return {
      src: input.logoFullRelPath,
      filterCss: "filter: brightness(0) invert(1);",
    };
  }
  if (preferColorOnLight && input.logoFullRelPath) {
    return { src: input.logoFullRelPath, filterCss: "" };
  }
  return {
    src: input.logoBlackRelPath || input.logoFullRelPath,
    filterCss: input.logoBlackRelPath ? "" : "filter: brightness(0);",
  };
}

/**
 * Renders a brand logo with CSS alpha-mask liquid fill + metallic light sheen sweep.
 * Works identically for ANY transparent PNG or SVG logo!
 */
function renderMaskedSheenLogo(params: {
  id: string;
  logo: LogoSpec;
  fallbackText: string;
  widthPx: number;
  heightPx: number;
  fillColor: string;
  inkColor: string;
  fontSizePx: number;
}): { html: string; js: (startSec: number, durSec: number) => string } {
  const { id, logo, fallbackText, widthPx, heightPx, fillColor, inkColor, fontSizePx } = params;

  if (!logo.src) {
    return {
      html: `<div id="${id}-wrap" style="font-family:var(--font-head);font-size:${fontSizePx}px;font-weight:900;letter-spacing:-0.03em;color:${inkColor};text-align:center;">${escHtml(fallbackText)}</div>`,
      js: (s, d) =>
        `tl.fromTo("#${id}-wrap", { scale: 0.84, y: 20, opacity: 0, filter: "blur(8px)" }, { scale: 1, y: 0, opacity: 1, filter: "blur(0px)", duration: ${r(d)}, ease: "expo.out" }, ${r(s)});`,
    };
  }

  const maskStyle = `-webkit-mask-image:url('${logo.src}');mask-image:url('${logo.src}');-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;`;

  const html = `
    <div id="${id}-wrap" style="position:relative;width:${widthPx}px;height:${heightPx}px;display:flex;align-items:center;justify-content:center;">
      <!-- Crisp base logo -->
      <img id="${id}-img" src="${logo.src}" style="width:100%;height:100%;object-fit:contain;${logo.filterCss}" alt="">
      <!-- Masked liquid accent fill rising inside logo silhouette -->
      <div style="position:absolute;inset:0;${maskStyle}pointer-events:none;overflow:hidden;">
        <div id="${id}-fill" style="position:absolute;inset:0;background:${fillColor};"></div>
        <div id="${id}-sheen" style="position:absolute;top:-20%;bottom:-20%;left:-50%;width:55%;background:linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.82) 50%, transparent 100%);"></div>
      </div>
    </div>
  `;

  const js = (s: number, d: number) => `
    tl.fromTo("#${id}-wrap", { scale: 0.82, opacity: 0 }, { scale: 1, opacity: 1, duration: ${r(d * 0.55)}, ease: "back.out(1.45)" }, ${r(s)});
    tl.fromTo("#${id}-fill", { yPercent: 100, opacity: 0.95 }, { yPercent: -100, opacity: 0, duration: ${r(d * 0.72)}, ease: "expo.inOut" }, ${r(s + d * 0.06)});
    tl.fromTo("#${id}-sheen", { xPercent: -60, opacity: 0.9 }, { xPercent: 340, opacity: 0, duration: ${r(d * 0.65)}, ease: "power2.inOut" }, ${r(s + d * 0.32)});
  `;

  return { html, js };
}

/**
 * Renders a brand logo split into 6 horizontal slit-scan strips that snap together.
 */
function renderSlitScanLogo(params: {
  id: string;
  logo: LogoSpec;
  fallbackText: string;
  widthPx: number;
  heightPx: number;
  inkColor: string;
  fontSizePx: number;
  spreadPx: number;
}): { html: string; js: (startSec: number, durSec: number) => string } {
  const { id, logo, fallbackText, widthPx, heightPx, inkColor, fontSizePx, spreadPx } = params;
  const slices = 6;

  const html = `
    <div id="${id}-wrap" style="position:relative;width:${widthPx}px;height:${heightPx}px;">
      ${Array.from({ length: slices })
        .map((_, i) => {
          const topPct = (i / slices) * 100;
          const botPct = 100 - ((i + 1) / slices) * 100;
          const inner = logo.src
            ? `<img src="${logo.src}" style="width:100%;height:100%;object-fit:contain;${logo.filterCss}" alt="">`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${fontSizePx}px;font-weight:900;color:${inkColor};">${escHtml(fallbackText)}</div>`;
          return `<div id="${id}-sl-${i}" style="position:absolute;inset:0;clip-path:inset(${r(topPct)}% 0 ${r(botPct)}% 0);">${inner}</div>`;
        })
        .join("")}
    </div>
  `;

  const js = (s: number, d: number) =>
    Array.from({ length: slices })
      .map(
        (_, i) =>
          `tl.fromTo("#${id}-sl-${i}", { x: ${(i % 2 === 0 ? 1 : -1) * spreadPx}, opacity: 0 }, { x: 0, opacity: 1, duration: ${r(d * 0.72)}, ease: "expo.out" }, ${r(s + i * 0.025)});`
      )
      .join("\n");

  return { html, js };
}

/**
 * Framer Ref 2 Shot 13: Iridescent / Holographic Chrome Logo masked inside ANY PNG/SVG silhouette!
 */
function renderIridescentChromeLogo(params: {
  id: string;
  logo: LogoSpec;
  fallbackText: string;
  widthPx: number;
  heightPx: number;
  accentColor: string;
  fontSizePx: number;
}): { html: string; js: (startSec: number, durSec: number) => string } {
  const { id, logo, fallbackText, widthPx, heightPx, accentColor, fontSizePx } = params;

  if (!logo.src) {
    return {
      html: `<div id="${id}-wrap" style="font-family:var(--font-head);font-size:${fontSizePx}px;font-weight:900;background:linear-gradient(125deg,#ffffff 0%,${accentColor} 32%,#7dd3fc 58%,#f472b6 82%,#ffffff 100%);-webkit-background-clip:text;color:transparent;">${escHtml(fallbackText)}</div>`,
      js: (s, d) =>
        `tl.fromTo("#${id}-wrap", { scale: 0.72, rotateY: -32, opacity: 0 }, { scale: 1.05, rotateY: 16, opacity: 1, duration: ${r(d)}, ease: "expo.out" }, ${r(s)});`,
    };
  }

  const maskStyle = `-webkit-mask-image:url('${logo.src}');mask-image:url('${logo.src}');-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;`;
  const html = `
    <div id="${id}-wrap" style="position:relative;width:${widthPx}px;height:${heightPx}px;transform-style:preserve-3d;filter:drop-shadow(0 28px 50px rgba(0,0,0,0.42));">
      <!-- 3D Extruded shadow back layer -->
      <div style="position:absolute;inset:0;${maskStyle}background:rgba(255,255,255,0.22);transform:translate3d(10px, 12px, -20px);"></div>
      <!-- Prismatic iridescent chrome front layer -->
      <div style="position:absolute;inset:0;${maskStyle}overflow:hidden;">
        <div id="${id}-grad" style="position:absolute;inset:-40%;width:240%;height:180%;background:linear-gradient(120deg, #ffffff 0%, #38bdf8 18%, ${accentColor} 36%, #e879f9 52%, #ffffff 68%, #22d3ee 84%, ${accentColor} 100%);"></div>
      </div>
    </div>
  `;

  const js = (s: number, d: number) => `
    tl.fromTo("#${id}-wrap", { scale: 0.72, rotateY: -36, rotateX: 16, opacity: 0 }, { scale: 1.06, rotateY: 18, rotateX: -6, opacity: 1, duration: ${r(d * 0.92)}, ease: "expo.out" }, ${r(s)});
    tl.fromTo("#${id}-grad", { xPercent: -35, yPercent: -10 }, { xPercent: 18, yPercent: 10, duration: ${r(d)}, ease: "power2.inOut" }, ${r(s)});
  `;

  return { html, js };
}

/**
 * Framer Ref 2 Shot 8: Millimeter Graph-Paper Selection-Box Letter-by-Letter Assembly!
 */
function renderGraphPaperWordmark(params: {
  id: string;
  text: string;
  accentColor: string;
  darkMode?: boolean;
  unit: number;
}): { html: string; js: (startSec: number, durSec: number) => string } {
  const { id, text, accentColor, darkMode = false, unit } = params;
  const chars = Array.from(text.slice(0, 14));
  const bg = darkMode ? "#0A0C10" : "#F5F6F8";
  const gridLine = darkMode ? "rgba(255,255,255,0.07)" : "rgba(17,19,22,0.08)";
  const ink = darkMode ? "#FFFFFF" : "#111316";
  const fs = Math.round(unit * (chars.length > 9 ? 0.082 : 0.115));

  const html = `
    <div class="abs-fill center-flex" style="background:${bg};background-image:linear-gradient(${gridLine} 1px, transparent 1px), linear-gradient(90deg, ${gridLine} 1px, transparent 1px);background-size:28px 28px;">
      <div style="position:relative;display:inline-flex;align-items:center;gap:${Math.round(fs * 0.08)}px;padding:18px 28px;">
        <!-- Animated selection highlight frame sweeping across letters -->
        <div id="${id}-sel" style="position:absolute;top:0;bottom:0;left:0;width:${Math.round(fs * 1.15)}px;background:${withAlpha(accentColor, 0.2)};border:2.5px solid ${accentColor};pointer-events:none;">
          <div style="position:absolute;top:-5px;left:-5px;width:9px;height:9px;background:#fff;border:2px solid ${accentColor};"></div>
          <div style="position:absolute;bottom:-5px;right:-5px;width:9px;height:9px;background:#fff;border:2px solid ${accentColor};"></div>
        </div>
        ${chars
          .map(
            (ch, idx) =>
              `<span id="${id}-ch-${idx}" style="display:inline-block;font-family:var(--font-head);font-size:${fs}px;font-weight:900;color:${ink};letter-spacing:-0.02em;min-width:${ch === " " ? Math.round(fs * 0.35) : 0}px;">${escHtml(ch)}</span>`
          )
          .join("")}
      </div>
    </div>
  `;

  const js = (s: number, d: number) => `
    tl.fromTo("#${id}-sel", { x: 0, scaleX: 1, opacity: 1 }, { x: ${Math.round(chars.length * fs * 0.62)}, scaleX: 1.4, opacity: 0.9, duration: ${r(d * 0.82)}, ease: "expo.inOut" }, ${r(s)});
    ${chars
      .map(
        (_, idx) =>
          `tl.fromTo("#${id}-ch-${idx}", { opacity: 0, y: 14, scaleY: 0.6 }, { opacity: 1, y: 0, scaleY: 1, duration: ${r(d * 0.28)}, ease: "back.out(1.6)" }, ${r(s + (idx / Math.max(1, chars.length)) * d * 0.62)});`
      )
      .join("\n")}
  `;

  return { html, js };
}
function renderRotatingSealSvg(
  id: string,
  text: string,
  sizePx: number,
  color: string,
  centerMark = "✦"
): string {
  const clean = escHtml(text.toUpperCase());
  const repeated = `${clean}  •  VISUAL IDENTITY  •  ${clean}  •  `;
  return `
    <div id="${id}" style="width:${sizePx}px;height:${sizePx}px;position:relative;display:flex;align-items:center;justify-content:center;pointer-events:none;">
      <svg id="${id}-svg" viewBox="0 0 200 200" style="width:100%;height:100%;overflow:visible;">
        <defs>
          <path id="${id}-path" d="M 100,100 m -74,0 a 74,74 0 1,1 148,0 a 74,74 0 1,1 -148,0" />
        </defs>
        <text fill="${color}" font-size="14" font-weight="700" letter-spacing="3.2" font-family="var(--font-mono)">
          <textPath href="#${id}-path">${repeated}</textPath>
        </text>
      </svg>
      <span style="position:absolute;font-size:${Math.round(sizePx * 0.22)}px;color:${color};">${centerMark}</span>
    </div>
  `;
}

function renderCornerCrosshairs(color: string, padPx: number): string {
  const s = 14;
  return `
    <div style="position:absolute;inset:${padPx}px;pointer-events:none;z-index:12;opacity:0.42;">
      <svg width="${s}" height="${s}" style="position:absolute;top:0;left:0;"><line x1="0" y1="${s / 2}" x2="${s}" y2="${s / 2}" stroke="${color}" stroke-width="1.5"/><line x1="${s / 2}" y1="0" x2="${s / 2}" y2="${s}" stroke="${color}" stroke-width="1.5"/></svg>
      <svg width="${s}" height="${s}" style="position:absolute;top:0;right:0;"><line x1="0" y1="${s / 2}" x2="${s}" y2="${s / 2}" stroke="${color}" stroke-width="1.5"/><line x1="${s / 2}" y1="0" x2="${s / 2}" y2="${s}" stroke="${color}" stroke-width="1.5"/></svg>
      <svg width="${s}" height="${s}" style="position:absolute;bottom:0;left:0;"><line x1="0" y1="${s / 2}" x2="${s}" y2="${s / 2}" stroke="${color}" stroke-width="1.5"/><line x1="${s / 2}" y1="0" x2="${s / 2}" y2="${s}" stroke="${color}" stroke-width="1.5"/></svg>
      <svg width="${s}" height="${s}" style="position:absolute;bottom:0;right:0;"><line x1="0" y1="${s / 2}" x2="${s}" y2="${s / 2}" stroke="${color}" stroke-width="1.5"/><line x1="${s / 2}" y1="0" x2="${s / 2}" y2="${s}" stroke="${color}" stroke-width="1.5"/></svg>
    </div>
  `;
}

interface BeatSpec {
  id: string;
  start: number;
  duration: number;
  html: string;
  js: string;
}

interface CompositionParts {
  bg: string;
  extraCss: string;
  extraSvgDefs?: string;
  beats: BeatSpec[];
}

// ============================================================================
// PRESET 1: BENTO SWISS V2 (Kollab Style — Living Swiss Grid + Mask Logo Sheen)
// ============================================================================

function buildBentoSwiss(
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const pad = Math.round(unit * 0.032);
  const gap = Math.round(unit * 0.02);
  const rad = Math.round(unit * 0.028);
  const shortName = input.brandName.split(" ")[0] || input.brandName;

  const a1Start = 0;
  const a1Dur = D * 0.34;
  const a2Start = D * 0.34;
  const a2Dur = D * 0.34;
  const a3Start = D * 0.68;
  const a3Dur = D - a3Start;

  const logoDark = resolveLogoForSurface(input, c.dark);
  const logoAccent = resolveLogoForSurface(input, c.accent, false);
  const logoLight = resolveLogoForSurface(input, c.light, true);

  const values = (input.values.length ? input.values : ["Craft", "Bold", "Modern", "Clarity", "Identity"]).slice(0, 5);
  const cards = input.cards.slice(0, 3);
  const swatches = c.swatches.slice(0, 5);
  const words = input.headline.split(/\s+/).filter(Boolean).slice(0, 8);
  const domain = `${input.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "brand"}.studio`;

  const extraCss = `
    .bento-frame {
      position: absolute;
      inset: ${pad}px;
      display: grid;
      gap: ${gap}px;
    }
    .bento-tile {
      position: relative;
      border-radius: ${rad}px;
      overflow: hidden;
      box-shadow: 0 14px 40px rgba(17, 19, 22, 0.07);
    }
    .tile-tag {
      position: absolute;
      top: ${Math.round(unit * 0.024)}px;
      left: ${Math.round(unit * 0.026)}px;
      font-family: var(--font-mono);
      font-size: ${Math.round(unit * 0.02)}px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.62;
      z-index: 6;
    }
    .tile-meta-r {
      position: absolute;
      top: ${Math.round(unit * 0.024)}px;
      right: ${Math.round(unit * 0.026)}px;
      font-family: var(--font-mono);
      font-size: ${Math.round(unit * 0.018)}px;
      opacity: 0.45;
      z-index: 6;
    }
  `;

  // Masked sheen logo for Act 1 Tile 1
  const a1LogoW = Math.round(W * 0.34);
  const a1LogoH = Math.round(unit * 0.24);
  const a1HeroLogo = renderMaskedSheenLogo({
    id: "a1-hero-logo",
    logo: logoDark,
    fallbackText: shortName,
    widthPx: a1LogoW,
    heightPx: a1LogoH,
    fillColor: c.accent,
    inkColor: pickInk(c.dark),
    fontSizePx: Math.round(unit * 0.082),
  });

  // ACT 1: Format-Adaptive Logo Curtain-Wipe + 3D Phone + Editorial Type Specimen + Dual Marquee
  const isTall = H / W > 1.35;
  const isWide = W / H > 1.35;
  const act1GridCols = isWide ? "1.15fr 0.85fr 1fr" : "1.04fr 0.96fr";
  const act1GridRows = isTall
    ? `0.92fr 0.96fr ${Math.round(unit * 0.095)}px`
    : isWide
    ? `1fr ${Math.round(unit * 0.09)}px`
    : `1.15fr 1fr ${Math.round(unit * 0.095)}px`;
  const a1TypeSpecDir = isTall ? "flex-direction:column;justify-content:center;gap:14px;text-align:center;" : "justify-content:space-between;";

  const act1Html = `
    <div class="bento-frame" style="grid-template-columns: ${act1GridCols}; grid-template-rows: ${act1GridRows};">
      <!-- Tile 1: Logo Curtain-Wipe Flip -->
      <div class="bento-tile" id="a1-logo-tile" style="background:${c.dark};color:${pickInk(c.dark)};grid-column:1;grid-row:1;">
        <div id="a1-curtain-1" style="position:absolute;inset:0;background:${c.accent};"></div>
        <div id="a1-curtain-2" style="position:absolute;inset:0;background:${c.light};"></div>
        <span class="tile-tag" style="color:${pickInk(c.dark)};">01 / MARK</span>
        <span class="tile-meta-r" style="color:${pickInk(c.dark)};">2026</span>
        <div class="abs-fill center-flex" id="a1-logo-layer-dark" style="padding:10%;">
          ${a1HeroLogo.html}
        </div>
        <div class="abs-fill center-flex" id="a1-logo-layer-accent" style="padding:10%;">
          ${
            logoAccent.src
              ? `<img src="${logoAccent.src}" style="width:${a1LogoW}px;height:${a1LogoH}px;object-fit:contain;${logoAccent.filterCss}" alt="">`
              : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.082)}px;font-weight:900;color:${pickInk(c.accent)};">${escHtml(shortName)}</div>`
          }
        </div>
        <div class="abs-fill center-flex" id="a1-logo-layer-light" style="padding:10%;">
          ${
            logoLight.src
              ? `<img src="${logoLight.src}" style="width:${a1LogoW}px;height:${a1LogoH}px;object-fit:contain;${logoLight.filterCss}" alt="">`
              : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.082)}px;font-weight:900;color:${pickInk(c.light)};">${escHtml(shortName)}</div>`
          }
        </div>
      </div>

      <!-- Tile 2: 3D Phone App Icon + Live Toast -->
      <div class="bento-tile" id="a1-phone-tile" style="background:#F7F5F0;grid-column:2;grid-row:1;perspective:960px;">
        <div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 22%, ${withAlpha(c.accent, 0.24)}, transparent 68%);"></div>
        <span class="tile-tag" style="color:#111316;">02 / DIGITAL</span>
        <div id="a1-phone" style="position:absolute;left:12%;top:14%;width:86%;height:102%;background:#14161A;border-radius:${Math.round(unit * 0.064)}px;padding:${Math.round(unit * 0.015)}px;box-shadow:0 28px 56px rgba(0,0,0,0.24);">
          <div style="width:100%;height:100%;background:#0B0D10;border-radius:${Math.round(unit * 0.05)}px;padding:${Math.round(unit * 0.032)}px;position:relative;color:#fff;overflow:hidden;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:${Math.round(unit * 0.028)}px;">
              <span style="font-size:${Math.round(unit * 0.023)}px;font-weight:700;">9:41</span>
              <div style="width:36%;height:${Math.round(unit * 0.022)}px;background:#000;border-radius:999px;"></div>
            </div>
            <!-- Dropping notification toast -->
            <div id="a1-toast" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.16);margin-bottom:${Math.round(unit * 0.026)}px;">
              <div style="width:26px;height:26px;border-radius:8px;background:${c.accent};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:${pickInk(c.accent)};flex-shrink:0;">✦</div>
              <div style="min-width:0;">
                <div style="font-size:${Math.round(unit * 0.02)}px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(input.brandName)}</div>
                <div style="font-size:${Math.round(unit * 0.016)}px;opacity:0.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(input.tagline || "Brand Identity")}</div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:${Math.round(unit * 0.024)}px;">
              <div id="a1-app-icon" style="aspect-ratio:1;border-radius:${Math.round(unit * 0.034)}px;background:${c.dark};border:2px solid ${withAlpha(c.accent, 0.78)};display:flex;align-items:center;justify-content:center;padding:16%;">
                ${logoDark.src ? `<img src="${logoDark.src}" style="width:100%;height:100%;object-fit:contain;${logoDark.filterCss}" alt="">` : `<span style="font-weight:900;font-size:${Math.round(unit * 0.05)}px;color:${c.accent};">${escHtml(shortName.slice(0, 1))}</span>`}
              </div>
              <div style="aspect-ratio:1;border-radius:${Math.round(unit * 0.034)}px;background:#fff;color:#111316;display:flex;flex-direction:column;align-items:center;justify-content:center;">
                <span style="font-size:${Math.round(unit * 0.017)}px;font-weight:800;color:${c.accent};">BRAND</span>
                <span style="font-size:${Math.round(unit * 0.048)}px;font-weight:900;line-height:1;">26</span>
              </div>
              <div style="aspect-ratio:1;border-radius:${Math.round(unit * 0.034)}px;background:${c.accent};color:${pickInk(c.accent)};display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-weight:800;font-size:${Math.round(unit * 0.04)}px;">CI</div>
              <div style="aspect-ratio:1;border-radius:${Math.round(unit * 0.034)}px;background:${c.secondary};display:flex;align-items:center;justify-content:center;">
                <div style="width:40%;height:40%;border-radius:50%;background:${c.light};"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tile 3: Rich Editorial Typography Specimen + Shutter Wipe -->
      <div class="bento-tile" id="a1-type-tile" style="background:${c.accent};color:${pickInk(c.accent)};grid-column:${isWide ? "3" : "1 / span 2"};grid-row:${isWide ? "1" : "2"};">
        <div id="a1-type-wipe" style="position:absolute;inset:0;background:${c.light};"></div>
        <span class="tile-tag" style="color:${pickInk(c.accent)};">03 / TYPOGRAPHY</span>
        <div class="abs-fill" id="a1-type-aa" style="display:flex;align-items:center;${a1TypeSpecDir}padding:0 7%;color:${pickInk(c.accent)};">
          <div style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.17 : isWide ? 0.15 : 0.21))}px;font-weight:900;letter-spacing:-0.05em;line-height:0.9;">Aa</div>
          <div style="text-align:${isTall ? "center" : "right"};display:flex;flex-direction:column;gap:8px;max-width:100%;">
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.044 : isWide ? 0.036 : 0.054))}px;font-weight:800;letter-spacing:-0.02em;">ABCDEFGHIJKLM</div>
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.038 : isWide ? 0.032 : 0.046))}px;font-weight:400;opacity:0.78;">abcdefghijklm 0123456789</div>
            <div style="display:flex;justify-content:${isTall ? "center" : "flex-end"};gap:14px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;opacity:0.65;">
              <span>400 REG</span><span>600 SEMI</span><span>800 BOLD</span>
            </div>
          </div>
        </div>
        <div class="abs-fill" id="a1-type-name" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:0 8%;color:${pickInk(c.light)};">
          <div style="font-family:var(--font-head);font-size:${Math.round(unit * (isWide ? 0.075 : 0.098))}px;font-weight:900;letter-spacing:-0.03em;text-align:center;line-height:1;max-width:100%;word-break:break-word;">${escHtml(input.headingFont)}</div>
          <div style="width:36%;height:2px;background:${c.accent};"></div>
          <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;letter-spacing:0.18em;opacity:0.62;text-align:center;">PRIMARY DISPLAY &amp; EDITORIAL TYPE</div>
        </div>
      </div>

      <!-- Tile 4: Kinetic Marquee Ribbon -->
      <div class="bento-tile" id="a1-marquee-tile" style="background:${c.dark};color:${pickInk(c.dark)};grid-column:${isWide ? "1 / span 3" : "1 / span 2"};grid-row:${isWide ? "2" : "3"};display:flex;align-items:center;">
        <div id="a1-marquee-track" style="display:flex;align-items:center;gap:${Math.round(unit * 0.038)}px;white-space:nowrap;font-family:var(--font-mono);font-size:${Math.round(unit * 0.03)}px;font-weight:700;letter-spacing:0.1em;padding-left:${pad}px;">
          ${Array.from({ length: 4 })
            .map(
              () =>
                `<span>${escHtml(input.brandName.toUpperCase())}</span><span style="color:${c.accent};">✦</span><span>${escHtml(input.tagline.toUpperCase())}</span><span style="color:${c.accent};">✦</span>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;

  const act1Js = `
    gsap.set("#a1-logo-layer-accent", { autoAlpha: 0 });
    gsap.set("#a1-logo-layer-light", { autoAlpha: 0 });
    gsap.set("#a1-type-name", { autoAlpha: 0 });

    tl.fromTo("#a1-logo-tile", { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: ${r(a1Dur * 0.16)}, ease: "expo.out" }, ${r(a1Start)});
    ${a1HeroLogo.js(a1Start + a1Dur * 0.04, a1Dur * 0.34)}

    tl.fromTo("#a1-phone-tile", { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(a1Dur * 0.18)}, ease: "expo.out" }, ${r(a1Start + a1Dur * 0.04)});
    tl.fromTo("#a1-phone", { y: 80, rotateX: 14, rotateY: -12 }, { y: 0, rotateX: 3, rotateY: -5, duration: ${r(a1Dur * 0.32)}, ease: "expo.out" }, ${r(a1Start + a1Dur * 0.06)});
    tl.fromTo("#a1-toast", { y: -28, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(a1Dur * 0.2)}, ease: "back.out(1.6)" }, ${r(a1Start + a1Dur * 0.24)});
    tl.fromTo("#a1-app-icon", { scale: 0.78 }, { scale: 1.04, duration: ${r(a1Dur * 0.2)}, ease: "back.out(1.6)" }, ${r(a1Start + a1Dur * 0.16)});

    tl.fromTo("#a1-type-tile", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(a1Dur * 0.18)}, ease: "expo.out" }, ${r(a1Start + a1Dur * 0.08)});
    tl.fromTo("#a1-type-aa", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(a1Dur * 0.2)}, ease: "power4.out" }, ${r(a1Start + a1Dur * 0.12)});

    // Curtain wipes in Tile 1 (Dark -> Accent -> Light) with crisp contrast logo swap
    tl.fromTo("#a1-curtain-1", { yPercent: 100 }, { yPercent: 0, duration: ${r(a1Dur * 0.18)}, ease: "expo.inOut" }, ${r(a1Start + a1Dur * 0.4)});
    tl.to("#a1-logo-layer-dark", { autoAlpha: 0, scale: 1.06, duration: ${r(a1Dur * 0.08)} }, ${r(a1Start + a1Dur * 0.44)});
    tl.fromTo("#a1-logo-layer-accent", { autoAlpha: 0, scale: 0.88 }, { autoAlpha: 1, scale: 1, duration: ${r(a1Dur * 0.14)}, ease: "back.out(1.5)" }, ${r(a1Start + a1Dur * 0.46)});

    tl.fromTo("#a1-curtain-2", { xPercent: -100 }, { xPercent: 0, duration: ${r(a1Dur * 0.16)}, ease: "expo.inOut" }, ${r(a1Start + a1Dur * 0.72)});
    tl.to("#a1-logo-layer-accent", { autoAlpha: 0, duration: ${r(a1Dur * 0.07)} }, ${r(a1Start + a1Dur * 0.75)});
    tl.fromTo("#a1-logo-layer-light", { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: ${r(a1Dur * 0.12)}, ease: "back.out(1.4)" }, ${r(a1Start + a1Dur * 0.77)});

    // Type shutter wipe
    tl.fromTo("#a1-type-wipe", { xPercent: -100 }, { xPercent: 0, duration: ${r(a1Dur * 0.18)}, ease: "expo.inOut" }, ${r(a1Start + a1Dur * 0.46)});
    tl.to("#a1-type-aa", { autoAlpha: 0, x: 30, duration: ${r(a1Dur * 0.1)} }, ${r(a1Start + a1Dur * 0.48)});
    tl.fromTo("#a1-type-name", { autoAlpha: 0, y: 20, filter: "blur(6px)" }, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: ${r(a1Dur * 0.18)}, ease: "power4.out" }, ${r(a1Start + a1Dur * 0.52)});

    // Marquee slide + smooth shutter exit
    tl.fromTo("#a1-marquee-track", { x: 0 }, { x: -${Math.round(W * 0.55)}, duration: ${r(a1Dur * 0.94)}, ease: "none" }, ${r(a1Start)});
    tl.to("#beat-a1-inner", { clipPath: "inset(0 0 100% 0)", duration: ${r(a1Dur * 0.12)}, ease: "expo.inOut" }, ${r(a1Start + a1Dur * 0.88)});
  `;

  // ACT 2: Balanced Swiss Grid — Values + Centered Editorial Voice + Full-bleed Mockups + Swiss Editorial Data Rows
  const act2Html = `
    <div class="bento-frame" style="grid-template-columns: 0.92fr 1.08fr; grid-template-rows: 0.95fr 1.15fr;">
      <!-- Values Stack -->
      <div class="bento-tile" id="a2-values-tile" style="background:${c.dark};color:${pickInk(c.dark)};grid-column:1;grid-row:1;padding:${Math.round(unit * 0.068)}px ${Math.round(unit * 0.038)}px ${Math.round(unit * 0.036)}px;display:flex;flex-direction:column;justify-content:center;gap:${Math.round(unit * 0.015)}px;">
        <span class="tile-tag" style="color:${pickInk(c.dark)};">04 / ATTRIBUTES</span>
        ${values
          .map(
            (val, i) => `
          <div class="a2-val-item" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.054)}px;font-weight:800;line-height:1.12;display:flex;align-items:center;gap:12px;">
            <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;color:${c.accent};font-weight:700;">0${i + 1}</span>
            <span>${escHtml(val)}</span>
          </div>`
          )
          .join("")}
      </div>

      <!-- Vertically Centered Editorial Voice -->
      <div class="bento-tile" id="a2-head-tile" style="background:${c.light};color:${pickInk(c.light)};grid-column:2;grid-row:1;padding:${Math.round(unit * 0.07)}px ${Math.round(unit * 0.044)}px ${Math.round(unit * 0.044)}px;display:flex;flex-direction:column;justify-content:center;gap:${Math.round(unit * 0.026)}px;">
        <span class="tile-tag" style="color:${pickInk(c.light)};">05 / VOICE</span>
        <div style="display:flex;flex-wrap:wrap;gap:6px ${Math.round(unit * 0.016)}px;align-items:baseline;">
          ${words
            .map(
              (w, i) =>
                `<span class="a2-word" style="display:inline-block;font-family:var(--font-head);font-size:${Math.round(unit * 0.064)}px;font-weight:900;line-height:1.08;letter-spacing:-0.02em;color:${i === words.length - 1 ? c.accent : pickInk(c.light)};">${escHtml(w)}</span>`
            )
            .join("")}
        </div>
        <div id="a2-voice-rule" style="width:100%;height:3px;background:${c.accent};transform-origin:left center;"></div>
      </div>

      <!-- Full-Bleed Mockup Showcase -->
      <div class="bento-tile" id="a2-mockup-tile" style="background:${c.primary};grid-column:1;grid-row:2;">
        <span class="tile-tag" style="color:#fff;background:rgba(0,0,0,0.45);padding:5px 10px;border-radius:8px;backdrop-filter:blur(8px);">06 / VISUALS</span>
        ${
          input.mockupRelPaths.length > 0
            ? input.mockupRelPaths
                .slice(0, 3)
                .map(
                  (src, idx) =>
                    `<img class="a2-mockup-img" id="a2-mock-${idx}" src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" alt="">`
                )
                .join("")
            : `<div class="abs-fill center-flex" style="background:radial-gradient(circle at 30% 30%, ${c.accent}, ${c.dark});color:#fff;font-family:var(--font-head);font-size:${Math.round(unit * 0.072)}px;font-weight:900;">${escHtml(shortName)}</div>`
        }
      </div>

      <!-- Swiss Editorial Data Rows (Replaces plain SaaS cards!) -->
      <div class="bento-tile" id="a2-cards-tile" style="background:#14161A;color:#FFFFFF;grid-column:2;grid-row:2;padding:${Math.round(unit * 0.068)}px ${Math.round(unit * 0.036)}px ${Math.round(unit * 0.036)}px;display:flex;flex-direction:column;justify-content:space-between;">
        <span class="tile-tag" style="color:#FFFFFF;">07 / SYSTEM SPECS</span>
        <div style="display:flex;flex-direction:column;gap:${Math.round(unit * 0.022)}px;margin-top:8px;flex:1;justify-content:center;">
          ${cards
            .map(
              (card, i) => `
            <div class="a2-spec-card" style="padding-bottom:${Math.round(unit * 0.02)}px;border-bottom:${i < cards.length - 1 ? "1px solid rgba(255,255,255,0.14)" : "none"};">
              <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;">
                <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.036)}px;font-weight:800;color:#FFFFFF;">${escHtml(card.title)}</div>
                <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.028)}px;font-weight:800;color:${c.accent};">${escHtml(card.badge)}</span>
              </div>
              <div style="font-size:${Math.round(unit * 0.022)}px;color:rgba(255,255,255,0.62);margin-top:4px;">${escHtml(card.subtitle)}</div>
              <div style="margin-top:8px;height:3px;border-radius:99px;background:rgba(255,255,255,0.1);overflow:hidden;">
                <div class="a2-spec-bar" style="width:${[86, 68, 94][i % 3]}%;height:100%;background:${i === 0 ? c.accent : "#FFFFFF"};transform-origin:left center;"></div>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;

  const mockupCount = Math.min(3, input.mockupRelPaths.length);
  const act2Js = `
    tl.fromTo("#beat-a2-inner", { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: ${r(a2Dur * 0.14)}, ease: "expo.out" }, ${r(a2Start)});
    tl.fromTo(".a2-val-item", { x: -24, opacity: 0.15 }, { x: 0, opacity: 1, stagger: ${r(a2Dur * 0.07)}, duration: ${r(a2Dur * 0.14)}, ease: "power3.out" }, ${r(a2Start + a2Dur * 0.08)});
    tl.fromTo(".a2-word", { y: 22, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", stagger: ${r(a2Dur * 0.05)}, duration: ${r(a2Dur * 0.12)}, ease: "power4.out" }, ${r(a2Start + a2Dur * 0.1)});
    tl.fromTo("#a2-voice-rule", { scaleX: 0 }, { scaleX: 1, duration: ${r(a2Dur * 0.24)}, ease: "expo.out" }, ${r(a2Start + a2Dur * 0.34)});
    tl.fromTo(".a2-spec-card", { y: 22, opacity: 0 }, { y: 0, opacity: 1, stagger: ${r(a2Dur * 0.08)}, duration: ${r(a2Dur * 0.16)}, ease: "power3.out" }, ${r(a2Start + a2Dur * 0.14)});
    tl.fromTo(".a2-spec-bar", { scaleX: 0 }, { scaleX: 1, stagger: ${r(a2Dur * 0.08)}, duration: ${r(a2Dur * 0.22)}, ease: "expo.out" }, ${r(a2Start + a2Dur * 0.24)});

    ${
      mockupCount > 1
        ? Array.from({ length: mockupCount })
            .map((_, idx) => {
              const slotStart = a2Start + (idx / mockupCount) * a2Dur * 0.85;
              const slotDur = (a2Dur * 0.85) / mockupCount;
              return idx === 0
                ? `tl.fromTo("#a2-mock-0", { scale: 1.12, autoAlpha: 1 }, { scale: 1.0, duration: ${r(slotDur)}, ease: "power2.out" }, ${r(slotStart)});`
                : `tl.fromTo("#a2-mock-${idx}", { autoAlpha: 0, scale: 1.14, xPercent: 18 }, { autoAlpha: 1, scale: 1.0, xPercent: 0, duration: ${r(Math.min(0.45, slotDur * 0.5))}, ease: "expo.out" }, ${r(slotStart)});`;
            })
            .join("\n")
        : mockupCount === 1
        ? `tl.fromTo("#a2-mock-0", { scale: 1.14 }, { scale: 1.0, duration: ${r(a2Dur * 0.88)}, ease: "power2.out" }, ${r(a2Start)});`
        : ""
    }
    tl.to("#beat-a2-inner", { clipPath: "inset(0 100% 0 0)", duration: ${r(a2Dur * 0.12)}, ease: "expo.inOut" }, ${r(a2Start + a2Dur * 0.88)});
  `;

  // ACT 3: Palette Conveyor + Dramatic Manifesto with Rotating Brand Seal + Signature Footer
  const a3OutroLogo = renderMaskedSheenLogo({
    id: "a3-outro-logo",
    logo: logoLight,
    fallbackText: shortName,
    widthPx: Math.round(unit * 0.24),
    heightPx: Math.round(unit * 0.11),
    fillColor: c.accent,
    inkColor: pickInk(c.light),
    fontSizePx: Math.round(unit * 0.05),
  });

  const act3Html = `
    <div class="bento-frame" style="grid-template-columns: 1fr; grid-template-rows: ${isTall ? "0.78fr 1.25fr 0.65fr" : isWide ? "0.86fr 1.14fr 0.62fr" : "0.82fr 1.28fr 0.62fr"};">
      <!-- Swatches Conveyor -->
      <div class="bento-tile" id="a3-palette-tile" style="background:#FFFFFF;padding:${Math.round(unit * 0.056)}px ${Math.round(unit * 0.026)}px ${Math.round(unit * 0.026)}px;display:flex;flex-direction:column;justify-content:flex-end;">
        <span class="tile-tag" style="color:#111316;">08 / COLOR SYSTEM</span>
        <div style="display:grid;grid-template-columns:repeat(${swatches.length}, minmax(0, 1fr));gap:${Math.round(gap * 0.55)}px;height:80%;">
          ${swatches
            .map(
              (sw, idx) => `
            <div class="a3-swatch" style="min-width:0;border-radius:${Math.round(rad * 0.55)}px;background:${sw.hex};color:${pickInk(sw.hex)};padding:${Math.round(unit * 0.016)}px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 8px 20px rgba(0,0,0,0.08);border:1px solid rgba(17,19,22,0.06);overflow:hidden;">
              <span style="font-family:var(--font-mono);font-size:${Math.round(unit * (isTall ? 0.016 : 0.019))}px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sw.hex.toUpperCase())}</span>
              <div style="min-width:0;">
                <div style="font-size:${Math.round(unit * (isTall ? 0.017 : 0.019))}px;opacity:0.86;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sw.name)}</div>
                <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.014)}px;opacity:0.58;margin-top:2px;">0${idx + 1}</div>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <!-- 3-Beat Manifesto + Rotating Circular Brand Seal -->
      <div class="bento-tile" id="a3-statement-tile" style="background:${c.dark};color:#FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6%;text-align:center;gap:${Math.round(unit * 0.014)}px;position:relative;">
        <div style="position:absolute;inset:0;background:radial-gradient(circle at 82% 20%, ${withAlpha(c.accent, 0.28)}, transparent 56%);pointer-events:none;"></div>
        <div style="position:absolute;top:${Math.round(unit * 0.024)}px;right:${Math.round(unit * 0.028)}px;opacity:0.7;">
          ${renderRotatingSealSvg("a3-seal", shortName, Math.round(unit * 0.13), c.accent)}
        </div>
        <div class="a3-line" style="font-family:var(--font-body);font-size:${Math.round(unit * 0.04)}px;font-weight:500;color:rgba(255,255,255,0.68);max-width:92%;">${escHtml(input.statementLines[0])}</div>
        <div class="a3-line" style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.072 : 0.082))}px;font-weight:900;line-height:1.06;letter-spacing:-0.03em;max-width:92%;word-break:break-word;">${escHtml(input.statementLines[1])}</div>
        <div class="a3-line" style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.058 : 0.066))}px;font-weight:800;color:${c.accent};max-width:92%;word-break:break-word;">${escHtml(input.statementLines[2])}</div>
      </div>

      <!-- Brand Outro Sign-Off -->
      <div class="bento-tile" id="a3-outro-tile" style="background:${c.light};color:${pickInk(c.light)};display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 ${Math.round(unit * 0.038)}px;">
        <div style="display:flex;align-items:center;gap:${Math.round(unit * 0.024)}px;min-width:0;flex:1;">
          <div style="flex-shrink:0;">${a3OutroLogo.html}</div>
          <div style="min-width:0;">
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * (isTall ? 0.034 : 0.04))}px;font-weight:900;letter-spacing:-0.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(input.brandName)}</div>
            <div style="font-size:${Math.round(unit * (isTall ? 0.019 : 0.022))}px;opacity:0.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(input.tagline)}</div>
          </div>
        </div>
        <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:700;padding:10px 18px;border-radius:999px;background:${c.dark};color:#fff;">${escHtml(domain)}</span>
      </div>
    </div>
  `;

  const act3Js = `
    tl.fromTo("#beat-a3-inner", { clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)", duration: ${r(a3Dur * 0.14)}, ease: "expo.out" }, ${r(a3Start)});
    tl.fromTo(".a3-swatch", { yPercent: 35, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: ${r(a3Dur * 0.045)}, duration: ${r(a3Dur * 0.18)}, ease: "back.out(1.4)" }, ${r(a3Start + a3Dur * 0.08)});
    tl.fromTo(".a3-line", { y: 24, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", stagger: ${r(a3Dur * 0.11)}, duration: ${r(a3Dur * 0.18)}, ease: "power4.out" }, ${r(a3Start + a3Dur * 0.16)});
    tl.fromTo("#a3-seal-svg", { rotation: 0 }, { rotation: 160, duration: ${r(a3Dur)}, ease: "none" }, ${r(a3Start)});
    tl.fromTo("#a3-outro-tile", { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(a3Dur * 0.2)}, ease: "expo.out" }, ${r(a3Start + a3Dur * 0.28)});
    ${a3OutroLogo.js(a3Start + a3Dur * 0.34, a3Dur * 0.4)}
  `;

  return {
    bg: "#ECEAE4",
    extraCss,
    beats: [
      { id: "a1", start: a1Start, duration: a1Dur, html: act1Html, js: act1Js },
      { id: "a2", start: a2Start, duration: a2Dur, html: act2Html, js: act2Js },
      { id: "a3", start: a3Start, duration: a3Dur, html: act3Html, js: act3Js },
    ],
  };
}

// ============================================================================
// PRESET 2: VECTOR BLUEPRINT V2 (Acrea / Framer / Newnix — Real UI & Slit-Scan)
// ============================================================================

function buildVectorBlueprint(
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const swatches = c.swatches.slice(0, 5);
  const logoOnAccent = resolveLogoForSurface(input, c.accent, false);
  const logoOnLight = resolveLogoForSurface(input, "#FFFFFF", true);
  const logoOnDark = resolveLogoForSurface(input, "#0C0E12");

  const cuts = [0, 0.14, 0.26, 0.4, 0.52, 0.65, 0.77, 0.9, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];

  const extraCss = `
    .vb-cursor {
      position: absolute;
      width: ${Math.round(unit * 0.056)}px;
      height: ${Math.round(unit * 0.056)}px;
      pointer-events: none;
    }
    .vb-bracket {
      position: absolute;
      width: ${Math.round(unit * 0.048)}px;
      height: ${Math.round(unit * 0.048)}px;
      border-color: ${c.accent};
      border-style: solid;
    }
  `;

  // Beat 1: 450% Macro Vector Wireframe + Glowing SVG Bezier Curve + Coordinate HUD
  const b1Html = `
    <div class="abs-fill center-flex" style="background:#10171C;">
      ${renderCornerCrosshairs("#FFFFFF", Math.round(unit * 0.036))}
      <div style="position:absolute;top:${Math.round(unit * 0.04)}px;left:${Math.round(unit * 0.06)}px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;color:rgba(255,255,255,0.45);letter-spacing:0.14em;">
        VEC_SPEC · ${W}×${H} · BEZIER_CUBIC
      </div>
      <div id="vb-macro-wrap" style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.28)}px;font-weight:900;color:transparent;-webkit-text-stroke:2px rgba(255,255,255,0.72);letter-spacing:-0.04em;white-space:nowrap;">
          ${escHtml(shortName.toLowerCase())}
        </div>
        <svg viewBox="0 0 400 220" style="position:absolute;width:${Math.round(unit * 0.56)}px;height:${Math.round(unit * 0.31)}px;overflow:visible;">
          <line x1="60" y1="40" x2="170" y2="40" stroke="${withAlpha(c.accent, 0.55)}" stroke-width="2" stroke-dasharray="6 6"/>
          <path id="vb-bezier" d="M 60 150 Q 170 20 330 120" fill="none" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="360" stroke-dashoffset="360"/>
          <rect x="52" y="142" width="16" height="16" fill="${c.accent}"/>
          <rect x="322" y="112" width="16" height="16" fill="${c.accent}"/>
          <circle cx="170" cy="40" r="8" fill="#FFFFFF" stroke="${c.accent}" stroke-width="3"/>
        </svg>
      </div>
    </div>
  `;
  const b1Js = `
    tl.fromTo("#vb-macro-wrap", { scale: 3.4, x: ${Math.round(W * 0.14)}, y: ${Math.round(H * 0.08)} }, { scale: 1.85, x: -${Math.round(W * 0.08)}, y: -${Math.round(H * 0.04)}, duration: ${r(dur(0))}, ease: "expo.inOut" }, ${r(cuts[0])});
    tl.fromTo("#vb-bezier", { strokeDashoffset: 360 }, { strokeDashoffset: 0, duration: ${r(dur(0) * 0.85)}, ease: "power3.out" }, ${r(cuts[0] + dur(0) * 0.1)});
  `;

  // Beat 2: Snap Zoom-Out Outline -> Solid Fill Shutter Wipe
  const b2Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;">
      <div id="vb-b2-stage" style="position:relative;display:inline-flex;align-items:center;justify-content:center;">
        <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.16)}px;font-weight:900;color:transparent;-webkit-text-stroke:3px #111316;white-space:nowrap;">${escHtml(shortName)}</div>
        <div id="vb-b2-fill" style="position:absolute;inset:0;overflow:hidden;clip-path:inset(0 100% 0 0);">
          <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.16)}px;font-weight:900;color:#111316;white-space:nowrap;">${escHtml(shortName)}</div>
        </div>
        <div id="vb-b2-scan-track" style="position:absolute;inset:-16% 0;pointer-events:none;">
          <div style="position:absolute;top:0;bottom:0;left:0;width:10px;background:${c.accent};"></div>
        </div>
      </div>
    </div>
  `;
  const b2Js = `
    tl.fromTo("#vb-b2-stage", { scale: 1.85 }, { scale: 1, duration: ${r(dur(1))}, ease: "expo.out" }, ${r(cuts[1])});
    tl.fromTo("#vb-b2-fill", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: ${r(dur(1) * 0.65)}, ease: "expo.inOut" }, ${r(cuts[1] + dur(1) * 0.2)});
    tl.fromTo("#vb-b2-scan-track", { xPercent: 0, autoAlpha: 1 }, { xPercent: 100, autoAlpha: 0, duration: ${r(dur(1) * 0.65)}, ease: "expo.inOut" }, ${r(cuts[1] + dur(1) * 0.2)});
  `;

  // Beat 3: FIXED Blueprint Grid + Redlines + Cursor Dragging Box (Badge NEVER overlapped!)
  const boxSize = Math.round(unit * 0.56);
  const b3Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};">
      <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.32;">
        <line x1="${W * 0.2}" y1="0" x2="${W * 0.2}" y2="${H}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
        <line x1="${W * 0.5}" y1="0" x2="${W * 0.5}" y2="${H}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
        <line x1="${W * 0.8}" y1="0" x2="${W * 0.8}" y2="${H}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
        <line x1="0" y1="${H * 0.25}" x2="${W}" y2="${H * 0.25}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
        <line x1="0" y1="${H * 0.5}" x2="${W}" y2="${H * 0.5}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
        <line x1="0" y1="${H * 0.75}" x2="${W}" y2="${H * 0.75}" stroke="#fff" stroke-width="2" stroke-dasharray="8 10"/>
      </svg>
      <div style="position:relative;width:${boxSize}px;height:${boxSize}px;">
        <!-- Top dimension ruler bar (away from cursor!) -->
        <div id="vb-dim-badge" style="position:absolute;top:-54px;left:50%;margin-left:-96px;width:192px;text-align:center;white-space:nowrap;background:#111316;color:#fff;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;font-weight:700;padding:7px 14px;border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,0.22);">
          ${boxSize} × ${boxSize} px
        </div>
        <div id="vb-drag-box" style="position:absolute;top:0;left:0;width:${boxSize}px;height:${boxSize}px;background:rgba(255,255,255,0.14);border:3px solid #fff;display:flex;align-items:center;justify-content:center;padding:12%;overflow:hidden;transform-origin:top left;">
          ${logoOnAccent.src ? `<img src="${logoOnAccent.src}" style="width:100%;height:100%;object-fit:contain;${logoOnAccent.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.09)}px;font-weight:900;color:${pickInk(c.accent)};">${escHtml(shortName)}</div>`}
          <!-- 4 corner vector handles -->
          <div style="position:absolute;top:-6px;left:-6px;width:12px;height:12px;background:#fff;border:2px solid #111316;"></div>
          <div style="position:absolute;top:-6px;right:-6px;width:12px;height:12px;background:#fff;border:2px solid #111316;"></div>
          <div style="position:absolute;bottom:-6px;left:-6px;width:12px;height:12px;background:#fff;border:2px solid #111316;"></div>
          <div style="position:absolute;bottom:-6px;right:-6px;width:12px;height:12px;background:#fff;border:2px solid #111316;"></div>
        </div>
        <svg id="vb-cursor-svg" class="vb-cursor" viewBox="0 0 32 32" style="right:-${Math.round(unit * 0.036)}px;bottom:-${Math.round(unit * 0.036)}px;">
          <polygon points="2,2 28,12 16,17 11,29" fill="#FACC15" stroke="#111316" stroke-width="2.2"/>
        </svg>
      </div>
    </div>
  `;
  const b3Js = `
    tl.fromTo("#vb-drag-box", { scale: 0.14 }, { scale: 1, duration: ${r(dur(2) * 0.76)}, ease: "back.out(1.35)" }, ${r(cuts[2] + 0.04)});
    tl.fromTo("#vb-cursor-svg", { x: -${Math.round(boxSize * 0.84)}, y: -${Math.round(boxSize * 0.84)} }, { x: 0, y: 0, duration: ${r(dur(2) * 0.76)}, ease: "back.out(1.35)" }, ${r(cuts[2] + 0.04)});
    tl.fromTo("#vb-dim-badge", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: ${r(dur(2) * 0.35)}, ease: "power3.out" }, ${r(cuts[2] + dur(2) * 0.42)});
  `;

  // Beat 4: Snapping Corner Brackets [ Tagline ]
  const b4Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;">
      ${renderCornerCrosshairs("#111316", Math.round(unit * 0.04))}
      <div id="vb-bracket-frame" style="position:relative;width:76%;padding:${Math.round(unit * 0.065)}px ${Math.round(unit * 0.055)}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;">
        <div class="vb-bracket" style="top:0;left:0;border-width:7px 0 0 7px;border-top-left-radius:6px;"></div>
        <div class="vb-bracket" style="top:0;right:0;border-width:7px 7px 0 0;border-top-right-radius:6px;"></div>
        <div class="vb-bracket" style="bottom:0;left:0;border-width:0 0 7px 7px;border-bottom-left-radius:6px;"></div>
        <div class="vb-bracket" style="bottom:0;right:0;border-width:0 7px 7px 0;border-bottom-right-radius:6px;"></div>
        <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;color:${c.accent};font-weight:700;letter-spacing:0.18em;">BRAND POSITIONING</span>
        <div id="vb-tagline" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.066)}px;font-weight:900;color:#111316;text-align:center;line-height:1.12;letter-spacing:-0.02em;">
          ${escHtml(input.tagline || input.headline)}
        </div>
      </div>
    </div>
  `;
  const b4Js = `
    tl.fromTo("#vb-bracket-frame", { scale: 1.35 }, { scale: 1, duration: ${r(dur(3) * 0.68)}, ease: "back.out(1.7)" }, ${r(cuts[3])});
    tl.fromTo("#vb-tagline", { scale: 1.2, opacity: 0, filter: "blur(6px)" }, { scale: 1, opacity: 1, filter: "blur(0px)", duration: ${r(dur(3) * 0.5)}, ease: "expo.out" }, ${r(cuts[3])});
  `;

  // Beat 5: Alternating Slamming Vertical HEX Bars with Color Names
  const heights = [52, 70, 58, 48, 64];
  const barW = Math.round(Math.min(unit * 0.16, (W * 0.8) / swatches.length));
  const b5Html = `
    <div class="abs-fill center-flex" style="background:#EAECEF;gap:8px;">
      ${swatches
        .map(
          (sw, i) => `
        <div class="vb-hex-bar" id="vb-bar-${i}" style="width:${barW}px;height:${heights[i % heights.length]}%;background:${sw.hex};color:${pickInk(sw.hex)};display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:24px 0;box-shadow:0 18px 40px rgba(0,0,0,0.2);border-radius:14px;">
          <span style="font-family:var(--font-mono);font-size:${Math.round(barW * 0.14)}px;font-weight:700;opacity:0.65;">0${i + 1}</span>
          <span style="font-family:var(--font-mono);font-size:${Math.round(barW * 0.21)}px;font-weight:800;transform:rotate(-90deg);white-space:nowrap;">${escHtml(sw.hex.toUpperCase())}</span>
          <span style="font-size:${Math.round(barW * 0.12)}px;font-weight:700;opacity:0.8;max-width:85%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sw.name)}</span>
        </div>`
        )
        .join("")}
    </div>
  `;
  const b5Js = swatches
    .map(
      (_, i) =>
        `tl.fromTo("#vb-bar-${i}", { y: ${i % 2 === 0 ? -H * 0.85 : H * 0.85}, opacity: 0.4 }, { y: 0, opacity: 1, duration: ${r(dur(4) * 0.55)}, ease: "back.out(1.4)" }, ${r(cuts[4] + i * dur(4) * 0.065)});`
    )
    .join("\n");

  // Beat 6: Obsidian Slit-Scan Brand Logo Assembly!
  const b6Slit = renderSlitScanLogo({
    id: "vb-slit-logo",
    logo: logoOnDark,
    fallbackText: input.brandName,
    widthPx: Math.round(W * 0.72),
    heightPx: Math.round(unit * 0.34),
    inkColor: "#FFFFFF",
    fontSizePx: Math.round(unit * 0.12),
    spreadPx: Math.round(W * 0.42),
  });
  const b6Html = `
    <div class="abs-fill center-flex" style="background:#06070A;">
      <div style="position:absolute;inset:0;background:repeating-linear-gradient(to bottom, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 2px, transparent 2px, transparent 14px);"></div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, ${withAlpha(c.accent, 0.22)}, transparent 65%);"></div>
      ${b6Slit.html}
    </div>
  `;
  const b6Js = b6Slit.js(cuts[5], dur(5));

  // Beat 7: UPGRADED 3D Tilted iPhone with Real Brand App UI + Mockup Photo + Specular Glare!
  const phoneW = Math.round(unit * 0.6);
  const phoneH = Math.round(unit * 0.96);
  const b7Html = `
    <div class="abs-fill center-flex" style="background:${c.light};perspective:1200px;">
      <div style="position:absolute;inset:0;background:${withAlpha(c.accent, 0.16)};clip-path:polygon(0 62%, 100% 34%, 100% 100%, 0 100%);"></div>
      <div id="vb-phone3d" style="width:${phoneW}px;height:${phoneH}px;border-radius:${Math.round(phoneW * 0.13)}px;background:#14161A;padding:${Math.round(phoneW * 0.036)}px;box-shadow:0 40px 80px rgba(0,0,0,0.34);transform-style:preserve-3d;position:relative;">
        <div style="width:100%;height:100%;border-radius:${Math.round(phoneW * 0.105)}px;background:#0C0E12;overflow:hidden;position:relative;display:flex;flex-direction:column;">
          <!-- Hero Brand Photo Header -->
          <div style="position:relative;height:56%;width:100%;overflow:hidden;">
            ${
              input.mockupRelPaths[0]
                ? `<img src="${input.mockupRelPaths[0]}" style="width:100%;height:100%;object-fit:cover;" alt="">`
                : `<div style="width:100%;height:100%;background:radial-gradient(circle at 30% 25%, ${c.accent}, ${c.dark});"></div>`
            }
            <div style="position:absolute;inset:0;background:linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, rgba(12,14,18,0.92) 100%);"></div>
            <div style="position:absolute;top:16px;left:50%;margin-left:-18%;width:36%;height:22px;background:#000;border-radius:11px;"></div>
            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:18%;">
              ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="max-width:80%;max-height:56%;object-fit:contain;${logoOnDark.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(phoneW * 0.12)}px;font-weight:900;color:#fff;">${escHtml(shortName)}</div>`}
            </div>
          </div>
          <!-- App Body -->
          <div style="flex:1;padding:${Math.round(phoneW * 0.07)}px;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;">
            <div>
              <div style="font-family:var(--font-mono);font-size:${Math.round(phoneW * 0.034)}px;color:${c.accent};letter-spacing:0.14em;font-weight:700;">FEATURED EXPERIENCE</div>
              <div style="font-family:var(--font-head);font-size:${Math.round(phoneW * 0.078)}px;font-weight:800;line-height:1.15;margin-top:6px;">${escHtml(input.tagline || input.brandName)}</div>
            </div>
            <div id="vb-cta-pill" style="width:100%;height:54px;border-radius:16px;background:${c.accent};color:${pickInk(c.accent)};display:flex;align-items:center;justify-content:center;font-family:var(--font-body);font-weight:800;font-size:${Math.round(phoneW * 0.056)}px;">
              Explore ${escHtml(shortName)} →
            </div>
          </div>
          <!-- Animated diagonal glass reflection -->
          <div id="vb-phone-glare" style="position:absolute;top:-20%;bottom:-20%;left:-60%;width:45%;background:linear-gradient(110deg, transparent, rgba(255,255,255,0.22), transparent);pointer-events:none;"></div>
        </div>
      </div>
    </div>
  `;
  const b7Js = `
    tl.fromTo("#vb-phone3d", { y: ${Math.round(H * 0.42)}, rotateY: -22, rotateX: 14, rotateZ: -7 }, { y: 0, rotateY: -7, rotateX: 4, rotateZ: -2, duration: ${r(dur(6) * 0.72)}, ease: "back.out(1.25)" }, ${r(cuts[6])});
    tl.fromTo("#vb-phone-glare", { xPercent: 0 }, { xPercent: 420, duration: ${r(dur(6) * 0.85)}, ease: "power2.inOut" }, ${r(cuts[6] + dur(6) * 0.15)});
  `;

  // Beat 8: UPGRADED Outro with Masked Sheen Logo + Rotating Brand Seal
  const b8Logo = renderMaskedSheenLogo({
    id: "vb-outro-logo",
    logo: logoOnLight,
    fallbackText: `${input.brandName}™`,
    widthPx: Math.round(unit * 0.64),
    heightPx: Math.round(unit * 0.3),
    fillColor: c.accent,
    inkColor: "#111316",
    fontSizePx: Math.round(unit * 0.11),
  });
  const b8Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;flex-direction:column;gap:${Math.round(unit * 0.036)}px;">
      ${renderCornerCrosshairs("#111316", Math.round(unit * 0.04))}
      <div style="position:absolute;top:${Math.round(unit * 0.06)}px;right:${Math.round(unit * 0.06)}px;opacity:0.75;">
        ${renderRotatingSealSvg("vb-seal", shortName, Math.round(unit * 0.15), c.accent)}
      </div>
      ${b8Logo.html}
      <div id="vb-outro-tag" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.026)}px;letter-spacing:0.18em;color:#6B7280;text-transform:uppercase;">
        ${escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const b8Js = `
    tl.fromTo("#beat-vb8-inner", { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(100% at 50% 50%)", duration: ${r(dur(7) * 0.45)}, ease: "expo.out" }, ${r(cuts[7])});
    ${b8Logo.js(cuts[7] + dur(7) * 0.12, dur(7) * 0.78)}
    tl.fromTo("#vb-outro-tag", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(dur(7) * 0.4)}, ease: "power3.out" }, ${r(cuts[7] + dur(7) * 0.32)});
    tl.fromTo("#vb-seal-svg", { rotation: 0 }, { rotation: 90, duration: ${r(dur(7))}, ease: "none" }, ${r(cuts[7])});
  `;

  return {
    bg: "#10171C",
    extraCss,
    beats: [
      { id: "vb1", start: cuts[0], duration: dur(0), html: b1Html, js: b1Js },
      { id: "vb2", start: cuts[1], duration: dur(1), html: b2Html, js: b2Js },
      { id: "vb3", start: cuts[2], duration: dur(2), html: b3Html, js: b3Js },
      { id: "vb4", start: cuts[3], duration: dur(3), html: b4Html, js: b4Js },
      { id: "vb5", start: cuts[4], duration: dur(4), html: b5Html, js: b5Js },
      { id: "vb6", start: cuts[5], duration: dur(5), html: b6Html, js: b6Js },
      { id: "vb7", start: cuts[6], duration: dur(6), html: b7Html, js: b7Js },
      { id: "vb8", start: cuts[7], duration: dur(7), html: b8Html, js: b8Js },
    ],
  };
}

// ============================================================================
// PRESET 3: KINETIC EDITORIAL V2 (iBrandlabs — All Layout Bugs Fixed + Contrast)
// ============================================================================

function buildKineticEditorial(
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const cuts = [0, 0.14, 0.28, 0.42, 0.56, 0.74, 0.88, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];

  const slamWords = input.headline.split(/\s+/).filter(Boolean).slice(0, 4);
  const effectiveWords = slamWords.length ? slamWords : [input.brandName];
  const hexCards = input.cards.slice(0, 3);
  const pills = [
    ...input.values.filter(Boolean),
    ...input.cards.map((card) => card.title).filter(Boolean),
  ].slice(0, 6);
  const logoLight = resolveLogoForSurface(input, "#FFFFFF", true);
  const domain = `${input.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "brand"}.com`;

  const dotGrid = `
    <div style="position:absolute;inset:0;background-image:radial-gradient(rgba(17,19,22,0.12) 1.5px, transparent 1.5px);background-size:32px 32px;opacity:0.45;pointer-events:none;"></div>
  `;

  // Beat 1: Alternating Light/Dark/Accent Word Slams!
  const b1Step = dur(0) / effectiveWords.length;
  const b1Bgs = ["#FFFFFF", c.dark, "#FFFFFF", c.accent];
  const b1Html = `
    <div class="abs-fill">
      ${effectiveWords
        .map((w, i) => {
          const bg = b1Bgs[i % b1Bgs.length];
          return `
          <div id="ke-slam-bg-${i}" style="position:absolute;inset:0;background:${bg};display:flex;align-items:center;justify-content:center;">
            <div id="ke-slam-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.135)}px;font-weight:900;color:${bg === "#FFFFFF" ? "#111316" : pickInk(bg)};letter-spacing:-0.03em;text-align:center;padding:0 8%;">${escHtml(w)}</div>
          </div>`;
        })
        .join("")}
    </div>
  `;
  const b1Js = effectiveWords
    .map(
      (_, i) => `
    tl.fromTo("#ke-slam-bg-${i}", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, ${r(cuts[0] + i * b1Step)});
    tl.fromTo("#ke-slam-${i}", { scale: 1.48, rotation: ${i % 2 === 0 ? -4 : 4}, filter: "blur(6px)" }, { scale: 1, rotation: 0, filter: "blur(0px)", duration: ${r(b1Step * 0.65)}, ease: "back.out(1.5)" }, ${r(cuts[0] + i * b1Step)});
  `
    )
    .join("\n");

  // Beat 2: FIXED Centered Precision SVG Clock Dial + Live Countdown 3 -> 2 -> 1
  const dialCx = W * 0.5;
  const dialCy = H * 0.42;
  const dialR = unit * 0.28;
  const ringR = unit * 0.088;
  const ringCirc = 2 * Math.PI * ringR;
  const ticksSvg = Array.from({ length: 24 })
    .map((_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const rIn = i % 3 === 0 ? dialR - 22 : dialR - 12;
      return `<line x1="${r(dialCx + Math.cos(a) * rIn)}" y1="${r(dialCy + Math.sin(a) * rIn)}" x2="${r(dialCx + Math.cos(a) * dialR)}" y2="${r(dialCy + Math.sin(a) * dialR)}" stroke="${i % 3 === 0 ? "#111316" : "rgba(17,19,22,0.28)"}" stroke-width="${i % 3 === 0 ? 3.5 : 2}"/>`;
    })
    .join("");

  const b2Html = `
    <div class="abs-fill" style="background:#FAF9F6;">
      ${dotGrid}
      <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;">
        <circle cx="${dialCx}" cy="${dialCy}" r="${dialR + 18}" fill="none" stroke="${withAlpha(c.accent, 0.28)}" stroke-width="3" stroke-dasharray="10 10"/>
        <circle cx="${dialCx}" cy="${dialCy}" r="${dialR}" fill="#FFFFFF" stroke="#111316" stroke-width="4"/>
        ${ticksSvg}
        <g id="ke-dial-hand" style="transform-origin:${dialCx}px ${dialCy}px;">
          <line x1="${dialCx}" y1="${dialCy}" x2="${dialCx}" y2="${dialCy - dialR * 0.78}" stroke="${c.accent}" stroke-width="9" stroke-linecap="round"/>
          <circle cx="${dialCx}" cy="${dialCy}" r="12" fill="#111316"/>
        </g>
        <!-- Countdown Ring top-right -->
        <circle cx="${W * 0.82}" cy="${H * 0.16}" r="${ringR}" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="9"/>
        <circle id="ke-ring" cx="${W * 0.82}" cy="${H * 0.16}" r="${ringR}" fill="none" stroke="${c.accent}" stroke-width="9" stroke-linecap="round" transform="rotate(-90 ${W * 0.82} ${H * 0.16})" stroke-dasharray="${r(ringCirc)}" stroke-dashoffset="0"/>
      </svg>
      <!-- Countdown numerals 3 -> 2 -> 1 inside ring -->
      <div style="position:absolute;left:${Math.round(W * 0.82 - ringR)}px;top:${Math.round(H * 0.16 - ringR)}px;width:${Math.round(ringR * 2)}px;height:${Math.round(ringR * 2)}px;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:${Math.round(ringR * 0.88)}px;font-weight:800;color:#111316;">
        <span id="ke-cnt-3" style="position:absolute;">3</span>
        <span id="ke-cnt-2" style="position:absolute;">2</span>
        <span id="ke-cnt-1" style="position:absolute;">1</span>
      </div>
      <div style="position:absolute;left:8%;right:8%;top:72%;text-align:center;">
        <div id="ke-b2-sub" style="font-size:${Math.round(unit * 0.044)}px;font-weight:600;color:#6B7280;">${escHtml(input.statementLines[0] || "Every Second Counts")}</div>
        <div id="ke-b2-brand" style="font-family:Georgia, serif;font-style:italic;font-size:${Math.round(unit * 0.08)}px;font-weight:700;color:${c.accent};margin-top:6px;">${escHtml(input.brandName)}</div>
      </div>
    </div>
  `;
  const cStep = dur(1) / 3;
  const b2Js = `
    tl.fromTo("#ke-dial-hand", { rotation: -60, svgOrigin: "${dialCx} ${dialCy}" }, { rotation: 145, svgOrigin: "${dialCx} ${dialCy}", duration: ${r(dur(1))}, ease: "expo.inOut" }, ${r(cuts[1])});
    tl.fromTo("#ke-ring", { strokeDashoffset: 0 }, { strokeDashoffset: ${r(ringCirc)}, duration: ${r(dur(1))}, ease: "none" }, ${r(cuts[1])});
    tl.fromTo("#ke-cnt-3", { autoAlpha: 1, scale: 1.15 }, { autoAlpha: 1, scale: 1, duration: ${r(cStep * 0.8)} }, ${r(cuts[1])});
    tl.to("#ke-cnt-3", { autoAlpha: 0, duration: 0.03 }, ${r(cuts[1] + cStep)});
    tl.fromTo("#ke-cnt-2", { autoAlpha: 0, scale: 1.2 }, { autoAlpha: 1, scale: 1, duration: 0.08 }, ${r(cuts[1] + cStep)});
    tl.to("#ke-cnt-2", { autoAlpha: 0, duration: 0.03 }, ${r(cuts[1] + cStep * 2)});
    tl.fromTo("#ke-cnt-1", { autoAlpha: 0, scale: 1.2 }, { autoAlpha: 1, scale: 1, duration: 0.08 }, ${r(cuts[1] + cStep * 2)});
    tl.fromTo(["#ke-b2-sub", "#ke-b2-brand"], { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.1, duration: ${r(dur(1) * 0.35)}, ease: "power3.out" }, ${r(cuts[1] + 0.06)});
  `;

  // Beat 3: Editorial Viewfinder Audience Focus + AF-LOCK HUD
  const b3Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;">
      ${dotGrid}
      <div style="width:82%;height:68%;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(unit * 0.026)}px;background:rgba(255,255,255,0.85);border-radius:24px;">
        <div style="position:absolute;top:0;left:0;width:44px;height:44px;border-top:5px solid ${c.accent};border-left:5px solid ${c.accent};"></div>
        <div style="position:absolute;top:0;right:0;width:44px;height:44px;border-top:5px solid ${c.accent};border-right:5px solid ${c.accent};"></div>
        <div style="position:absolute;bottom:0;left:0;width:44px;height:44px;border-bottom:5px solid ${c.accent};border-left:5px solid ${c.accent};"></div>
        <div style="position:absolute;bottom:0;right:0;width:44px;height:44px;border-bottom:5px solid ${c.accent};border-right:5px solid ${c.accent};"></div>
        <div style="position:absolute;top:16px;right:24px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;font-weight:700;color:${c.accent};">● AF-LOCK</div>

        <div id="ke-b3-title" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.072)}px;font-weight:900;color:#111316;text-align:center;">${escHtml(input.statementLines[1] || "Your Audience")}</div>
        <div id="ke-b3-sub" style="font-family:Georgia, serif;font-style:italic;font-size:${Math.round(unit * 0.06)}px;font-weight:600;color:${c.accent};text-align:center;padding:0 6%;">${escHtml(input.tagline || "Notices Clarity")}</div>

        <div style="display:flex;align-items:center;justify-content:center;gap:${Math.round(unit * 0.036)}px;margin-top:${Math.round(unit * 0.036)}px;">
          ${[-2, -1, 0, 1, 2]
            .map((off) => {
              const isHero = off === 0;
              return `
                <div class="${isHero ? "ke-hero-person" : "ke-side-person"}" style="display:flex;flex-direction:column;align-items:center;gap:4px;opacity:${isHero ? 1 : 0.42};position:relative;padding:14px;">
                  <div style="width:${Math.round(unit * (isHero ? 0.056 : 0.04))}px;height:${Math.round(unit * (isHero ? 0.056 : 0.04))}px;border-radius:50%;background:${isHero ? "#111316" : c.accent};"></div>
                  <div style="width:${Math.round(unit * (isHero ? 0.1 : 0.072))}px;height:${Math.round(unit * (isHero ? 0.052 : 0.038))}px;border-radius:999px 999px 0 0;background:${isHero ? "#111316" : c.accent};"></div>
                  ${isHero ? `<div id="ke-focus-box" style="position:absolute;inset:-6px;border:3.5px solid ${c.accent};border-radius:14px;"></div>` : ""}
                </div>`;
            })
            .join("")}
        </div>
      </div>
    </div>
  `;
  const b3Js = `
    tl.fromTo(["#ke-b3-title", "#ke-b3-sub"], { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.1, duration: ${r(dur(2) * 0.35)}, ease: "power3.out" }, ${r(cuts[2])});
    tl.fromTo(".ke-hero-person", { scale: 0.85 }, { scale: 1.12, duration: ${r(dur(2) * 0.65)}, ease: "back.out(1.7)" }, ${r(cuts[2] + 0.08)});
    tl.fromTo("#ke-focus-box", { scale: 1.65, opacity: 0 }, { scale: 1, opacity: 1, duration: ${r(dur(2) * 0.55)}, ease: "expo.out" }, ${r(cuts[2] + 0.12)});
  `;

  // Beat 4: FIXED 3-Pillar Hexagonal Callout (Zero Line-Over-Text Overlap!)
  const hexR = Math.round(unit * 0.115);
  const hexRows = [
    { cx: W * 0.28, cy: H * 0.27, side: "right" as const },
    { cx: W * 0.72, cy: H * 0.51, side: "left" as const },
    { cx: W * 0.28, cy: H * 0.75, side: "right" as const },
  ];
  const b4Html = `
    <div class="abs-fill" style="background:#FAF9F6;">
      ${dotGrid}
      <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;">
        ${hexRows
          .map((row, i) => {
            const x1 = row.side === "right" ? row.cx + hexR * 0.92 : row.cx - hexR * 0.92;
            const x2 = row.side === "right" ? row.cx + hexR + 62 : row.cx - hexR - 62;
            return `<line id="ke-elbow-${i}" x1="${r(x1)}" y1="${r(row.cy)}" x2="${r(x2)}" y2="${r(row.cy)}" stroke="#111316" stroke-width="3.5" stroke-dasharray="120" stroke-dashoffset="120"/>`;
          })
          .join("")}
      </svg>
      ${hexRows
        .map((row, i) => {
          const card = hexCards[i] || { title: input.values[i] || "Clarity", badge: `0${i + 1}`, subtitle: "" };
          const fill = i === 2 ? c.dark : c.accent;
          const cardLeft = row.side === "right" ? row.cx + hexR + 68 : W * 0.08;
          const cardWidth = row.side === "right" ? W * 0.92 - (row.cx + hexR + 68) : row.cx - hexR - 68 - W * 0.08;
          return `
          <div id="ke-hex-${i}" style="position:absolute;left:${Math.round(row.cx - hexR)}px;top:${Math.round(row.cy - hexR)}px;width:${hexR * 2}px;height:${hexR * 2}px;background:${fill};color:${pickInk(fill)};clip-path:polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:${Math.round(hexR * 0.42)}px;font-weight:800;">
            ${escHtml(card.badge || `0${i + 1}`)}
          </div>
          <div id="ke-hex-lbl-${i}" style="position:absolute;left:${Math.round(cardLeft)}px;top:${Math.round(row.cy - 44)}px;width:${Math.round(cardWidth)}px;padding:16px 20px;border-radius:16px;background:#FFFFFF;border:2px solid rgba(17,19,22,0.12);box-shadow:0 10px 26px rgba(0,0,0,0.06);">
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.036)}px;font-weight:800;color:#111316;line-height:1.15;">${escHtml(card.title)}</div>
            ${card.subtitle ? `<div style="font-size:${Math.round(unit * 0.022)}px;color:#6B7280;margin-top:4px;">${escHtml(card.subtitle)}</div>` : ""}
          </div>`;
        })
        .join("")}
    </div>
  `;
  const b4Js = hexRows
    .map(
      (_, i) => `
    tl.fromTo("#ke-hex-${i}", { scale: 0, rotation: -12 }, { scale: 1, rotation: 0, duration: ${r(dur(3) * 0.36)}, ease: "back.out(1.7)" }, ${r(cuts[3] + i * dur(3) * 0.16)});
    tl.fromTo("#ke-elbow-${i}", { strokeDashoffset: 120 }, { strokeDashoffset: 0, duration: ${r(dur(3) * 0.28)}, ease: "power2.out" }, ${r(cuts[3] + i * dur(3) * 0.16 + 0.08)});
    tl.fromTo("#ke-hex-lbl-${i}", { opacity: 0, x: ${i === 1 ? -18 : 18} }, { opacity: 1, x: 0, duration: ${r(dur(3) * 0.3)}, ease: "power3.out" }, ${r(cuts[3] + i * dur(3) * 0.16 + 0.12)});
  `
    )
    .join("\n");

  // Beat 5: FIXED Flying Alternating Pill Tag Cloud (Safely inside 84% width!)
  const b5Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;flex-direction:column;gap:${Math.round(unit * 0.034)}px;">
      ${dotGrid}
      <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:700;letter-spacing:0.2em;color:${c.accent};">BRAND DNA</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:${Math.round(unit * 0.026)}px;max-width:82%;">
        ${pills
          .map((txt, idx) => {
            const filled = idx % 2 === 0;
            return `<div class="ke-pill" id="ke-pill-${idx}" style="padding:${Math.round(unit * 0.022)}px ${Math.round(unit * 0.044)}px;border-radius:999px;font-family:var(--font-head);font-size:${Math.round(unit * 0.04)}px;font-weight:800;${filled ? `background:${c.accent};color:${pickInk(c.accent)};` : `background:#FFFFFF;color:#111316;border:3px solid #111316;`}">${escHtml(txt)}</div>`;
          })
          .join("")}
      </div>
    </div>
  `;
  const b5Js = pills
    .map(
      (_, idx) =>
        `tl.fromTo("#ke-pill-${idx}", { x: ${(idx % 2 === 0 ? -1 : 1) * Math.round(W * 0.45)}, rotation: ${idx % 2 === 0 ? -8 : 8}, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: ${r(dur(4) * 0.4)}, ease: "back.out(1.45)" }, ${r(cuts[4] + idx * dur(4) * 0.08)});`
    )
    .join("\n");

  // Beat 6: FIXED Dark Contrast Band + Hand-Drawn Accent Oval Highlight (Fits 82% safe zone!)
  const lead = input.statementLines[0] || "Clarity isn't optional.";
  const punch = input.statementLines[2] || "It's Identity.";
  const b6Html = `
    <div class="abs-fill center-flex" style="background:${c.dark};flex-direction:column;gap:${Math.round(unit * 0.03)}px;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, ${withAlpha(c.accent, 0.22)}, transparent 65%);"></div>
      <div id="ke-b6-lead" style="font-size:${Math.round(unit * 0.048)}px;font-weight:500;color:rgba(255,255,255,0.65);">${escHtml(lead)}</div>
      <div style="position:relative;max-width:80%;padding:${Math.round(unit * 0.036)}px ${Math.round(unit * 0.08)}px;">
        <div id="ke-b6-punch" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.076)}px;font-weight:900;color:#FFFFFF;text-align:center;line-height:1.1;">${escHtml(punch)}</div>
        <svg viewBox="0 0 500 180" preserveAspectRatio="none" style="position:absolute;inset:-8px -12px;width:calc(100% + 24px);height:calc(100% + 16px);overflow:visible;">
          <ellipse id="ke-oval" cx="250" cy="90" rx="236" ry="74" transform="rotate(-2 250 90)" fill="none" stroke="${c.accent}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1060" stroke-dashoffset="1060"/>
        </svg>
      </div>
    </div>
  `;
  const b6Js = `
    tl.fromTo(["#ke-b6-lead", "#ke-b6-punch"], { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.1, duration: ${r(dur(5) * 0.35)}, ease: "expo.out" }, ${r(cuts[5])});
    tl.fromTo("#ke-oval", { strokeDashoffset: 1060 }, { strokeDashoffset: 0, duration: ${r(dur(5) * 0.62)}, ease: "expo.inOut" }, ${r(cuts[5] + dur(5) * 0.18)});
  `;

  // Beat 7: Elastic Masked Sheen Logo & Domain Pop Outro
  const b7Logo = renderMaskedSheenLogo({
    id: "ke-outro-logo",
    logo: logoLight,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.62),
    heightPx: Math.round(unit * 0.3),
    fillColor: c.accent,
    inkColor: "#111316",
    fontSizePx: Math.round(unit * 0.1),
  });
  const b7Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;flex-direction:column;gap:${Math.round(unit * 0.036)}px;">
      ${dotGrid}
      ${b7Logo.html}
      <div id="ke-outro-domain" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.03)}px;font-weight:700;padding:10px 22px;border-radius:999px;background:${c.dark};color:#FFFFFF;">${escHtml(domain)}</div>
    </div>
  `;
  const b7Js = `
    ${b7Logo.js(cuts[6], dur(6) * 0.78)}
    tl.fromTo("#ke-outro-domain", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(dur(6) * 0.45)}, ease: "power3.out" }, ${r(cuts[6] + dur(6) * 0.28)});
  `;

  return {
    bg: "#FFFFFF",
    extraCss: "",
    beats: [
      { id: "ke1", start: cuts[0], duration: dur(0), html: b1Html, js: b1Js },
      { id: "ke2", start: cuts[1], duration: dur(1), html: b2Html, js: b2Js },
      { id: "ke3", start: cuts[2], duration: dur(2), html: b3Html, js: b3Js },
      { id: "ke4", start: cuts[3], duration: dur(3), html: b4Html, js: b4Js },
      { id: "ke5", start: cuts[4], duration: dur(4), html: b5Html, js: b5Js },
      { id: "ke6", start: cuts[5], duration: dur(5), html: b6Html, js: b6Js },
      { id: "ke7", start: cuts[6], duration: dur(6), html: b7Html, js: b7Js },
    ],
  };
}

// ============================================================================
// PRESET 4: LIQUID LOOKBOOK V2 (Vessi — True Gooey Dance + Non-Clashing Stamp)
// ============================================================================

function buildLiquidLookbook(
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const cuts = [0, 0.16, 0.33, 0.48, 0.62, 0.78, 0.9, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];
  const logoOnAccent = resolveLogoForSurface(input, c.accent, false);
  const logoOnDark = resolveLogoForSurface(input, c.dark);
  const values = input.values.length ? input.values : ["CRAFT", "BOLD", "MODERN", "WILD"];

  // Filter swatches so NO masonry card matches canvas background c.light!
  const contrastSwatches = c.swatches.filter((sw) => colorDistance(sw.hex, c.light) > 55);
  const safeSwatches =
    contrastSwatches.length > 0
      ? contrastSwatches
      : [
          { ...c.swatches[0], hex: c.dark, name: "Primary" },
          { ...c.swatches[0], hex: c.accent, name: "Accent" },
        ];

  const extraSvgDefs = `
    <svg width="0" height="0" style="position:absolute;">
      <defs>
        <filter id="hf-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="22" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -10" result="goo" />
          <feBlend in="SourceGraphic" in2="goo" />
        </filter>
      </defs>
    </svg>
  `;

  // Beat 1: True SVG Gooey Metaballs Stretching & Bridging -> Explode -> Slit-Scan Logo
  const blobR = Math.round(unit * 0.25);
  const b1SlitLogo = renderSlitScanLogo({
    id: "ll-b1-logo",
    logo: logoOnAccent,
    fallbackText: shortName,
    widthPx: Math.round(unit * 0.62),
    heightPx: Math.round(unit * 0.34),
    inkColor: pickInk(c.accent),
    fontSizePx: Math.round(unit * 0.13),
    spreadPx: Math.round(W * 0.22),
  });
  const b1Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;filter:url(#hf-goo);">
        <div id="ll-blob-c" style="position:absolute;width:${Math.round(blobR * 0.92)}px;height:${Math.round(blobR * 0.92)}px;border-radius:50%;background:${c.accent};"></div>
        <div id="ll-blob-0" style="position:absolute;width:${blobR}px;height:${blobR}px;border-radius:50%;background:${c.accent};"></div>
        <div id="ll-blob-1" style="position:absolute;width:${Math.round(blobR * 0.85)}px;height:${Math.round(blobR * 0.85)}px;border-radius:50%;background:${c.accent};"></div>
        <div id="ll-blob-2" style="position:absolute;width:${Math.round(blobR * 0.8)}px;height:${Math.round(blobR * 0.8)}px;border-radius:50%;background:${c.accent};"></div>
      </div>
      <div style="position:relative;z-index:2;">
        ${b1SlitLogo.html}
      </div>
    </div>
  `;
  const spread = Math.round(unit * 0.25);
  const b1Js = `
    tl.fromTo("#ll-blob-0", { x: ${spread}, y: -${Math.round(spread * 0.3)} }, { x: ${Math.round(spread * 0.55)}, y: ${Math.round(spread * 0.2)}, duration: ${r(dur(0) * 0.48)}, ease: "power2.inOut" }, ${r(cuts[0])});
    tl.fromTo("#ll-blob-1", { x: -${spread}, y: ${Math.round(spread * 0.35)} }, { x: -${Math.round(spread * 0.55)}, y: -${Math.round(spread * 0.2)}, duration: ${r(dur(0) * 0.48)}, ease: "power2.inOut" }, ${r(cuts[0])});
    tl.fromTo("#ll-blob-2", { x: 0, y: -${Math.round(spread * 0.95)} }, { x: 0, y: -${Math.round(spread * 0.5)}, duration: ${r(dur(0) * 0.48)}, ease: "power2.inOut" }, ${r(cuts[0])});
    tl.to(["#ll-blob-0", "#ll-blob-1", "#ll-blob-2", "#ll-blob-c"], { x: 0, y: 0, scale: 9.5, duration: ${r(dur(0) * 0.38)}, ease: "expo.inOut" }, ${r(cuts[0] + dur(0) * 0.48)});
    ${b1SlitLogo.js(cuts[0] + dur(0) * 0.62, dur(0) * 0.36)}
  `;

  // Beat 2: FIXED Weight Ladder + Clean Solid Dumbbell Stamp (Ladder dims & blurs behind stamp!)
  const weights = [
    { label: "Thin", w: 200 },
    { label: "Light", w: 300 },
    { label: "Regular", w: 400 },
    { label: "Medium", w: 500 },
    { label: "Semibold", w: 600 },
    { label: "Bold", w: 700 },
    { label: "Black", w: 900 },
  ];
  const b2Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div id="ll-ladder-wrap" style="width:82%;display:flex;flex-direction:column;gap:${Math.round(unit * 0.008)}px;">
        ${weights
          .map(
            (wt, i) => `
          <div class="ll-wt-row" id="ll-wt-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.088)}px;font-weight:${wt.w};line-height:1.08;color:${c.dark};display:flex;align-items:center;gap:14px;">
            <span id="ll-arrow-${i}" style="color:${c.accent};opacity:0;">→</span>
            <span>${wt.label}</span>
          </div>`
          )
          .join("")}
      </div>
      <div id="ll-stamp" style="position:absolute;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 24px 44px rgba(0,0,0,0.24));">
        <div style="width:${Math.round(unit * 0.34)}px;height:${Math.round(unit * 0.34)}px;border-radius:50%;background:${c.dark};border:6px solid ${c.accent};margin-right:-${Math.round(unit * 0.06)}px;"></div>
        <div style="width:${Math.round(unit * 0.34)}px;height:${Math.round(unit * 0.34)}px;border-radius:50%;background:${c.dark};border:6px solid ${c.accent};margin-left:-${Math.round(unit * 0.06)}px;"></div>
        <div style="position:absolute;font-family:var(--font-head);font-size:${Math.round(unit * 0.072)}px;font-weight:900;color:#FFFFFF;letter-spacing:-0.02em;">${escHtml(shortName)}®</div>
      </div>
    </div>
  `;
  const wStep = (dur(1) * 0.56) / weights.length;
  const b2Js = `
    ${weights
      .map(
        (_, i) => `
      tl.fromTo("#ll-wt-${i}", { color: "${c.dark}", x: 0 }, { color: "${c.accent}", x: 18, duration: ${r(wStep * 0.5)} }, ${r(cuts[1] + i * wStep)});
      tl.fromTo("#ll-arrow-${i}", { opacity: 0 }, { opacity: 1, duration: ${r(wStep * 0.4)} }, ${r(cuts[1] + i * wStep)});
      ${
        i < weights.length - 1
          ? `tl.to("#ll-wt-${i}", { color: "${c.dark}", x: 0, duration: ${r(wStep * 0.4)} }, ${r(cuts[1] + (i + 1) * wStep)});
             tl.to("#ll-arrow-${i}", { opacity: 0, duration: ${r(wStep * 0.3)} }, ${r(cuts[1] + (i + 1) * wStep)});`
          : ""
      }
    `
      )
      .join("\n")}
    tl.to("#ll-ladder-wrap", { opacity: 0.14, filter: "blur(7px)", scale: 0.96, duration: ${r(dur(1) * 0.22)}, ease: "power2.out" }, ${r(cuts[1] + dur(1) * 0.54)});
    tl.fromTo("#ll-stamp", { scale: 0.2, rotation: -12, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: ${r(dur(1) * 0.36)}, ease: "back.out(1.65)" }, ${r(cuts[1] + dur(1) * 0.56)});
  `;

  // Beat 3: Connected Dumbbell Pill Badges
  const pairs = [
    { left: "2026", right: values[0] || "NEW", bg: c.accent },
    { left: values[1] || "CRAFT", right: values[2] || "BOLD", bg: c.dark },
    { left: shortName, right: values[3] || "IDENTITY", bg: c.secondary },
  ];
  const b3Html = `
    <div class="abs-fill center-flex" style="background:${c.light};flex-direction:column;gap:${Math.round(unit * 0.05)}px;">
      ${pairs
        .map(
          (p, i) => `
        <div id="ll-pair-${i}" style="display:flex;align-items:center;justify-content:center;position:relative;filter:drop-shadow(0 14px 28px rgba(0,0,0,0.12));">
          <div style="width:${Math.round(unit * 0.35)}px;height:${Math.round(unit * 0.14)}px;border-radius:999px;background:${p.bg};color:${pickInk(p.bg)};display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.044)}px;font-weight:800;">${escHtml(p.left)}</div>
          <div style="width:${Math.round(unit * 0.065)}px;height:${Math.round(unit * 0.072)}px;background:${p.bg};margin:0 -10px;"></div>
          <div style="width:${Math.round(unit * 0.35)}px;height:${Math.round(unit * 0.14)}px;border-radius:999px;background:${p.bg};color:${pickInk(p.bg)};display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.044)}px;font-weight:800;">${escHtml(p.right)}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
  const b3Js = pairs
    .map(
      (_, i) =>
        `tl.fromTo("#ll-pair-${i}", { scale: 0.45, opacity: 0, y: 24 }, { scale: 1, opacity: 1, y: 0, duration: ${r(dur(2) * 0.45)}, ease: "back.out(1.65)" }, ${r(cuts[2] + i * dur(2) * 0.16)});`
    )
    .join("\n");

  // Beat 4: Horizontal Filmstrip Glide Zoom-Out
  const filmW = Math.round(W * 0.52);
  const filmH = Math.round(filmW * 1.14);
  const b4Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div id="ll-filmstrip" style="display:flex;align-items:center;gap:${Math.round(unit * 0.036)}px;padding-left:${Math.round(W * 0.5)}px;">
        ${Array.from({ length: 4 })
          .map((_, i) => {
            const hasMockup = input.mockupRelPaths.length > 0 && i % 2 === 0;
            const sw = safeSwatches[i % safeSwatches.length];
            return `
            <div style="width:${filmW}px;height:${filmH}px;border-radius:26px;overflow:hidden;flex-shrink:0;position:relative;background:${sw.hex};display:flex;align-items:center;justify-content:center;box-shadow:0 20px 44px rgba(0,0,0,0.16);">
              ${
                hasMockup
                  ? `<img src="${input.mockupRelPaths[i % input.mockupRelPaths.length]}" style="width:100%;height:100%;object-fit:cover;" alt="">`
                  : `<div style="font-family:var(--font-head);font-size:${Math.round(filmW * 0.14)}px;font-weight:900;color:${pickInk(sw.hex)};">${escHtml(values[i % values.length] || sw.name)}</div>`
              }
            </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
  const b4Js = `
    tl.fromTo("#ll-filmstrip", { x: ${Math.round(filmW * 0.8)}, scale: 1.38 }, { x: -${Math.round(filmW * 1.6)}, scale: 1, duration: ${r(dur(3))}, ease: "expo.inOut" }, ${r(cuts[3])});
  `;

  // Beat 5: FIXED Opposite-Direction Parallax Masonry Grid (No invisible cards + Logo tiles!)
  const cols = input.aspectRatio === "16:9" ? 4 : 3;
  const cellGap = Math.round(unit * 0.02);
  const cellW = Math.round((W - cellGap * (cols + 1)) / cols);
  const cellH = Math.round(cellW * 1.08);
  const b5Html = `
    <div class="abs-fill" style="background:${c.light};padding:${cellGap}px;display:flex;gap:${cellGap}px;">
      ${Array.from({ length: cols })
        .map((_, col) => {
          return `
          <div id="ll-col-${col}" style="width:${cellW}px;display:flex;flex-direction:column;gap:${cellGap}px;">
            ${Array.from({ length: 6 })
              .map((__, row) => {
                const idx = row * cols + col;
                const sw = safeSwatches[idx % safeSwatches.length];
                const kind = idx % 3;
                if (kind === 0 && input.mockupRelPaths.length > 0) {
                  return `
                    <div style="width:${cellW}px;height:${cellH}px;border-radius:18px;overflow:hidden;position:relative;flex-shrink:0;box-shadow:0 10px 24px rgba(0,0,0,0.1);">
                      <img src="${input.mockupRelPaths[idx % input.mockupRelPaths.length]}" style="width:100%;height:100%;object-fit:cover;" alt="">
                    </div>`;
                }
                if (kind === 1 && logoOnDark.src) {
                  return `
                    <div style="width:${cellW}px;height:${cellH}px;border-radius:18px;overflow:hidden;background:${c.dark};position:relative;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:18%;box-shadow:0 10px 24px rgba(0,0,0,0.1);">
                      <img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">
                    </div>`;
                }
                return `
                  <div style="width:${cellW}px;height:${cellH}px;border-radius:18px;overflow:hidden;background:${sw.hex};position:relative;flex-shrink:0;display:flex;flex-direction:column;justify-content:space-between;padding:18px;box-shadow:0 10px 24px rgba(0,0,0,0.1);">
                    <span style="font-family:var(--font-mono);font-size:${Math.round(cellW * 0.065)}px;color:${pickInk(sw.hex)};opacity:0.62;">${escHtml(sw.hex.toUpperCase())}</span>
                    <div style="font-family:var(--font-head);font-size:${Math.round(cellW * 0.14)}px;font-weight:900;color:${pickInk(sw.hex)};">${escHtml(values[idx % values.length] || sw.name)}</div>
                  </div>`;
              })
              .join("")}
          </div>`;
        })
        .join("")}
    </div>
  `;
  const b5Js = Array.from({ length: cols })
    .map((_, col) => {
      const dir = col % 2 === 0 ? -1 : 1;
      const startY = dir > 0 ? -cellH * 1.8 : 0;
      const endY = dir > 0 ? 0 : -cellH * 1.8;
      return `tl.fromTo("#ll-col-${col}", { y: ${Math.round(startY)} }, { y: ${Math.round(endY)}, duration: ${r(dur(4))}, ease: "none" }, ${r(cuts[4])});`;
    })
    .join("\n");

  // Beat 6: Crisp Geometric SVG Icon Flash Cuts
  const iconSvgs = [
    `<polygon points="50,6 63,37 96,50 63,63 50,94 37,63 4,50 37,37" fill="#FFFFFF"/>`,
    `<rect x="18" y="18" width="64" height="64" rx="14" transform="rotate(45 50 50)" fill="none" stroke="#FFFFFF" stroke-width="10"/>`,
    `<circle cx="50" cy="50" r="36" fill="none" stroke="#FFFFFF" stroke-width="10"/><circle cx="50" cy="50" r="12" fill="#FFFFFF"/>`,
    `<polygon points="50,12 90,84 10,84" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>`,
  ];
  const fStep = dur(5) / iconSvgs.length;
  const b6Html = `
    <div class="abs-fill">
      ${iconSvgs
        .map((svgBody, i) => {
          const hasImg = input.mockupRelPaths.length > 0;
          const sw = safeSwatches[i % safeSwatches.length];
          return `
          <div id="ll-flash-${i}" style="position:absolute;inset:0;background:${sw.hex};display:flex;align-items:center;justify-content:center;">
            ${hasImg ? `<img src="${input.mockupRelPaths[i % input.mockupRelPaths.length]}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.12);" alt=""><div style="position:absolute;inset:0;background:rgba(0,0,0,0.48);"></div>` : ""}
            <svg id="ll-sym-${i}" viewBox="0 0 100 100" style="position:relative;z-index:2;width:${Math.round(unit * 0.24)}px;height:${Math.round(unit * 0.24)}px;">${svgBody}</svg>
          </div>`;
        })
        .join("")}
    </div>
  `;
  const b6Js = iconSvgs
    .map(
      (_, i) => `
    tl.fromTo("#ll-flash-${i}", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, ${r(cuts[5] + i * fStep)});
    tl.fromTo("#ll-sym-${i}", { scale: 0.5, rotation: -20 }, { scale: 1.12, rotation: 0, duration: ${r(fStep * 0.85)}, ease: "back.out(1.7)" }, ${r(cuts[5] + i * fStep)});
  `
    )
    .join("\n");

  // Beat 7: Full-Bleed Accent Outro with Masked Sheen Logo + Rotating Seal
  const b7Logo = renderMaskedSheenLogo({
    id: "ll-outro-logo",
    logo: logoOnAccent,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.68),
    heightPx: Math.round(unit * 0.34),
    fillColor: pickInk(c.accent),
    inkColor: pickInk(c.accent),
    fontSizePx: Math.round(unit * 0.14),
  });
  const b7Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};flex-direction:column;gap:${Math.round(unit * 0.03)}px;">
      <div style="position:absolute;top:${Math.round(unit * 0.05)}px;right:${Math.round(unit * 0.05)}px;opacity:0.7;">
        ${renderRotatingSealSvg("ll-seal", shortName, Math.round(unit * 0.15), pickInk(c.accent))}
      </div>
      ${b7Logo.html}
      <div id="ll-outro-tag" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.026)}px;font-weight:700;letter-spacing:0.16em;color:${pickInk(c.accent)};opacity:0.8;">
        ${escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const b7Js = `
    ${b7Logo.js(cuts[6], dur(6) * 0.8)}
    tl.fromTo("#ll-outro-tag", { y: 12, opacity: 0 }, { y: 0, opacity: 0.82, duration: ${r(dur(6) * 0.45)}, ease: "power3.out" }, ${r(cuts[6] + dur(6) * 0.3)});
    tl.fromTo("#ll-seal-svg", { rotation: 0 }, { rotation: 90, duration: ${r(dur(6))}, ease: "none" }, ${r(cuts[6])});
  `;

  return {
    bg: c.light,
    extraCss: "",
    extraSvgDefs,
    beats: [
      { id: "ll1", start: cuts[0], duration: dur(0), html: b1Html, js: b1Js },
      { id: "ll2", start: cuts[1], duration: dur(1), html: b2Html, js: b2Js },
      { id: "ll3", start: cuts[2], duration: dur(2), html: b3Html, js: b3Js },
      { id: "ll4", start: cuts[3], duration: dur(3), html: b4Html, js: b4Js },
      { id: "ll5", start: cuts[4], duration: dur(4), html: b5Html, js: b5Js },
      { id: "ll6", start: cuts[5], duration: dur(5), html: b6Html, js: b6Js },
      { id: "ll7", start: cuts[6], duration: dur(6), html: b7Html, js: b7Js },
    ],
  };
}

// ============================================================================
// PRESET 5: DARK SPOTLIGHT V2 (Framer Dark Luxury — Crisp White Logo + Volumetric Glow)
// ============================================================================

function buildDarkSpotlight(
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const cuts = [0, 0.18, 0.34, 0.52, 0.64, 0.84, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];
  const logoWhite = resolveLogoForSurface(input, "#06070A");
  const menuItems = [
    input.values[0] || "LAUNCH",
    input.values[1] || "CRAFT",
    input.values[2] || "IDENTITY",
    input.values[3] || "SYSTEM",
  ];

  const ambientGlow = `
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%, ${withAlpha(c.accent, 0.28)}, ${withAlpha(c.dark, 0.14)} 52%, transparent 78%);pointer-events:none;"></div>
  `;

  // Beat 1: Soft Volumetric Light Beams + 3D Rim-Lit Emblem with Crisp WHITE Logo + Sheen!
  const emblemSize = Math.round(unit * 0.46);
  const b1Logo = renderMaskedSheenLogo({
    id: "ds-emblem-logo",
    logo: logoWhite,
    fallbackText: input.brandName,
    widthPx: Math.round(emblemSize * 0.72),
    heightPx: Math.round(emblemSize * 0.52),
    fillColor: c.accent,
    inkColor: "#FFFFFF",
    fontSizePx: Math.round(unit * 0.08),
  });
  const b1Html = `
    <div class="abs-fill center-flex" style="background:#06070A;perspective:1100px;">
      ${ambientGlow}
      <div id="ds-beam-l" style="position:absolute;width:${Math.round(unit * 0.3)}px;height:${H * 2.2}px;background:linear-gradient(90deg, transparent, ${withAlpha(c.accent, 0.42)}, transparent);filter:blur(26px);transform:rotate(-24deg);"></div>
      <div id="ds-beam-r" style="position:absolute;width:${Math.round(unit * 0.3)}px;height:${H * 2.2}px;background:linear-gradient(90deg, transparent, ${withAlpha(c.accent, 0.42)}, transparent);filter:blur(26px);transform:rotate(24deg);"></div>
      <div id="ds-emblem" style="width:${emblemSize}px;height:${emblemSize}px;border-radius:${Math.round(emblemSize * 0.24)}px;background:rgba(255,255,255,0.06);border:2.5px solid ${withAlpha(c.accent, 0.85)};box-shadow:0 0 70px ${withAlpha(c.accent, 0.45)}, inset 0 1px 0 rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(14px);">
        ${b1Logo.html}
      </div>
    </div>
  `;
  const b1Js = `
    tl.fromTo("#ds-beam-l", { x: -${Math.round(W * 0.6)} }, { x: ${Math.round(W * 0.6)}, duration: ${r(dur(0))}, ease: "expo.inOut" }, ${r(cuts[0])});
    tl.fromTo("#ds-beam-r", { x: ${Math.round(W * 0.6)} }, { x: -${Math.round(W * 0.6)}, duration: ${r(dur(0))}, ease: "expo.inOut" }, ${r(cuts[0])});
    tl.fromTo("#ds-emblem", { scale: 0.42, rotateY: -40, opacity: 0 }, { scale: 1, rotateY: 14, opacity: 1, duration: ${r(dur(0) * 0.82)}, ease: "back.out(1.4)" }, ${r(cuts[0] + dur(0) * 0.06)});
    ${b1Logo.js(cuts[0] + dur(0) * 0.22, dur(0) * 0.68)}
  `;

  // Beat 2: Concentric Holo-Glow Ripples + Crisp White Logo
  const b2Html = `
    <div class="abs-fill center-flex" style="background:#06070A;">
      ${ambientGlow}
      ${[0, 1, 2]
        .map(
          (i) =>
            `<div id="ds-rip-${i}" style="position:absolute;width:${Math.round(unit * 0.36)}px;height:${Math.round(unit * 0.36)}px;border-radius:50%;border:2.5px solid ${c.accent};"></div>`
        )
        .join("")}
      <div id="ds-b2-logo" style="position:relative;z-index:2;">
        ${logoWhite.src ? `<img src="${logoWhite.src}" style="width:${Math.round(unit * 0.54)}px;height:${Math.round(unit * 0.3)}px;object-fit:contain;${logoWhite.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.1)}px;font-weight:900;color:#fff;">${escHtml(input.brandName)}</div>`}
      </div>
    </div>
  `;
  const b2Js = `
    ${[0, 1, 2]
      .map(
        (i) =>
          `tl.fromTo("#ds-rip-${i}", { scale: 0.65, opacity: 0.85 }, { scale: 3.1, opacity: 0, duration: ${r(dur(1) * 0.78)}, ease: "power2.out" }, ${r(cuts[1] + i * dur(1) * 0.2)});`
      )
      .join("\n")}
    tl.fromTo("#ds-b2-logo", { scale: 0.92 }, { scale: 1.05, duration: ${r(dur(1))}, ease: "power1.inOut" }, ${r(cuts[1])});
  `;

  // Beat 3: FIXED Pixel-Perfect Dark Glass Command Menu!
  const menuW = Math.round(unit * 0.66);
  const rowH = Math.round(unit * 0.116);
  const padMenu = 16;
  const b3Html = `
    <div class="abs-fill center-flex" style="background:#06070A;">
      ${ambientGlow}
      <div style="width:${menuW}px;padding:${padMenu}px;border-radius:26px;background:rgba(255,255,255,0.06);border:1.5px solid rgba(255,255,255,0.18);backdrop-filter:blur(24px);position:relative;box-shadow:0 36px 80px rgba(0,0,0,0.65);">
        <!-- Exact rowH-aligned accent highlight pill -->
        <div id="ds-pill" style="position:absolute;left:${padMenu}px;right:${padMenu}px;top:${padMenu}px;height:${rowH}px;border-radius:16px;background:${c.accent};box-shadow:0 10px 28px ${withAlpha(c.accent, 0.45)};"></div>
        ${menuItems
          .map(
            (item, i) => `
          <div style="position:relative;z-index:2;height:${rowH}px;padding:0 26px;display:flex;align-items:center;justify-content:space-between;font-family:var(--font-mono);font-size:${Math.round(rowH * 0.34)}px;font-weight:700;color:${i === menuItems.length - 1 ? pickInk(c.accent) : "rgba(255,255,255,0.88)"};">
            <span>${escHtml(item.toUpperCase())}</span>
            <span style="opacity:0.45;font-size:${Math.round(rowH * 0.24)}px;">0${i + 1}</span>
          </div>`
          )
          .join("")}
        <svg id="ds-cursor" viewBox="0 0 32 32" style="position:absolute;right:34px;top:${Math.round(padMenu + rowH * 0.35)}px;width:${Math.round(unit * 0.048)}px;height:${Math.round(unit * 0.048)}px;z-index:5;">
          <polygon points="2,2 28,12 16,17 11,29" fill="#FFFFFF" stroke="#111316" stroke-width="2"/>
        </svg>
      </div>
    </div>
  `;
  const travelY = rowH * (menuItems.length - 1);
  const b3Js = `
    tl.fromTo("#ds-pill", { y: 0 }, { y: ${travelY}, duration: ${r(dur(2) * 0.85)}, ease: "expo.inOut" }, ${r(cuts[2] + 0.06)});
    tl.fromTo("#ds-cursor", { y: 0 }, { y: ${travelY}, duration: ${r(dur(2) * 0.85)}, ease: "expo.inOut" }, ${r(cuts[2] + 0.06)});
  `;

  // Beat 4: High-Contrast Strobe Flash Cuts
  const strobes = [
    { bg: c.accent, txt: input.brandName.toUpperCase() },
    { bg: "#06070A", txt: (input.values[0] || "CRAFT").toUpperCase() },
    { bg: "#FFFFFF", txt: (input.values[1] || "BOLD").toUpperCase() },
    { bg: c.accent, txt: (input.statementLines[0] || input.brandName).toUpperCase() },
  ];
  const sStep = dur(3) / strobes.length;
  const b4Html = `
    <div class="abs-fill">
      ${strobes
        .map(
          (st, i) => `
        <div id="ds-st-${i}" style="position:absolute;inset:0;background:${st.bg};display:flex;align-items:center;justify-content:center;">
          <div id="ds-st-txt-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.12)}px;font-weight:900;color:${pickInk(st.bg)};letter-spacing:-0.03em;text-align:center;padding:0 6%;">${escHtml(st.txt)}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
  const b4Js = strobes
    .map(
      (_, i) => `
    tl.fromTo("#ds-st-${i}", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, ${r(cuts[3] + i * sStep)});
    tl.fromTo("#ds-st-txt-${i}", { scale: 1.24 }, { scale: 1, duration: ${r(sStep * 0.85)}, ease: "expo.out" }, ${r(cuts[3] + i * sStep)});
  `
    )
    .join("\n");

  // Beat 5: UPGRADED 3D Floating Glass Mockup Card + Sleek Integrated HUD Bar + Glare!
  const cardW = Math.round(W * 0.82);
  const cardH = Math.round(H * 0.54);
  const b5Html = `
    <div class="abs-fill center-flex" style="background:#06070A;perspective:1200px;">
      ${ambientGlow}
      <div id="ds-glass-card" style="width:${cardW}px;height:${cardH}px;border-radius:28px;background:#12141A;border:2px solid ${withAlpha(c.accent, 0.72)};box-shadow:0 36px 90px ${withAlpha(c.accent, 0.32)};position:relative;overflow:hidden;">
        ${
          input.mockupRelPaths[0]
            ? `<img id="ds-mock-img" src="${input.mockupRelPaths[0]}" style="width:100%;height:100%;object-fit:cover;" alt="">`
            : `<div style="width:100%;height:100%;background:radial-gradient(circle at 30% 20%, ${c.accent}, ${c.dark});display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.08)}px;font-weight:900;color:#fff;">${escHtml(input.brandName)}</div>`
        }
        <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(6,7,10,0.88) 0%, rgba(6,7,10,0.1) 45%, transparent 100%);"></div>
        <!-- Sleek integrated bottom glass HUD bar -->
        <div id="ds-hud-bar" style="position:absolute;left:20px;right:20px;bottom:20px;padding:16px 22px;border-radius:18px;background:rgba(12,14,18,0.78);border:1px solid rgba(255,255,255,0.18);backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:space-between;gap:14px;">
          <div>
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.032)}px;font-weight:800;color:#FFFFFF;">${escHtml(input.cards[0]?.title || input.brandName)}</div>
            <div style="font-size:${Math.round(unit * 0.02)}px;color:rgba(255,255,255,0.65);margin-top:2px;">${escHtml(input.cards[0]?.subtitle || input.tagline)}</div>
          </div>
          <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:800;padding:8px 14px;border-radius:999px;background:${c.accent};color:${pickInk(c.accent)};white-space:nowrap;">
            ${escHtml(input.cards[0]?.badge || "LIVE")}
          </span>
        </div>
        <!-- Glass glare sweep -->
        <div id="ds-glare" style="position:absolute;top:-20%;bottom:-20%;left:-60%;width:45%;background:linear-gradient(110deg, transparent, rgba(255,255,255,0.22), transparent);pointer-events:none;"></div>
      </div>
    </div>
  `;
  const b5Js = `
    tl.fromTo("#ds-glass-card", { y: 70, rotateX: 10, rotateY: -8, opacity: 0 }, { y: 0, rotateX: 3, rotateY: 5, opacity: 1, duration: ${r(dur(4) * 0.8)}, ease: "expo.out" }, ${r(cuts[4])});
    tl.fromTo("#ds-mock-img", { scale: 1.04 }, { scale: 1.12, duration: ${r(dur(4))}, ease: "none" }, ${r(cuts[4])});
    tl.fromTo("#ds-hud-bar", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(dur(4) * 0.42)}, ease: "expo.out" }, ${r(cuts[4] + dur(4) * 0.22)});
    tl.fromTo("#ds-glare", { xPercent: 0 }, { xPercent: 420, duration: ${r(dur(4) * 0.8)}, ease: "power2.inOut" }, ${r(cuts[4] + dur(4) * 0.16)});
  `;

  // Beat 6: FIXED Volumetric Blurred Spotlight + Crisp WHITE Logo with Sheen Sweep!
  const b6Logo = renderMaskedSheenLogo({
    id: "ds-final-logo",
    logo: logoWhite,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.64),
    heightPx: Math.round(unit * 0.3),
    fillColor: c.accent,
    inkColor: "#FFFFFF",
    fontSizePx: Math.round(unit * 0.11),
  });
  const b6Html = `
    <div class="abs-fill center-flex" style="background:#06070A;flex-direction:column;gap:${Math.round(unit * 0.036)}px;">
      <!-- Soft blurred volumetric cone (no hard edges!) -->
      <div id="ds-cone" style="position:absolute;top:-10%;left:50%;margin-left:-${Math.round(W * 0.45)}px;width:${Math.round(W * 0.9)}px;height:${Math.round(H * 0.95)}px;background:radial-gradient(ellipse at 50% 0%, ${withAlpha(c.accent, 0.52)} 0%, ${withAlpha(c.accent, 0.16)} 46%, transparent 74%);filter:blur(32px);pointer-events:none;"></div>
      <div style="position:relative;z-index:2;">
        ${b6Logo.html}
      </div>
      <div id="ds-final-tag" style="position:relative;z-index:2;font-family:var(--font-mono);font-size:${Math.round(unit * 0.026)}px;letter-spacing:0.18em;text-transform:uppercase;color:rgba(255,255,255,0.78);text-align:center;padding:0 10%;">
        ${escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const b6Js = `
    tl.fromTo("#ds-cone", { opacity: 0, scaleY: 0.5, transformOrigin: "top center" }, { opacity: 1, scaleY: 1, duration: ${r(dur(5) * 0.65)}, ease: "expo.out" }, ${r(cuts[5])});
    ${b6Logo.js(cuts[5] + dur(5) * 0.08, dur(5) * 0.78)}
    tl.fromTo("#ds-final-tag", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(dur(5) * 0.48)}, ease: "power3.out" }, ${r(cuts[5] + dur(5) * 0.28)});
  `;

  return {
    bg: "#06070A",
    extraCss: "",
    beats: [
      { id: "ds1", start: cuts[0], duration: dur(0), html: b1Html, js: b1Js },
      { id: "ds2", start: cuts[1], duration: dur(1), html: b2Html, js: b2Js },
      { id: "ds3", start: cuts[2], duration: dur(2), html: b3Html, js: b3Js },
      { id: "ds4", start: cuts[3], duration: dur(3), html: b4Html, js: b4Js },
      { id: "ds5", start: cuts[4], duration: dur(4), html: b5Html, js: b5Js },
      { id: "ds6", start: cuts[5], duration: dur(5), html: b6Html, js: b6Js },
    ],
  };
}

// ============================================================================
// MASTER COMPOSITION HTML GENERATOR
// ============================================================================

const PRESET_SHOT_LABELS: Record<
  MotionPresetId,
  Array<{ label: string; labelTh: string }>
> = {
  "bento-swiss": [
    { label: "01 Logo, Mobile & Typography", labelTh: "01 โลโก้, มือถือ & ฟอนต์" },
    { label: "02 Values, Voice & Mockups", labelTh: "02 คีย์เวิร์ด, สโลแกน & Mockup" },
    { label: "03 Palette & Brand Manifesto", labelTh: "03 คู่สี & ข้อความปิดท้าย" },
  ],
  "vector-precision": [
    { label: "01 Typewriter Opener", labelTh: "01 พิมพ์ชื่อแบรนด์ทีละตัว" },
    { label: "02 450% Macro Pan", labelTh: "02 ซูมตัวอักษร 450%" },
    { label: "03 Bezier Wireframe", labelTh: "03 เส้นเวกเตอร์ & Bezier" },
    { label: "04 Stem Trim Bar", labelTh: "04 ปาดก้านตัวอักษร" },
    { label: "05 Blueprint Drag Box", labelTh: "05 เคอร์เซอร์ลากกรอบโลโก้" },
    { label: "06 Diagonal Light Slice", labelTh: "06 ลำแสงเฉียง 45° บนพื้นดำ" },
    { label: "07 3D Chrome Logo", labelTh: "07 โลโก้โครเมียม 3D" },
    { label: "08 Graph-Paper Type", labelTh: "08 กระดาษกราฟ Selection-Box" },
    { label: "09 Giant Wordmark", labelTh: "09 ตัวอักษรยักษ์ & Wireframe" },
    { label: "10 HEX Color Bars", labelTh: "10 แท่งคู่สี HEX" },
    { label: "11 Mockup Cursor Stamp", labelTh: "11 แปะโลโก้ลงบน Mockup" },
    { label: "12 Trademark Outro", labelTh: "12 ปิดท้ายโลโก้ & ™" },
  ],
  "kinetic-editorial": [
    { label: "01 Kinetic Word Slams", labelTh: "01 สแลมคำจังหวะเร็ว" },
    { label: "02 Clock Dial & Countdown", labelTh: "02 หน้าปัดนาฬิกา & นับถอยหลัง" },
    { label: "03 Audience Viewfinder", labelTh: "03 กรอบโฟกัสกลุ่มเป้าหมาย" },
    { label: "04 3-Pillar Hex Callouts", labelTh: "04 หกเหลี่ยม 3 จุดเด่น" },
    { label: "05 Flying DNA Pills", labelTh: "05 แท็กแคปซูล Brand DNA" },
    { label: "06 Hand-Drawn Oval", labelTh: "06 วงรีไฮไลต์ข้อความ" },
    { label: "07 Brand Lockup Outro", labelTh: "07 ปิดท้ายโลโก้ & เว็บไซต์" },
  ],
  "liquid-lookbook": [
    { label: "01 Liquid Metaballs", labelTh: "01 บล็อบของเหลวยืดรวมตัว" },
    { label: "02 Font Weight Ladder", labelTh: "02 ไล่น้ำหนักฟอนต์ & ตราหมุน" },
    { label: "03 Diagonal Gooey Pills", labelTh: "03 แคปซูลเยื้องทแยง Gooey" },
    { label: "04 Dual Photo Cards", labelTh: "04 การ์ดภาพคู่ & แคปซูล" },
    { label: "05 3×3 Masonry Lookbook", labelTh: "05 กริดภาพ 3×3 & โปสเตอร์" },
    { label: "06 Line-Art Icon Photos", labelTh: "06 ภาพเต็มจอ & วาดไอคอนขาว" },
    { label: "07 Line-Art Icon Parade", labelTh: "07 ขบวนไอคอนไลน์อาร์ต" },
    { label: "08 Brand Lockup Outro", labelTh: "08 ปิดท้ายโลโก้ & ตราหมุน" },
  ],
  "dark-spotlight": [
    { label: "01 Crossing Beams & Emblem", labelTh: "01 ลำแสงไขว้ & โลโก้ 3D" },
    { label: "02 Holo Neon Wireframe", labelTh: "02 กรอบนีออนโฮโลแกรม" },
    { label: "03 3D Chrome Logo", labelTh: "03 โลโก้โครเมียม 3D" },
    { label: "04 Dark Graph-Paper Type", labelTh: "04 กระดาษกราฟดาร์ก" },
    { label: "05 Glass Command Menu", labelTh: "05 เมนู Glass UI & เคอร์เซอร์" },
    { label: "06 Strobe Flash Cuts", labelTh: "06 แฟลชคัตจังหวะเร็ว" },
    { label: "07 3D Glass Mockup HUD", labelTh: "07 การ์ด Mockup 3D & HUD" },
    { label: "08 Circular Badge Flip", labelTh: "08 เหรียญ App Badge พลิก 3D" },
    { label: "09 Volumetric Spotlight", labelTh: "09 สปอตไลต์ปิดท้าย" },
  ],
};

function applyShotOverrideToBeat(
  beat: BeatSpec,
  idx: number,
  override: ShotOverride | undefined,
  input: HyperFramesCompositionInput,
  c: ResolvedColors,
  W: number,
  H: number
): BeatSpec {
  if (!override) return beat;
  const unit = Math.min(W, H);
  const effectiveAccent = override.accentColor || c.accent;
  const effectiveBg = override.bgColor || c.dark;

  // If user chose to replace/skip this shot, swap cleanly to a full-bleed Brand Visual or Logo Showcase (no black frame!)
  if (override.enabled === false) {
    const mockIdx =
      override.mockupIndex !== undefined
        ? override.mockupIndex
        : idx % Math.max(1, input.mockupRelPaths.length);
    const mockSrc = input.mockupRelPaths[mockIdx];
    const logo = resolveLogoForSurface(input, effectiveBg);
    const html = mockSrc
      ? `<div class="abs-fill center-flex" style="background:${effectiveBg};">
           <img id="ov-skip-img-${beat.id}" src="${mockSrc}" style="width:100%;height:100%;object-fit:cover;" alt="">
           <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(0,0,0,0.55), transparent 55%);"></div>
         </div>`
      : `<div class="abs-fill center-flex" style="background:${effectiveBg};">
           ${logo.src ? `<img id="ov-skip-img-${beat.id}" src="${logo.src}" style="max-width:60%;max-height:36%;object-fit:contain;${logo.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.1)}px;font-weight:900;color:${pickInk(effectiveBg)};">${escHtml(input.brandName)}</div>`}
         </div>`;
    const js = `tl.fromTo("#ov-skip-img-${beat.id}", { scale: 1.1 }, { scale: 1, duration: ${r(beat.duration)}, ease: "power2.out" }, ${r(beat.start)});`;
    return { ...beat, html, js };
  }

  let html = beat.html;
  let js = beat.js;

  // Swap background / accent color for this shot if overridden
  if (override.bgColor) {
    html = `<div class="abs-fill" style="background:${override.bgColor};">${html.replace(/background\s*:\s*#[0-9a-fA-F]{3,6}/, `background:${override.bgColor}`)}</div>`;
  }
  if (override.accentColor && override.accentColor.toLowerCase() !== c.accent.toLowerCase()) {
    html = html.split(c.accent).join(override.accentColor);
    js = js.split(c.accent).join(override.accentColor);
  }

  // Swap mockup photo in this shot if user picked a specific asset
  if (
    typeof override.mockupIndex === "number" &&
    input.mockupRelPaths[override.mockupIndex]
  ) {
    const chosenSrc = input.mockupRelPaths[override.mockupIndex];
    if (/<img[^>]+src="[^"]*mockup[^"]*"/.test(html)) {
      html = html.replace(
        /(<img[^>]+src=")[^"]*mockup[^"]*(")/,
        `$1${chosenSrc}$2`
      );
    } else {
      // Shot had no mockup image — layer a subtle framed mockup backdrop cleanly
      html = `
        <div class="abs-fill">
          <img src="${chosenSrc}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.28;" alt="">
          ${html}
        </div>
      `;
    }
  }

  // Optional custom Logo Animation style badge/override
  if (override.logoStyle && input.logoFullRelPath) {
    const logoSpec = resolveLogoForSurface(input, effectiveBg);
    if (override.logoStyle === "chrome") {
      const ch = renderIridescentChromeLogo({
        id: `ov-logo-${beat.id}`,
        logo: logoSpec,
        fallbackText: input.brandName,
        widthPx: Math.round(unit * 0.62),
        heightPx: Math.round(unit * 0.34),
        accentColor: effectiveAccent,
        fontSizePx: Math.round(unit * 0.12),
      });
      html = `<div class="abs-fill center-flex" style="background:${effectiveBg};perspective:1100px;">${ch.html}</div>`;
      js = ch.js(beat.start, beat.duration);
    } else if (override.logoStyle === "slit-scan") {
      const sl = renderSlitScanLogo({
        id: `ov-logo-${beat.id}`,
        logo: logoSpec,
        fallbackText: input.brandName,
        widthPx: Math.round(unit * 0.68),
        heightPx: Math.round(unit * 0.34),
        inkColor: pickInk(effectiveBg),
        fontSizePx: Math.round(unit * 0.12),
        spreadPx: Math.round(W * 0.36),
      });
      html = `<div class="abs-fill center-flex" style="background:${effectiveBg};">${sl.html}</div>`;
      js = sl.js(beat.start, beat.duration);
    }
  }

  // Custom headline / subtext overlay banner for this shot
  if (override.headline?.trim() || override.subtext?.trim()) {
    const ovHead = override.headline?.trim();
    const ovSub = override.subtext?.trim();
    html += `
      <div id="ov-txt-${beat.id}" style="position:absolute;left:7%;right:7%;bottom:7%;z-index:25;padding:18px 24px;border-radius:18px;background:rgba(12,14,18,0.82);border:1.5px solid ${withAlpha(effectiveAccent, 0.72)};backdrop-filter:blur(14px);color:#FFFFFF;box-shadow:0 20px 44px rgba(0,0,0,0.38);">
        ${ovHead ? `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.044)}px;font-weight:800;line-height:1.15;">${escHtml(ovHead)}</div>` : ""}
        ${ovSub ? `<div style="font-size:${Math.round(unit * 0.025)}px;color:rgba(255,255,255,0.75);margin-top:4px;">${escHtml(ovSub)}</div>` : ""}
      </div>
    `;
    js += `\ntl.fromTo("#ov-txt-${beat.id}", { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: ${r(Math.min(0.45, beat.duration * 0.45))}, ease: "expo.out" }, ${r(beat.start + 0.05)});`;
  }

  return { ...beat, html, js };
}

export function buildHyperFramesComposition(
  input: HyperFramesCompositionInput
): { html: string; shots: ShotMeta[] } {
  const { width: W, height: H } = ASPECT_DIMENSIONS[input.aspectRatio];
  const c = resolvePalette(input.palette);

  const v3Helpers: V3Helpers = {
    escHtml,
    isDark,
    pickInk,
    withAlpha,
    colorDistance,
    r,
    resolveLogoForSurface,
    renderMaskedSheenLogo,
    renderSlitScanLogo,
    renderIridescentChromeLogo,
    renderGraphPaperWordmark,
    renderRotatingSealSvg,
    renderCornerCrosshairs,
  };

  let parts: CompositionParts;
  switch (input.presetId) {
    case "vector-precision":
      parts = buildVectorBlueprintV3(input, c, W, H, v3Helpers);
      break;
    case "kinetic-editorial":
      parts = buildKineticEditorial(input, c, W, H);
      break;
    case "liquid-lookbook":
      parts = buildLiquidLookbookV3(input, c, W, H, v3Helpers);
      break;
    case "dark-spotlight":
      parts = buildDarkSpotlightV3(input, c, W, H, v3Helpers);
      break;
    case "bento-swiss":
    default:
      parts = buildBentoSwiss(input, c, W, H);
      break;
  }

  const labelSet = PRESET_SHOT_LABELS[input.presetId] ?? [];
  const customLabels: Record<number, { label: string; labelTh: string }> = {};

  // Step 1: Dynamically weave the user's real curated CI assets (Mockups, Brand Book, Graphics, Submarks) first
  // so 3-act presets expand cleanly and middle slots never collide with the Outro!
  const workingBeats = applyCiDirectorToBeats(
    [...parts.beats],
    customLabels,
    input,
    c,
    W,
    H,
    v3Helpers
  );

  // Step 2: Apply user's granular Advanced After Effects FX (always preserving the final Outro beat!)
  const fx = input.advancedFx;
  if (fx && workingBeats.length > 0) {
    const pacing = fx.pacing || "auto";
    const total = workingBeats.length;
    const maxMiddleIdx = Math.max(0, total - 2);

    if (fx.logoFx && fx.logoFx !== "auto") {
      const idx = 0;
      const target = workingBeats[idx];
      const built = buildAeLogoShot(fx.logoFx, target.start, target.duration, input, c, W, H, v3Helpers, pacing);
      workingBeats[idx] = built.beat;
      customLabels[idx] = { label: built.label, labelTh: built.labelTh };
    }
    if (fx.typoFx && fx.typoFx !== "auto" && total >= 3) {
      const idx = Math.min(1, maxMiddleIdx);
      const target = workingBeats[idx];
      const built = buildAeTypoShot(fx.typoFx, target.start, target.duration, input, c, W, H, v3Helpers, pacing);
      workingBeats[idx] = built.beat;
      customLabels[idx] = { label: built.label, labelTh: built.labelTh };
    }
    if (fx.paletteFx && fx.paletteFx !== "auto" && total >= 4) {
      const idx = Math.max(1, Math.min(maxMiddleIdx, Math.floor(total * 0.5)));
      const target = workingBeats[idx];
      const built = buildAePaletteShot(fx.paletteFx, target.start, target.duration, input, c, W, H, v3Helpers, pacing);
      workingBeats[idx] = built.beat;
      customLabels[idx] = { label: built.label, labelTh: built.labelTh };
    }
    if (fx.mockupFx && fx.mockupFx !== "auto" && total >= 4) {
      const idx = maxMiddleIdx;
      const target = workingBeats[idx];
      const built = buildAeMockupShot(fx.mockupFx, target.start, target.duration, input, c, W, H, v3Helpers, pacing);
      workingBeats[idx] = built.beat;
      customLabels[idx] = { label: built.label, labelTh: built.labelTh };
    }
  }

  const shots: ShotMeta[] = workingBeats.map((b, idx) => ({
    index: idx,
    id: b.id,
    label: customLabels[idx]?.label || labelSet[idx]?.label || `Shot ${String(idx + 1).padStart(2, "0")}`,
    labelTh: customLabels[idx]?.labelTh || labelSet[idx]?.labelTh || `ช็อต ${String(idx + 1).padStart(2, "0")}`,
    start: Number(b.start.toFixed(3)),
    duration: Number(b.duration.toFixed(3)),
  }));

  const finalBeats = workingBeats.map((b, idx) =>
    applyShotOverrideToBeat(b, idx, input.shotOverrides?.[idx], input, c, W, H)
  );

  const transitionJs = fx
    ? buildTransitionJsForBeats(finalBeats, fx.transitionFx, fx.pacing, W, v3Helpers)
    : "";
  const aeOverlays = buildAeOverlays(fx, finalBeats, input, c, W, H, v3Helpers);

  const fontFaceCss = (input.fontFaces ?? [])
    .map(
      (ff) => `@font-face {
        font-family: '${ff.family.replace(/'/g, "\\'")}';
        src: url('${ff.relPath}')${ff.format ? ` format('${ff.format}')` : ""};
        font-weight: ${ff.weight || "100 900"};
        font-style: normal;
        font-display: swap;
      }`
    )
    .join("\n");

  const bundledHyperFramesFonts = new Set([
    "Inter",
    "Montserrat",
    "Outfit",
    "Nunito",
    "Oswald",
    "League Gothic",
    "Archivo Black",
    "Space Mono",
    "IBM Plex Mono",
    "JetBrains Mono",
    "EB Garamond",
    "Playfair Display",
    "Source Code Pro",
    "Noto Sans JP",
    "Roboto",
    "Open Sans",
    "Lato",
    "Poppins",
  ]);
  const loadedFaceFamilies = new Set((input.fontFaces ?? []).map((f) => f.family));
  const rawHead = input.headingFont || "Outfit";
  const rawBody = input.bodyFont || rawHead;
  const headFamily =
    loadedFaceFamilies.has(rawHead) || bundledHyperFramesFonts.has(rawHead)
      ? rawHead
      : "Outfit";
  const bodyFamily =
    loadedFaceFamilies.has(rawBody) || bundledHyperFramesFonts.has(rawBody)
      ? rawBody
      : headFamily;

  const beatsHtml = finalBeats
    .map(
      (b) => `
      <section id="beat-${b.id}" class="clip" data-start="${r(b.start)}" data-duration="${r(b.duration)}" data-track-index="0" data-layout-allow-overflow>
        <div id="beat-${b.id}-inner" class="abs-fill">
          ${b.html}
        </div>
      </section>`
    )
    .join("\n");

  const audioHtml = input.audioRelPath
    ? `<audio id="bgm" src="${input.audioRelPath}" data-start="0" data-duration="${r(input.durationSec)}" data-volume="${r(input.audioVolume ?? 0.8)}" data-fade-out="0.6" data-track-index="10"></audio>`
    : "";

  const filmGrainHtml = aeOverlays.html;

  const previewBridgeCss = input.enablePreviewBridge
    ? `
      html, body {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #0E1013;
      }
      #root {
        transform-origin: center center;
        flex-shrink: 0;
      }
    `
    : "";

  const previewBridgeJs = input.enablePreviewBridge
    ? `
      const clips = Array.from(document.querySelectorAll("section.clip"));
      function fitStage() {
        const rootEl = document.getElementById("root");
        if (!rootEl) return;
        const scale = Math.min(window.innerWidth / ${W}, window.innerHeight / ${H});
        rootEl.style.transform = "scale(" + scale + ")";
      }
      function seekFrame(sec) {
        const clamped = Math.max(0, Math.min(${r(input.durationSec - 0.001)}, Number(sec) || 0));
        tl.seek(clamped, false);
        for (let i = 0; i < clips.length; i++) {
          const el = clips[i];
          const s = parseFloat(el.getAttribute("data-start") || "0");
          const d = parseFloat(el.getAttribute("data-duration") || "0");
          const active = clamped >= s && clamped < s + d;
          el.style.visibility = active ? "visible" : "hidden";
          el.style.pointerEvents = active ? "auto" : "none";
        }
      }
      window.addEventListener("resize", fitStage);
      window.addEventListener("message", function (ev) {
        if (ev.data && ev.data.type === "hf-seek") {
          seekFrame(ev.data.timeSec);
        }
      });
      fitStage();
      seekFrame(0);
    `
    : "";

  const gsapSrc = input.gsapScriptSrc || "assets/gsap.min.js";

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${escHtml(input.brandName)} — Brand Motion</title>
    <script src="${gsapSrc}"></script>
    <style>
      ${fontFaceCss}
      :root {
        --font-head: "${headFamily.replace(/"/g, "")}", "Outfit", "Inter", system-ui, sans-serif;
        --font-body: "${bodyFamily.replace(/"/g, "")}", "Outfit", "Inter", system-ui, sans-serif;
        --font-mono: "JetBrains Mono", "Space Mono", ui-monospace, monospace;
      }
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        width: ${W}px;
        height: ${H}px;
        overflow: hidden;
        background: ${parts.bg};
        font-family: var(--font-body);
        -webkit-font-smoothing: antialiased;
      }
      #root {
        position: relative;
        width: ${W}px;
        height: ${H}px;
        overflow: hidden;
        background: ${parts.bg};
      }
      .clip {
        position: absolute;
        inset: 0;
        overflow: hidden;
      }
      .abs-fill {
        position: absolute;
        inset: 0;
        overflow: hidden;
      }
      .center-flex {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      ${parts.extraCss}
      ${previewBridgeCss}
    </style>
  </head>
  <body>
    ${parts.extraSvgDefs ?? ""}
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${r(input.durationSec)}"
      data-width="${W}"
      data-height="${H}"
      data-fps="${input.fps}"
    >
      ${beatsHtml}
      ${audioHtml}
      ${filmGrainHtml}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      ${finalBeats.map((b) => b.js).join("\n")}
      ${transitionJs}
      ${aeOverlays.js}
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
      tl.seek(0);
      ${previewBridgeJs}
    </script>
  </body>
</html>
`;

  return { html, shots };
}

export function generateHyperFramesHtml(input: HyperFramesCompositionInput): string {
  return buildHyperFramesComposition(input).html;
}
