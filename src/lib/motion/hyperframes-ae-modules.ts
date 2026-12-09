import type { HyperFramesCompositionInput } from "./hyperframes-templates";
import type {
  V3BeatSpec,
  V3Helpers,
  V3ResolvedColors,
} from "./hyperframes-v3-presets";
import type {
  AdvancedLogoFx,
  AdvancedMockupFx,
  AdvancedMotionFx,
  AdvancedPacingMode,
  AdvancedPaletteFx,
  AdvancedTransitionFx,
  AdvancedTypoFx,
} from "./types";

function getEase(pacing: AdvancedPacingMode, kind: "inOut" | "out" | "pop"): string {
  if (pacing === "cinematic") {
    if (kind === "pop") return "expo.out";
    if (kind === "inOut") return "power3.inOut";
    return "power3.out";
  }
  if (pacing === "hyper") {
    if (kind === "pop") return "back.out(2.1)";
    if (kind === "inOut") return "expo.inOut";
    return "power4.out";
  }
  // snappy / auto
  if (kind === "pop") return "back.out(1.45)";
  if (kind === "inOut") return "expo.inOut";
  return "expo.out";
}

function fitFontSize(text: string, maxPx: number, maxWidthPx: number, charRatio = 0.62): number {
  const len = Math.max(1, text.trim().length);
  const fitted = Math.floor(maxWidthPx / (len * charRatio));
  return Math.max(18, Math.min(Math.round(maxPx), fitted));
}

function getFmt(W: number, H: number) {
  const isTall = H / W > 1.35;
  const isWide = W / H > 1.35;
  const safePadX = Math.round(W * (isTall ? 0.065 : isWide ? 0.055 : 0.06));
  const safePadY = Math.round(H * (isTall ? 0.08 : isWide ? 0.065 : 0.06));
  return { isTall, isWide, safePadX, safePadY };
}

// ============================================================================
// 1. LOGO FX MODULES
// ============================================================================

