import type { BrandColor } from "@/lib/brand/types";
import type { HyperFramesCompositionInput } from "./hyperframes-templates";

export interface V3BeatSpec {
  id: string;
  start: number;
  duration: number;
  html: string;
  js: string;
}

export interface V3CompositionParts {
  bg: string;
  extraCss: string;
  extraSvgDefs?: string;
  beats: V3BeatSpec[];
}

export interface V3ResolvedColors {
  primary: string;
  accent: string;
  dark: string;
  light: string;
  secondary: string;
  swatches: BrandColor[];
}

export interface V3LogoSpec {
  src?: string;
  filterCss: string;
}

export interface V3Helpers {
  escHtml: (s: string) => string;
  isDark: (hex: string) => boolean;
  pickInk: (hex: string) => string;
  withAlpha: (hex: string, a: number) => string;
  colorDistance: (a: string, b: string) => number;
  r: (n: number) => string;
  resolveLogoForSurface: (
    input: HyperFramesCompositionInput,
    bgHex: string,
    preferColorOnLight?: boolean
  ) => V3LogoSpec;
  renderMaskedSheenLogo: (params: {
    id: string;
    logo: V3LogoSpec;
    fallbackText: string;
    widthPx: number;
    heightPx: number;
    fillColor: string;
    inkColor: string;
    fontSizePx: number;
  }) => { html: string; js: (startSec: number, durSec: number) => string };
  renderSlitScanLogo: (params: {
    id: string;
    logo: V3LogoSpec;
    fallbackText: string;
    widthPx: number;
    heightPx: number;
    inkColor: string;
    fontSizePx: number;
    spreadPx: number;
  }) => { html: string; js: (startSec: number, durSec: number) => string };
  renderIridescentChromeLogo: (params: {
    id: string;
    logo: V3LogoSpec;
    fallbackText: string;
    widthPx: number;
    heightPx: number;
    accentColor: string;
    fontSizePx: number;
  }) => { html: string; js: (startSec: number, durSec: number) => string };
  renderGraphPaperWordmark: (params: {
    id: string;
    text: string;
    accentColor: string;
    darkMode?: boolean;
    unit: number;
  }) => { html: string; js: (startSec: number, durSec: number) => string };
  renderRotatingSealSvg: (
    id: string,
    text: string,
    sizePx: number,
    color: string,
    centerMark?: string
  ) => string;
  renderCornerCrosshairs: (color: string, padPx: number) => string;
}

// ============================================================================
// PRESET 2 V3: VECTOR BLUEPRINT (12 Rapid High-Craft Shots — Acrea + Framer)
// ============================================================================

