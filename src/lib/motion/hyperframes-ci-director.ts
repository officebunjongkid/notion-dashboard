import type { HyperFramesCompositionInput } from "./hyperframes-templates";
import type {
  V3BeatSpec,
  V3Helpers,
  V3ResolvedColors,
} from "./hyperframes-v3-presets";
import type { AdvancedPacingMode, StagedCiAsset } from "./types";

interface CiBuckets {
  logoPages: StagedCiAsset[];
  secondaryLogos: StagedCiAsset[];
  graphicElements: StagedCiAsset[];
  brandCommPages: StagedCiAsset[];
  mockupPages: StagedCiAsset[];
  allKept: StagedCiAsset[];
}

export function groupStagedCiAssets(input: HyperFramesCompositionInput): CiBuckets {
  const staged: StagedCiAsset[] =
    input.ciAssets && input.ciAssets.length > 0
      ? input.ciAssets
      : input.mockupRelPaths.map((relPath, i) => ({
          name: `CI Asset ${i + 1}`,
          relPath,
          category: "mockup",
        }));

  return {
    logoPages: staged.filter((a) => a.category === "logo"),
    secondaryLogos: staged.filter((a) => a.category === "secondary-logo"),
    graphicElements: staged.filter((a) => a.category === "graphic-element"),
    brandCommPages: staged.filter((a) => a.category === "brand-comm"),
    mockupPages: staged.filter((a) => a.category === "mockup"),
    allKept: staged,
  };
}

function easeFor(pacing: AdvancedPacingMode, kind: "out" | "pop"): string {
  if (pacing === "cinematic") return kind === "pop" ? "expo.out" : "power3.out";
  if (pacing === "hyper") return kind === "pop" ? "back.out(2)" : "power4.out";
  return kind === "pop" ? "back.out(1.45)" : "expo.out";
}

function cleanPageLabel(raw: string): string {
  return raw
    .replace(/\.(png|jpe?g|webp|svg|pdf)$/i, "")
    .replace(/[-_]+/g, " ")
    .trim()
    .slice(0, 38);
}

function fitFontSize(text: string, maxPx: number, maxWidthPx: number, charRatio = 0.62): number {
  const len = Math.max(1, text.trim().length);
  const fitted = Math.floor(maxWidthPx / (len * charRatio));
  return Math.max(16, Math.min(Math.round(maxPx), fitted));
}

function getFormatMetrics(W: number, H: number) {
  const isTall = H / W > 1.35; // 9:16 vertical
  const isWide = W / H > 1.35; // 16:9 landscape
  const safePadX = Math.round(W * (isTall ? 0.065 : isWide ? 0.055 : 0.06));
  const safePadY = Math.round(H * (isTall ? 0.08 : isWide ? 0.065 : 0.06));
  return { isTall, isWide, safePadX, safePadY };
}

// ============================================================================
// CI SHOT 1: BRAND BOOK / GUIDELINE EDITORIAL SPREAD (Uncropped, Crisp!)
// ============================================================================