export function buildAeLogoShot(
  fx: Exclude<AdvancedLogoFx, "auto">,
  start: number,
  dur: number,
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers,
  pacing: AdvancedPacingMode
): { beat: V3BeatSpec; label: string; labelTh: string } {
  const unit = Math.min(W, H);
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const logoOnDark = h.resolveLogoForSurface(input, "#000000");
  const logoOnLight = h.resolveLogoForSurface(input, "#FFFFFF", true);
  const logoOnAccent = h.resolveLogoForSurface(input, c.accent, false);
  const easeOut = getEase(pacing, "out");
  const easePop = getEase(pacing, "pop");

  if (fx === "center-strobe") {
    // REF 4: Center-Locked Match-Cut Rapid Strobe (4 worlds cycling behind dead-center logo!)
    const { isTall } = getFmt(W, H);
    const m0 = input.mockupRelPaths[0];
    const m1 = input.mockupRelPaths[1] || m0;
    const step = dur / 4;
    const logoSize = Math.round(Math.min(W * 0.34, H * 0.24));

    const html = `
      <div class="abs-fill" style="background:#0A0B0D;">
        <!-- World 1: High-Contrast Monochrome Editorial Photo -->
        <div id="ae-cs-w0" class="abs-fill" style="background:#14161A;">
          ${m0 ? `<img id="ae-cs-img0" src="${m0}" style="width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.18) brightness(0.76);" alt="">` : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 35% 35%, ${h.withAlpha(c.accent, 0.45)}, #0A0B0D 70%);"></div>`}
        </div>
        <!-- World 2: Cream Architectural Alignment Grid -->
        <div id="ae-cs-w1" class="abs-fill" style="background:#FAF9F2;opacity:0;">
          <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;">
            ${[-0.18, -0.1, -0.04, 0.04, 0.1, 0.18]
              .map((off) => `<line x1="${W * (0.5 + off)}" y1="0" x2="${W * (0.5 + off)}" y2="${H}" stroke="rgba(17,19,22,0.14)" stroke-width="1.5"/>`)
              .join("")}
            ${[-0.14, -0.07, 0, 0.07, 0.14]
              .map((off) => `<line x1="0" y1="${H * (0.5 + off)}" x2="${W}" y2="${H * (0.5 + off)}" stroke="rgba(17,19,22,0.14)" stroke-width="1.5"/>`)
              .join("")}
          </svg>
        </div>
        <!-- World 3: Framed Poster / Gallery Mockup -->
        <div id="ae-cs-w2" class="abs-fill center-flex" style="background:#1D2026;opacity:0;">
          <div style="width:${Math.round(W * 0.84)}px;height:${Math.round(H * (isTall ? 0.52 : 0.66))}px;background:#FFFFFF;padding:${Math.round(unit * 0.024)}px;box-shadow:0 36px 80px rgba(0,0,0,0.55);overflow:hidden;">
            ${m1 ? `<img id="ae-cs-img2" src="${m1}" style="width:100%;height:100%;object-fit:cover;filter:contrast(1.06);" alt="">` : `<div style="width:100%;height:100%;background:${c.dark};"></div>`}
          </div>
        </div>
        <!-- World 4: Vibrant Aurora Mesh Gradient + Glassmorphic App Icon Squircle -->
        <div id="ae-cs-w3" class="abs-fill center-flex" style="background:linear-gradient(155deg, ${c.accent} 0%, ${c.secondary} 45%, #07090F 100%);opacity:0;">
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 80% 15%, rgba(255,255,255,0.55), transparent 45%), radial-gradient(circle at 18% 85%, ${h.withAlpha(c.primary, 0.85)}, transparent 55%);"></div>
          <div id="ae-cs-squircle" style="position:relative;width:${Math.round(logoSize * 1.18)}px;height:${Math.round(logoSize * 1.18)}px;border-radius:${Math.round(logoSize * 0.28)}px;background:rgba(255,255,255,0.18);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1.5px solid rgba(255,255,255,0.38);box-shadow:0 28px 64px rgba(0,0,0,0.38);">
            <div style="position:absolute;top:-14px;right:-14px;width:${Math.round(unit * 0.08)}px;height:${Math.round(unit * 0.08)}px;border-radius:999px;background:rgba(255,255,255,0.85);color:#111316;font-family:var(--font-mono);font-size:${Math.round(unit * 0.032)}px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,0.22);">
              ${Math.max(1, input.mockupRelPaths.length)}
            </div>
          </div>
        </div>

        <!-- DEAD-CENTER LOCKED BRAND MARK (Auto-switches light/dark for crisp legibility on every world!) -->
        <div id="ae-cs-logo-light" class="abs-fill center-flex" style="z-index:10;pointer-events:none;">
          <div style="width:${logoSize}px;height:${logoSize}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 12px 32px rgba(0,0,0,0.45));">
            ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.1)}px;font-weight:900;color:#fff;">${h.escHtml(shortName)}</div>`}
          </div>
        </div>
        <div id="ae-cs-logo-dark" class="abs-fill center-flex" style="z-index:11;opacity:0;pointer-events:none;">
          <div style="width:${logoSize}px;height:${logoSize}px;display:flex;align-items:center;justify-content:center;">
            ${logoOnLight.src ? `<img src="${logoOnLight.src}" style="width:100%;height:100%;object-fit:contain;${logoOnLight.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.1)}px;font-weight:900;color:#111316;">${h.escHtml(shortName)}</div>`}
          </div>
        </div>
      </div>
    `;

    const js = `
      tl.fromTo("#ae-cs-logo-light", { scale: 0.72, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(step * 0.65)}, ease: "${easePop}" }, ${h.r(start)});
      ${m0 ? `tl.fromTo("#ae-cs-img0", { scale: 1.14 }, { scale: 1.0, duration: ${h.r(step)}, ease: "power2.out" }, ${h.r(start)});` : ""}
      // Beat 2: Architectural Alignment Grid (dark logo active)
      tl.set("#ae-cs-w1", { opacity: 1 }, ${h.r(start + step)});
      tl.set("#ae-cs-logo-light", { opacity: 0 }, ${h.r(start + step)});
      tl.set("#ae-cs-logo-dark", { opacity: 1 }, ${h.r(start + step)});
      tl.fromTo("#ae-cs-logo-dark", { scale: 1.08 }, { scale: 1, duration: ${h.r(step * 0.4)}, ease: "${easeOut}" }, ${h.r(start + step)});
      // Beat 3: Framed Poster Mockup (light logo active)
      tl.set("#ae-cs-w2", { opacity: 1 }, ${h.r(start + step * 2)});
      tl.set("#ae-cs-logo-dark", { opacity: 0 }, ${h.r(start + step * 2)});
      tl.set("#ae-cs-logo-light", { opacity: 1 }, ${h.r(start + step * 2)});
      ${m1 ? `tl.fromTo("#ae-cs-img2", { scale: 1.12 }, { scale: 1.02, duration: ${h.r(step)}, ease: "power2.out" }, ${h.r(start + step * 2)});` : ""}
      // Beat 4: Aurora Glass App Icon Squircle
      tl.set("#ae-cs-w3", { opacity: 1 }, ${h.r(start + step * 3)});
      tl.fromTo("#ae-cs-squircle", { scale: 0.65, rotate: -8 }, { scale: 1, rotate: 0, duration: ${h.r(step * 0.72)}, ease: "${easePop}" }, ${h.r(start + step * 3)});
      tl.fromTo("#ae-cs-logo-light", { scale: 1.12 }, { scale: 0.86, duration: ${h.r(step * 0.72)}, ease: "${easeOut}" }, ${h.r(start + step * 3)});
    `;

    return {
      beat: { id: "ae-logo-strobe", start, duration: dur, html, js },
      label: "Center Match-Cut Strobe",
      labelTh: "โลโก้ Match-Cut 4 โลก",
    };
  }

  if (fx === "kinetic-emblem") {
    // REF 1: Holographik Acid Kinetic Emblem + 3-Row Stacked Typographic Lockup!
    const { isTall } = getFmt(W, H);
    const acid = h.isDark(c.accent) ? "#D4FF7D" : c.accent;
    const emblemSize = Math.round(unit * 0.26);
    const titleSize = fitFontSize(shortName, unit * (isTall ? 0.115 : 0.14), W * 0.58);

    const html = `
      <div class="abs-fill center-flex" style="background:#050608;flex-direction:column;gap:${Math.round(unit * 0.025)}px;">
        <!-- Hero Spinning Geometric Emblem -->
        <div id="ae-ke-hero" style="position:absolute;display:flex;flex-direction:column;align-items:center;gap:${Math.round(unit * 0.03)}px;">
          <svg id="ae-ke-gear" viewBox="0 0 120 120" style="width:${emblemSize}px;height:${emblemSize}px;">
            <path d="M60 6 C72 6 76 16 86 18 C96 20 102 28 102 38 C102 48 112 52 112 60 C112 68 102 72 102 82 C102 92 96 100 86 102 C76 104 72 114 60 114 C48 114 44 104 34 102 C24 100 18 92 18 82 C18 72 8 68 8 60 C8 52 18 48 18 38 C18 28 24 20 34 18 C44 16 48 6 60 6 Z" fill="${acid}"/>
            <rect x="44" y="44" width="32" height="32" rx="4" fill="#050608"/>
          </svg>
          <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;color:${acid};letter-spacing:0.22em;text-transform:uppercase;">
            (${h.escHtml(input.brandName.toUpperCase())})
          </div>
        </div>

        <!-- 3-Row Kinetic Stacked Lockup -->
        <div id="ae-ke-stack" style="display:flex;flex-direction:column;align-items:center;gap:${Math.round(unit * 0.018)}px;opacity:0;">
          ${[0, 1, 2]
            .map(
              (row) => `
            <div id="ae-ke-row-${row}" style="display:flex;flex-direction:column;align-items:center;">
              <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.014)}px;color:${h.withAlpha(acid, 0.72)};letter-spacing:0.18em;margin-bottom:4px;">
                ${h.escHtml(input.tagline || "BRAND IDENTITY SYSTEM").toUpperCase()}
              </div>
              <div style="display:flex;align-items:center;gap:${Math.round(unit * 0.022)}px;">
                <span style="display:inline-block;width:${Math.round(titleSize * 0.72)}px;height:${Math.round(titleSize * 0.72)}px;border-radius:16px;border:${Math.round(titleSize * 0.18)}px solid ${acid};"></span>
                <span style="font-family:var(--font-head);font-size:${titleSize}px;font-weight:900;color:${acid};line-height:0.88;letter-spacing:-0.04em;text-transform:uppercase;">
                  ${h.escHtml(shortName)}
                </span>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    const mid = start + dur * 0.44;
    const js = `
      tl.fromTo("#ae-ke-gear", { scale: 0.25, rotation: -90, opacity: 0 }, { scale: 1.15, rotation: 90, opacity: 1, duration: ${h.r(dur * 0.4)}, ease: "${easePop}" }, ${h.r(start)});
      tl.to("#ae-ke-hero", { scale: 0.4, opacity: 0, duration: ${h.r(dur * 0.14)}, ease: "power3.in" }, ${h.r(mid - dur * 0.08)});
      tl.set("#ae-ke-stack", { opacity: 1 }, ${h.r(mid)});
      ${[0, 1, 2]
        .map(
          (row) =>
            `tl.fromTo("#ae-ke-row-${row}", { y: ${row === 0 ? -90 : row === 2 ? 90 : 0}, scale: ${row === 1 ? 0.78 : 0.9}, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: ${h.r(dur * 0.36)}, ease: "${easeOut}" }, ${h.r(mid + row * dur * 0.07)});`
        )
        .join("\n")}
    `;

    return {
      beat: { id: "ae-logo-emblem", start, duration: dur, html, js },
      label: "Kinetic Emblem Stack",
      labelTh: "ตราหมุน & ซ้อน 3 ชั้น",
    };
  }

  if (fx === "blueprint-trace") {
    // REF 3 + Acrea: Oversized Geometric Wireframe Glyph + Bezier Anchor Nodes + Scan
    const initial = shortName.slice(0, 1).toUpperCase();
    const html = `
      <div class="abs-fill center-flex" style="background:#5CA8FF;">
        <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.22;">
          <line x1="${W * 0.25}" y1="0" x2="${W * 0.25}" y2="${H}" stroke="#0A192F" stroke-width="1.5" stroke-dasharray="6 8"/>
          <line x1="${W * 0.5}" y1="0" x2="${W * 0.5}" y2="${H}" stroke="#0A192F" stroke-width="1.5" stroke-dasharray="6 8"/>
          <line x1="${W * 0.75}" y1="0" x2="${W * 0.75}" y2="${H}" stroke="#0A192F" stroke-width="1.5" stroke-dasharray="6 8"/>
          <line x1="0" y1="${H * 0.5}" x2="${W}" y2="${H * 0.5}" stroke="#0A192F" stroke-width="1.5" stroke-dasharray="6 8"/>
        </svg>
        <div id="ae-bp-glyph" style="position:relative;display:flex;align-items:center;justify-content:center;">
          <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.85)}px;font-weight:900;color:transparent;-webkit-text-stroke:2.5px #0B192C;line-height:0.82;">
            ${h.escHtml(initial)}
          </div>
          <svg viewBox="0 0 400 400" style="position:absolute;width:${Math.round(unit * 0.72)}px;height:${Math.round(unit * 0.72)}px;overflow:visible;">
            <path id="ae-bp-path" d="M 90 320 L 90 90 L 290 90 L 290 170 L 175 170 L 175 230 L 265 230 L 265 320 Z" fill="none" stroke="#0B192C" stroke-width="3" stroke-dasharray="1100" stroke-dashoffset="1100"/>
            ${[
              [90, 320],
              [90, 90],
              [290, 90],
              [290, 170],
              [175, 170],
              [265, 320],
            ]
              .map(
                ([cx, cy], idx) =>
                  `<rect id="ae-bp-node-${idx}" x="${cx - 6}" y="${cy - 6}" width="12" height="12" fill="#FFFFFF" stroke="#0B192C" stroke-width="2.5"/>`
              )
              .join("")}
          </svg>
        </div>
        <div id="ae-bp-logo" style="position:absolute;bottom:${Math.round(H * 0.11)}px;background:#0B192C;color:#FFFFFF;padding:12px 24px;border-radius:999px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.024)}px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">
          VECTOR CONSTRUCTION · ${h.escHtml(input.brandName)}
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-bp-glyph", { scale: 1.55, rotation: -6 }, { scale: 1, rotation: 0, duration: ${h.r(dur)}, ease: "${easeOut}" }, ${h.r(start)});
      tl.fromTo("#ae-bp-path", { strokeDashoffset: 1100 }, { strokeDashoffset: 0, duration: ${h.r(dur * 0.78)}, ease: "power2.inOut" }, ${h.r(start + 0.04)});
      tl.fromTo("#ae-bp-logo", { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.45)}, ease: "${easePop}" }, ${h.r(start + dur * 0.35)});
    `;
    return {
      beat: { id: "ae-logo-blueprint", start, duration: dur, html, js },
      label: "Vector Anchor Blueprint",
      labelTh: "เส้นเวกเตอร์ Blueprint",
    };
  }

  if (fx === "chrome-3d") {
    const chrome = h.renderIridescentChromeLogo({
      id: "ae-chrome-logo",
      logo: logoOnAccent,
      fallbackText: shortName,
      widthPx: Math.round(unit * 0.66),
      heightPx: Math.round(unit * 0.38),
      accentColor: c.accent,
      fontSizePx: Math.round(unit * 0.14),
    });
    const html = `
      <div class="abs-fill center-flex" style="background:${c.dark};perspective:1100px;">
        <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%, ${h.withAlpha(c.accent, 0.35)}, transparent 62%);"></div>
        ${chrome.html}
      </div>
    `;
    return {
      beat: { id: "ae-logo-chrome", start, duration: dur, html, js: chrome.js(start, dur) },
      label: "3D Iridescent Chrome",
      labelTh: "โลโก้โครเมียม 3D",
    };
  }

  if (fx === "slit-scan") {
    const slit = h.renderSlitScanLogo({
      id: "ae-slit-logo",
      logo: logoOnDark,
      fallbackText: input.brandName,
      widthPx: Math.round(unit * 0.66),
      heightPx: Math.round(unit * 0.34),
      inkColor: "#FFFFFF",
      fontSizePx: Math.round(unit * 0.12),
      spreadPx: Math.round(W * 0.32),
    });
    const html = `
      <div class="abs-fill center-flex" style="background:#06080B;">
        ${slit.html}
      </div>
    `;
    return {
      beat: { id: "ae-logo-slit", start, duration: dur, html, js: slit.js(start, dur) },
      label: "6-Strip Slit-Scan",
      labelTh: "โลโก้ Slit-Scan 6 แถบ",
    };
  }

  // masked-sheen
  const sheen = h.renderMaskedSheenLogo({
    id: "ae-sheen-logo",
    logo: logoOnLight,
    fallbackText: input.brandName,
    widthPx: Math.round(unit * 0.62),
    heightPx: Math.round(unit * 0.34),
    fillColor: c.accent,
    inkColor: "#111316",
    fontSizePx: Math.round(unit * 0.11),
  });
  const html = `
    <div class="abs-fill center-flex" style="background:${c.light};">
      ${sheen.html}
    </div>
  `;
  return {
    beat: { id: "ae-logo-sheen", start, duration: dur, html, js: sheen.js(start, dur) },
    label: "Liquid Mask + Sheen",
    labelTh: "โลโก้น้ำสี & แสงเงา",
  };
}

// ============================================================================
// 2. TYPOGRAPHY FX MODULES
// ============================================================================

export function buildAeTypoShot(
  fx: Exclude<AdvancedTypoFx, "auto">,
  start: number,
  dur: number,
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers,
  pacing: AdvancedPacingMode
): { beat: V3BeatSpec; label: string; labelTh: string } {
  const unit = Math.min(W, H);
  const shortName = input.brandName.split(" ")[0] || input.brandName;
  const easeOut = getEase(pacing, "out");
  const easePop = getEase(pacing, "pop");

  if (fx === "cascade-echo") {
    // REF 1: Holographik Vertical Echo Cascade + Punchy Stacked Agenda Pillars!
    const acid = h.isDark(c.accent) ? "#D4FF7D" : c.accent;
    const pillars = (input.values.length >= 4 ? input.values : ["IDENTITY", "CRAFT", "SYSTEM", "MOTION", "CULTURE"]).slice(0, 5);
    const mid = start + dur * 0.45;
    const html = `
      <div class="abs-fill center-flex" style="background:#050608;">
        <!-- Phase 1: Vertical Stepped Echo Cascade -->
        <div id="ae-ce-p1" style="position:absolute;display:flex;flex-direction:column;align-items:center;">
          <div id="ae-ce-top" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.11)}px;font-weight:900;color:${acid};letter-spacing:-0.03em;text-transform:uppercase;">
            ${h.escHtml(shortName)}
          </div>
          ${[0, 1, 2]
            .map(
              (i) => `
            <div id="ae-ce-echo-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.095)}px;font-weight:800;color:${h.withAlpha(acid, 1 - i * 0.25)};line-height:0.9;letter-spacing:-0.02em;">
              2026
            </div>`
            )
            .join("")}
        </div>
        <!-- Phase 2: Punchy Stacked Brand Pillars -->
        <div id="ae-ce-p2" style="display:flex;flex-direction:column;align-items:center;gap:${Math.round(unit * 0.028)}px;opacity:0;">
          ${pillars
            .map(
              (p, i) => `
            <div id="ae-ce-pil-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.075)}px;font-weight:900;color:${acid};letter-spacing:-0.02em;text-transform:uppercase;line-height:1;">
              ${h.escHtml(p)}
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-ce-top", { scale: 1.35, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(dur * 0.22)}, ease: "${easePop}" }, ${h.r(start)});
      ${[0, 1, 2]
        .map(
          (i) =>
            `tl.fromTo("#ae-ce-echo-${i}", { y: -28, opacity: 0 }, { y: 0, opacity: ${1 - i * 0.25}, duration: ${h.r(dur * 0.2)}, ease: "${easeOut}" }, ${h.r(start + (i + 1) * dur * 0.07)});`
        )
        .join("\n")}
      tl.to("#ae-ce-p1", { y: -60, opacity: 0, duration: ${h.r(dur * 0.12)}, ease: "power3.in" }, ${h.r(mid - dur * 0.06)});
      tl.set("#ae-ce-p2", { opacity: 1 }, ${h.r(mid)});
      ${pillars
        .map(
          (_, i) =>
            `tl.fromTo("#ae-ce-pil-${i}", { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.2)}, ease: "${easeOut}" }, ${h.r(mid + i * dur * 0.075)});`
        )
        .join("\n")}
    `;
    return {
      beat: { id: "ae-typo-cascade", start, duration: dur, html, js },
      label: "Cascade Echo + Agenda",
      labelTh: "ตัวอักษร Echo & ลิสต์",
    };
  }

  if (fx === "bracket-morph") {
    // REF 2: Seed Editorial 【 】 Bracket Reveal + Giant Cropped Specimen Wall!
    const keyWord = input.values[0] || "Craft";
    const bracketFs = fitFontSize(`${keyWord} ${shortName}`, unit * 0.088, W * 0.7);
    const mid = start + dur * 0.48;
    const html = `
      <div class="abs-fill center-flex" style="background:#FAFBF9;">
        <!-- Phase 1: Snapping 【 】 Bracket Concept Reveal -->
        <div id="ae-bm-p1" class="abs-fill center-flex" style="flex-direction:column;gap:${Math.round(unit * 0.04)}px;padding:0 6%;">
          <div style="display:flex;align-items:center;justify-content:center;max-width:100%;font-family:var(--font-head);font-size:${bracketFs}px;font-weight:700;color:#14281D;letter-spacing:-0.03em;">
            <span id="ae-bm-lb" style="display:inline-block;">【</span>
            <span id="ae-bm-in" style="display:inline-block;overflow:hidden;white-space:nowrap;color:${c.accent};padding:0 6px;">${h.escHtml(keyWord)}</span>
            <span id="ae-bm-rb" style="display:inline-block;">】</span>
            <span style="margin-left:10px;">${h.escHtml(shortName)}</span>
          </div>
          <div id="ae-bm-sub" style="font-family:var(--font-body);font-size:${Math.round(unit * 0.028)}px;color:rgba(20,40,29,0.68);text-align:center;max-width:72%;">
            ${h.escHtml(input.headline || input.tagline)}
          </div>
        </div>
        <!-- Phase 2: High-Contrast Giant Cropped Specimen Grid -->
        <div id="ae-bm-p2" class="abs-fill center-flex" style="background:${c.dark};opacity:0;flex-direction:column;gap:4px;overflow:hidden;">
          <div id="ae-bm-row0" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.19)}px;font-weight:700;color:#FFFFFF;white-space:nowrap;line-height:0.92;letter-spacing:-0.03em;">
            AaBbCcDdEeFfGg
          </div>
          <div id="ae-bm-row1" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.19)}px;font-weight:800;color:${c.accent};white-space:nowrap;line-height:0.92;letter-spacing:-0.03em;">
            ${h.escHtml(shortName)} ● ${h.escHtml(input.headingFont)}
          </div>
          <div id="ae-bm-row2" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.19)}px;font-weight:600;color:#FFFFFF;white-space:nowrap;line-height:0.92;letter-spacing:-0.02em;">
            0123456789 ①②③ #&amp;%
          </div>
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-bm-in", { maxWidth: 0, opacity: 0 }, { maxWidth: ${Math.round(W * 0.65)}, opacity: 1, duration: ${h.r(dur * 0.34)}, ease: "${easeOut}" }, ${h.r(start + 0.08)});
      tl.fromTo("#ae-bm-sub", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.28)}, ease: "${easeOut}" }, ${h.r(start + dur * 0.18)});
      tl.set("#ae-bm-p2", { opacity: 1 }, ${h.r(mid)});
      tl.fromTo("#ae-bm-row0", { x: 160 }, { x: -80, duration: ${h.r(dur * 0.52)}, ease: "none" }, ${h.r(mid)});
      tl.fromTo("#ae-bm-row1", { x: -160 }, { x: 80, duration: ${h.r(dur * 0.52)}, ease: "none" }, ${h.r(mid)});
      tl.fromTo("#ae-bm-row2", { x: 140 }, { x: -90, duration: ${h.r(dur * 0.52)}, ease: "none" }, ${h.r(mid)});
    `;
    return {
      beat: { id: "ae-typo-bracket", start, duration: dur, html, js },
      label: "Bracket Morph + Specimen",
      labelTh: "วงเล็บ【 】& Specimen ฟอนต์",
    };
  }

  if (fx === "axis-slider") {
    // REF 3: Tabby 3-Row Kinetic Alphabet Marquee + Interactive Display/Text Font Axis Slider Card!
    const { isTall, isWide } = getFmt(W, H);
    const cardW = Math.round(W * (isTall ? 0.86 : isWide ? 0.54 : 0.82));
    const cardH = Math.round(H * (isTall ? 0.54 : 0.74));
    const cardTitleFs = fitFontSize(input.headingFont, unit * 0.135, cardW * 0.8);
    const mid = start + dur * 0.42;
    const html = `
      <div class="abs-fill center-flex" style="background:#090A0D;">
        <!-- Phase 1: 3-Row Kinetic Alphabet Ticker -->
        <div id="ae-as-p1" class="abs-fill center-flex" style="flex-direction:column;gap:${Math.round(unit * 0.02)}px;">
          <div id="ae-as-r0" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:#D8B4FE;white-space:nowrap;line-height:0.9;">AaBbCcDdEeFfGgHh</div>
          <div id="ae-as-r1" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:${c.accent};white-space:nowrap;line-height:0.9;">KkLlMmNnOoPpQqRr</div>
          <div id="ae-as-r2" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.22)}px;font-weight:900;color:#FFFFFF;white-space:nowrap;line-height:0.9;">SsTtUuVvWwXxYyZz</div>
        </div>
        <!-- Phase 2: Interactive Font Axis Slider Card -->
        <div id="ae-as-p2" class="abs-fill center-flex" style="background:#F7F7F5;opacity:0;">
          <div id="ae-as-card" style="width:${cardW}px;height:${cardH}px;border-radius:${Math.round(unit * 0.04)}px;background:${c.accent};color:${h.pickInk(c.accent)};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(unit * 0.06)}px;box-shadow:0 30px 70px rgba(0,0,0,0.16);padding:8%;">
            <div id="ae-as-title" style="font-family:var(--font-head);font-size:${cardTitleFs}px;font-weight:800;line-height:0.94;text-align:center;letter-spacing:-0.04em;max-width:100%;">
              ${h.escHtml(input.headingFont)}
            </div>
            <div style="display:flex;align-items:center;gap:14px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.022)}px;font-weight:700;opacity:0.85;">
              <span>Display</span>
              <div style="position:relative;width:${Math.round(unit * 0.24)}px;height:4px;border-radius:999px;background:currentColor;opacity:0.4;">
                <div id="ae-as-knob" style="position:absolute;top:-8px;left:0;width:20px;height:20px;border-radius:999px;background:${c.accent};border:3px solid currentColor;"></div>
              </div>
              <span>Text</span>
            </div>
          </div>
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-as-r0", { x: 180 }, { x: -180, duration: ${h.r(dur * 0.44)}, ease: "none" }, ${h.r(start)});
      tl.fromTo("#ae-as-r1", { x: -180 }, { x: 180, duration: ${h.r(dur * 0.44)}, ease: "none" }, ${h.r(start)});
      tl.fromTo("#ae-as-r2", { x: 150 }, { x: -150, duration: ${h.r(dur * 0.44)}, ease: "none" }, ${h.r(start)});
      tl.set("#ae-as-p2", { opacity: 1 }, ${h.r(mid)});
      tl.fromTo("#ae-as-card", { scale: 0.84, y: 50 }, { scale: 1, y: 0, duration: ${h.r(dur * 0.24)}, ease: "${easePop}" }, ${h.r(mid)});
      tl.fromTo("#ae-as-knob", { x: 0 }, { x: ${Math.round(unit * 0.22)}, duration: ${h.r(dur * 0.44)}, ease: "power2.inOut" }, ${h.r(mid + dur * 0.1)});
      tl.fromTo("#ae-as-title", { letterSpacing: "-0.05em", scale: 1.08 }, { letterSpacing: "0.06em", scale: 0.92, duration: ${h.r(dur * 0.44)}, ease: "power2.inOut" }, ${h.r(mid + dur * 0.1)});
    `;
    return {
      beat: { id: "ae-typo-axis", start, duration: dur, html, js },
      label: "Font Axis Slider + Marquee",
      labelTh: "สไลเดอร์ฟอนต์ & แถวตัวอักษร",
    };
  }

  if (fx === "typewriter-macro") {
    const chars = Array.from(shortName.toLowerCase().slice(0, 10));
    const mid = start + dur * 0.45;
    const html = `
      <div class="abs-fill">
        <div id="ae-tm-p1" class="abs-fill center-flex" style="background:#FFFFFF;">
          <div style="display:inline-flex;font-family:var(--font-head);font-size:${Math.round(unit * 0.12)}px;font-weight:800;color:#111316;letter-spacing:-0.04em;">
            ${chars.map((ch, i) => `<span id="ae-tm-c-${i}" style="display:inline-block;">${h.escHtml(ch)}</span>`).join("")}
          </div>
        </div>
        <div id="ae-tm-p2" class="abs-fill center-flex" style="background:#141D22;opacity:0;">
          <div id="ae-tm-macro" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.88)}px;font-weight:900;color:#FFFFFF;white-space:nowrap;letter-spacing:-0.05em;">
            ${h.escHtml(shortName.toLowerCase())}
          </div>
        </div>
      </div>
    `;
    const js = `
      ${chars.map((_, i) => `tl.fromTo("#ae-tm-c-${i}", { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.05 }, ${h.r(start + (i / Math.max(1, chars.length)) * dur * 0.34)});`).join("\n")}
      tl.set("#ae-tm-p2", { opacity: 1 }, ${h.r(mid)});
      tl.fromTo("#ae-tm-macro", { x: ${Math.round(W * 0.38)} }, { x: -${Math.round(W * 0.38)}, duration: ${h.r(dur * 0.55)}, ease: "expo.inOut" }, ${h.r(mid)});
    `;
    return {
      beat: { id: "ae-typo-macro", start, duration: dur, html, js },
      label: "Typewriter + 450% Macro",
      labelTh: "พิมพ์ดีด & ซูม Macro 450%",
    };
  }

  // masked-rise
  const lines = input.statementLines.filter(Boolean);
  const html = `
    <div class="abs-fill center-flex" style="background:${c.light};flex-direction:column;gap:${Math.round(unit * 0.02)}px;padding:10%;">
      ${lines
        .map(
          (line, i) => `
        <div style="overflow:hidden;">
          <div id="ae-mr-l-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.09)}px;font-weight:900;color:${i === 1 ? c.accent : "#111316"};line-height:1.05;text-align:center;letter-spacing:-0.03em;">
            ${h.escHtml(line)}
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
  const js = lines
    .map(
      (_, i) =>
        `tl.fromTo("#ae-mr-l-${i}", { yPercent: 115 }, { yPercent: 0, duration: ${h.r(dur * 0.55)}, ease: "${easeOut}" }, ${h.r(start + i * dur * 0.1)});`
    )
    .join("\n");
  return {
    beat: { id: "ae-typo-rise", start, duration: dur, html, js },
    label: "Editorial Masked Rise",
    labelTh: "ข้อความ Masked Rise",
  };
}