export function buildVectorBlueprintV3(
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers
): V3CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const lowerShort = shortName.toLowerCase();
  const swatches = c.swatches.slice(0, 5);
  const logoOnAccent = h.resolveLogoForSurface(input, c.accent, false);
  const logoOnLight = h.resolveLogoForSurface(input, "#FFFFFF", true);
  const logoOnDark = h.resolveLogoForSurface(input, "#000000");

  // 12 crisp kinetic shots matching Acrea + Framer reference pacing
  const cuts = [
    0, 0.08, 0.16, 0.25, 0.34, 0.43, 0.52, 0.61, 0.7, 0.78, 0.87, 0.93, 1.0,
  ].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];

  // Shot 1: Acrea Minimal Letter-by-Letter Typewriter Opener on Pure White
  const typeChars = Array.from(lowerShort.slice(0, 10));
  const s1Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;">
      <div style="display:inline-flex;align-items:baseline;font-family:var(--font-head);font-size:${Math.round(unit * 0.11)}px;font-weight:700;color:#111316;letter-spacing:-0.04em;">
        ${typeChars.map((ch, i) => `<span id="v3-tw-${i}" style="display:inline-block;">${h.escHtml(ch)}</span>`).join("")}
      </div>
    </div>
  `;
  const s1Js = typeChars
    .map(
      (_, i) =>
        `tl.fromTo("#v3-tw-${i}", { autoAlpha: 0, x: -6 }, { autoAlpha: 1, x: 0, duration: 0.04 }, ${h.r(cuts[0] + (i / Math.max(1, typeChars.length)) * dur(0) * 0.62)});`
    )
    .join("\n");

  // Shot 2: Acrea 450% Ultra-Macro Solid White Letterform Horizontal Pan on Deep Slate
  const s2Html = `
    <div class="abs-fill center-flex" style="background:#141D22;">
      <div id="v3-macro-solid" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.88)}px;font-weight:800;color:#FFFFFF;letter-spacing:-0.05em;white-space:nowrap;line-height:0.85;">
        ${h.escHtml(lowerShort)}
      </div>
    </div>
  `;
  const s2Js = `
    tl.fromTo("#v3-macro-solid", { x: ${Math.round(W * 0.36)}, scale: 1.05 }, { x: -${Math.round(W * 0.36)}, scale: 1, duration: ${h.r(dur(1))}, ease: "expo.inOut" }, ${h.r(cuts[1])});
  `;

  // Shot 3: Acrea Macro Vector Wireframe + Glowing Cyan/Accent Bezier Curve & Square Nodes
  const s3Html = `
    <div class="abs-fill center-flex" style="background:#141D22;">
      ${h.renderCornerCrosshairs("#FFFFFF", Math.round(unit * 0.036))}
      <div id="v3-wire-wrap" style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.36)}px;font-weight:800;color:transparent;-webkit-text-stroke:2px rgba(255,255,255,0.52);letter-spacing:-0.04em;white-space:nowrap;">
          ${h.escHtml(lowerShort)}
        </div>
        <svg viewBox="0 0 420 240" style="position:absolute;width:${Math.round(unit * 0.6)}px;height:${Math.round(unit * 0.34)}px;overflow:visible;">
          <line x1="80" y1="60" x2="180" y2="170" stroke="${h.withAlpha(c.accent, 0.55)}" stroke-width="2" stroke-dasharray="6 6"/>
          <path id="v3-bez" d="M 80 170 Q 170 40 340 130" fill="none" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="380" stroke-dashoffset="380"/>
          <rect x="72" y="162" width="16" height="16" fill="${c.accent}"/>
          <rect x="332" y="122" width="16" height="16" fill="${c.accent}"/>
          <circle cx="170" cy="48" r="9" fill="#FFFFFF" stroke="${c.accent}" stroke-width="3.5"/>
        </svg>
      </div>
    </div>
  `;
  const s3Js = `
    tl.fromTo("#v3-wire-wrap", { scale: 2.3, x: ${Math.round(W * 0.08)} }, { scale: 1.5, x: -${Math.round(W * 0.08)}, duration: ${h.r(dur(2))}, ease: "expo.inOut" }, ${h.r(cuts[2])});
    tl.fromTo("#v3-bez", { strokeDashoffset: 380 }, { strokeDashoffset: 0, duration: ${h.r(dur(2) * 0.85)}, ease: "power3.out" }, ${h.r(cuts[2] + 0.05)});
  `;

  // Shot 4: Acrea Giant Letterform + Sliding Accent Stem Trim Ruler Bar!
  const s4Html = `
    <div class="abs-fill center-flex" style="background:#141D22;">
      <div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div id="v3-stem-char" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.92)}px;font-weight:800;color:#FFFFFF;line-height:0.85;">
          ${h.escHtml(lowerShort.slice(0, 1))}
        </div>
        <div id="v3-stem-bar" style="position:absolute;right:-${Math.round(unit * 0.05)}px;top:44%;width:${Math.round(unit * 0.14)}px;height:${Math.round(unit * 0.09)}px;background:${c.accent};box-shadow:0 0 32px ${h.withAlpha(c.accent, 0.7)};"></div>
      </div>
    </div>
  `;
  const s4Js = `
    tl.fromTo("#v3-stem-char", { scale: 1.28, x: -40 }, { scale: 1, x: 0, duration: ${h.r(dur(3))}, ease: "expo.out" }, ${h.r(cuts[3])});
    tl.fromTo("#v3-stem-bar", { x: ${Math.round(W * 0.4)}, scaleX: 2.4 }, { x: 0, scaleX: 1, duration: ${h.r(dur(3) * 0.65)}, ease: "back.out(1.6)" }, ${h.r(cuts[3] + dur(3) * 0.18)});
  `;

  // Shot 5: Framer Interactive Blueprint Grid + Golden Cursor Dragging Wireframe Box
  const boxS = Math.round(unit * 0.54);
  const s5Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};">
      <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.32;">
        <line x1="${W * 0.25}" y1="0" x2="${W * 0.25}" y2="${H}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
        <line x1="${W * 0.5}" y1="0" x2="${W * 0.5}" y2="${H}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
        <line x1="${W * 0.75}" y1="0" x2="${W * 0.75}" y2="${H}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
        <line x1="0" y1="${H * 0.3}" x2="${W}" y2="${H * 0.3}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
        <line x1="0" y1="${H * 0.7}" x2="${W}" y2="${H * 0.7}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 8"/>
      </svg>
      <div style="position:relative;width:${boxS}px;height:${boxS}px;">
        <div id="v3-dim" style="position:absolute;top:-52px;left:50%;margin-left:-96px;width:192px;text-align:center;white-space:nowrap;background:#111316;color:#fff;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;font-weight:700;padding:7px 14px;border-radius:8px;">
          ${boxS} × ${boxS} px
        </div>
        <div id="v3-box" style="position:absolute;inset:0;background:rgba(255,255,255,0.16);border:3px solid #fff;display:flex;align-items:center;justify-content:center;padding:12%;transform-origin:top left;">
          ${logoOnAccent.src ? `<img src="${logoOnAccent.src}" style="width:100%;height:100%;object-fit:contain;${logoOnAccent.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.09)}px;font-weight:900;color:${h.pickInk(c.accent)};">${h.escHtml(shortName)}</div>`}
        </div>
        <svg id="v3-cur" viewBox="0 0 32 32" style="position:absolute;right:-24px;bottom:-24px;width:${Math.round(unit * 0.052)}px;height:${Math.round(unit * 0.052)}px;">
          <polygon points="2,2 28,12 16,17 11,29" fill="#FACC15" stroke="#111316" stroke-width="2.2"/>
        </svg>
      </div>
    </div>
  `;
  const s5Js = `
    tl.fromTo("#v3-box", { scale: 0.14 }, { scale: 1, duration: ${h.r(dur(4) * 0.78)}, ease: "back.out(1.4)" }, ${h.r(cuts[4] + 0.04)});
    tl.fromTo("#v3-cur", { x: -${Math.round(boxS * 0.85)}, y: -${Math.round(boxS * 0.85)} }, { x: 0, y: 0, duration: ${h.r(dur(4) * 0.78)}, ease: "back.out(1.4)" }, ${h.r(cuts[4] + 0.04)});
    tl.fromTo("#v3-dim", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: ${h.r(dur(4) * 0.35)}, ease: "power3.out" }, ${h.r(cuts[4] + dur(4) * 0.45)});
  `;

  // Shot 6: Framer Pitch-Black 45° Diagonal Volumetric Light Slice + Cursor Drag!
  const s6Html = `
    <div class="abs-fill center-flex" style="background:#000000;">
      <div id="v3-diag-beam" style="position:absolute;width:${Math.round(unit * 0.38)}px;height:${H * 2.2}px;background:linear-gradient(180deg, rgba(255,255,255,0) 0%, ${h.withAlpha(c.accent, 0.36)} 48%, rgba(56,189,248,0.45) 65%, transparent 100%);border-left:2px solid rgba(56,189,248,0.6);border-right:2px solid rgba(56,189,248,0.4);transform:rotate(-42deg);"></div>
      <div id="v3-s6-logo" style="position:relative;z-index:2;width:${Math.round(unit * 0.56)}px;height:${Math.round(unit * 0.3)}px;display:flex;align-items:center;justify-content:center;">
        ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.11)}px;font-weight:900;color:#fff;">${h.escHtml(shortName)}</div>`}
      </div>
    </div>
  `;
  const s6Js = `
    tl.fromTo("#v3-diag-beam", { x: -${Math.round(W * 0.45)}, y: -${Math.round(H * 0.35)} }, { x: ${Math.round(W * 0.25)}, y: ${Math.round(H * 0.22)}, duration: ${h.r(dur(5))}, ease: "expo.inOut" }, ${h.r(cuts[5])});
    tl.fromTo("#v3-s6-logo", { scale: 0.78, opacity: 0 }, { scale: 1.06, opacity: 1, duration: ${h.r(dur(5) * 0.7)}, ease: "expo.out" }, ${h.r(cuts[5] + 0.06)});
  `;

  // Shot 7: Framer Ref 2 Shot 13 — 3D Iridescent Holographic Chrome Logo on Vibrant Accent!
  const s7Chrome = h.renderIridescentChromeLogo({
    id: "v3-chrome",
    logo: logoOnAccent,
    fallbackText: shortName,
    widthPx: Math.round(unit * 0.66),
    heightPx: Math.round(unit * 0.38),
    accentColor: c.accent,
    fontSizePx: Math.round(unit * 0.14),
  });
  const s7Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};perspective:1100px;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, rgba(255,255,255,0.22), transparent 64%);"></div>
      ${s7Chrome.html}
    </div>
  `;
  const s7Js = s7Chrome.js(cuts[6], dur(6));

  // Shot 8: Framer Ref 2 Shot 8 — Millimeter Graph-Paper Selection-Box Letter Reveal!
  const s8Graph = h.renderGraphPaperWordmark({
    id: "v3-gp",
    text: input.brandName,
    accentColor: c.accent,
    darkMode: false,
    unit,
  });
  const s8Html = s8Graph.html;
  const s8Js = s8Graph.js(cuts[7], dur(7));

  // Shot 9: Framer Ref 2 Shot 10 — Giant Oversized Wordmark Slide + Layered Wireframe Construction!
  const s9Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};">
      <div id="v3-giant-word" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.34)}px;font-weight:900;color:${h.pickInk(c.accent)};letter-spacing:-0.04em;white-space:nowrap;">
        ${h.escHtml(input.brandName)}
      </div>
      <svg id="v3-wire-over" viewBox="0 0 300 300" style="position:absolute;left:12%;width:${Math.round(unit * 0.42)}px;height:${Math.round(unit * 0.42)}px;opacity:0.65;">
        <polygon points="40,40 260,40 260,150 150,150" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
        <polygon points="40,150 150,150 260,260 40,260" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
        <line x1="40" y1="40" x2="260" y2="260" stroke="#FFFFFF" stroke-width="1.5" stroke-dasharray="6 6"/>
      </svg>
    </div>
  `;
  const s9Js = `
    tl.fromTo("#v3-giant-word", { x: ${Math.round(W * 0.35)} }, { x: -${Math.round(W * 0.18)}, duration: ${h.r(dur(8))}, ease: "expo.out" }, ${h.r(cuts[8])});
    tl.fromTo("#v3-wire-over", { scale: 0.7, rotation: -12, opacity: 0 }, { scale: 1.08, rotation: 0, opacity: 0.65, duration: ${h.r(dur(8) * 0.8)}, ease: "expo.out" }, ${h.r(cuts[8])});
  `;

  // Shot 10: Framer Ref 2 Shot 11 — Tight Zero-Gap Staggered Vertical HEX Color Bars!
  const barH = [50, 72, 60, 46, 66];
  const barW = Math.round(Math.min(unit * 0.145, (W * 0.74) / swatches.length));
  const s10Html = `
    <div class="abs-fill center-flex" style="background:#E5E7EB;gap:2px;">
      ${swatches
        .map(
          (sw, i) => `
        <div id="v3-bar-${i}" style="width:${barW}px;height:${barH[i % barH.length]}%;background:${sw.hex};color:${h.pickInk(sw.hex)};display:flex;align-items:center;justify-content:center;box-shadow:0 16px 36px rgba(0,0,0,0.18);">
          <span style="font-family:var(--font-mono);font-size:${Math.round(barW * 0.2)}px;font-weight:800;transform:rotate(-90deg);white-space:nowrap;">${h.escHtml(sw.hex.toUpperCase())}</span>
        </div>`
        )
        .join("")}
    </div>
  `;
  const s10Js = swatches
    .map(
      (_, i) =>
        `tl.fromTo("#v3-bar-${i}", { y: ${i % 2 === 0 ? -H * 0.8 : H * 0.8} }, { y: 0, duration: ${h.r(dur(9) * 0.58)}, ease: "back.out(1.35)" }, ${h.r(cuts[9] + i * dur(9) * 0.06)});`
    )
    .join("\n");

  // Shot 11: Framer Ref 2 Shot 15–16 — Interactive Mockup Placement with Cursor Stamp!
  const mockW = Math.round(W * 0.78);
  const mockH = Math.round(H * 0.56);
  const s11Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div id="v3-s11-bg" style="position:absolute;inset:0;background:${c.accent};"></div>
      <div id="v3-s11-card" style="position:relative;z-index:2;width:${mockW}px;height:${mockH}px;border-radius:26px;overflow:hidden;box-shadow:0 36px 80px rgba(0,0,0,0.3);background:#12141A;">
        ${
          input.mockupRelPaths[0]
            ? `<img src="${input.mockupRelPaths[0]}" style="width:100%;height:100%;object-fit:cover;" alt="">`
            : `<div style="width:100%;height:100%;background:radial-gradient(circle at 30% 25%, ${c.dark}, #06070A);"></div>`
        }
        <div style="position:absolute;inset:0;background:rgba(0,0,0,0.22);"></div>
        <!-- Stamped wireframe selection box with logo + golden cursor -->
        <div id="v3-stamp-box" style="position:absolute;left:50%;top:50%;margin-left:-${Math.round(unit * 0.16)}px;margin-top:-${Math.round(unit * 0.1)}px;width:${Math.round(unit * 0.32)}px;height:${Math.round(unit * 0.2)}px;border:2.5px solid #38bdf8;background:rgba(56,189,248,0.14);display:flex;align-items:center;justify-content:center;padding:12px;">
          ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">` : `<span style="color:#fff;font-family:var(--font-head);font-weight:900;font-size:${Math.round(unit * 0.05)}px;">${h.escHtml(shortName)}</span>`}
        </div>
        <svg id="v3-s11-cur" viewBox="0 0 32 32" style="position:absolute;left:56%;top:58%;width:${Math.round(unit * 0.048)}px;height:${Math.round(unit * 0.048)}px;">
          <polygon points="2,2 28,12 16,17 11,29" fill="#FACC15" stroke="#111316" stroke-width="2.2"/>
        </svg>
      </div>
    </div>
  `;
  const s11Js = `
    tl.fromTo("#v3-s11-bg", { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: ${h.r(dur(10) * 0.42)}, ease: "expo.inOut" }, ${h.r(cuts[10] + dur(10) * 0.42)});
    tl.fromTo("#v3-s11-card", { scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(dur(10) * 0.45)}, ease: "expo.out" }, ${h.r(cuts[10])});
    tl.fromTo("#v3-stamp-box", { scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(dur(10) * 0.35)}, ease: "back.out(1.6)" }, ${h.r(cuts[10] + dur(10) * 0.35)});
    tl.fromTo("#v3-s11-cur", { x: 140, y: 120 }, { x: 0, y: 0, duration: ${h.r(dur(10) * 0.42)}, ease: "expo.out" }, ${h.r(cuts[10] + dur(10) * 0.25)});
  `;

  // Shot 12: Acrea Clean White Outro + Masked Sheen Logo + ™ Pop!
  const s12Logo = h.renderMaskedSheenLogo({
    id: "v3-outro",
    logo: logoOnLight,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.62),
    heightPx: Math.round(unit * 0.3),
    fillColor: c.accent,
    inkColor: "#111316",
    fontSizePx: Math.round(unit * 0.11),
  });
  const s12Html = `
    <div class="abs-fill center-flex" style="background:#FFFFFF;flex-direction:column;gap:14px;">
      ${h.renderCornerCrosshairs("#111316", Math.round(unit * 0.04))}
      <div style="position:relative;display:flex;align-items:flex-start;">
        ${s12Logo.html}
        <span id="v3-tm" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.036)}px;font-weight:800;color:${c.accent};margin-left:-8px;margin-top:8px;">™</span>
      </div>
      <div id="v3-out-sub" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.024)}px;letter-spacing:0.18em;color:#6B7280;text-transform:uppercase;">
        ${h.escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const s12Js = `
    ${s12Logo.js(cuts[11], dur(11) * 0.75)}
    tl.fromTo("#v3-tm", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(dur(11) * 0.4)}, ease: "back.out(2.2)" }, ${h.r(cuts[11] + dur(11) * 0.38)});
    tl.fromTo("#v3-out-sub", { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur(11) * 0.45)}, ease: "power3.out" }, ${h.r(cuts[11] + dur(11) * 0.32)});
  `;

  return {
    bg: "#FFFFFF",
    extraCss: "",
    beats: [
      { id: "v3_1", start: cuts[0], duration: dur(0), html: s1Html, js: s1Js },
      { id: "v3_2", start: cuts[1], duration: dur(1), html: s2Html, js: s2Js },
      { id: "v3_3", start: cuts[2], duration: dur(2), html: s3Html, js: s3Js },
      { id: "v3_4", start: cuts[3], duration: dur(3), html: s4Html, js: s4Js },
      { id: "v3_5", start: cuts[4], duration: dur(4), html: s5Html, js: s5Js },
      { id: "v3_6", start: cuts[5], duration: dur(5), html: s6Html, js: s6Js },
      { id: "v3_7", start: cuts[6], duration: dur(6), html: s7Html, js: s7Js },
      { id: "v3_8", start: cuts[7], duration: dur(7), html: s8Html, js: s8Js },
      { id: "v3_9", start: cuts[8], duration: dur(8), html: s9Html, js: s9Js },
      { id: "v3_10", start: cuts[9], duration: dur(9), html: s10Html, js: s10Js },
      { id: "v3_11", start: cuts[10], duration: dur(10), html: s11Html, js: s11Js },
      { id: "v3_12", start: cuts[11], duration: dur(11), html: s12Html, js: s12Js },
    ],
  };
}