function buildCiBrandCommShot(
  pages: StagedCiAsset[],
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
  const { isTall, isWide, safePadX, safePadY } = getFormatMetrics(W, H);
  const shown = pages.slice(0, 5);
  const step = dur / shown.length;
  const easePop = easeFor(pacing, "pop");
  const frameW = isWide ? Math.round(W * 0.72) : W - safePadX * 2;
  const frameH = Math.round(H * (isTall ? 0.56 : isWide ? 0.66 : 0.62));

  const html = `
    <div class="abs-fill center-flex" style="background:${c.dark};flex-direction:column;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 25% 20%, ${h.withAlpha(c.accent, 0.24)}, transparent 58%);"></div>
      <!-- Top Studio Header -->
      <div style="position:absolute;top:${safePadY}px;left:${safePadX}px;right:${safePadX}px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:var(--font-mono);font-size:${Math.round(unit * (isTall ? 0.017 : 0.019))}px;color:rgba(255,255,255,0.72);letter-spacing:0.12em;text-transform:uppercase;">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">BRAND GUIDELINES · ${h.escHtml(input.brandName)}</span>
        <span style="color:${c.accent};flex-shrink:0;">CI BOOK (${shown.length}P)</span>
      </div>

      <!-- Crisp Gallery Mat Frames cycling through actual Brand Book / CI pages -->
      <div style="position:relative;width:${frameW}px;height:${frameH}px;perspective:1200px;">
        ${shown
          .map(
            (page, i) => `
          <div id="ci-bc-card-${i}" style="position:absolute;inset:0;border-radius:${Math.round(unit * 0.028)}px;background:#FFFFFF;padding:${Math.round(unit * 0.02)}px;box-shadow:0 34px 80px rgba(0,0,0,0.48);display:flex;flex-direction:column;gap:${Math.round(unit * 0.014)}px;opacity:${i === 0 ? 1 : 0};">
            <div style="position:relative;flex:1;overflow:hidden;border-radius:${Math.round(unit * 0.016)}px;background:#F4F4F5;display:flex;align-items:center;justify-content:center;">
              <img src="${page.relPath}" style="width:100%;height:100%;object-fit:contain;" alt="">
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;padding:0 6px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.018)}px;color:#111316;">
              <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:76%;">${h.escHtml(cleanPageLabel(page.name))}</span>
              <span style="font-weight:800;color:${c.accent};">${String(i + 1).padStart(2, "0")} / ${String(shown.length).padStart(2, "0")}</span>
            </div>
          </div>`
          )
          .join("")}
      </div>

      <!-- Bottom Progress Dots -->
      <div style="position:absolute;bottom:${safePadY}px;display:flex;gap:8px;align-items:center;">
        ${shown
          .map(
            (_, i) =>
              `<div id="ci-bc-dot-${i}" style="width:${i === 0 ? 26 : 8}px;height:8px;border-radius:999px;background:${i === 0 ? c.accent : "rgba(255,255,255,0.28)"};"></div>`
          )
          .join("")}
      </div>
    </div>
  `;

  const js = shown
    .map((_, i) => {
      const s = start + i * step;
      return `
        ${i > 0 ? `tl.to("#ci-bc-card-${i - 1}", { x: -${Math.round(W * 0.14)}, rotateY: 12, opacity: 0, duration: ${h.r(Math.min(0.28, step * 0.3))}, ease: "power3.in" }, ${h.r(s)});` : ""}
        tl.fromTo("#ci-bc-card-${i}", { x: ${i === 0 ? 0 : Math.round(W * 0.16)}, y: ${i === 0 ? 40 : 0}, scale: 0.92, rotateY: ${i === 0 ? 0 : -12}, opacity: 0 }, { x: 0, y: 0, scale: 1, rotateY: 0, opacity: 1, duration: ${h.r(Math.min(0.42, step * 0.55))}, ease: "${easePop}" }, ${h.r(s)});
        ${i > 0 ? `tl.to("#ci-bc-dot-${i - 1}", { width: 8, backgroundColor: "rgba(255,255,255,0.28)", duration: 0.18 }, ${h.r(s)});` : ""}
        tl.to("#ci-bc-dot-${i}", { width: 26, backgroundColor: "${c.accent}", duration: 0.22 }, ${h.r(s)});
      `;
    })
    .join("\n");

  return {
    beat: { id: "ci-brand-comm", start, duration: dur, html, js },
    label: `Brand Guidelines (${shown.length}p)`,
    labelTh: `คู่มือ CI แบรนด์ (${shown.length} หน้า)`,
  };
}

// ============================================================================
// CI SHOT 2: GRAPHIC ELEMENTS & SUBMARK KINETIC SYSTEM
// ============================================================================

