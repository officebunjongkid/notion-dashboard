import {
  ASPECT_DIMENSIONS,
  type MotionAspectRatio,
} from "@/lib/brand/motion-engine";
import type { BrandColor } from "@/lib/brand/types";
import type {
  AdvancedMotionFx,
  ShotMeta,
  StagedCiAsset,
} from "./types";
import {
  buildWebGlShaderScript,
  render3DExtrudedLogoHtml,
  type WebGlShaderConfig,
} from "./webgl-shader-engine";
import {
  renderSvgPartAssemblyLogo,
  renderSvgTrimPathsLogo,
} from "./svg-vector-motion";

export interface BespokeBrandDna {
  archetype: string;
  moodTh: string;
  moodEn: string;
  pacing: "cinematic" | "snappy" | "hyper";
  visualDirectionTh: string;
  visualDirectionEn: string;
  keyTakeaways: string[];
}

export interface BespokeAiBeat {
  id: string;
  label: string;
  labelTh: string;
  start: number;
  duration: number;
  html: string;
  js: string;
}

export interface BespokeAiComposition {
  mode: "gemini-vision" | "local-dna";
  modelUsed?: string;
  brandDna: BespokeBrandDna;
  bg: string;
  webglShaderStyle?: WebGlShaderConfig["style"];
  extraCss?: string;
  beats: BespokeAiBeat[];
  createdAt: string;
}

export interface BespokeCompileInput {
  brandName: string;
  tagline: string;
  palette: BrandColor[];
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  fps: number;
  headingFont: string;
  bodyFont: string;
  fontFaces?: Array<{
    family: string;
    relPath: string;
    weight?: string;
    format?: string;
  }>;
  logoFullRelPath?: string;
  logoWhiteRelPath?: string;
  logoBlackRelPath?: string;
  secondaryLogoRelPath?: string;
  ciAssets: StagedCiAsset[];
  audioRelPath?: string;
  audioVolume?: number;
  advancedFx?: AdvancedMotionFx;
  gsapScriptSrc?: string;
  enablePreviewBridge?: boolean;
}

function escHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#111316").replace("#", "").trim();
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
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.7152 * 0 + 0.0722 * b;
}

function isDark(hex: string): boolean {
  return getLuminance(hex) < 0.42;
}

function pickInk(bgHex: string): string {
  return isDark(bgHex) ? "#FFFFFF" : "#111316";
}

function withAlpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
}

function r(n: number): string {
  return Number(n.toFixed(3)).toString();
}

function resolveColors(palette: BrandColor[]) {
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
  return { primary, accent, dark, light, secondary };
}

/**
 * Strips any inline <script> tags or event-handler attributes from LLM-generated HTML
 * while keeping inline styles, SVGs, and class attributes intact.
 */