// ============================================================================
// 3. PALETTE FX MODULES
// ============================================================================

export function buildAePaletteShot(
  fx: Exclude<AdvancedPaletteFx, "auto">,
  start: number,
  dur: number,
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers,
  pacing: AdvancedPacingMode
): { beat: V3BeatSpec; label: string; labelTh: string } {
  const unit = Math.min(W, H);
  const swatches = c.swatches.slice(0, 5);
  const easePop = getEase(pacing, "pop");

  if (fx === "glass-swatch-card") {
    // REF 2: Seed Botanical Frosted Glass Swatch Card + Pagination Dots cycling through Brand Palette!
    const { isTall, isWide } = getFmt(W, H);
    const count = Math.min(3, swatches.length);
    const step = dur / count;
    const cardW = Math.round(W * (isTall ? 0.8 : isWide ? 0.44 : 0.66));
    const cardH = Math.round(H * (isTall ? 0.48 : isWide ? 0.66 : 0.54));
    const bgImg = input.mockupRelPaths[0];

    const html = `
      <div class="abs-fill center-flex" style="background:${c.dark};">
        ${bgImg ? `<img id="ae-gsc-bg" src="${bgImg}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.15) brightness(0.75);" alt="">` : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 30% 25%, ${c.accent}, ${c.dark} 75%);"></div>`}
        ${swatches
          .slice(0, count)
          .map(
            (sw, i) => `
          <div id="ae-gsc-card-${i}" style="position:absolute;width:${cardW}px;height:${cardH}px;border-radius:${Math.round(unit * 0.036)}px;background:rgba(255,255,255,0.2);backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px);border:1.5px solid rgba(255,255,255,0.34);padding:${Math.round(unit * 0.03)}px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 32px 72px rgba(0,0,0,0.34);opacity:${i === 0 ? 1 : 0};">
            <div style="width:100%;flex:1;border-radius:${Math.round(unit * 0.024)}px;background:${sw.hex};box-shadow:inset 0 2px 12px rgba(0,0,0,0.12);"></div>
            <div style="display:flex;align-items:flex-end;justify-content:space-between;padding-top:${Math.round(unit * 0.025)}px;color:#FFFFFF;">
              <div>
                <div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.032)}px;font-weight:700;">${h.escHtml(sw.name || sw.role)}</div>
                <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.019)}px;opacity:0.8;">${h.escHtml(sw.hex.toUpperCase())}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;background:rgba(0,0,0,0.28);padding:6px 10px;border-radius:999px;">
                ${swatches
                  .slice(0, count)
                  .map(
                    (_, dIdx) =>
                      `<span style="width:7px;height:7px;border-radius:999px;background:${dIdx === i ? "#FFFFFF" : "rgba(255,255,255,0.35)"};"></span>`
                  )
                  .join("")}
              </div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
    const js = `
      ${bgImg ? `tl.fromTo("#ae-gsc-bg", { scale: 1.12 }, { scale: 1.0, duration: ${h.r(dur)}, ease: "power2.out" }, ${h.r(start)});` : ""}
      ${swatches
        .slice(0, count)
        .map((_, i) => {
          const s = start + i * step;
          return `
            ${i > 0 ? `tl.set("#ae-gsc-card-${i - 1}", { opacity: 0 }, ${h.r(s)});` : ""}
            tl.fromTo("#ae-gsc-card-${i}", { scale: 0.88, y: 30, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: ${h.r(step * 0.55)}, ease: "${easePop}" }, ${h.r(s)});
          `;
        })
        .join("\n")}
    `;
    return {
      beat: { id: "ae-pal-glass", start, duration: dur, html, js },
      label: "Frosted Glass Swatch Card",
      labelTh: "การ์ดสีกระจกฝ้า Botanical",
    };
  }

  if (fx === "color-block-flash") {
    // REF 3: Tabby High-Energy Full-Screen Color-Block Flash Cuts!
    const step = dur / swatches.length;
    const html = `
      <div class="abs-fill">
        ${swatches
          .map(
            (sw, i) => `
          <div id="ae-cbf-${i}" class="abs-fill center-flex" style="background:${sw.hex};color:${h.pickInk(sw.hex)};flex-direction:column;gap:8px;opacity:${i === 0 ? 1 : 0};">
            <div id="ae-cbf-t-${i}" style="font-family:var(--font-head);font-size:${Math.round(unit * 0.14)}px;font-weight:900;letter-spacing:-0.04em;">
              ${h.escHtml(sw.hex.toUpperCase())}
            </div>
            <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.026)}px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;opacity:0.75;">
              ${h.escHtml(sw.name || sw.role)} · ${h.escHtml(input.brandName)}
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
    const js = swatches
      .map((_, i) => {
        const s = start + i * step;
        return `
          ${i > 0 ? `tl.set("#ae-cbf-${i - 1}", { opacity: 0 }, ${h.r(s)});` : ""}
          tl.set("#ae-cbf-${i}", { opacity: 1 }, ${h.r(s)});
          tl.fromTo("#ae-cbf-t-${i}", { scale: 1.24 }, { scale: 1, duration: ${h.r(step * 0.65)}, ease: "${easePop}" }, ${h.r(s)});
        `;
      })
      .join("\n");
    return {
      beat: { id: "ae-pal-flash", start, duration: dur, html, js },
      label: "Color-Block Flash Cuts",
      labelTh: "แฟลชคัตคู่สีเต็มจอ",
    };
  }

  if (fx === "swatch-fan") {
    const cardW = Math.round(Math.min(W * 0.25, H * 0.28));
    const cardH = Math.round(cardW * 1.62);
    const html = `
      <div class="abs-fill center-flex" style="background:${c.light};perspective:1000px;">
        ${swatches
          .map(
            (sw, i) => `
          <div id="ae-sf-${i}" style="position:absolute;width:${cardW}px;height:${cardH}px;border-radius:20px;background:#FFFFFF;padding:12px;box-shadow:0 24px 54px rgba(0,0,0,0.16);transform-origin:50% 92%;display:flex;flex-direction:column;">
            <div style="flex:1;border-radius:12px;background:${sw.hex};"></div>
            <div style="padding-top:10px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.019)}px;font-weight:800;color:#111316;">
              ${h.escHtml(sw.hex.toUpperCase())}
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
    const midIdx = (swatches.length - 1) / 2;
    const js = swatches
      .map((_, i) => {
        const angle = (i - midIdx) * 12;
        const dx = (i - midIdx) * Math.round(W * 0.11);
        return `tl.fromTo("#ae-sf-${i}", { rotation: 0, x: 0, y: 120, opacity: 0 }, { rotation: ${angle}, x: ${dx}, y: 0, opacity: 1, duration: ${h.r(dur * 0.68)}, ease: "${easePop}" }, ${h.r(start + i * 0.05)});`;
      })
      .join("\n");
    return {
      beat: { id: "ae-pal-fan", start, duration: dur, html, js },
      label: "3D Fanned Pantone Deck",
      labelTh: "พัดการ์ดสี Pantone 3D",
    };
  }

  // stagger-bars
  const barH = [52, 74, 62, 48, 68];
  const barW = Math.round(Math.min(unit * 0.145, (W * 0.74) / swatches.length));
  const html = `
    <div class="abs-fill center-flex" style="background:#E5E7EB;gap:2px;">
      ${swatches
        .map(
          (sw, i) => `
        <div id="ae-sb-${i}" style="width:${barW}px;height:${barH[i % barH.length]}%;background:${sw.hex};color:${h.pickInk(sw.hex)};display:flex;align-items:center;justify-content:center;box-shadow:0 16px 36px rgba(0,0,0,0.18);">
          <span style="font-family:var(--font-mono);font-size:${Math.round(barW * 0.2)}px;font-weight:800;transform:rotate(-90deg);white-space:nowrap;">${h.escHtml(sw.hex.toUpperCase())}</span>
        </div>`
        )
        .join("")}
    </div>
  `;
  const js = swatches
    .map(
      (_, i) =>
        `tl.fromTo("#ae-sb-${i}", { y: ${i % 2 === 0 ? -H * 0.8 : H * 0.8} }, { y: 0, duration: ${h.r(dur * 0.58)}, ease: "${easePop}" }, ${h.r(start + i * dur * 0.06)});`
    )
    .join("\n");
  return {
    beat: { id: "ae-pal-bars", start, duration: dur, html, js },
    label: "Staggered HEX Bars",
    labelTh: "แท่งสี HEX สลับบน-ล่าง",
  };
}