function buildCiGraphicElementsShot(
  elements: StagedCiAsset[],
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
  const { isTall, isWide, safePadX, safePadY } = getFormatMetrics(W, H);
  const shown = elements.slice(0, 6);
  const easePop = easeFor(pacing, "pop");
  const cols = isWide
    ? Math.min(3, shown.length)
    : shown.length === 1
    ? 1
    : 2;
  const titleSize = fitFontSize(`${input.brandName} System`, unit * (isTall ? 0.056 : 0.064), W - safePadX * 2);

  const html = `
    <div class="abs-fill center-flex" style="background:${c.light};flex-direction:column;padding:${safePadY}px ${safePadX}px;gap:${Math.round(unit * 0.032)}px;">
      <div style="text-align:center;max-width:100%;">
        <div style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.019)}px;font-weight:700;color:${c.accent};letter-spacing:0.16em;text-transform:uppercase;">
          VISUAL ELEMENTS &amp; SUBMARKS
        </div>
        <div style="font-family:var(--font-head);font-size:${titleSize}px;font-weight:900;color:#111316;letter-spacing:-0.03em;margin-top:4px;line-height:1.05;">
          ${h.escHtml(input.brandName)} System
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(${cols}, minmax(0, 1fr));gap:${Math.round(unit * 0.024)}px;width:100%;max-width:${isWide ? Math.round(W * 0.78) : W - safePadX * 2}px;max-height:${Math.round(H * (isTall ? 0.66 : 0.68))}px;align-content:center;">
        ${shown
          .map(
            (el, i) => `
          <div id="ci-ge-${i}" style="aspect-ratio:1/1;border-radius:${Math.round(unit * 0.03)}px;background:${i % 2 === 0 ? "#FFFFFF" : c.dark};border:1.5px solid rgba(17,19,22,0.08);padding:${Math.round(unit * 0.03)}px;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 20px 48px rgba(0,0,0,0.1);overflow:hidden;">
            <img src="${el.relPath}" style="width:100%;height:84%;object-fit:contain;" alt="">
            <div style="margin-top:6px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.015)}px;font-weight:700;color:${i % 2 === 0 ? "#111316" : "#FFFFFF"};opacity:0.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">
              ${h.escHtml(cleanPageLabel(el.name))}
            </div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  const js = shown
    .map(
      (_, i) =>
        `tl.fromTo("#ci-ge-${i}", { scale: 0.45, rotation: ${i % 2 === 0 ? -10 : 10}, y: 36, opacity: 0 }, { scale: 1, rotation: 0, y: 0, opacity: 1, duration: ${h.r(Math.min(0.55, dur * 0.5))}, ease: "${easePop}" }, ${h.r(start + i * Math.min(0.09, (dur * 0.42) / shown.length))});`
    )
    .join("\n");

  return {
    beat: { id: "ci-graphic-elements", start, duration: dur, html, js },
    label: `Brand Graphics (${shown.length})`,
    labelTh: `กราฟิก & ตรารอง (${shown.length} ชิ้น)`,
  };
}

// ============================================================================
// CI SHOT 3: HERO MULTI-MOCKUP BENTO SHOWCASE (3–4 Real Mockups at once!)
// ============================================================================