// ============================================================================
// PRESET 4 V3: LIQUID LOOKBOOK (9 Playful High-Craft Shots — Vessi Style)
// ============================================================================

export function buildLiquidLookbookV3(
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers
): V3CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const logoOnAccent = h.resolveLogoForSurface(input, c.accent, false);
  const logoOnDark = h.resolveLogoForSurface(input, c.dark);
  const values = input.values.length ? input.values : ["Craft", "Bold", "Modern", "Wild", "Warmth"];

  const contrastSwatches = c.swatches.filter((sw) => h.colorDistance(sw.hex, c.light) > 55);
  const safeSwatches =
    contrastSwatches.length > 0
      ? contrastSwatches
      : [
          { ...c.swatches[0], hex: c.dark, name: "Primary" },
          { ...c.swatches[0], hex: c.accent, name: "Accent" },
        ];

  const cuts = [0, 0.13, 0.26, 0.38, 0.49, 0.62, 0.76, 0.89, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];

  const extraSvgDefs = `
    <svg width="0" height="0" style="position:absolute;">
      <defs>
        <filter id="hf-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="20" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -10" result="goo" />
          <feBlend in="SourceGraphic" in2="goo" />
        </filter>
      </defs>
    </svg>
  `;

  // Shot 1: Vessi Shot 1–3 — Asymmetric Liquid Gooey Blobs Stretching & Splitting
  const bR = Math.round(unit * 0.24);
  const s1Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;filter:url(#hf-goo);">
        <div id="vl-b0" style="position:absolute;width:${bR}px;height:${bR}px;border-radius:50%;background:${c.accent};"></div>
        <div id="vl-b1" style="position:absolute;width:${Math.round(bR * 0.82)}px;height:${Math.round(bR * 0.82)}px;border-radius:50%;background:${c.accent};"></div>
        <div id="vl-b2" style="position:absolute;width:${Math.round(bR * 0.7)}px;height:${Math.round(bR * 0.7)}px;border-radius:50%;background:${c.accent};"></div>
      </div>
    </div>
  `;
  const s1Js = `
    tl.fromTo("#vl-b0", { x: -${Math.round(unit * 0.14)}, y: -${Math.round(unit * 0.14)}, scale: 1.4 }, { x: ${Math.round(unit * 0.12)}, y: 0, scale: 0.9, duration: ${h.r(dur(0) * 0.72)}, ease: "expo.inOut" }, ${h.r(cuts[0])});
    tl.fromTo("#vl-b1", { x: ${Math.round(unit * 0.14)}, y: -${Math.round(unit * 0.1)}, scale: 1.1 }, { x: -${Math.round(unit * 0.1)}, y: 0, scale: 0.85, duration: ${h.r(dur(0) * 0.72)}, ease: "expo.inOut" }, ${h.r(cuts[0])});
    tl.fromTo("#vl-b2", { x: 0, y: ${Math.round(unit * 0.18)}, scale: 1.2 }, { x: 0, y: 0, scale: 0.6, duration: ${h.r(dur(0) * 0.72)}, ease: "expo.inOut" }, ${h.r(cuts[0])});
    tl.to(["#vl-b0", "#vl-b1", "#vl-b2"], { scale: 9, duration: ${h.r(dur(0) * 0.28)}, ease: "expo.in" }, ${h.r(cuts[0] + dur(0) * 0.72)});
  `;

  // Shot 2: Vessi Shot 4 — Weight Ladder + Right-Side Morphing Emblem (ZERO overlap!)
  const weights = [
    { label: "Thin", w: 200 },
    { label: "Ultra Light", w: 300 },
    { label: "Light", w: 300 },
    { label: "Regular", w: 400 },
    { label: "Medium", w: 500 },
    { label: "Semibold", w: 600 },
    { label: "Bold", w: 700 },
    { label: "Black", w: 900 },
  ];
  const s2Html = `
    <div class="abs-fill" style="background:${c.light};display:flex;align-items:center;justify-content:space-between;padding:0 8%;">
      <div style="display:flex;flex-direction:column;gap:${Math.round(unit * 0.006)}px;">
        ${weights
          .map(
            (wt, i) => `
          <div id="vl-wt-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.08)}px;font-weight:${wt.w};line-height:1.06;color:${c.dark};display:flex;align-items:center;gap:10px;">
            <span id="vl-arr-${i}" style="color:${c.accent};opacity:0;">→</span>
            <span>${wt.label}</span>
          </div>`
          )
          .join("")}
      </div>
      <!-- Clean Right-Side Morphing Brand Ring Emblem (Ref 1 Shot 4!) -->
      <div id="vl-side-emblem" style="width:${Math.round(unit * 0.25)}px;height:${Math.round(unit * 0.25)}px;border-radius:50%;border:${Math.round(unit * 0.022)}px solid ${c.dark};background:${c.light};display:flex;align-items:center;justify-content:center;position:relative;flex-shrink:0;">
        <div style="width:55%;height:${Math.round(unit * 0.022)}px;background:${c.accent};border-radius:999px;"></div>
      </div>
    </div>
  `;
  const wStep = dur(1) / weights.length;
  const s2Js = `
    ${weights
      .map(
        (_, i) => `
      tl.fromTo("#vl-wt-${i}", { color: "${c.dark}", x: 0 }, { color: "${c.accent}", x: 12, duration: ${h.r(wStep * 0.45)} }, ${h.r(cuts[1] + i * wStep)});
      tl.fromTo("#vl-arr-${i}", { opacity: 0 }, { opacity: 1, duration: ${h.r(wStep * 0.35)} }, ${h.r(cuts[1] + i * wStep)});
      ${i < weights.length - 1 ? `tl.to("#vl-wt-${i}", { color: "${c.dark}", x: 0, duration: ${h.r(wStep * 0.3)} }, ${h.r(cuts[1] + (i + 1) * wStep)}); tl.to("#vl-arr-${i}", { opacity: 0, duration: ${h.r(wStep * 0.2)} }, ${h.r(cuts[1] + (i + 1) * wStep)});` : ""}
    `
      )
      .join("\n")}
    tl.fromTo("#vl-side-emblem", { scale: 0.4, rotation: -90 }, { scale: 1.05, rotation: 180, duration: ${h.r(dur(1) * 0.9)}, ease: "back.out(1.4)" }, ${h.r(cuts[1])});
  `;

  // Shot 3: Vessi Shot 6 — Diagonal Offset Gooey S-Bridge Pills + Floating Accent Dots!
  const s3Html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      <div style="position:relative;width:86%;height:68%;">
        <!-- Gooey S-Bridge Diagonal Pair -->
        <div style="position:absolute;inset:0;filter:url(#hf-goo);">
          <div id="vl-d1" style="position:absolute;left:6%;top:22%;width:${Math.round(unit * 0.32)}px;height:${Math.round(unit * 0.13)}px;border-radius:999px;background:${c.accent};"></div>
          <div id="vl-d2" style="position:absolute;left:34%;top:36%;width:${Math.round(unit * 0.44)}px;height:${Math.round(unit * 0.13)}px;border-radius:999px;background:${c.accent};"></div>
          <div id="vl-d-bridge" style="position:absolute;left:28%;top:29%;width:${Math.round(unit * 0.15)}px;height:${Math.round(unit * 0.14)}px;border-radius:50%;background:${c.accent};"></div>
        </div>
        <!-- Crisp Text Overlay above Gooey Filter -->
        <div id="vl-dt1" style="position:absolute;left:6%;top:22%;width:${Math.round(unit * 0.32)}px;height:${Math.round(unit * 0.13)}px;display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.044)}px;font-weight:800;color:${h.pickInk(c.accent)};">${h.escHtml(values[0] || "New")}</div>
        <div id="vl-dt2" style="position:absolute;left:34%;top:36%;width:${Math.round(unit * 0.44)}px;height:${Math.round(unit * 0.13)}px;display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.044)}px;font-weight:800;color:${h.pickInk(c.accent)};">${h.escHtml(values[1] || "Collection")}</div>
        <!-- Bouncing Multi-Color Accent Pills & Dots (Vessi Playfulness!) -->
        <div id="vl-orb1" style="position:absolute;left:22%;bottom:14%;width:${Math.round(unit * 0.11)}px;height:${Math.round(unit * 0.11)}px;border-radius:50%;background:${c.secondary};"></div>
        <div id="vl-orb2" style="position:absolute;right:12%;top:8%;padding:14px 26px;border-radius:999px;background:${c.dark};color:#FFFFFF;font-family:var(--font-mono);font-size:${Math.round(unit * 0.032)}px;font-weight:800;">2026</div>
        <div id="vl-orb3" style="position:absolute;right:10%;bottom:16%;padding:14px 30px;border-radius:999px;background:${h.withAlpha(c.accent, 0.25)};color:${c.dark};font-family:var(--font-head);font-size:${Math.round(unit * 0.034)}px;font-weight:800;">${h.escHtml(values[2] || shortName)}</div>
      </div>
    </div>
  `;
  const s3Js = `
    tl.fromTo(["#vl-d1", "#vl-dt1"], { x: -120, scale: 0.7, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: ${h.r(dur(2) * 0.52)}, ease: "back.out(1.6)" }, ${h.r(cuts[2])});
    tl.fromTo(["#vl-d2", "#vl-dt2"], { x: 120, scale: 0.7, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: ${h.r(dur(2) * 0.52)}, ease: "back.out(1.6)" }, ${h.r(cuts[2] + 0.08)});
    tl.fromTo("#vl-d-bridge", { scale: 0 }, { scale: 1.1, duration: ${h.r(dur(2) * 0.45)}, ease: "expo.out" }, ${h.r(cuts[2] + 0.14)});
    tl.fromTo(["#vl-orb1", "#vl-orb2", "#vl-orb3"], { scale: 0, y: 30 }, { scale: 1, y: 0, stagger: 0.1, duration: ${h.r(dur(2) * 0.48)}, ease: "back.out(1.8)" }, ${h.r(cuts[2] + 0.18)});
  `;

  // Shot 4: Vessi Shot 7–8 — Horizontal Capsule Pair + Compact Dual Rounded Photo Cards!
  const pairW = Math.round(W * 0.38);
  const pairH = Math.round(pairW * 1.15);
  const s4Html = `
    <div class="abs-fill center-flex" style="background:${c.light};flex-direction:column;gap:${Math.round(unit * 0.06)}px;">
      <div id="vl-cap-row" style="display:flex;align-items:center;justify-content:center;gap:${Math.round(unit * 0.03)}px;">
        ${[0, 1]
          .map((idx) => {
            const hasImg = input.mockupRelPaths.length > 0;
            const sw = safeSwatches[idx % safeSwatches.length];
            return `
            <div id="vl-pcard-${idx}" style="width:${pairW}px;height:${pairH}px;border-radius:30px;overflow:hidden;background:${sw.hex};box-shadow:0 20px 44px rgba(0,0,0,0.14);display:flex;align-items:center;justify-content:center;">
              ${hasImg ? `<img src="${input.mockupRelPaths[idx % input.mockupRelPaths.length]}" style="width:100%;height:100%;object-fit:cover;" alt="">` : `<span style="font-family:var(--font-head);font-size:${Math.round(pairW * 0.16)}px;font-weight:900;color:${h.pickInk(sw.hex)};">${h.escHtml(values[idx] || shortName)}</span>`}
            </div>`;
          })
          .join("")}
      </div>
      <div id="vl-cap-pill" style="display:inline-flex;align-items:center;gap:14px;padding:16px 34px;border-radius:999px;background:${c.dark};color:#FFFFFF;font-family:var(--font-head);font-size:${Math.round(unit * 0.036)}px;font-weight:800;">
        <span>${h.escHtml(values[3] || "Crafted")}</span>
        <span style="width:10px;height:10px;border-radius:50%;background:${c.accent};"></span>
        <span>${h.escHtml(values[4] || shortName)}</span>
      </div>
    </div>
  `;
  const s4Js = `
    tl.fromTo("#vl-pcard-0", { x: -80, scale: 0.82, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: ${h.r(dur(3) * 0.55)}, ease: "back.out(1.4)" }, ${h.r(cuts[3])});
    tl.fromTo("#vl-pcard-1", { x: 80, scale: 0.82, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: ${h.r(dur(3) * 0.55)}, ease: "back.out(1.4)" }, ${h.r(cuts[3] + 0.08)});
    tl.fromTo("#vl-cap-pill", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur(3) * 0.45)}, ease: "expo.out" }, ${h.r(cuts[3] + dur(3) * 0.25)});
  `;

  // Shot 5: Vessi Shot 9 — 3×3 Editorial Masonry Grid with Bold Accent Poster Tile!
  const cols = 3;
  const gGap = Math.round(unit * 0.02);
  const cW = Math.round((W - gGap * 4) / 3);
  const cH = Math.round(cW * 1.06);
  const s5Html = `
    <div class="abs-fill" style="background:${c.light};padding:${gGap}px;display:flex;gap:${gGap}px;">
      ${Array.from({ length: cols })
        .map((_, col) => {
          return `
          <div id="vl-mcol-${col}" style="width:${cW}px;display:flex;flex-direction:column;gap:${gGap}px;">
            ${Array.from({ length: 5 })
              .map((__, row) => {
                const idx = row * cols + col;
                // Center-right hero Accent Poster Tile (just like Vessi Shot 9!)
                if (col === 2 && row === 1) {
                  return `
                    <div style="width:${cW}px;height:${cH}px;border-radius:18px;background:${c.accent};color:${h.pickInk(c.accent)};padding:18px;display:flex;flex-direction:column;justify-content:space-between;flex-shrink:0;">
                      <span style="font-family:var(--font-mono);font-size:${Math.round(cW * 0.065)}px;font-weight:800;opacity:0.8;">${h.escHtml(shortName.toUpperCase())}</span>
                      <div style="font-family:var(--font-head);font-size:${Math.round(cW * 0.11)}px;font-weight:900;line-height:1.05;">${h.escHtml(input.tagline || input.brandName)}</div>
                    </div>`;
                }
                if (input.mockupRelPaths.length > 0 && idx % 2 === 0) {
                  return `
                    <div style="width:${cW}px;height:${cH}px;border-radius:18px;overflow:hidden;flex-shrink:0;">
                      <img src="${input.mockupRelPaths[idx % input.mockupRelPaths.length]}" style="width:100%;height:100%;object-fit:cover;" alt="">
                    </div>`;
                }
                if (idx % 3 === 1 && logoOnDark.src) {
                  return `
                    <div style="width:${cW}px;height:${cH}px;border-radius:18px;background:${c.dark};padding:18%;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                      <img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">
                    </div>`;
                }
                const sw = safeSwatches[idx % safeSwatches.length];
                return `
                  <div style="width:${cW}px;height:${cH}px;border-radius:18px;background:${sw.hex};color:${h.pickInk(sw.hex)};padding:18px;display:flex;flex-direction:column;justify-content:flex-end;flex-shrink:0;">
                    <div style="font-family:var(--font-head);font-size:${Math.round(cW * 0.13)}px;font-weight:900;">${h.escHtml(values[idx % values.length] || sw.name)}</div>
                  </div>`;
              })
              .join("")}
          </div>`;
        })
        .join("")}
    </div>
  `;
  const s5Js = Array.from({ length: cols })
    .map((_, col) => {
      const dir = col % 2 === 0 ? -1 : 1;
      return `tl.fromTo("#vl-mcol-${col}", { y: ${dir > 0 ? -Math.round(cH * 1.4) : 0} }, { y: ${dir > 0 ? 0 : -Math.round(cH * 1.4)}, duration: ${h.r(dur(4))}, ease: "none" }, ${h.r(cuts[4])});`;
    })
    .join("\n");

  // Shot 6: Vessi Shot 10–13 — 4 Rapid Full-Bleed Photos + White Line-Art SVG Icon Draw-On!
  const lineArtIcons = [
    // Sunburst
    `<circle cx="50" cy="50" r="18" fill="none" stroke="#fff" stroke-width="4.5" stroke-dasharray="140" stroke-dashoffset="140" class="vl-draw-0"/><path d="M50 12v12M50 76v12M12 50h12M76 50h12M23 23l9 9M68 68l9 9M77 23l-9 9M32 68l-9 9" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="140" stroke-dashoffset="140" class="vl-draw-0"/>`,
    // 6 Water/Coffee Drops
    `<path d="M26 22c0 8-6 12-6 16a6 6 0 0012 0c0-4-6-8-6-16zM50 22c0 8-6 12-6 16a6 6 0 0012 0c0-4-6-8-6-16zM74 22c0 8-6 12-6 16a6 6 0 0012 0c0-4-6-8-6-16zM38 56c0 8-6 12-6 16a6 6 0 0012 0c0-4-6-8-6-16zM62 56c0 8-6 12-6 16a6 6 0 0012 0c0-4-6-8-6-16z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-dasharray="260" stroke-dashoffset="260" class="vl-draw-1"/>`,
    // Sparkle Star
    `<path d="M50 10 L60 40 L90 50 L60 60 L50 90 L40 60 L10 50 L40 40 Z" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="320" stroke-dashoffset="320" class="vl-draw-2"/>`,
    // Mountain / Crown Crest
    `<path d="M14 74 L38 30 L54 56 L66 38 L86 74 Z" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="280" stroke-dashoffset="280" class="vl-draw-3"/>`,
  ];
  const pStep = dur(5) / lineArtIcons.length;
  const s6Html = `
    <div class="abs-fill">
      ${lineArtIcons
        .map((icon, i) => {
          const sw = safeSwatches[i % safeSwatches.length];
          return `
          <div id="vl-ph-${i}" style="position:absolute;inset:0;background:${sw.hex};display:flex;align-items:center;justify-content:center;">
            ${input.mockupRelPaths.length > 0 ? `<img src="${input.mockupRelPaths[i % input.mockupRelPaths.length]}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.1);" alt=""><div style="position:absolute;inset:0;background:rgba(0,0,0,0.34);"></div>` : ""}
            <svg viewBox="0 0 100 100" style="position:relative;z-index:2;width:${Math.round(unit * 0.28)}px;height:${Math.round(unit * 0.28)}px;">${icon}</svg>
          </div>`;
        })
        .join("")}
    </div>
  `;
  const s6Js = lineArtIcons
    .map(
      (_, i) => `
    ${i > 0 ? `tl.to("#vl-ph-${i - 1}", { autoAlpha: 0, duration: 0.01 }, ${h.r(cuts[5] + i * pStep)});` : ""}
    tl.fromTo("#vl-ph-${i}", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, ${h.r(cuts[5] + i * pStep)});
    tl.fromTo(".vl-draw-${i}", { strokeDashoffset: 280 }, { strokeDashoffset: 0, duration: ${h.r(pStep * 0.78)}, ease: "expo.out" }, ${h.r(cuts[5] + i * pStep)});
  `
    )
    .join("\n");

  // Shot 7: Vessi Shot 14–15 — Vibrant Accent Line-Art Icon Parade Row!
  const paradeSvgs = [
    `<path d="M50 12L58 42L88 50L58 58L50 88L42 58L12 50L42 42Z" fill="none" stroke="currentColor" stroke-width="5"/>`,
    `<circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="38" cy="42" r="4" fill="currentColor"/><circle cx="62" cy="42" r="4" fill="currentColor"/><path d="M35 60q15 12 30 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M50 16v68M16 50h68M26 26l48 48M74 26L26 74" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
    `<polygon points="50,14 86,50 50,86 14,50" fill="none" stroke="currentColor" stroke-width="5"/>`,
    `<circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="50" cy="50" r="10" fill="currentColor"/>`,
  ];
  const s7Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};color:${h.pickInk(c.accent)};">
      <div style="display:flex;align-items:center;justify-content:center;gap:${Math.round(unit * 0.05)}px;">
        ${paradeSvgs
          .map(
            (svg, i) =>
              `<svg id="vl-par-${i}" viewBox="0 0 100 100" style="width:${Math.round(unit * 0.11)}px;height:${Math.round(unit * 0.11)}px;">${svg}</svg>`
          )
          .join("")}
      </div>
    </div>
  `;
  const s7Js = paradeSvgs
    .map(
      (_, i) =>
        `tl.fromTo("#vl-par-${i}", { y: 40, scale: 0.4, opacity: 0, rotation: -20 }, { y: ${i % 2 === 0 ? -12 : 12}, scale: 1, opacity: 1, rotation: 0, duration: ${h.r(dur(6) * 0.48)}, ease: "back.out(1.8)" }, ${h.r(cuts[6] + i * dur(6) * 0.1)});`
    )
    .join("\n");

  // Shot 8: Vessi Shot 16 — Final Brand Lockup + Masked Sheen Logo + Rotating Seal!
  const s8Logo = h.renderMaskedSheenLogo({
    id: "vl-final-logo",
    logo: logoOnAccent,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.68),
    heightPx: Math.round(unit * 0.34),
    fillColor: h.pickInk(c.accent),
    inkColor: h.pickInk(c.accent),
    fontSizePx: Math.round(unit * 0.14),
  });
  const s8Html = `
    <div class="abs-fill center-flex" style="background:${c.accent};flex-direction:column;gap:${Math.round(unit * 0.03)}px;">
      <div style="position:absolute;top:${Math.round(unit * 0.05)}px;right:${Math.round(unit * 0.05)}px;opacity:0.7;">
        ${h.renderRotatingSealSvg("vl-seal", shortName, Math.round(unit * 0.15), h.pickInk(c.accent))}
      </div>
      ${s8Logo.html}
      <div id="vl-out-tag" style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.025)}px;font-weight:700;letter-spacing:0.16em;color:${h.pickInk(c.accent)};opacity:0.82;">
        ${h.escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const s8Js = `
    ${s8Logo.js(cuts[7], dur(7) * 0.78)}
    tl.fromTo("#vl-out-tag", { y: 12, opacity: 0 }, { y: 0, opacity: 0.85, duration: ${h.r(dur(7) * 0.45)}, ease: "power3.out" }, ${h.r(cuts[7] + dur(7) * 0.3)});
    tl.fromTo("#vl-seal-svg", { rotation: 0 }, { rotation: 90, duration: ${h.r(dur(7))}, ease: "none" }, ${h.r(cuts[7])});
  `;

  return {
    bg: c.light,
    extraCss: "",
    extraSvgDefs,
    beats: [
      { id: "vl1", start: cuts[0], duration: dur(0), html: s1Html, js: s1Js },
      { id: "vl2", start: cuts[1], duration: dur(1), html: s2Html, js: s2Js },
      { id: "vl3", start: cuts[2], duration: dur(2), html: s3Html, js: s3Js },
      { id: "vl4", start: cuts[3], duration: dur(3), html: s4Html, js: s4Js },
      { id: "vl5", start: cuts[4], duration: dur(4), html: s5Html, js: s5Js },
      { id: "vl6", start: cuts[5], duration: dur(5), html: s6Html, js: s6Js },
      { id: "vl7", start: cuts[6], duration: dur(6), html: s7Html, js: s7Js },
      { id: "vl8", start: cuts[7], duration: dur(7), html: s8Html, js: s8Js },
    ],
  };
}

// ============================================================================
// PRESET 5 V3: DARK SPOTLIGHT (9 Cinematic Shots — Framer Dark Luxury)
// ============================================================================

export function buildDarkSpotlightV3(
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers
): V3CompositionParts {
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const logoWhite = h.resolveLogoForSurface(input, "#06070A");
  const cuts = [0, 0.13, 0.24, 0.36, 0.47, 0.6, 0.7, 0.82, 0.9, 1.0].map((p) => p * D);
  const dur = (i: number) => cuts[i + 1] - cuts[i];
  const menuItems = [
    input.values[0] || "LAUNCH",
    input.values[1] || "CRAFT",
    input.values[2] || "IDENTITY",
    input.values[3] || "SYSTEM",
  ];

  const ambientGlow = `
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%, ${h.withAlpha(c.accent, 0.28)}, ${h.withAlpha(c.dark, 0.14)} 52%, transparent 78%);pointer-events:none;"></div>
  `;

  // Shot 1: Soft Crossing Volumetric Light Beams + 3D Rim-Lit Emblem + Sheen Logo
  const embS = Math.round(unit * 0.44);
  const d1Logo = h.renderMaskedSheenLogo({
    id: "ds3-emb-logo",
    logo: logoWhite,
    fallbackText: shortName,
    widthPx: Math.round(embS * 0.72),
    heightPx: Math.round(embS * 0.52),
    fillColor: c.accent,
    inkColor: "#FFFFFF",
    fontSizePx: Math.round(unit * 0.08),
  });
  const s1Html = `
    <div class="abs-fill center-flex" style="background:#06070A;perspective:1100px;">
      ${ambientGlow}
      <div id="ds3-bl" style="position:absolute;width:${Math.round(unit * 0.28)}px;height:${H * 2.2}px;background:linear-gradient(90deg, transparent, ${h.withAlpha(c.accent, 0.44)}, transparent);filter:blur(26px);transform:rotate(-24deg);"></div>
      <div id="ds3-br" style="position:absolute;width:${Math.round(unit * 0.28)}px;height:${H * 2.2}px;background:linear-gradient(90deg, transparent, ${h.withAlpha(c.accent, 0.44)}, transparent);filter:blur(26px);transform:rotate(24deg);"></div>
      <div id="ds3-emb" style="width:${embS}px;height:${embS}px;border-radius:${Math.round(embS * 0.24)}px;background:rgba(255,255,255,0.06);border:2.5px solid ${h.withAlpha(c.accent, 0.85)};box-shadow:0 0 70px ${h.withAlpha(c.accent, 0.45)}, inset 0 1px 0 rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(14px);">
        ${d1Logo.html}
      </div>
    </div>
  `;
  const s1Js = `
    tl.fromTo("#ds3-bl", { x: -${Math.round(W * 0.58)} }, { x: ${Math.round(W * 0.58)}, duration: ${h.r(dur(0))}, ease: "expo.inOut" }, ${h.r(cuts[0])});
    tl.fromTo("#ds3-br", { x: ${Math.round(W * 0.58)} }, { x: -${Math.round(W * 0.58)}, duration: ${h.r(dur(0))}, ease: "expo.inOut" }, ${h.r(cuts[0])});
    tl.fromTo("#ds3-emb", { scale: 0.42, rotateY: -40, opacity: 0 }, { scale: 1, rotateY: 14, opacity: 1, duration: ${h.r(dur(0) * 0.82)}, ease: "back.out(1.4)" }, ${h.r(cuts[0] + 0.04)});
    ${d1Logo.js(cuts[0] + dur(0) * 0.2, dur(0) * 0.68)}
  `;

  // Shot 2: Framer Ref 2 Shot 7 — Holographic Neon-Rimmed Glass Wireframe + Ripples!
  const s2Html = `
    <div class="abs-fill center-flex" style="background:#030408;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, rgba(56,189,248,0.24), ${h.withAlpha(c.accent, 0.16)} 45%, transparent 74%);"></div>
      ${[0, 1, 2]
        .map(
          (i) =>
            `<div id="ds3-rip-${i}" style="position:absolute;width:${Math.round(unit * 0.34)}px;height:${Math.round(unit * 0.34)}px;border-radius:50%;border:2px solid #38bdf8;box-shadow:0 0 20px rgba(56,189,248,0.5);"></div>`
        )
        .join("")}
      <div id="ds3-holo-box" style="position:relative;z-index:2;width:${Math.round(unit * 0.48)}px;height:${Math.round(unit * 0.48)}px;border-radius:36px;border:2px solid #38bdf8;background:linear-gradient(135deg, rgba(56,189,248,0.14), rgba(168,85,247,0.12));box-shadow:0 0 50px rgba(56,189,248,0.45), inset 0 0 30px rgba(168,85,247,0.28);display:flex;align-items:center;justify-content:center;padding:14%;">
        ${logoWhite.src ? `<img src="${logoWhite.src}" style="width:100%;height:100%;object-fit:contain;${logoWhite.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.09)}px;font-weight:900;color:#fff;">${h.escHtml(shortName)}</div>`}
      </div>
    </div>
  `;
  const s2Js = `
    ${[0, 1, 2].map((i) => `tl.fromTo("#ds3-rip-${i}", { scale: 0.65, opacity: 0.85 }, { scale: 3, opacity: 0, duration: ${h.r(dur(1) * 0.8)}, ease: "power2.out" }, ${h.r(cuts[1] + i * dur(1) * 0.18)});`).join("\n")}
    tl.fromTo("#ds3-holo-box", { scale: 0.78, rotateZ: -6, opacity: 0 }, { scale: 1.04, rotateZ: 0, opacity: 1, duration: ${h.r(dur(1) * 0.8)}, ease: "expo.out" }, ${h.r(cuts[1])});
  `;

  // Shot 3: 3D Iridescent Prismatic Chrome Logo Rotating on Pitch Black!
  const d3Chrome = h.renderIridescentChromeLogo({
    id: "ds3-chrome",
    logo: logoWhite,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.68),
    heightPx: Math.round(unit * 0.36),
    accentColor: c.accent,
    fontSizePx: Math.round(unit * 0.12),
  });
  const s3Html = `
    <div class="abs-fill center-flex" style="background:#05060A;perspective:1100px;">
      ${ambientGlow}
      ${d3Chrome.html}
    </div>
  `;
  const s3Js = d3Chrome.js(cuts[2], dur(2));

  // Shot 4: Dark Millimeter Graph-Paper Selection-Box Wordmark Assembly!
  const d4Graph = h.renderGraphPaperWordmark({
    id: "ds3-gp",
    text: input.brandName,
    accentColor: c.accent,
    darkMode: true,
    unit,
  });
  const s4Html = d4Graph.html;
  const s4Js = d4Graph.js(cuts[3], dur(3));

  // Shot 5: Pixel-Perfect Floating Dark Glass Command Menu + Gliding Accent Pill + Cursor
  const menuW = Math.round(unit * 0.66);
  const rowH = Math.round(unit * 0.114);
  const padM = 16;
  const s5Html = `
    <div class="abs-fill center-flex" style="background:#06070A;">
      ${ambientGlow}
      <div style="width:${menuW}px;padding:${padM}px;border-radius:26px;background:rgba(255,255,255,0.06);border:1.5px solid rgba(255,255,255,0.18);backdrop-filter:blur(24px);position:relative;box-shadow:0 36px 80px rgba(0,0,0,0.65);">
        <div id="ds3-pill" style="position:absolute;left:${padM}px;right:${padM}px;top:${padM}px;height:${rowH}px;border-radius:16px;background:${c.accent};box-shadow:0 10px 28px ${h.withAlpha(c.accent, 0.45)};"></div>
        ${menuItems
          .map(
            (item, i) => `
          <div style="position:relative;z-index:2;height:${rowH}px;padding:0 26px;display:flex;align-items:center;justify-content:space-between;font-family:var(--font-mono);font-size:${Math.round(rowH * 0.34)}px;font-weight:700;color:${i === menuItems.length - 1 ? h.pickInk(c.accent) : "rgba(255,255,255,0.88)"};">
            <span>${h.escHtml(item.toUpperCase())}</span>
            <span style="opacity:0.45;font-size:${Math.round(rowH * 0.24)}px;">0${i + 1}</span>
          </div>`
          )
          .join("")}
        <svg id="ds3-cur" viewBox="0 0 32 32" style="position:absolute;right:34px;top:${Math.round(padM + rowH * 0.35)}px;width:${Math.round(unit * 0.048)}px;height:${Math.round(unit * 0.048)}px;z-index:5;">
          <polygon points="2,2 28,12 16,17 11,29" fill="#FFFFFF" stroke="#111316" stroke-width="2"/>
        </svg>
      </div>
    </div>
  `;
  const travelY = rowH * (menuItems.length - 1);
  const s5Js = `
    tl.fromTo("#ds3-pill", { y: 0 }, { y: ${travelY}, duration: ${h.r(dur(4) * 0.84)}, ease: "expo.inOut" }, ${h.r(cuts[4] + 0.04)});
    tl.fromTo("#ds3-cur", { y: 0 }, { y: ${travelY}, duration: ${h.r(dur(4) * 0.84)}, ease: "expo.inOut" }, ${h.r(cuts[4] + 0.04)});
  `;

  // Shot 6: Rapid 4-Beat High-Contrast Strobe Cuts
  const strobes = [
    { bg: c.accent, txt: input.brandName.toUpperCase() },
    { bg: "#06070A", txt: (input.values[0] || "CRAFT").toUpperCase() },
    { bg: "#FFFFFF", txt: (input.values[1] || "BOLD").toUpperCase() },
    { bg: c.accent, txt: (input.statementLines[0] || input.brandName).toUpperCase() },
  ];
  const stStep = dur(5) / strobes.length;
  const s6Html = `
    <div class="abs-fill">
      ${strobes
        .map(
          (st, i) => `
        <div id="ds3-st-${i}" style="position:absolute;inset:0;background:${st.bg};display:flex;align-items:center;justify-content:center;">
          <div id="ds3-st-t-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.12)}px;font-weight:900;color:${h.pickInk(st.bg)};letter-spacing:-0.03em;text-align:center;padding:0 6%;">${h.escHtml(st.txt)}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
  const s6Js = strobes
    .map(
      (_, i) => `
    tl.fromTo("#ds3-st-${i}", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, ${h.r(cuts[5] + i * stStep)});
    tl.fromTo("#ds3-st-t-${i}", { scale: 1.24 }, { scale: 1, duration: ${h.r(stStep * 0.85)}, ease: "expo.out" }, ${h.r(cuts[5] + i * stStep)});
  `
    )
    .join("\n");

  // Shot 7: 3D Floating Glass Mockup Card + Integrated Bottom HUD Bar + Glare
  const cardW = Math.round(W * 0.82);
  const cardH = Math.round(H * 0.54);
  const s7Html = `
    <div class="abs-fill center-flex" style="background:#06070A;perspective:1200px;">
      ${ambientGlow}
      <div id="ds3-card" style="width:${cardW}px;height:${cardH}px;border-radius:28px;background:#12141A;border:2px solid ${h.withAlpha(c.accent, 0.72)};box-shadow:0 36px 90px ${h.withAlpha(c.accent, 0.32)};position:relative;overflow:hidden;">
        ${
          input.mockupRelPaths[0]
            ? `<img id="ds3-mock" src="${input.mockupRelPaths[0]}" style="width:100%;height:100%;object-fit:cover;" alt="">`
            : `<div style="width:100%;height:100%;background:radial-gradient(circle at 30% 20%, ${c.accent}, ${c.dark});display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-size:${Math.round(unit * 0.08)}px;font-weight:900;color:#fff;">${h.escHtml(input.brandName)}</div>`
        }
        <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(6,7,10,0.88) 0%, rgba(6,7,10,0.08) 45%, transparent 100%);"></div>
        <div id="ds3-hud" style="position:absolute;left:20px;right:20px;bottom:20px;padding:16px 22px;border-radius:18px;background:rgba(12,14,18,0.78);border:1px solid rgba(255,255,255,0.18);backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:space-between;gap:14px;">
          <div>
            <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.032)}px;font-weight:800;color:#FFFFFF;">${h.escHtml(input.cards[0]?.title || input.brandName)}</div>
            <div style="font-size:${Math.round(unit * 0.02)}px;color:rgba(255,255,255,0.65);margin-top:2px;">${h.escHtml(input.cards[0]?.subtitle || input.tagline)}</div>
          </div>
          <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:800;padding:8px 14px;border-radius:999px;background:${c.accent};color:${h.pickInk(c.accent)};white-space:nowrap;">${h.escHtml(input.cards[0]?.badge || "LIVE")}</span>
        </div>
        <div id="ds3-glare" style="position:absolute;top:-20%;bottom:-20%;left:-60%;width:45%;background:linear-gradient(110deg, transparent, rgba(255,255,255,0.22), transparent);pointer-events:none;"></div>
      </div>
    </div>
  `;
  const s7Js = `
    tl.fromTo("#ds3-card", { y: 60, rotateX: 10, rotateY: -8, opacity: 0 }, { y: 0, rotateX: 3, rotateY: 5, opacity: 1, duration: ${h.r(dur(6) * 0.8)}, ease: "expo.out" }, ${h.r(cuts[6])});
    tl.fromTo("#ds3-mock", { scale: 1.04 }, { scale: 1.12, duration: ${h.r(dur(6))}, ease: "none" }, ${h.r(cuts[6])});
    tl.fromTo("#ds3-hud", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur(6) * 0.45)}, ease: "expo.out" }, ${h.r(cuts[6] + dur(6) * 0.2)});
    tl.fromTo("#ds3-glare", { xPercent: 0 }, { xPercent: 420, duration: ${h.r(dur(6) * 0.82)}, ease: "power2.inOut" }, ${h.r(cuts[6] + dur(6) * 0.14)});
  `;

  // Shot 8: Framer Ref 2 Shot 14 — Circular Dark App Badge Flip + Accent Ring Pulse!
  const badgeS = Math.round(unit * 0.34);
  const s8Html = `
    <div class="abs-fill center-flex" style="background:#3A3C42;perspective:1000px;">
      <div id="ds3-badge-ring" style="position:absolute;width:${badgeS + 32}px;height:${badgeS + 32}px;border-radius:50%;border:3px solid ${c.accent};"></div>
      <div id="ds3-badge" style="width:${badgeS}px;height:${badgeS}px;border-radius:50%;background:#06070A;border:2px solid rgba(255,255,255,0.22);box-shadow:0 28px 60px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:18%;">
        ${logoWhite.src ? `<img src="${logoWhite.src}" style="width:100%;height:100%;object-fit:contain;${logoWhite.filterCss}" alt="">` : `<span style="font-family:var(--font-head);font-size:${Math.round(unit * 0.08)}px;font-weight:900;color:#fff;">${h.escHtml(shortName.slice(0, 2))}</span>`}
      </div>
    </div>
  `;
  const s8Js = `
    tl.fromTo("#ds3-badge", { scale: 0.4, rotateY: -90, opacity: 0 }, { scale: 1, rotateY: 0, opacity: 1, duration: ${h.r(dur(7) * 0.72)}, ease: "back.out(1.5)" }, ${h.r(cuts[7])});
    tl.fromTo("#ds3-badge-ring", { scale: 0.75, opacity: 0.9 }, { scale: 1.45, opacity: 0, duration: ${h.r(dur(7) * 0.85)}, ease: "power2.out" }, ${h.r(cuts[7] + dur(7) * 0.15)});
  `;

  // Shot 9: Volumetric Blurred Spotlight Cone + Crisp White Logo Sheen + Tagline Outro
  const d9Logo = h.renderMaskedSheenLogo({
    id: "ds3-final",
    logo: logoWhite,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.64),
    heightPx: Math.round(unit * 0.3),
    fillColor: c.accent,
    inkColor: "#FFFFFF",
    fontSizePx: Math.round(unit * 0.11),
  });
  const s9Html = `
    <div class="abs-fill center-flex" style="background:#06070A;flex-direction:column;gap:${Math.round(unit * 0.036)}px;">
      <div id="ds3-cone" style="position:absolute;top:-10%;left:50%;margin-left:-${Math.round(W * 0.45)}px;width:${Math.round(W * 0.9)}px;height:${Math.round(H * 0.95)}px;background:radial-gradient(ellipse at 50% 0%, ${h.withAlpha(c.accent, 0.52)} 0%, ${h.withAlpha(c.accent, 0.16)} 46%, transparent 74%);filter:blur(32px);pointer-events:none;"></div>
      <div style="position:relative;z-index:2;">${d9Logo.html}</div>
      <div id="ds3-tag" style="position:relative;z-index:2;font-family:var(--font-mono);font-size:${Math.round(unit * 0.025)}px;letter-spacing:0.18em;text-transform:uppercase;color:rgba(255,255,255,0.78);text-align:center;padding:0 10%;">
        ${h.escHtml(input.tagline || input.brandName)}
      </div>
    </div>
  `;
  const s9Js = `
    tl.fromTo("#ds3-cone", { opacity: 0, scaleY: 0.5, transformOrigin: "top center" }, { opacity: 1, scaleY: 1, duration: ${h.r(dur(8) * 0.65)}, ease: "expo.out" }, ${h.r(cuts[8])});
    ${d9Logo.js(cuts[8] + dur(8) * 0.08, dur(8) * 0.78)}
    tl.fromTo("#ds3-tag", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur(8) * 0.48)}, ease: "power3.out" }, ${h.r(cuts[8] + dur(8) * 0.28)});
  `;

  return {
    bg: "#06070A",
    extraCss: "",
    beats: [
      { id: "ds3_1", start: cuts[0], duration: dur(0), html: s1Html, js: s1Js },
      { id: "ds3_2", start: cuts[1], duration: dur(1), html: s2Html, js: s2Js },
      { id: "ds3_3", start: cuts[2], duration: dur(2), html: s3Html, js: s3Js },
      { id: "ds3_4", start: cuts[3], duration: dur(3), html: s4Html, js: s4Js },
      { id: "ds3_5", start: cuts[4], duration: dur(4), html: s5Html, js: s5Js },
      { id: "ds3_6", start: cuts[5], duration: dur(5), html: s6Html, js: s6Js },
      { id: "ds3_7", start: cuts[6], duration: dur(6), html: s7Html, js: s7Js },
      { id: "ds3_8", start: cuts[7], duration: dur(7), html: s8Html, js: s8Js },
      { id: "ds3_9", start: cuts[8], duration: dur(8), html: s9Html, js: s9Js },
    ],
  };
}