// ============================================================================
// 4. MOCKUP & CI SHOWCASE FX MODULES
// ============================================================================

export function buildAeMockupShot(
  fx: Exclude<AdvancedMockupFx, "auto">,
  start: number,
  dur: number,
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers,
  pacing: AdvancedPacingMode
): { beat: V3BeatSpec; label: string; labelTh: string } {
  const unit = Math.min(W, H);
  const mockups = input.mockupRelPaths;
  const easeOut = getEase(pacing, "out");
  const easePop = getEase(pacing, "pop");
  const logoOnDark = h.resolveLogoForSurface(input, "#000000");

  if (fx === "bento-float") {
    // REF 3: Tabby Staggered Bento Photo Collage + Spring Floating UI Pill Badges!
    const m0 = mockups[0];
    const m1 = mockups[1] || m0;
    const m2 = mockups[2] || m1;
    const tags = (input.values.length >= 3 ? input.values : ["Brand System", "Craft +100%", "Identity ✓"]).slice(0, 3);
    const html = `
      <div class="abs-fill" style="background:#F7F7F5;">
        <!-- Card 1 Top-Left -->
        <div id="ae-bf-c0" style="position:absolute;top:7%;left:6%;width:52%;height:34%;border-radius:26px;overflow:hidden;background:${c.dark};box-shadow:0 24px 52px rgba(0,0,0,0.14);">
          ${m0 ? `<img src="${m0}" style="width:100%;height:100%;object-fit:cover;" alt="">` : ""}
        </div>
        <!-- Card 2 Mid-Right -->
        <div id="ae-bf-c1" style="position:absolute;top:30%;right:6%;width:58%;height:36%;border-radius:26px;overflow:hidden;background:${c.primary};box-shadow:0 28px 60px rgba(0,0,0,0.18);border:4px solid #FFFFFF;">
          ${m1 ? `<img src="${m1}" style="width:100%;height:100%;object-fit:cover;" alt="">` : ""}
        </div>
        <!-- Card 3 Bottom-Left -->
        <div id="ae-bf-c2" style="position:absolute;bottom:7%;left:10%;width:56%;height:31%;border-radius:26px;overflow:hidden;background:${c.accent};box-shadow:0 24px 52px rgba(0,0,0,0.16);border:4px solid #FFFFFF;">
          ${m2 ? `<img src="${m2}" style="width:100%;height:100%;object-fit:cover;" alt="">` : ""}
        </div>
        <!-- Floating Spring Pill Badges -->
        <div id="ae-bf-p0" style="position:absolute;top:14%;right:8%;background:#FFFFFF;color:#111316;border:2px solid #111316;border-radius:16px;padding:10px 18px;font-family:var(--font-head);font-size:${Math.round(unit * 0.032)}px;font-weight:800;box-shadow:0 14px 32px rgba(0,0,0,0.14);">
          ${h.escHtml(tags[0])} ★
        </div>
        <div id="ae-bf-p1" style="position:absolute;top:52%;left:7%;background:${c.accent};color:${h.pickInk(c.accent)};border:2px solid #111316;border-radius:16px;padding:10px 18px;font-family:var(--font-head);font-size:${Math.round(unit * 0.032)}px;font-weight:800;box-shadow:0 14px 32px rgba(0,0,0,0.16);">
          ${h.escHtml(tags[1])} ✓
        </div>
        <div id="ae-bf-p2" style="position:absolute;bottom:14%;right:8%;background:#111316;color:#FFFFFF;border-radius:16px;padding:10px 18px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.026)}px;font-weight:700;box-shadow:0 14px 32px rgba(0,0,0,0.22);">
          ${h.escHtml(tags[2])} · 100%
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-bf-c0", { x: -80, y: -40, opacity: 0, scale: 0.88 }, { x: 0, y: 0, opacity: 1, scale: 1, duration: ${h.r(dur * 0.45)}, ease: "${easePop}" }, ${h.r(start)});
      tl.fromTo("#ae-bf-c1", { x: 90, y: 20, opacity: 0, scale: 0.88 }, { x: 0, y: 0, opacity: 1, scale: 1, duration: ${h.r(dur * 0.45)}, ease: "${easePop}" }, ${h.r(start + dur * 0.1)});
      tl.fromTo("#ae-bf-c2", { y: 90, opacity: 0, scale: 0.88 }, { y: 0, opacity: 1, scale: 1, duration: ${h.r(dur * 0.45)}, ease: "${easePop}" }, ${h.r(start + dur * 0.2)});
      tl.fromTo("#ae-bf-p0", { scale: 0, rotate: -10 }, { scale: 1, rotate: -3, duration: ${h.r(dur * 0.34)}, ease: "back.out(2)" }, ${h.r(start + dur * 0.22)});
      tl.fromTo("#ae-bf-p1", { scale: 0, rotate: 10 }, { scale: 1, rotate: 2, duration: ${h.r(dur * 0.34)}, ease: "back.out(2)" }, ${h.r(start + dur * 0.34)});
      tl.fromTo("#ae-bf-p2", { scale: 0, rotate: -8 }, { scale: 1, rotate: -2, duration: ${h.r(dur * 0.34)}, ease: "back.out(2)" }, ${h.r(start + dur * 0.46)});
    `;
    return {
      beat: { id: "ae-mock-bento", start, duration: dur, html, js },
      label: "Bento Collage + Pill Badges",
      labelTh: "คอลลาจ Bento + แท็กเด้ง",
    };
  }

  if (fx === "match-cut-strobe") {
    // REF 4: Rapid Rhythmic Match-Cut cycling all kept CI mockups behind a center glass brand badge!
    const frames = mockups.length > 0 ? mockups.slice(0, 8) : [undefined, undefined, undefined, undefined];
    const step = dur / frames.length;
    const badgeS = Math.round(unit * 0.28);
    const html = `
      <div class="abs-fill center-flex" style="background:#0A0B0D;">
        ${frames
          .map(
            (src, i) => `
          <div id="ae-mcs-f-${i}" class="abs-fill" style="opacity:${i === 0 ? 1 : 0};background:${i % 2 === 0 ? c.dark : c.accent};">
            ${src ? `<img id="ae-mcs-i-${i}" src="${src}" style="width:100%;height:100%;object-fit:cover;" alt="">` : `<div style="position:absolute;inset:0;background:linear-gradient(135deg, ${c.dark}, ${c.accent});"></div>`}
            <div style="position:absolute;inset:0;background:radial-gradient(circle, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.45) 100%);"></div>
          </div>`
          )
          .join("")}
        <div id="ae-mcs-badge" style="position:relative;z-index:10;width:${badgeS}px;height:${badgeS}px;border-radius:${Math.round(badgeS * 0.26)}px;background:rgba(15,18,24,0.42);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1.5px solid rgba(255,255,255,0.38);display:flex;align-items:center;justify-content:center;padding:${Math.round(badgeS * 0.18)}px;box-shadow:0 24px 64px rgba(0,0,0,0.42);">
          ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="width:100%;height:100%;object-fit:contain;${logoOnDark.filterCss}" alt="">` : `<div style="font-family:var(--font-head);font-size:${Math.round(unit * 0.06)}px;font-weight:900;color:#fff;">${h.escHtml(input.brandName.slice(0, 6))}</div>`}
        </div>
      </div>
    `;
    const js = frames
      .map((_, i) => {
        const s = start + i * step;
        return `
          ${i > 0 ? `tl.set("#ae-mcs-f-${i - 1}", { opacity: 0 }, ${h.r(s)});` : ""}
          tl.set("#ae-mcs-f-${i}", { opacity: 1 }, ${h.r(s)});
          ${frames[i] ? `tl.fromTo("#ae-mcs-i-${i}", { scale: 1.1 }, { scale: 1.0, duration: ${h.r(step)}, ease: "power2.out" }, ${h.r(s)});` : ""}
          tl.fromTo("#ae-mcs-badge", { scale: 1.09 }, { scale: 1.0, duration: ${h.r(step * 0.6)}, ease: "${easeOut}" }, ${h.r(s)});
        `;
      })
      .join("\n");
    return {
      beat: { id: "ae-mock-strobe", start, duration: dur, html, js },
      label: "Rapid Match-Cut Loop",
      labelTh: "ตัดสลับ CI จังหวะเร็ว",
    };
  }

  if (fx === "editorial-drift") {
    // REF 2: Seed Full-Bleed Ken Burns + Spatial Scattered Words & Floating Pill Callouts!
    const bg = mockups[0];
    const words = (input.headline || input.tagline || "Come to Life").split(/\s+/).filter(Boolean).slice(0, 3);
    const pills = input.values.slice(0, 2);
    const html = `
      <div class="abs-fill" style="background:${c.dark};">
        ${bg ? `<img id="ae-ed-img" src="${bg}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(0.76);" alt="">` : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 40% 40%, ${c.accent}, ${c.dark} 75%);"></div>`}
        <div id="ae-ed-w0" style="position:absolute;top:14%;left:10%;font-family:var(--font-head);font-size:${Math.round(unit * 0.088)}px;font-weight:700;color:#FFFFFF;letter-spacing:-0.03em;text-shadow:0 8px 24px rgba(0,0,0,0.4);">
          ${h.escHtml(words[0] || "Crafted")}
        </div>
        <div id="ae-ed-w1" style="position:absolute;top:48%;right:11%;font-family:var(--font-head);font-size:${Math.round(unit * 0.088)}px;font-weight:700;color:#FFFFFF;letter-spacing:-0.03em;text-shadow:0 8px 24px rgba(0,0,0,0.4);">
          ${h.escHtml(words[1] || "for")}
        </div>
        <div id="ae-ed-w2" style="position:absolute;bottom:14%;left:22%;font-family:var(--font-head);font-size:${Math.round(unit * 0.095)}px;font-weight:800;color:${c.accent};letter-spacing:-0.03em;text-shadow:0 8px 24px rgba(0,0,0,0.45);">
          ${h.escHtml(words[2] || input.brandName)}
        </div>
        ${pills[0] ? `<div id="ae-ed-p0" style="position:absolute;top:30%;right:14%;padding:10px 22px;border-radius:999px;background:rgba(255,255,255,0.22);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.38);color:#FFFFFF;font-family:var(--font-body);font-size:${Math.round(unit * 0.03)}px;font-weight:600;">${h.escHtml(pills[0])}</div>` : ""}
        ${pills[1] ? `<div id="ae-ed-p1" style="position:absolute;bottom:30%;left:10%;padding:10px 22px;border-radius:999px;background:rgba(255,255,255,0.22);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.38);color:#FFFFFF;font-family:var(--font-body);font-size:${Math.round(unit * 0.03)}px;font-weight:600;">${h.escHtml(pills[1])}</div>` : ""}
      </div>
    `;
    const js = `
      ${bg ? `tl.fromTo("#ae-ed-img", { scale: 1.15 }, { scale: 1.0, duration: ${h.r(dur)}, ease: "power1.out" }, ${h.r(start)});` : ""}
      tl.fromTo("#ae-ed-w0", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.4)}, ease: "${easeOut}" }, ${h.r(start + 0.06)});
      tl.fromTo("#ae-ed-w1", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.4)}, ease: "${easeOut}" }, ${h.r(start + dur * 0.22)});
      tl.fromTo("#ae-ed-w2", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: ${h.r(dur * 0.4)}, ease: "${easeOut}" }, ${h.r(start + dur * 0.36)});
      ${pills[0] ? `tl.fromTo("#ae-ed-p0", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, y: -14, duration: ${h.r(dur * 0.6)}, ease: "${easePop}" }, ${h.r(start + dur * 0.16)});` : ""}
      ${pills[1] ? `tl.fromTo("#ae-ed-p1", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, y: 12, duration: ${h.r(dur * 0.6)}, ease: "${easePop}" }, ${h.r(start + dur * 0.28)});` : ""}
    `;
    return {
      beat: { id: "ae-mock-drift", start, duration: dur, html, js },
      label: "Editorial Drift + Spatial Type",
      labelTh: "ภาพซูม Editorial + แท็กกระจาย",
    };
  }

  if (fx === "cursor-stamp") {
    const { isTall, isWide } = getFmt(W, H);
    const m0 = mockups[0];
    const boxW = Math.round(W * (isTall ? 0.8 : isWide ? 0.56 : 0.76));
    const boxH = Math.round(H * (isTall ? 0.44 : 0.56));
    const html = `
      <div class="abs-fill center-flex" style="background:${c.light};">
        <div style="position:relative;width:${boxW}px;height:${boxH}px;">
          <div id="ae-cs-dim" style="position:absolute;top:-44px;left:0;background:#111316;color:#fff;font-family:var(--font-mono);font-size:${Math.round(unit * 0.02)}px;font-weight:700;padding:6px 14px;border-radius:8px;">
            ${boxW} × ${boxH} px · CI APPLICATION
          </div>
          <div id="ae-cs-frame" style="position:absolute;inset:0;border:3px solid ${c.accent};border-radius:20px;overflow:hidden;background:${c.dark};transform-origin:top left;box-shadow:0 28px 64px rgba(0,0,0,0.2);">
            ${m0 ? `<img src="${m0}" style="width:100%;height:100%;object-fit:cover;" alt="">` : ""}
          </div>
          <svg id="ae-cs-ptr" viewBox="0 0 32 32" style="position:absolute;right:-22px;bottom:-22px;width:${Math.round(unit * 0.056)}px;height:${Math.round(unit * 0.056)}px;">
            <polygon points="2,2 28,12 16,17 11,29" fill="#FACC15" stroke="#111316" stroke-width="2.2"/>
          </svg>
        </div>
      </div>
    `;
    const js = `
      tl.fromTo("#ae-cs-frame", { scale: 0.16, opacity: 0.4 }, { scale: 1, opacity: 1, duration: ${h.r(dur * 0.68)}, ease: "${easePop}" }, ${h.r(start + 0.04)});
      tl.fromTo("#ae-cs-ptr", { x: -${Math.round(boxW * 0.8)}, y: -${Math.round(boxH * 0.8)} }, { x: 0, y: 0, duration: ${h.r(dur * 0.68)}, ease: "${easePop}" }, ${h.r(start + 0.04)});
      tl.fromTo("#ae-cs-dim", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: ${h.r(dur * 0.35)}, ease: "${easeOut}" }, ${h.r(start + dur * 0.35)});
    `;
    return {
      beat: { id: "ae-mock-cursor", start, duration: dur, html, js },
      label: "Golden Cursor Stamp",
      labelTh: "เคอร์เซอร์ลากวาง Mockup",
    };
  }

  // 3d-carousel
  const { isTall, isWide } = getFmt(W, H);
  const strip = mockups.length > 0 ? mockups.slice(0, 5) : [undefined, undefined, undefined];
  const cardW = Math.round(W * (isTall ? 0.64 : isWide ? 0.34 : 0.56));
  const cardH = Math.round(H * (isTall ? 0.44 : 0.56));
  const html = `
    <div class="abs-fill center-flex" style="background:#0B0D11;perspective:1200px;">
      <div id="ae-3d-track" style="display:flex;align-items:center;gap:${Math.round(unit * 0.04)}px;transform:rotateY(-16deg) rotateX(6deg);">
        ${strip
          .map(
            (src, i) => `
          <div style="width:${cardW}px;height:${cardH}px;flex-shrink:0;border-radius:24px;overflow:hidden;background:${i % 2 === 0 ? c.primary : c.accent};border:1.5px solid rgba(255,255,255,0.18);box-shadow:0 34px 70px rgba(0,0,0,0.52);">
            ${src ? `<img src="${src}" style="width:100%;height:100%;object-fit:cover;" alt="">` : ""}
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
  const js = `
    tl.fromTo("#ae-3d-track", { x: ${Math.round(W * 0.55)} }, { x: -${Math.round(W * 0.55)}, duration: ${h.r(dur)}, ease: "power2.inOut" }, ${h.r(start)});
  `;
  return {
    beat: { id: "ae-mock-3d", start, duration: dur, html, js },
    label: "3D Perspective Deck",
    labelTh: "แถบภาพ CI เอียง 3 มิติ",
  };
}

// ============================================================================
// 5. AE TRANSITION ENGINE (Applied to every beat entrance!)
// ============================================================================

export function buildTransitionJsForBeats(
  beats: V3BeatSpec[],
  transitionFx: AdvancedTransitionFx,
  pacing: AdvancedPacingMode,
  W: number,
  h: V3Helpers
): string {
  if (transitionFx === "auto") return "";
  const ease = getEase(pacing, "out");
  const lines: string[] = [];

  beats.forEach((b, idx) => {
    if (idx === 0) return; // Keep opener clean
    const target = `#beat-${b.id}-inner`;
    const td = Math.min(0.36, b.duration * 0.34);

    if (transitionFx === "whip-pan") {
      const dir = idx % 2 === 0 ? 1 : -1;
      lines.push(
        `tl.fromTo("${target}", { x: ${dir * Math.round(W * 0.32)}, skewX: ${dir * 8}, filter: "blur(10px)" }, { x: 0, skewX: 0, filter: "blur(0px)", duration: ${h.r(td)}, ease: "${ease}" }, ${h.r(b.start)});`
      );
    } else if (transitionFx === "iris-mask") {
      lines.push(
        `tl.fromTo("${target}", { clipPath: "circle(8% at 50% 50%)" }, { clipPath: "circle(90% at 50% 50%)", duration: ${h.r(td * 1.15)}, ease: "${ease}" }, ${h.r(b.start)});`
      );
    } else if (transitionFx === "shutter-slice") {
      const fromClip = idx % 2 === 0 ? "inset(0 100% 0 0)" : "inset(100% 0 0 0)";
      lines.push(
        `tl.fromTo("${target}", { clipPath: "${fromClip}" }, { clipPath: "inset(0 0% 0 0)", duration: ${h.r(td)}, ease: "${ease}" }, ${h.r(b.start)});`
      );
    } else if (transitionFx === "flash-cut") {
      lines.push(
        `tl.fromTo("${target}", { scale: 1.07, filter: "brightness(1.85) contrast(1.15)" }, { scale: 1, filter: "brightness(1) contrast(1)", duration: ${h.r(td * 0.72)}, ease: "power3.out" }, ${h.r(b.start)});`
      );
    } else if (transitionFx === "liquid-wipe") {
      lines.push(
        `tl.fromTo("${target}", { clipPath: "inset(0 0 0 100%)", scale: 1.04 }, { clipPath: "inset(0 0 0 0%)", scale: 1, duration: ${h.r(td)}, ease: "${ease}" }, ${h.r(b.start)});`
      );
    }
  });

  return lines.join("\n");
}