function buildCiHeroMockupsShot(
  mockups: StagedCiAsset[],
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
  const { isTall, isWide, safePadX, safePadY } = getFormatMetrics(W, H);
  const shown = mockups.slice(0, 4);
  const easePop = easeFor(pacing, "pop");
  const tags = (input.values.length >= 3 ? input.values : ["Brand", "Application", "Identity"]).slice(0, 3);
  const headFs = fitFontSize(`${input.brandName} Applications`, unit * (isTall ? 0.04 : 0.044), W - safePadX * 2 - 150);

  // Format-adaptive grid geometry:
  // 9:16 -> vertical portrait stack / top-hero + 2-up; 16:9 -> horizontal gallery; 4:5 -> balanced 2x2
  let gridCols = "repeat(2, 1fr)";
  let gridRows = "1.15fr 0.85fr";
  if (shown.length === 1) {
    gridCols = "1fr";
    gridRows = "1fr";
  } else if (shown.length === 2) {
    gridCols = isTall ? "1fr" : "repeat(2, 1fr)";
    gridRows = isTall ? "1fr 1fr" : "1fr";
  } else if (shown.length === 3) {
    gridCols = isWide ? "1.3fr 1fr 1fr" : "repeat(2, 1fr)";
    gridRows = isWide ? "1fr" : "1.2fr 0.9fr";
  } else if (isWide) {
    gridCols = "repeat(4, 1fr)";
    gridRows = "1fr";
  }

  const html = `
    <div class="abs-fill" style="background:#F6F5F1;padding:${safePadY}px ${safePadX}px;display:flex;flex-direction:column;gap:${Math.round(unit * 0.022)}px;">
      <!-- Top Bar -->
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <div style="font-family:var(--font-head);font-size:${headFs}px;font-weight:900;color:#111316;letter-spacing:-0.03em;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${h.escHtml(input.brandName)} <span style="color:${c.accent};">Applications</span>
        </div>
        <div style="flex-shrink:0;font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;font-weight:700;padding:6px 12px;border-radius:999px;background:#111316;color:#FFFFFF;">
          ${mockups.length} MOCKUPS
        </div>
      </div>

      <!-- Dynamic Bento Grid displaying 1..4 real mockups -->
      <div style="flex:1;display:grid;grid-template-columns:${gridCols};grid-template-rows:${gridRows};gap:${Math.round(unit * 0.02)}px;min-height:0;">
        ${shown
          .map((m, i) => {
            const spanFull = !isWide && shown.length === 3 && i === 0 ? "grid-column:span 2;" : "";
            return `
            <div id="ci-hm-${i}" style="${spanFull}position:relative;min-height:0;border-radius:${Math.round(unit * 0.024)}px;overflow:hidden;background:${c.dark};box-shadow:0 20px 44px rgba(0,0,0,0.12);">
              <img id="ci-hm-img-${i}" src="${m.relPath}" style="width:100%;height:100%;object-fit:cover;" alt="">
              <div style="position:absolute;left:12px;bottom:12px;background:rgba(17,19,22,0.72);backdrop-filter:blur(10px);color:#FFFFFF;padding:5px 11px;border-radius:999px;font-family:var(--font-mono);font-size:${Math.round(unit * 0.016)}px;font-weight:700;max-width:82%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${h.escHtml(cleanPageLabel(m.name))}
              </div>
            </div>`;
          })
          .join("")}
      </div>

      <!-- Floating Brand Value Pills -->
      <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        ${tags
          .map(
            (t, i) => `
          <div id="ci-hm-pill-${i}" style="padding:8px 16px;border-radius:999px;background:${i === 1 ? c.accent : "#FFFFFF"};color:${i === 1 ? h.pickInk(c.accent) : "#111316"};border:1.5px solid rgba(17,19,22,0.12);font-family:var(--font-head);font-size:${Math.round(unit * 0.024)}px;font-weight:800;box-shadow:0 8px 20px rgba(0,0,0,0.08);">
            ${h.escHtml(t)}
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  const js = [
    ...shown.map(
      (_, i) => `
      tl.fromTo("#ci-hm-${i}", { scale: 0.84, y: 40, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: ${h.r(Math.min(0.55, dur * 0.45))}, ease: "${easePop}" }, ${h.r(start + i * 0.09)});
      tl.fromTo("#ci-hm-img-${i}", { scale: 1.12 }, { scale: 1.0, duration: ${h.r(dur)}, ease: "power2.out" }, ${h.r(start + i * 0.09)});
    `
    ),
    ...tags.map(
      (_, i) =>
        `tl.fromTo("#ci-hm-pill-${i}", { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: ${h.r(Math.min(0.36, dur * 0.3))}, ease: "back.out(1.8)" }, ${h.r(start + dur * 0.25 + i * 0.07)});`
    ),
  ].join("\n");

  return {
    beat: { id: "ci-hero-mockups", start, duration: dur, html, js },
    label: `Mockup Bento (${shown.length})`,
    labelTh: `โชว์ Mockup จริง (${shown.length} ภาพ)`,
  };
}

// ============================================================================
// CI SHOT 4: COMPLETE CI MONTAGE (Cycles through ALL remaining kept assets!)
// ============================================================================