function sanitizeBeatHtml(raw: string): string {
  return String(raw || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function sanitizeBeatJs(raw: string): string {
  // Block any attempt to access network, storage, cookies, script breakout, or parent window inside GSAP beat code
  return String(raw || "")
    .replace(/<\/script/gi, "<\\/script")
    .replace(/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|window\.parent|window\.top|eval|Function)\b/g, "void 0 /*blocked*/");
}

function sanitizeExtraCss(raw: string): string {
  return String(raw || "")
    .replace(/<\/?style/gi, "")
    .replace(/<\/?script/gi, "")
    .replace(/@import\b/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/expression\s*\(/gi, "");
}

function resolvePlaceholders(
  raw: string,
  input: BespokeCompileInput,
  W: number,
  H: number
): string {
  const c = resolveColors(input.palette);
  const logoFull = input.logoFullRelPath || "";
  const logoLight = input.logoWhiteRelPath || logoFull;
  const logoDark = input.logoBlackRelPath || logoFull;
  const secLogo = input.secondaryLogoRelPath || logoFull;

  let out = raw
    .replace(/\{\{LOGO_FULL\}\}/g, logoFull)
    .replace(/\{\{LOGO_LIGHT\}\}/g, logoLight)
    .replace(/\{\{LOGO_WHITE\}\}/g, logoLight)
    .replace(/\{\{LOGO_DARK\}\}/g, logoDark)
    .replace(/\{\{LOGO_BLACK\}\}/g, logoDark)
    .replace(/\{\{SECONDARY_LOGO\}\}/g, secLogo)
    .replace(/\{\{BRAND_NAME\}\}/g, escHtml(input.brandName))
    .replace(/\{\{TAGLINE\}\}/g, escHtml(input.tagline || "Visual Identity"))
    .replace(/\{\{PRIMARY\}\}/g, c.primary)
    .replace(/\{\{ACCENT\}\}/g, c.accent)
    .replace(/\{\{DARK\}\}/g, c.dark)
    .replace(/\{\{LIGHT\}\}/g, c.light)
    .replace(/\{\{SECONDARY\}\}/g, c.secondary)
    .replace(/\{\{W\}\}/g, String(W))
    .replace(/\{\{H\}\}/g, String(H));

  // Replace {{ASSET_0}}, {{ASSET_1}}, ... safely wrapping around available assets
  out = out.replace(/\{\{ASSET_(\d+)\}\}/g, (_, idxStr: string) => {
    const idx = parseInt(idxStr, 10) || 0;
    if (input.ciAssets.length === 0) return logoFull;
    return input.ciAssets[idx % input.ciAssets.length]?.relPath || logoFull;
  });

  return out;
}

/**
 * Compiles a BespokeAiComposition into a deterministic, 100% HyperFrames-compatible HTML document
 * that works identically in Live GSAP Preview iframe AND 60fps Chromium+FFmpeg MP4 render.
 */
export function compileBespokeCompositionHtml(
  bespoke: BespokeAiComposition,
  input: BespokeCompileInput
): { html: string; shots: ShotMeta[] } {
  const { width: W, height: H } = ASPECT_DIMENSIONS[input.aspectRatio];
  const D = Math.max(4, input.durationSec || 10);

  // Normalize beat timings proportionally so they ALWAYS sum exactly to D with zero gaps!
  const rawTotal = bespoke.beats.reduce((acc, b) => acc + Math.max(0.4, b.duration || 1.5), 0);
  const scale = rawTotal > 0 ? D / rawTotal : 1;
  let cursor = 0;

  const normalizedBeats = bespoke.beats.map((b, idx) => {
    const dur =
      idx === bespoke.beats.length - 1
        ? Math.max(0.4, D - cursor)
        : Math.max(0.4, (b.duration || 1.5) * scale);
    const start = cursor;
    cursor += dur;
    return {
      ...b,
      id: (b.id || `bsp-${idx}`).replace(/[^a-zA-Z0-9_-]/g, ""),
      start,
      duration: dur,
    };
  });

  const shots: ShotMeta[] = normalizedBeats.map((b, idx) => ({
    index: idx,
    id: b.id,
    label: b.label || `Scene ${idx + 1}`,
    labelTh: b.labelTh || `ฉากที่ ${idx + 1}`,
    start: Number(b.start.toFixed(3)),
    duration: Number(b.duration.toFixed(3)),
  }));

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

  const headFamily = input.headingFont || "Outfit";
  const bodyFamily = input.bodyFont || headFamily;

  const beatsHtml = normalizedBeats
    .map((b) => {
      const resolved = resolvePlaceholders(sanitizeBeatHtml(b.html), input, W, H);
      return `
      <section id="beat-${b.id}" class="clip" data-start="${r(b.start)}" data-duration="${r(b.duration)}" data-track-index="0" data-layout-allow-overflow>
        <div id="beat-${b.id}-inner" class="abs-fill">
          ${resolved}
        </div>
      </section>`;
    })
    .join("\n");

  // Wrap each beat's GSAP JS in a scoped helper (`s` = beat start, `d` = beat duration) + try/catch guardrail
  const beatsJs = normalizedBeats
    .map((b) => {
      const resolvedJs = resolvePlaceholders(sanitizeBeatJs(b.js), input, W, H);
      return `
      (function () {
        try {
          const s = ${r(b.start)};
          const d = ${r(b.duration)};
          const beatRoot = "#beat-${b.id}-inner";
          ${resolvedJs}
        } catch (err) {
          console.warn("Bespoke beat animation warning (${b.id}):", err);
        }
      })();`;
    })
    .join("\n");

  const audioHtml = input.audioRelPath
    ? `<audio id="bgm" src="${input.audioRelPath}" data-start="0" data-duration="${r(D)}" data-volume="${r(input.audioVolume ?? 0.8)}" data-fade-out="0.6" data-track-index="10"></audio>`
    : "";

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
        const clamped = Math.max(0, Math.min(${r(D - 0.001)}, Number(sec) || 0));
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
  const resolvedBg = resolvePlaceholders(bespoke.bg || "#0E1013", input, W, H);
  const resolvedExtraCss = sanitizeExtraCss(
    resolvePlaceholders(bespoke.extraCss || "", input, W, H)
  );
  const resolvedColors = resolveColors(input.palette);

  // Deterministic GPU WebGL GLSL Shader backdrop synced to GSAP timeline time!
  const shaderStyle: WebGlShaderConfig["style"] =
    bespoke.webglShaderStyle || "liquid-silk";
  const glCanvasHtml = `
    <canvas id="gl-bg-canvas" width="${Math.round(W * 0.65)}" height="${Math.round(H * 0.65)}" style="position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;"></canvas>
  `;
  const glShaderScript = buildWebGlShaderScript({
    canvasId: "gl-bg-canvas",
    primaryHex: resolvedColors.primary,
    accentHex: resolvedColors.accent,
    secondaryHex: resolvedColors.secondary,
    darkHex: resolvedColors.dark,
    style: shaderStyle,
  });
  const glSyncTickJs = `
    const glClock = { t: 0 };
    tl.to(glClock, {
      t: ${r(D)},
      duration: ${r(D)},
      ease: "none",
      onUpdate: function () {
        if (window.__renderWebGl_gl_bg_canvas) {
          window.__renderWebGl_gl_bg_canvas(glClock.t);
        }
      }
    }, 0);
  `;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${escHtml(input.brandName)} — Bespoke Brand Motion</title>
    <script src="${gsapSrc}"></script>
    <style>
      ${fontFaceCss}
      :root {
        --font-head: "${headFamily.replace(/"/g, "")}", "Outfit", "Inter", system-ui, sans-serif;
        --font-body: "${bodyFamily.replace(/"/g, "")}", "Outfit", "Inter", system-ui, sans-serif;
        --font-mono: "JetBrains Mono", "Space Mono", ui-monospace, monospace;
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        margin: 0;
        width: ${W}px;
        height: ${H}px;
        overflow: hidden;
        background: ${resolvedBg};
        font-family: var(--font-body);
        -webkit-font-smoothing: antialiased;
      }
      #root {
        position: relative;
        width: ${W}px;
        height: ${H}px;
        overflow: hidden;
        background: ${resolvedBg};
      }
      .clip {
        position: absolute;
        inset: 0;
        overflow: hidden;
        z-index: 2;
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
      ${resolvedExtraCss}
      ${previewBridgeCss}
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${r(D)}"
      data-width="${W}"
      data-height="${H}"
      data-fps="${input.fps}"
    >
      ${glCanvasHtml}
      ${beatsHtml}
      ${audioHtml}
      <div style="position:absolute;inset:0;pointer-events:none;z-index:95;opacity:0.038;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E&quot;);"></div>
    </div>
    <script>
      ${glShaderScript}
      const tl = gsap.timeline({ paused: true });
      ${glSyncTickJs}
      ${beatsJs}
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
      tl.seek(0);
      ${previewBridgeJs}
    </script>
  </body>
</html>`;

  return { html, shots };
}

// ============================================================================
// SMART LOCAL BRAND DNA SYNTHESIZER (Instant Bespoke Engine without API Key!)
// ============================================================================

type BrandArchetypeId = "warm-craft" | "organic-editorial" | "tech-precision" | "bold-kinetic";

function detectBrandArchetype(params: {
  brandName: string;
  tagline: string;
  values: string[];
  palette: BrandColor[];
  creativeBrief?: string;
}): BrandArchetypeId {
  const text = `${params.brandName} ${params.tagline} ${params.values.join(" ")} ${params.creativeBrief || ""}`.toLowerCase();
  if (/(coffee|roast|cafe|bakery|craft|wood|mountain|artisan|tea|food|restaurant|warm|อุ่น|กาแฟ|คราฟต์|อาหาร)/.test(text)) {
    return "warm-craft";
  }
  if (/(skin|botanical|bio|wellness|nature|spa|organic|beauty|flower|eco|minimal|luxury|หรู|ธรรมชาติ|สกินแคร์)/.test(text)) {
    return "organic-editorial";
  }
  if (/(tech|ai|app|fintech|studio|arch|build|cloud|data|digital|system|code|lab|เทค|แอป|ดิจิทัล)/.test(text)) {
    return "tech-precision";
  }
  // Fallback to accent hue temperature
  const c = resolveColors(params.palette);
  const [rVal, gVal, bVal] = hexToRgb(c.accent);
  if (rVal > bVal + 45 && gVal > 70) return "warm-craft";
  if (gVal > rVal + 20 && gVal > bVal) return "organic-editorial";
  if (bVal > rVal + 30) return "tech-precision";
  return "bold-kinetic";
}

function fitPx(text: string, maxPx: number, maxW: number): number {
  const len = Math.max(1, text.trim().length);
  return Math.max(18, Math.min(Math.round(maxPx), Math.floor(maxW / (len * 0.6))));
}

/**
 * Splits a short string into individually animatable per-character <span>s
 * for authentic After Effects Text Animator stagger reveals.
 */
function renderKineticChars(text: string, cls: string): string {
  return Array.from(text)
    .map((ch) =>
      ch === " "
        ? `<span class="${cls}" style="display:inline-block;width:0.32em;">&nbsp;</span>`
        : `<span class="${cls}" style="display:inline-block;will-change:transform,opacity;">${escHtml(ch)}</span>`
    )
    .join("");
}

export function synthesizeLocalBespokeComposition(params: {
  brandName: string;
  tagline: string;
  palette: BrandColor[];
  values: string[];
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  ciAssets: StagedCiAsset[];
  logoSvgMarkup?: string;
  creativeBrief?: string;
}): BespokeAiComposition {
  const { width: W, height: H } = ASPECT_DIMENSIONS[params.aspectRatio];
  const unit = Math.min(W, H);
  const isTall = H / W > 1.35;
  const isWide = W / H > 1.35;
  const padX = Math.round(W * (isTall ? 0.065 : 0.055));
  const padY = Math.round(H * (isTall ? 0.08 : 0.06));
  const c = resolveColors(params.palette);
  const archetype = detectBrandArchetype(params);
  const D = Math.max(6, params.durationSec || 10);
  const shortName = params.brandName.split(" ")[0] || params.brandName;
  const values = (params.values.length >= 3 ? params.values : ["Identity", "Craft", "System"]).slice(0, 4);

  const mockups = params.ciAssets.filter((a) => a.category === "mockup");
  const docs = params.ciAssets.filter((a) => a.category === "brand-comm" || a.category === "logo");
  const graphics = params.ciAssets.filter((a) => a.category === "graphic-element" || a.category === "secondary-logo");
  const allAssets = params.ciAssets;

  const dnaMap: Record<BrandArchetypeId, BespokeBrandDna> = {
    "warm-craft": {
      archetype: "Warm Artisanal Craft",
      moodTh: "อบอุ่น มีผิวสัมผัส เล่าเรื่องแบบนิตยสารคราฟต์",
      moodEn: "Warm editorial craft with tactile framing & slow cinematic drift",
      pacing: "cinematic",
      visualDirectionTh: "เปิดด้วยโลโก้บนพื้นอุ่น + กรอบแกลเลอรีโชว์ภาพบรรยากาศ/Mockup จริง + แถบคู่สีและคีย์เวิร์ดแบรนด์",
      visualDirectionEn: "Warm editorial opening, gallery-matted real mockups, tactile palette & craft manifesto",
      keyTakeaways: [params.brandName, ...values.slice(0, 3)],
    },
    "organic-editorial": {
      archetype: "Organic Luxury Editorial",
      moodTh: "นุ่มลึก มินิมอล กระจกฝ้าและสเปซโปร่ง",
      moodEn: "Silky frosted-glass cards, editorial brackets & spacious typography",
      pacing: "cinematic",
      visualDirectionTh: "เปิดด้วยวงเล็บ【 】และโลโก้โปร่ง + การ์ดสีกระจกฝ้าบนภาพ CI จริง + จังหวะนุ่มลึก",
      visualDirectionEn: "Editorial bracket opener, frosted-glass swatches over brand visuals & calm drift",
      keyTakeaways: [params.brandName, ...values.slice(0, 3)],
    },
    "tech-precision": {
      archetype: "Precision System & Blueprint",
      moodTh: "คมกริบ แม่นยำ สไตล์ Blueprint และระบบกริด",
      moodEn: "Crisp architectural grid, blueprint telemetry & snappy spring motion",
      pacing: "snappy",
      visualDirectionTh: "เปิดด้วยโครงสร้างกริดแม่นยำ + สลับโชว์หน้า CI & Mockup พร้อมพิกัด + แท่งสี HEX เด้งคม",
      visualDirectionEn: "Architectural grid opener, telemetry-framed CI showcase & snapping HEX color system",
      keyTakeaways: [params.brandName, ...values.slice(0, 3)],
    },
    "bold-kinetic": {
      archetype: "Bold Kinetic Studio",
      moodTh: "จังหวะเร็ว คอนทราสต์จัด พลังงานสูงสไตล์ After Effects",
      moodEn: "High-contrast kinetic typography, color-block flashes & rapid CI match-cuts",
      pacing: "hyper",
      visualDirectionTh: "เปิดด้วย Match-Cut โลโก้ + คอลลาจ Mockup เด้งสปริง + แฟลชคัตคู่สีและสโลแกน",
      visualDirectionEn: "Center-locked strobe opener, spring Bento collage & bold color-block pacing",
      keyTakeaways: [params.brandName, ...values.slice(0, 3)],
    },
  };

  const dna = dnaMap[archetype];
  const ease = dna.pacing === "cinematic" ? "expo.out" : dna.pacing === "hyper" ? "power4.out" : "back.out(1.45)";
  const beats: BespokeAiBeat[] = [];

  // Helper to resolve an asset index cleanly across mockups / docs / graphics / allAssets
  const idxOf = (arr: StagedCiAsset[], fallbackIdx: number): number => {
    if (allAssets.length === 0) return -1;
    if (arr.length > 0) {
      const found = allAssets.indexOf(arr[fallbackIdx % arr.length]);
      if (found >= 0) return found;
    }
    return fallbackIdx % allAssets.length;
  };
  const assetToken = (idx: number) => (idx >= 0 ? `{{ASSET_${idx}}}` : "{{LOGO_FULL}}");
  const m0Idx = idxOf(mockups, 0);
  const m1Idx = idxOf(mockups, 1);
  const m2Idx = idxOf(mockups, 2);
  const d0Idx = idxOf(docs, 0);
  const g0Idx = idxOf(graphics, 0);

  const openerBg =
    archetype === "warm-craft"
      ? c.dark
      : archetype === "organic-editorial"
      ? "#FAFBF9"
      : archetype === "tech-precision"
      ? "#0B1219"
      : "#050608";
  const openerInk = pickInk(openerBg);
  const acid = isDark(c.accent) ? "#D4FF7D" : c.accent;

  // ==========================================================================
  // BEAT 1 (0–15%): TRUE 3D EXTRUDED LOGO + COUNTER-ROTATING ORBITAL RINGS + STAGGERED CHARS
  // ==========================================================================
  const logo3dW = Math.round(Math.min(W * 0.62, H * 0.36));
  const logo3dH = Math.round(Math.min(W * 0.34, H * 0.2));
  const shaderStyleForBrand: WebGlShaderConfig["style"] =
    archetype === "organic-editorial"
      ? "volumetric-aurora"
      : archetype === "tech-precision" || archetype === "bold-kinetic"
      ? "iridescent-chrome"
      : "liquid-silk";
  const ringOuter = Math.round(unit * 0.72);
  const ringInner = Math.round(unit * 0.56);
  const svgTrimOpener = params.logoSvgMarkup
    ? renderSvgTrimPathsLogo({
        id: "ae1-svg-trim",
        rawSvg: params.logoSvgMarkup,
        widthPx: logo3dW,
        heightPx: logo3dH,
        accentHex: c.accent,
      })
    : null;

  beats.push({
    id: "ae1-3d-webgl",
    label: svgTrimOpener ? "SVG Trim Paths + WebGL" : "3D Logo + WebGL Liquid Shader",
    labelTh: svgTrimOpener ? "วาดเส้นโลโก้ SVG จริง + WebGL" : "โลโก้ 3D หมุน + พื้นหลัง WebGL Shader",
    start: 0,
    duration: D * 0.15,
    html: `
      <div class="abs-fill center-flex" style="background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 58%, transparent 100%);flex-direction:column;gap:${Math.round(unit * 0.032)}px;padding:${padY}px ${padX}px;">
        <!-- Counter-rotating SVG Orbital Telemetry Rings -->
        <svg id="ae1-orb-out" viewBox="0 0 400 400" style="position:absolute;width:${ringOuter}px;height:${ringOuter}px;pointer-events:none;opacity:0.45;">
          <circle cx="200" cy="200" r="192" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="1.2" stroke-dasharray="10 14"/>
          <circle cx="200" cy="8" r="4" fill="${c.accent}"/>
          <circle cx="200" cy="392" r="4" fill="#FFFFFF"/>
        </svg>
        <svg id="ae1-orb-in" viewBox="0 0 400 400" style="position:absolute;width:${ringInner}px;height:${ringInner}px;pointer-events:none;opacity:0.32;">
          <circle cx="200" cy="200" r="192" fill="none" stroke="${c.accent}" stroke-width="1.5" stroke-dasharray="48 22"/>
        </svg>
        <!-- Snapping Corner Registration Crosshairs -->
        <div id="ae1-cr-tl" style="position:absolute;top:${padY}px;left:${padX}px;width:20px;height:20px;border-top:2px solid rgba(255,255,255,0.55);border-left:2px solid rgba(255,255,255,0.55);"></div>
        <div id="ae1-cr-tr" style="position:absolute;top:${padY}px;right:${padX}px;width:20px;height:20px;border-top:2px solid rgba(255,255,255,0.55);border-right:2px solid rgba(255,255,255,0.55);"></div>
        <div id="ae1-cr-bl" style="position:absolute;bottom:${padY}px;left:${padX}px;width:20px;height:20px;border-bottom:2px solid rgba(255,255,255,0.55);border-left:2px solid rgba(255,255,255,0.55);"></div>
        <div id="ae1-cr-br" style="position:absolute;bottom:${padY}px;right:${padX}px;width:20px;height:20px;border-bottom:2px solid rgba(255,255,255,0.55);border-right:2px solid rgba(255,255,255,0.55);"></div>

        <div id="ae1-tag" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:rgba(255,255,255,0.9);background:rgba(0,0,0,0.34);backdrop-filter:blur(12px);padding:6px 16px;border-radius:999px;border:1px solid rgba(255,255,255,0.22);">
          ${escHtml(dna.archetype)} · ${svgTrimOpener ? "VECTOR TRIM PATHS" : "3D MOTION"}
        </div>
        ${
          svgTrimOpener
            ? svgTrimOpener.html
            : render3DExtrudedLogoHtml({
                id: "ae1-logo3d",
                logoToken: "{{LOGO_LIGHT}}",
                widthPx: logo3dW,
                heightPx: logo3dH,
                accentHex: c.accent,
              })
        }
        <div style="overflow:hidden;max-width:88%;text-align:center;">
          <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.019)}px;letter-spacing:0.16em;text-transform:uppercase;color:rgba(255,255,255,0.88);text-shadow:0 2px 12px rgba(0,0,0,0.5);">
            ${renderKineticChars((params.tagline || params.brandName).slice(0, 36), "ae1-ch")}
          </div>
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae1-orb-out", { scale: 0.45, rotation: -35, opacity: 0 }, { scale: 1.06, rotation: 55, opacity: 0.45, duration: d, ease: "expo.out" }, s);
      tl.fromTo("#ae1-orb-in", { scale: 1.35, rotation: 60, opacity: 0 }, { scale: 0.96, rotation: -80, opacity: 0.32, duration: d, ease: "power2.out" }, s);
      tl.fromTo("#ae1-cr-tl", { x: -30, y: -30, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: d * 0.35, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae1-cr-tr", { x: 30, y: -30, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: d * 0.35, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae1-cr-bl", { x: -30, y: 30, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: d * 0.35, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae1-cr-br", { x: 30, y: 30, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: d * 0.35, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae1-tag", { y: -18, scale: 0.85, opacity: 0, filter: "blur(6px)" }, { y: 0, scale: 1, opacity: 1, filter: "blur(0px)", duration: d * 0.4, ease: "expo.out" }, s + d * 0.04);
      ${
        svgTrimOpener
          ? svgTrimOpener.js
          : `
            tl.fromTo("#ae1-logo3d-cube", { scale: 0.48, rotateY: -46, rotateX: 22, opacity: 0, filter: "blur(14px)" }, { scale: 1.03, rotateY: 14, rotateX: -4, opacity: 1, filter: "blur(0px)", duration: d * 0.92, ease: "expo.out" }, s);
            tl.fromTo("#ae1-logo3d-glint", { xPercent: -80, opacity: 0.95 }, { xPercent: 340, opacity: 0, duration: d * 0.62, ease: "power2.inOut" }, s + d * 0.25);
          `
      }
      tl.fromTo(".ae1-ch", { yPercent: 120, rotateX: -65, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 1, stagger: 0.015, duration: d * 0.38, ease: "back.out(1.5)" }, s + d * 0.22);
    `,
  });

  // ==========================================================================
  // BEAT 2 (15–28%): 3D FLOATING GLASS MOCKUP MONOLITH + FLOATING BOKEH + LIVE ZOOM HUD
  // ==========================================================================
  const monoW = Math.round(W * (isTall ? 0.8 : isWide ? 0.56 : 0.76));
  const monoH = Math.round(H * (isTall ? 0.52 : 0.64));
  beats.push({
    id: "ae2-monolith",
    label: "3D Glass Monolith Dolly",
    labelTh: "กล้อง 3D Dolly + Mockup กระจก",
    start: 0,
    duration: D * 0.13,
    html: `
      <div class="abs-fill center-flex" style="background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0.22), rgba(0,0,0,0.48));perspective:1400px;">
        <!-- Floating Parallax Depth Bokeh Orbs -->
        <div id="ae2-bokeh1" style="position:absolute;top:12%;left:10%;width:${Math.round(unit * 0.14)}px;height:${Math.round(unit * 0.14)}px;border-radius:999px;background:${c.accent};filter:blur(32px);opacity:0.45;pointer-events:none;"></div>
        <div id="ae2-bokeh2" style="position:absolute;bottom:14%;right:10%;width:${Math.round(unit * 0.18)}px;height:${Math.round(unit * 0.18)}px;border-radius:999px;background:#FFFFFF;filter:blur(40px);opacity:0.25;pointer-events:none;"></div>

        <!-- Live 3D Camera Telemetry HUD -->
        <div style="position:absolute;top:${padY}px;left:${padX}px;right:${padX}px;display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:${Math.round(unit * 0.016)}px;color:rgba(255,255,255,0.82);letter-spacing:0.14em;text-shadow:0 2px 8px rgba(0,0,0,0.6);">
          <span>CAM 01 · 3D DOLLY</span>
          <span id="ae2-zoom-hud" style="color:${c.accent};font-weight:800;">1.18x</span>
        </div>

        <div id="ae2-mono" style="position:relative;width:${monoW}px;height:${monoH}px;border-radius:30px;overflow:hidden;transform-style:preserve-3d;background:rgba(255,255,255,0.12);border:2px solid rgba(255,255,255,0.42);box-shadow:0 48px 100px rgba(0,0,0,0.62);">
          <img id="ae2-mono-img" src="${assetToken(m0Idx)}" style="width:100%;height:100%;object-fit:cover;" alt="">
          <div id="ae2-sheen" style="position:absolute;top:-20%;bottom:-20%;left:-60%;width:45%;background:linear-gradient(110deg, transparent, rgba(255,255,255,0.52), transparent);pointer-events:none;"></div>
          <div id="ae2-bar" style="position:absolute;left:18px;right:18px;bottom:18px;display:flex;align-items:center;justify-content:space-between;background:rgba(10,12,16,0.68);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.22);padding:10px 18px;border-radius:999px;color:#FFFFFF;font-family:var(--font-mono);font-size:${Math.round(unit * 0.018)}px;">
            <span style="font-weight:700;">{{BRAND_NAME}}</span>
            <span style="color:${c.accent};font-weight:800;">${escHtml(values[0])}</span>
          </div>
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae2-bokeh1", { x: -40, y: 30, scale: 0.8 }, { x: 40, y: -30, scale: 1.25, duration: d, ease: "sine.inOut" }, s);
      tl.fromTo("#ae2-bokeh2", { x: 40, y: -20, scale: 1.2 }, { x: -40, y: 20, scale: 0.85, duration: d, ease: "sine.inOut" }, s);
      tl.fromTo("#ae2-mono", { scale: 0.68, rotateY: -32, rotateX: 14, y: 70, opacity: 0, filter: "blur(12px)" }, { scale: 1.0, rotateY: 9, rotateX: -3, y: 0, opacity: 1, filter: "blur(0px)", duration: d * 0.9, ease: "expo.out" }, s);
      tl.fromTo("#ae2-mono-img", { scale: 1.2, x: -12 }, { scale: 1.0, x: 12, duration: d, ease: "power2.out" }, s);
      tl.fromTo("#ae2-sheen", { xPercent: -40 }, { xPercent: 360, duration: d * 0.72, ease: "power2.inOut" }, s + d * 0.14);
      tl.fromTo("#ae2-bar", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: d * 0.4, ease: "back.out(1.6)" }, s + d * 0.25);
      const zHud = document.getElementById("ae2-zoom-hud");
      const zObj = { z: 1.18 };
      tl.to(zObj, { z: 1.0, duration: d, ease: "power2.out", onUpdate: function () { if (zHud) zHud.textContent = zObj.z.toFixed(2) + "x"; } }, s);
    `,
  });

  // ==========================================================================
  // BEAT 3 (24–36%): REF 2+3 【 】 BRACKET MORPH → MARQUEE + LIVE FONT AXIS SLIDER!
  // ==========================================================================
  const bracketFs = fitPx(`${values[0]} ${shortName}`, unit * 0.082, W * 0.72);
  const axisW = Math.round(W * (isTall ? 0.84 : isWide ? 0.54 : 0.78));
  const axisH = Math.round(H * (isTall ? 0.44 : 0.62));
  const sliderTrackW = Math.round(unit * 0.28);
  beats.push({
    id: "ae3-type",
    label: "Bracket Morph & Font Axis",
    labelTh: "วงเล็บ【 】& สไลเดอร์ฟอนต์",
    start: 0,
    duration: D * 0.13,
    html: `
      <div class="abs-fill">
        <!-- Phase A: Seed Editorial Bracket Reveal -->
        <div id="ae3-a" class="abs-fill center-flex" style="background:#FAFBF9;flex-direction:column;gap:16px;padding:0 ${padX}px;">
          <div style="display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${bracketFs}px;font-weight:800;color:#111316;letter-spacing:-0.03em;">
            <span id="ae3-lb" style="display:inline-block;">【</span>
            <span id="ae3-in" style="display:inline-block;overflow:hidden;white-space:nowrap;color:${c.accent};padding:0 6px;">${escHtml(values[0])}</span>
            <span id="ae3-rb" style="display:inline-block;">】</span>
            <span style="margin-left:8px;">${escHtml(shortName)}</span>
          </div>
          <div id="ae3-sub" style="font-family:var(--font-body);font-size:${Math.round(unit * 0.026)}px;color:rgba(17,19,22,0.65);text-align:center;max-width:82%;">
            {{TAGLINE}}
          </div>
        </div>
        <!-- Phase B: Kinetic Alphabet Marquee Backdrop + Tabby Interactive Font Axis Slider Card -->
        <div id="ae3-b" class="abs-fill center-flex" style="background:#0B0D11;opacity:0;">
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:4% 0;opacity:0.14;pointer-events:none;overflow:hidden;">
            <div id="ae3-mq0" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:#FFFFFF;white-space:nowrap;line-height:0.88;">AaBbCcDdEeFfGgHh</div>
            <div id="ae3-mq1" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:${c.accent};white-space:nowrap;line-height:0.88;">KkLlMmNnOoPpQqRr</div>
            <div id="ae3-mq2" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:#FFFFFF;white-space:nowrap;line-height:0.88;">SsTtUuVvWwXxYyZz</div>
          </div>
          <div id="ae3-card" style="position:relative;z-index:2;width:${axisW}px;height:${axisH}px;border-radius:${Math.round(unit * 0.038)}px;background:${c.accent};color:${pickInk(c.accent)};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(unit * 0.05)}px;padding:8%;box-shadow:0 36px 80px rgba(0,0,0,0.52);">
            <div id="ae3-ft" style="font-family:var(--font-head);font-size:${fitPx(params.brandName, unit * 0.105, axisW * 0.84)}px;font-weight:900;text-align:center;line-height:0.96;">
              {{BRAND_NAME}}
            </div>
            <div style="display:flex;align-items:center;gap:14px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.025)}px;font-weight:800;">
              <span>Display</span>
              <div style="position:relative;width:${sliderTrackW}px;height:6px;border-radius:999px;background:currentColor;opacity:0.35;">
                <div id="ae3-knob" style="position:absolute;top:-10px;left:0;width:26px;height:26px;border-radius:999px;background:${c.accent};border:4px solid currentColor;box-shadow:0 4px 12px rgba(0,0,0,0.2);"></div>
              </div>
              <span>Text</span>
            </div>
            <div id="ae3-tr-hud" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;opacity:0.75;letter-spacing:0.12em;">TRACKING -0.05EM</div>
          </div>
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae3-lb", { x: 24, opacity: 0 }, { x: 0, opacity: 1, duration: d * 0.34, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae3-rb", { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: d * 0.34, ease: "back.out(1.8)" }, s);
      tl.fromTo("#ae3-in", { maxWidth: 0, opacity: 0 }, { maxWidth: ${Math.round(W * 0.6)}, opacity: 1, duration: d * 0.36, ease: "expo.out" }, s + d * 0.04);
      tl.fromTo("#ae3-sub", { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: d * 0.3, ease: "power3.out" }, s + d * 0.14);
      tl.set("#ae3-b", { opacity: 1 }, s + d * 0.44);
      tl.fromTo("#ae3-mq0", { x: 140 }, { x: -140, duration: d * 0.56, ease: "none" }, s + d * 0.44);
      tl.fromTo("#ae3-mq1", { x: -140 }, { x: 140, duration: d * 0.56, ease: "none" }, s + d * 0.44);
      tl.fromTo("#ae3-mq2", { x: 120 }, { x: -120, duration: d * 0.56, ease: "none" }, s + d * 0.44);
      tl.fromTo("#ae3-card", { scale: 0.82, rotateY: -12, y: 40 }, { scale: 1, rotateY: 5, y: 0, duration: d * 0.44, ease: "back.out(1.5)" }, s + d * 0.44);
      tl.fromTo("#ae3-knob", { x: 0 }, { x: ${sliderTrackW - 26}, duration: d * 0.46, ease: "power2.inOut" }, s + d * 0.5);
      tl.fromTo("#ae3-ft", { letterSpacing: "-0.05em", scale: 1.06 }, { letterSpacing: "0.06em", scale: 0.94, duration: d * 0.46, ease: "power2.inOut" }, s + d * 0.5);
      const trHud = document.getElementById("ae3-tr-hud");
      const trObj = { em: -0.05 };
      tl.to(trObj, { em: 0.06, duration: d * 0.46, ease: "power2.inOut", onUpdate: function () { if (trHud) trHud.textContent = "TRACKING " + (trObj.em >= 0 ? "+" : "") + trObj.em.toFixed(2) + "EM"; } }, s + d * 0.5);
    `,
  });

  // ==========================================================================
  // BEAT 4 (36–48%): REF 2 AIRY FROSTED GLASS BOTANICAL SWATCH CARD OVER PHOTO
  // ==========================================================================
  const swatches = params.palette.slice(0, 5);
  const gCount = Math.min(3, Math.max(1, swatches.length));
  const gCardW = Math.round(W * (isTall ? 0.68 : isWide ? 0.38 : 0.54));
  const gCardH = Math.round(H * (isTall ? 0.38 : isWide ? 0.56 : 0.43));
  beats.push({
    id: "ae4-glass",
    label: "Frosted Glass Palette",
    labelTh: "การ์ดสีกระจกฝ้าบนภาพแบรนด์",
    start: 0,
    duration: D * 0.13,
    html: `
      <div class="abs-fill center-flex" style="background:${c.dark};">
        ${m0Idx >= 0 ? `<img id="ae4-bg" src="${assetToken(m0Idx)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.12) brightness(0.78);" alt="">` : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 30% 30%, ${c.accent}, ${c.dark} 75%);"></div>`}
        ${swatches
          .slice(0, gCount)
          .map((sw, i) => {
            const [rr, gg, bb] = hexToRgb(sw.hex);
            return `
          <div id="ae4-c-${i}" style="position:absolute;width:${gCardW}px;height:${gCardH}px;border-radius:${Math.round(unit * 0.032)}px;background:rgba(255,255,255,0.22);backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px);border:1.5px solid rgba(255,255,255,0.42);padding:${Math.round(unit * 0.022)}px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 30px 70px rgba(0,0,0,0.34);opacity:${i === 0 ? 1 : 0};">
            <div id="ae4-sw-${i}" style="position:relative;width:100%;flex:1;border-radius:${Math.round(unit * 0.02)}px;background:${sw.hex};box-shadow:inset 0 2px 10px rgba(0,0,0,0.12);overflow:hidden;">
              <div id="ae4-sh-${i}" style="position:absolute;top:-20%;bottom:-20%;left:-60%;width:50%;background:linear-gradient(110deg, transparent, rgba(255,255,255,0.42), transparent);"></div>
            </div>
            <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;padding-top:12px;color:#FFFFFF;">
              <div style="min-width:0;">
                <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.026)}px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sw.name || sw.role)}</div>
                <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.015)}px;opacity:0.85;">${escHtml(sw.hex.toUpperCase())} · RGB(${rr},${gg},${bb})</div>
              </div>
              <div style="flex-shrink:0;display:flex;gap:5px;background:rgba(0,0,0,0.32);padding:5px 9px;border-radius:999px;">
                ${swatches.slice(0, gCount).map((_, di) => `<span style="width:6px;height:6px;border-radius:999px;background:${di === i ? "#FFFFFF" : "rgba(255,255,255,0.35)"};"></span>`).join("")}
              </div>
            </div>
          </div>`;
          })
          .join("")}
      </div>
    `,
    js: `
      ${m0Idx >= 0 ? `tl.fromTo("#ae4-bg", { scale: 1.15 }, { scale: 1.0, duration: d, ease: "power1.out" }, s);` : ""}
      ${swatches
        .slice(0, gCount)
        .map((_, i) => {
          const frac = i / gCount;
          return `
            ${i > 0 ? `tl.set("#ae4-c-${i - 1}", { opacity: 0 }, s + d * ${r(frac)});` : ""}
            tl.fromTo("#ae4-c-${i}", { scale: 0.86, y: 26, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: d * ${r(0.6 / gCount)}, ease: "back.out(1.4)" }, s + d * ${r(frac)});
            tl.fromTo("#ae4-sw-${i}", { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: d * ${r(0.55 / gCount)}, ease: "expo.out" }, s + d * ${r(frac)});
            tl.fromTo("#ae4-sh-${i}", { xPercent: -40 }, { xPercent: 340, duration: d * ${r(0.75 / gCount)}, ease: "power2.inOut" }, s + d * ${r(frac + 0.08 / gCount)});
          `;
        })
        .join("\n")}
    `,
  });

  // ==========================================================================
  // BEAT 5 (48–62%): REF 3 REAL MOCKUP BENTO COLLAGE (ZERO DUPLICATE IMAGES!)
  // ==========================================================================
  const uniqueBentoIndices: number[] = [];
  for (const cand of [...mockups, ...docs, ...graphics]) {
    const idx = allAssets.indexOf(cand);
    if (idx >= 0 && !uniqueBentoIndices.includes(idx)) {
      uniqueBentoIndices.push(idx);
    }
  }
  const b0 = uniqueBentoIndices[0] ?? -1;
  const b1 = uniqueBentoIndices[1] ?? -1;
  const b2 = uniqueBentoIndices[2] ?? -1;
  const b1IsDoc = b1 >= 0 && (allAssets[b1]?.category === "brand-comm" || allAssets[b1]?.category === "logo");

  beats.push({
    id: "ae5-bento",
    label: "Mockup Bento + Spring Pills",
    labelTh: "คอลลาจ Mockup + แท็กเด้งสปริง",
    start: 0,
    duration: D * 0.14,
    html: `
      <div class="abs-fill" style="background:#F7F6F2;">
        <!-- Card 1: Primary Hero Mockup -->
        <div id="ae5-c0" style="position:absolute;top:${isTall ? "9%" : "7%"};left:6%;width:${isTall ? "62%" : "52%"};height:${isTall ? "28%" : "36%"};border-radius:26px;overflow:hidden;background:${c.dark};box-shadow:0 24px 52px rgba(0,0,0,0.14);">
          ${b0 >= 0 ? `<img id="ae5-i0" src="${assetToken(b0)}" style="width:100%;height:100%;object-fit:cover;" alt="">` : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:18%;"><img src="{{LOGO_LIGHT}}" style="width:100%;height:100%;object-fit:contain;" alt=""></div>`}
        </div>
        <!-- Card 2: Second Distinct CI Asset OR Submark Emblem Card (Never repeats Card 1!) -->
        <div id="ae5-c1" style="position:absolute;top:${isTall ? "35%" : "29%"};right:6%;width:${isTall ? "66%" : "56%"};height:${isTall ? "30%" : "38%"};border-radius:26px;overflow:hidden;background:${b1IsDoc ? "#FFFFFF" : c.dark};border:4px solid #FFFFFF;box-shadow:0 28px 60px rgba(0,0,0,0.18);display:flex;align-items:center;justify-content:center;padding:${b1IsDoc ? "16px" : "0"};">
          ${
            b1 >= 0
              ? `<img id="ae5-i1" src="${assetToken(b1)}" style="width:100%;height:100%;object-fit:${b1IsDoc ? "contain" : "cover"};" alt="">`
              : `<div style="width:100%;height:100%;padding:16%;display:flex;align-items:center;justify-content:center;background:${c.dark};"><img src="{{SECONDARY_LOGO}}" style="width:100%;height:100%;object-fit:contain;" alt=""></div>`
          }
        </div>
        <!-- Card 3: Third Distinct CI Asset OR Brand Palette Metric Card (Ref 3 Tabby style!) -->
        <div id="ae5-c2" style="position:absolute;bottom:${isTall ? "9%" : "7%"};left:8%;width:${isTall ? "64%" : "54%"};height:${isTall ? "26%" : "32%"};border-radius:26px;overflow:hidden;background:${b2 >= 0 ? c.accent : "#FFFFFF"};border:4px solid #FFFFFF;box-shadow:0 24px 52px rgba(0,0,0,0.16);">
          ${
            b2 >= 0
              ? `<img id="ae5-i2" src="${assetToken(b2)}" style="width:100%;height:100%;object-fit:cover;" alt="">`
              : `<div style="width:100%;height:100%;padding:22px;display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;color:#111316;">
                   <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;font-weight:700;opacity:0.55;text-transform:uppercase;">BRAND SYSTEM SCORE</div>
                   <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.068)}px;font-weight:900;letter-spacing:-0.03em;line-height:1;"><span id="ae5-score">100</span><span style="color:${c.accent};">%</span></div>
                   <div style="height:5px;width:100%;border-radius:999px;background:rgba(17,19,22,0.1);overflow:hidden;">
                     <div id="ae5-sbar" style="height:100%;width:100%;background:${c.accent};transform-origin:left center;"></div>
                   </div>
                   <div style="display:flex;gap:8px;align-items:center;">
                     ${swatches.slice(0, 4).map((sw) => `<span class="ae5-dot" style="width:20px;height:20px;border-radius:999px;background:${sw.hex};border:1px solid rgba(0,0,0,0.12);"></span>`).join("")}
                   </div>
                 </div>`
          }
        </div>
        <div id="ae5-p0" style="position:absolute;top:${isTall ? "15%" : "13%"};right:7%;background:#FFFFFF;color:#111316;border:2px solid #111316;border-radius:16px;padding:10px 18px;font-family:var(--font-head);font-size:${Math.round(unit * 0.03)}px;font-weight:800;box-shadow:0 14px 32px rgba(0,0,0,0.14);">
          ${escHtml(values[0])} ★
        </div>
        <div id="ae5-p1" style="position:absolute;top:54%;left:6%;background:${c.accent};color:${pickInk(c.accent)};border:2px solid #111316;border-radius:16px;padding:10px 18px;font-family:var(--font-head);font-size:${Math.round(unit * 0.03)}px;font-weight:800;box-shadow:0 14px 32px rgba(0,0,0,0.16);">
          ${escHtml(values[1] || "Identity")} ✓
        </div>
        <div id="ae5-p2" style="position:absolute;bottom:${isTall ? "13%" : "12%"};right:7%;background:#111316;color:#FFFFFF;border-radius:16px;padding:10px 18px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.024)}px;font-weight:700;box-shadow:0 14px 32px rgba(0,0,0,0.22);">
          ${escHtml(values[2] || shortName)} · CI
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae5-c0", { x: -70, y: -30, opacity: 0, scale: 0.88 }, { x: 0, y: 0, opacity: 1, scale: 1, duration: d * 0.42, ease: "${ease}" }, s);
      tl.fromTo("#ae5-c1", { x: 80, y: 20, opacity: 0, scale: 0.88 }, { x: 0, y: 0, opacity: 1, scale: 1, duration: d * 0.42, ease: "${ease}" }, s + d * 0.1);
      tl.fromTo("#ae5-c2", { y: 80, opacity: 0, scale: 0.88 }, { y: 0, opacity: 1, scale: 1, duration: d * 0.42, ease: "${ease}" }, s + d * 0.2);
      ${b0 >= 0 ? `tl.fromTo("#ae5-i0", { scale: 1.12 }, { scale: 1.0, duration: d, ease: "power1.out" }, s);` : ""}
      ${b1 >= 0 && !b1IsDoc ? `tl.fromTo("#ae5-i1", { scale: 1.12 }, { scale: 1.0, duration: d, ease: "power1.out" }, s);` : ""}
      ${b2 >= 0 ? `tl.fromTo("#ae5-i2", { scale: 1.12 }, { scale: 1.0, duration: d, ease: "power1.out" }, s);` : ""}
      tl.fromTo("#ae5-p0", { scale: 0, rotation: -12 }, { scale: 1, rotation: -3, duration: d * 0.34, ease: "back.out(2.2)" }, s + d * 0.22);
      tl.to("#ae5-p0", { y: -8, rotation: -1, duration: d * 0.42, ease: "sine.inOut" }, s + d * 0.56);
      tl.fromTo("#ae5-p1", { scale: 0, rotation: 12 }, { scale: 1, rotation: 2, duration: d * 0.34, ease: "back.out(2.2)" }, s + d * 0.32);
      tl.to("#ae5-p1", { y: 7, rotation: 4, duration: d * 0.36, ease: "sine.inOut" }, s + d * 0.64);
      tl.fromTo("#ae5-p2", { scale: 0, rotation: -8 }, { scale: 1, rotation: -2, duration: d * 0.34, ease: "back.out(2.2)" }, s + d * 0.42);
      const scEl = document.getElementById("ae5-score");
      const scObj = { v: 0 };
      if (scEl) {
        tl.to(scObj, { v: 100, duration: d * 0.65, ease: "expo.out", onUpdate: function () { scEl.textContent = String(Math.round(scObj.v)); } }, s + d * 0.18);
      }
      tl.fromTo("#ae5-sbar", { scaleX: 0 }, { scaleX: 1, duration: d * 0.65, ease: "expo.out" }, s + d * 0.18);
      tl.fromTo(".ae5-dot", { scale: 0 }, { scale: 1, stagger: 0.05, duration: d * 0.28, ease: "back.out(2)" }, s + d * 0.32);
    `,
  });

  // ==========================================================================
  // BEAT 6 (62–74%): REAL CI BRAND BOOK / GRAPHIC SYSTEM 3D SPREAD
  // ==========================================================================
  const spreadPool = [...docs, ...graphics];
  const spreadIndices = (spreadPool.length > 0 ? spreadPool : allAssets)
    .slice(0, 4)
    .map((a) => allAssets.indexOf(a))
    .filter((i) => i >= 0);
  const spW = isWide ? Math.round(W * 0.72) : W - padX * 2;
  const spH = Math.round(H * (isTall ? 0.52 : 0.64));
  const spCount = Math.max(1, spreadIndices.length);
  beats.push({
    id: "ae6-ci-book",
    label: "CI Brand Book Spread",
    labelTh: "หน้า Brand Book & กราฟิกจริง",
    start: 0,
    duration: D * 0.13,
    html: `
      <div class="abs-fill center-flex" style="background:linear-gradient(180deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.14) 24%, rgba(0,0,0,0.22) 100%);flex-direction:column;">
        <div style="position:absolute;top:${padY}px;left:${padX}px;right:${padX}px;display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:${Math.round(unit * 0.018)}px;color:#FFFFFF;text-shadow:0 2px 10px rgba(0,0,0,0.65);letter-spacing:0.14em;">
          <span>BRAND GUIDELINES</span>
          <span style="color:${c.accent};">${spCount} ${spCount === 1 ? "PAGE" : "PAGES"}</span>
        </div>
        <div style="position:relative;width:${spW}px;height:${spH}px;perspective:1100px;">
          ${(spreadIndices.length > 0 ? spreadIndices : [d0Idx >= 0 ? d0Idx : g0Idx])
            .map(
              (aIdx, k, arr) => `
            <div id="ae6-f-${k}" style="position:absolute;inset:0;border-radius:24px;background:#FFFFFF;padding:18px;box-shadow:0 32px 72px rgba(0,0,0,0.48);display:flex;flex-direction:column;gap:10px;opacity:${k === 0 ? 1 : 0};">
              <div style="flex:1;overflow:hidden;border-radius:14px;background:#F4F4F5;display:flex;align-items:center;justify-content:center;">
                <img src="${assetToken(aIdx)}" style="width:100%;height:100%;object-fit:contain;" alt="">
              </div>
              <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;color:#111316;font-weight:700;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:74%;">${escHtml(allAssets[aIdx]?.name.replace(/\.[^.]+$/, "").slice(0, 30) || params.brandName)}</span>
                <span style="color:${c.accent};">${String(k + 1).padStart(2, "0")} / ${String(arr.length).padStart(2, "0")}</span>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `,
    js: (spreadIndices.length > 0 ? spreadIndices : [0])
      .map((_, k, arr) => {
        const frac = k / arr.length;
        return `
          ${k > 0 ? `tl.to("#ae6-f-${k - 1}", { x: -60, rotateY: 14, opacity: 0, duration: d * 0.12 }, s + d * ${r(frac)});` : ""}
          tl.fromTo("#ae6-f-${k}", { x: ${k === 0 ? 0 : 70}, rotateY: ${k === 0 ? 0 : -14}, scale: 0.92, opacity: 0 }, { x: 0, rotateY: 0, scale: 1, opacity: 1, duration: d * 0.24, ease: "expo.out" }, s + d * ${r(frac)});
        `;
      })
      .join("\n"),
  });

  // ==========================================================================
  // BEAT 7 (74–86%): REF 2 EDITORIAL DRIFT + SPATIAL SCATTERED WORDS (NO DUPES!)
  // ==========================================================================
  const edWords = (params.tagline || params.brandName).split(/\s+/).filter(Boolean).slice(0, 3);
  const edWordSet = new Set(edWords.map((w) => w.toLowerCase()));
  const distinctPillWord =
    values.find((v) => !edWordSet.has(v.toLowerCase())) ||
    `${shortName.toUpperCase()} · 2026`;
  beats.push({
    id: "ae7-drift",
    label: "Editorial Drift & Spatial Type",
    labelTh: "ภาพซูม Editorial + คำกระจาย",
    start: 0,
    duration: D * 0.12,
    html: `
      <div class="abs-fill" style="background:${c.dark};">
        <img id="ae7-bg" src="${assetToken(m0Idx)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(0.66);" alt="">
        <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.16) 48%, rgba(0,0,0,0.62) 100%);"></div>
        <div id="ae7-w0" style="position:absolute;top:${isTall ? "13%" : "11%"};left:${padX}px;font-family:var(--font-head);font-size:${fitPx(edWords[0] || "Crafted", unit * 0.085, W * 0.76)}px;font-weight:800;color:#FFFFFF;text-shadow:0 10px 28px rgba(0,0,0,0.5);">
          ${escHtml(edWords[0] || "Crafted")}
          <div id="ae7-u0" style="height:3px;width:100%;background:${c.accent};margin-top:4px;transform-origin:left center;"></div>
        </div>
        <div id="ae7-w1" style="position:absolute;top:50%;right:${padX}px;font-family:var(--font-head);font-size:${fitPx(edWords[1] || "Identity", unit * 0.085, W * 0.76)}px;font-weight:800;color:#FFFFFF;text-shadow:0 10px 28px rgba(0,0,0,0.5);">
          ${escHtml(edWords[1] || "Identity")}
          <div id="ae7-u1" style="height:3px;width:100%;background:#FFFFFF;margin-top:4px;transform-origin:right center;"></div>
        </div>
        <div id="ae7-w2" style="position:absolute;bottom:${isTall ? "14%" : "12%"};left:${padX}px;font-family:var(--font-head);font-size:${fitPx(edWords[2] || shortName, unit * 0.092, W * 0.78)}px;font-weight:900;color:${c.accent};text-shadow:0 10px 28px rgba(0,0,0,0.55);">${escHtml(edWords[2] || shortName)}</div>
        <div id="ae7-pill" style="position:absolute;top:28%;right:${padX}px;padding:10px 20px;border-radius:999px;background:rgba(255,255,255,0.2);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.38);color:#FFFFFF;font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:700;">
          ${escHtml(distinctPillWord)}
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae7-bg", { scale: 1.2, x: -16 }, { scale: 1.0, x: 16, duration: d, ease: "power1.out" }, s);
      tl.fromTo("#ae7-w0", { y: 34, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: d * 0.4, ease: "expo.out" }, s + d * 0.05);
      tl.fromTo("#ae7-u0", { scaleX: 0 }, { scaleX: 1, duration: d * 0.45, ease: "expo.out" }, s + d * 0.14);
      tl.fromTo("#ae7-w1", { y: 34, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: d * 0.4, ease: "expo.out" }, s + d * 0.22);
      tl.fromTo("#ae7-u1", { scaleX: 0 }, { scaleX: 1, duration: d * 0.45, ease: "expo.out" }, s + d * 0.3);
      tl.fromTo("#ae7-w2", { y: 34, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: d * 0.4, ease: "expo.out" }, s + d * 0.38);
      tl.fromTo("#ae7-pill", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, y: -14, duration: d * 0.65, ease: "back.out(1.7)" }, s + d * 0.16);
    `,
  });

  // ==========================================================================
  // BEAT 8 (86–100%): 3-LAYER CURTAIN WIPE + 3D EXTRUDED LOGO + STAGGERED CHARS OUTRO
  // ==========================================================================
  const outLogoW = Math.round(Math.min(W * 0.68, H * 0.38));
  const outLogoH = Math.round(Math.min(W * 0.36, H * 0.22));
  const svgAssemblyOutro = params.logoSvgMarkup
    ? renderSvgPartAssemblyLogo({
        id: "ae8-svg-asm",
        rawSvg: params.logoSvgMarkup,
        widthPx: outLogoW,
        heightPx: outLogoH,
      })
    : null;

  beats.push({
    id: "ae8-outro",
    label: svgAssemblyOutro ? "SVG Vector Assembly Sign-off" : "3D Logo & WebGL Sign-off",
    labelTh: svgAssemblyOutro ? "ประกอบร่างโลโก้ SVG & ปิดท้าย" : "โลโก้ 3D & ปิดท้าย WebGL",
    start: 0,
    duration: D * 0.13,
    html: `
      <div class="abs-fill center-flex" style="background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.16) 62%, transparent 100%);color:#FFFFFF;flex-direction:column;padding:${padY}px ${padX}px;gap:${Math.round(unit * 0.032)}px;">
        <!-- 3-Layer Staggered AE Curtain Wipe -->
        <div id="ae8-w1" style="position:absolute;inset:0;background:${c.dark};z-index:22;"></div>
        <div id="ae8-w2" style="position:absolute;inset:0;background:${c.accent};z-index:21;"></div>
        <div id="ae8-w3" style="position:absolute;inset:0;background:#FFFFFF;z-index:20;"></div>
        <!-- Subtle Expanding Halo -->
        <div id="ae8-halo" style="position:absolute;width:${Math.round(unit * 0.62)}px;height:${Math.round(unit * 0.62)}px;border-radius:999px;border:1.5px solid rgba(255,255,255,0.22);pointer-events:none;"></div>
        ${
          svgAssemblyOutro
            ? svgAssemblyOutro.html
            : render3DExtrudedLogoHtml({
                id: "ae8-logo3d",
                logoToken: "{{LOGO_LIGHT}}",
                widthPx: outLogoW,
                heightPx: outLogoH,
                accentHex: c.accent,
              })
        }
        <div id="ae8-rule" style="width:${Math.round(unit * 0.16)}px;height:2px;background:${c.accent};box-shadow:0 0 18px ${c.accent};"></div>
        <div style="overflow:hidden;max-width:88%;text-align:center;">
          <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.021)}px;letter-spacing:0.18em;text-transform:uppercase;color:#FFFFFF;text-shadow:0 4px 16px rgba(0,0,0,0.6);">
            ${renderKineticChars((params.tagline || params.brandName).slice(0, 38), "ae8-ch")}
          </div>
        </div>
      </div>
    `,
    js: `
      tl.fromTo("#ae8-w1", { xPercent: -100 }, { xPercent: 100, duration: d * 0.34, ease: "expo.inOut" }, s);
      tl.fromTo("#ae8-w2", { xPercent: -100 }, { xPercent: 100, duration: d * 0.34, ease: "expo.inOut" }, s + 0.05);
      tl.fromTo("#ae8-w3", { xPercent: -100 }, { xPercent: 100, duration: d * 0.32, ease: "expo.inOut" }, s + 0.1);
      tl.fromTo("#ae8-halo", { scale: 0.4, opacity: 0 }, { scale: 1.12, opacity: 0.4, duration: d * 0.85, ease: "expo.out" }, s + d * 0.14);
      ${
        svgAssemblyOutro
          ? svgAssemblyOutro.js
          : `
            tl.fromTo("#ae8-logo3d-cube", { scale: 0.68, rotateY: 32, rotateX: -12, opacity: 0, filter: "blur(10px)" }, { scale: 1, rotateY: -6, rotateX: 2, opacity: 1, filter: "blur(0px)", duration: d * 0.65, ease: "expo.out" }, s + d * 0.16);
            tl.fromTo("#ae8-logo3d-glint", { xPercent: -80, opacity: 0.95 }, { xPercent: 340, opacity: 0, duration: d * 0.52, ease: "power2.inOut" }, s + d * 0.34);
          `
      }
      tl.fromTo("#ae8-rule", { scaleX: 0 }, { scaleX: 1, duration: d * 0.38, ease: "expo.out" }, s + d * 0.28);
      tl.fromTo(".ae8-ch", { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.014, duration: d * 0.36, ease: "back.out(1.4)" }, s + d * 0.32);
    `,
  });

  return {
    mode: "local-dna",
    brandDna: dna,
    bg: openerBg,
    webglShaderStyle: shaderStyleForBrand,
    beats,
    createdAt: new Date().toISOString(),
  };
}