// ============================================================================
// 6. POST-PROCESSING & AFTER EFFECTS OVERLAYS
// ============================================================================

export function buildAeOverlays(
  fx: AdvancedMotionFx | undefined,
  beats: V3BeatSpec[],
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers
): { html: string; js: string } {
  const overlays = fx?.overlays;
  const unit = Math.min(W, H);
  const D = input.durationSec;
  const htmlParts: string[] = [];
  const jsParts: string[] = [];

  // 1. Film Grain (default on if overlays not explicitly set)
  if (!overlays || overlays.filmGrain) {
    htmlParts.push(`
      <div style="position:absolute;inset:0;pointer-events:none;z-index:95;opacity:0.042;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E&quot;);"></div>
    `);
  }

  if (!overlays) {
    return { html: htmlParts.join("\n"), js: "" };
  }

  // 2. Optical Vignette (subtle cinematic edge falloff)
  if (overlays.vignette) {
    htmlParts.push(`
      <div style="position:absolute;inset:0;pointer-events:none;z-index:92;background:radial-gradient(circle at 50% 50%, transparent 62%, rgba(0,0,0,0.28) 100%);"></div>
    `);
  }

  // 3. Studio Monitor Scanlines
  if (overlays.scanlines) {
    htmlParts.push(`
      <div style="position:absolute;inset:0;pointer-events:none;z-index:93;opacity:0.12;background:repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 1px, transparent 1px, transparent 4px);"></div>
    `);
  }

  // 4. Ambient Aurora / Light Leak
  if (overlays.ambientAurora) {
    htmlParts.push(`
      <div id="ae-ov-aurora" style="position:absolute;inset:-20%;pointer-events:none;z-index:91;mix-blend-mode:screen;opacity:0.24;background:radial-gradient(circle at 22% 24%, ${c.accent} 0%, transparent 45%), radial-gradient(circle at 78% 76%, ${c.secondary} 0%, transparent 48%);"></div>
    `);
    jsParts.push(
      `tl.fromTo("#ae-ov-aurora", { rotation: 0, scale: 1 }, { rotation: 24, scale: 1.12, duration: ${h.r(D)}, ease: "none" }, 0);`
    );
  }

  // 5. REF 1: Dual 90° Vertical Edge Ticker Strips
  if (overlays.edgeTickers) {
    const tickerText = `${input.brandName.toUpperCase()} · ${input.tagline || "BRAND IDENTITY SYSTEM"} · `.repeat(8);
    const fs = Math.round(unit * 0.015);
    htmlParts.push(`
      <div style="position:absolute;top:0;bottom:0;left:${Math.round(unit * 0.014)}px;width:${Math.round(unit * 0.03)}px;pointer-events:none;z-index:94;overflow:hidden;display:flex;align-items:center;justify-content:center;mix-blend-mode:difference;">
        <div id="ae-ov-tick-l" style="writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;font-family:var(--font-mono);font-size:${fs}px;font-weight:700;letter-spacing:0.16em;color:#FFFFFF;opacity:0.75;">
          ${h.escHtml(tickerText)}
        </div>
      </div>
      <div style="position:absolute;top:0;bottom:0;right:${Math.round(unit * 0.014)}px;width:${Math.round(unit * 0.03)}px;pointer-events:none;z-index:94;overflow:hidden;display:flex;align-items:center;justify-content:center;mix-blend-mode:difference;">
        <div id="ae-ov-tick-r" style="writing-mode:vertical-rl;white-space:nowrap;font-family:var(--font-mono);font-size:${fs}px;font-weight:700;letter-spacing:0.16em;color:#FFFFFF;opacity:0.75;">
          ${h.escHtml(tickerText)}
        </div>
      </div>
    `);
    jsParts.push(
      `tl.fromTo("#ae-ov-tick-l", { y: 0 }, { y: -${Math.round(H * 0.55)}, duration: ${h.r(D)}, ease: "none" }, 0);`,
      `tl.fromTo("#ae-ov-tick-r", { y: -${Math.round(H * 0.55)} }, { y: 0, duration: ${h.r(D)}, ease: "none" }, 0);`
    );
  }

  // 6. Studio HUD Guides + Live Timecode & Frame Counter
  if (overlays.hudGuides) {
    const pad = Math.round(unit * 0.032);
    const fs = Math.round(unit * 0.017);
    htmlParts.push(`
      <div style="position:absolute;inset:0;pointer-events:none;z-index:96;mix-blend-mode:difference;color:#FFFFFF;font-family:var(--font-mono);font-size:${fs}px;font-weight:700;letter-spacing:0.12em;">
        ${h.renderCornerCrosshairs("#FFFFFF", pad)}
        <div style="position:absolute;top:${pad}px;left:${pad + 26}px;display:flex;align-items:center;gap:8px;">
          <span style="width:8px;height:8px;border-radius:999px;background:#EF4444;display:inline-block;"></span>
          <span>REC · ${input.fps}FPS</span>
        </div>
        <div id="ae-ov-tc" style="position:absolute;bottom:${pad}px;right:${pad + 26}px;">00:00:00:00</div>
      </div>
    `);
    jsParts.push(`
      const tcEl = document.getElementById("ae-ov-tc");
      const tcState = { t: 0 };
      tl.to(tcState, {
        t: ${h.r(D)},
        duration: ${h.r(D)},
        ease: "none",
        onUpdate: function () {
          if (!tcEl) return;
          const s = tcState.t;
          const mins = String(Math.floor(s / 60)).padStart(2, "0");
          const secs = String(Math.floor(s % 60)).padStart(2, "0");
          const frm = String(Math.floor((s % 1) * ${input.fps})).padStart(2, "0");
          tcEl.textContent = "00:" + mins + ":" + secs + ":" + frm;
        }
      }, 0);
    `);
  }

  // 7. RGB Chromatic Aberration Micro-Flash synced to every beat cut!
  if (overlays.chromaticPop) {
    htmlParts.push(`
      <div id="ae-ov-rgb" style="position:absolute;inset:0;pointer-events:none;z-index:97;opacity:0;mix-blend-mode:screen;background:linear-gradient(90deg, rgba(255,0,80,0.38) 0%, transparent 18%, transparent 82%, rgba(0,225,255,0.38) 100%);"></div>
    `);
    beats.forEach((b, idx) => {
      if (idx === 0) return;
      jsParts.push(
        `tl.fromTo("#ae-ov-rgb", { opacity: 0.9, x: -6 }, { opacity: 0, x: 0, duration: 0.16, ease: "power3.out" }, ${h.r(b.start)});`
      );
    });
  }

  return {
    html: htmlParts.join("\n"),
    js: jsParts.join("\n"),
  };
}