function buildCiCompleteMontageShot(
  assets: StagedCiAsset[],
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
  const { isTall, safePadX, safePadY } = getFormatMetrics(W, H);
  // Show up to 12 kept CI pages/mockups rapidly so EVERY kept page gets real screen time!
  const frames = assets.slice(0, 12);
  const step = dur / frames.length;
  const easeOut = easeFor(pacing, "out");
  const logoOnDark = h.resolveLogoForSurface(input, "#000000");

  const html = `
    <div class="abs-fill center-flex" style="background:#0B0D11;">
      ${frames
        .map((item, i) => {
          const isDocPage = item.category === "brand-comm" || item.category === "logo";
          return `
          <div id="ci-mt-f-${i}" class="abs-fill center-flex" style="opacity:${i === 0 ? 1 : 0};background:${i % 2 === 0 ? c.dark : "#12151C"};">
            ${
              isDocPage
                ? `<div style="width:${W - safePadX * 2}px;height:${Math.round(H * (isTall ? 0.62 : 0.72))}px;border-radius:${Math.round(unit * 0.024)}px;background:#FFFFFF;padding:${Math.round(unit * 0.018)}px;box-shadow:0 30px 70px rgba(0,0,0,0.5);overflow:hidden;">
                     <img id="ci-mt-i-${i}" src="${item.relPath}" style="width:100%;height:100%;object-fit:contain;" alt="">
                   </div>`
                : `<img id="ci-mt-i-${i}" src="${item.relPath}" style="width:100%;height:100%;object-fit:cover;" alt="">
                   <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.06) 45%, rgba(0,0,0,0.55) 100%);"></div>`
            }
            <!-- Crisp Page Caption Bar -->
            <div style="position:absolute;left:${safePadX}px;right:${safePadX}px;bottom:${safePadY}px;display:flex;align-items:center;justify-content:space-between;gap:10px;color:#FFFFFF;font-family:var(--font-mono);font-size:${Math.round(unit * 0.019)}px;">
              <span style="background:rgba(10,12,16,0.72);backdrop-filter:blur(12px);padding:8px 14px;border-radius:999px;font-weight:700;max-width:72%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${h.escHtml(cleanPageLabel(item.name))}
              </span>
              <span style="flex-shrink:0;background:${c.accent};color:${h.pickInk(c.accent)};padding:8px 14px;border-radius:999px;font-weight:800;">
                ${String(i + 1).padStart(2, "0")} / ${String(frames.length).padStart(2, "0")}
              </span>
            </div>
          </div>`;
        })
        .join("")}

      <!-- Subtle Top-Left Brand Watermark Pill -->
      <div style="position:absolute;top:${safePadY}px;left:${safePadX}px;z-index:12;display:flex;align-items:center;gap:10px;background:rgba(10,12,16,0.58);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,0.2);padding:8px 16px;border-radius:999px;">
        ${logoOnDark.src ? `<img src="${logoOnDark.src}" style="height:${Math.round(unit * 0.032)}px;width:auto;object-fit:contain;${logoOnDark.filterCss}" alt="">` : ""}
        <span style="font-family:var(--font-mono);font-size:${Math.round(unit * 0.017)}px;font-weight:700;color:#FFFFFF;letter-spacing:0.12em;">
          CI SHOWCASE
        </span>
      </div>
    </div>
  `;

  const js = frames
    .map((_, i) => {
      const s = start + i * step;
      return `
        ${i > 0 ? `tl.set("#ci-mt-f-${i - 1}", { opacity: 0 }, ${h.r(s)});` : ""}
        tl.set("#ci-mt-f-${i}", { opacity: 1 }, ${h.r(s)});
        tl.fromTo("#ci-mt-i-${i}", { scale: 1.09 }, { scale: 1.0, duration: ${h.r(step)}, ease: "${easeOut}" }, ${h.r(s)});
      `;
    })
    .join("\n");

  return {
    beat: { id: "ci-complete-montage", start, duration: dur, html, js },
    label: `Full CI Montage (${frames.length})`,
    labelTh: `รวมทุกหน้า CI (${frames.length} หน้า)`,
  };
}

// ============================================================================
// DYNAMIC CI DIRECTOR — WEAVES REAL CI ASSETS INTO ANY PRESET TIMELINE!
// ============================================================================

export function applyCiDirectorToBeats(
  beats: V3BeatSpec[],
  customLabels: Record<number, { label: string; labelTh: string }>,
  input: HyperFramesCompositionInput,
  c: V3ResolvedColors,
  W: number,
  H: number,
  h: V3Helpers
): V3BeatSpec[] {
  const buckets = groupStagedCiAssets(input);
  if (buckets.allKept.length === 0 || beats.length < 3) {
    return beats;
  }

  const pacing = input.advancedFx?.pacing || "auto";
  const result = [...beats];

  // Build the list of dynamic CI shots based on what the user ACTUALLY imported & kept
  type ShotBuilder = (start: number, dur: number) => { beat: V3BeatSpec; label: string; labelTh: string };
  const ciShotBuilders: ShotBuilder[] = [];

  // 1. Hero Mockups Bento (if mockups exist, or fallback to allKept)
  const heroPool = buckets.mockupPages.length > 0 ? buckets.mockupPages : buckets.allKept;
  ciShotBuilders.push((s, d) =>
    buildCiHeroMockupsShot(heroPool, s, d, input, c, W, H, h, pacing)
  );

  // 2. Brand Communication / CI Book Spread (if user has brand-comm or logo guideline pages)
  const docPool = [...buckets.brandCommPages, ...buckets.logoPages];
  if (docPool.length > 0) {
    ciShotBuilders.push((s, d) =>
      buildCiBrandCommShot(docPool, s, d, input, c, W, H, h, pacing)
    );
  }

  // 3. Graphic Elements & Secondary Logo Showcase (if user has graphic elements or submarks)
  const graphicPool = [...buckets.graphicElements, ...buckets.secondaryLogos];
  if (graphicPool.length === 0 && input.secondaryLogoRelPath) {
    graphicPool.push({
      name: `${input.brandName} Submark`,
      relPath: input.secondaryLogoRelPath,
      category: "secondary-logo",
    });
  }
  if (graphicPool.length > 0) {
    ciShotBuilders.push((s, d) =>
      buildCiGraphicElementsShot(graphicPool, s, d, input, c, W, H, h, pacing)
    );
  }

  // 4. Complete CI Montage (whenever user kept 3+ assets so EVERY kept page appears!)
  if (buckets.allKept.length >= 3) {
    // Prioritize pages not yet featured in Hero Mockups first, then cycle all kept pages
    const remaining = buckets.allKept.slice(Math.min(2, buckets.allKept.length));
    const montagePool = remaining.length >= 3 ? [...remaining, ...buckets.allKept.slice(0, 2)] : buckets.allKept;
    ciShotBuilders.push((s, d) =>
      buildCiCompleteMontageShot(montagePool, s, d, input, c, W, H, h, pacing)
    );
  }

  // Special case: 3-Act presets (like Bento Swiss) -> Split Act 2 cleanly into CI Showcase beats!
  if (result.length === 3) {
    const act2 = result[1];
    const picked = ciShotBuilders.slice(0, Math.min(3, ciShotBuilders.length));
    const sliceDur = act2.duration / picked.length;
    const injected: V3BeatSpec[] = [];
    picked.forEach((builder, idx) => {
      const built = builder(act2.start + idx * sliceDur, sliceDur);
      injected.push(built.beat);
      customLabels[1 + idx] = { label: built.label, labelTh: built.labelTh };
    });
    // Shift label for original Act 3 (Outro)
    customLabels[1 + picked.length] = { label: "Palette & Outro", labelTh: "คู่สี & ปิดท้าย" };
    return [result[0], ...injected, result[2]];
  }

  // Multi-beat presets (7..12 shots): Preserve Opener (0), Typo/Palette accents, and Outro (last)
  // Place our dynamic CI shots into evenly spaced middle slots (and avoid clobbering custom Advanced FX slots!)
  const total = result.length;
  const candidateSlots: number[] = [];
  for (let i = 1; i < total - 1; i++) {
    // Skip slots explicitly customized by user's Advanced FX so we never overwrite their custom choice
    if (customLabels[i]) continue;
    candidateSlots.push(i);
  }

  // Pick well-distributed slots in the middle/second half (dedicating ~45-55% of shots to REAL CI content!)
  const slotCount = Math.min(ciShotBuilders.length, Math.max(1, candidateSlots.length));
  const chosenSlots: number[] = [];
  for (let k = 0; k < slotCount; k++) {
    const pos = Math.round(((k + 1) / (slotCount + 1)) * (candidateSlots.length - 1));
    const slotIdx = candidateSlots[Math.min(candidateSlots.length - 1, Math.max(0, pos))];
    if (!chosenSlots.includes(slotIdx)) {
      chosenSlots.push(slotIdx);
    }
  }
  // Fill any remaining needed slots from the back of candidateSlots
  for (let i = candidateSlots.length - 1; i >= 0 && chosenSlots.length < slotCount; i--) {
    if (!chosenSlots.includes(candidateSlots[i])) {
      chosenSlots.push(candidateSlots[i]);
    }
  }
  chosenSlots.sort((a, b) => a - b);

  chosenSlots.forEach((slotIdx, k) => {
    const orig = result[slotIdx];
    const built = ciShotBuilders[k](orig.start, orig.duration);
    result[slotIdx] = built.beat;
    customLabels[slotIdx] = { label: built.label, labelTh: built.labelTh };
  });

  return result;
}
