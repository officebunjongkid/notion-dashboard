import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import { getFontPairingById } from "./typography";
import type {
  BrandProject,
  MockupCameraMode,
  MockupDesignVariant,
  MockupSceneKey,
} from "./types";

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStarDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfWidth: number,
  color: string,
  alpha = 0.65
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx - 10, y);
  ctx.moveTo(cx + 10, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, y - 5.5);
  ctx.quadraticCurveTo(cx, y, cx + 5.5, y);
  ctx.quadraticCurveTo(cx, y, cx, y + 5.5);
  ctx.quadraticCurveTo(cx, y, cx - 5.5, y);
  ctx.quadraticCurveTo(cx, y, cx, y - 5.5);
  ctx.fill();
  ctx.restore();
}

function drawBrandPatternFill(
  ctx: CanvasRenderingContext2D,
  iconImg: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  tileSize = 44,
  alpha = 0.11
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = alpha;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  ctx.rotate(-0.24);
  const span = Math.max(w, h) * 1.45;
  const step = tileSize * 1.6;
  for (let gx = -span / 2; gx < span / 2; gx += step) {
    for (let gy = -span / 2; gy < span / 2; gy += step) {
      drawImageContain(ctx, iconImg, gx, gy, tileSize, tileSize);
    }
  }
  ctx.restore();
}

function drawQrMatrix(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  const cells = 11;
  const cell = size / cells;
  ctx.save();
  ctx.fillStyle = color;
  const pattern = [
    "11111010111",
    "10001001101",
    "10101010101",
    "10001011001",
    "11111001111",
    "00000010100",
    "10110111010",
    "01001001101",
    "11111010110",
    "10001001001",
    "10101011101",
  ];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if (pattern[r]?.[c] === "1") {
        ctx.fillRect(x + c * cell, y + r * cell, cell - 0.6, cell - 0.6);
      }
    }
  }
  ctx.restore();
}

function slugHandle(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  return clean || "brandstudio";
}

/**
 * 48-strip 3D Cylindrical Mesh Warp for curved packaging (Coffee Cups & Serum Bottles).
 * Bends horizontal artwork along a cosine arc with subtle horizontal foreshortening & optional taper.
 */
function warpCylindrical(
  srcCanvas: HTMLCanvasElement,
  curvePx: number,
  taperBottomRatio = 1.0
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h + Math.ceil(Math.abs(curvePx) * 1.4);
  const ctx = out.getContext("2d");
  if (!ctx) return srcCanvas;

  const strips = 56;
  for (let i = 0; i < strips; i++) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const tm = (t0 + t1) / 2;
    // Map uniform angle [-PI/2 .. +PI/2] to cosine-foreshortened screen X
    const angle0 = (t0 - 0.5) * Math.PI * 0.88;
    const angle1 = (t1 - 0.5) * Math.PI * 0.88;
    const normMax = Math.sin(Math.PI * 0.44);
    const dx0 = w * (0.5 + (0.5 * Math.sin(angle0)) / normMax);
    const dx1 = w * (0.5 + (0.5 * Math.sin(angle1)) / normMax);
    const dw = Math.max(1, dx1 - dx0 + 0.8);

    // Downward cylinder curve (highest at edges, lowest in center)
    const dy = curvePx * Math.cos((tm - 0.5) * Math.PI);
    // Optional slight taper for tapered coffee cup sleeves
    const taperShift = (dx0 - w / 2) * (1 - taperBottomRatio) * 0.5;

    ctx.drawImage(
      srcCanvas,
      t0 * w,
      0,
      Math.max(1, (t1 - t0) * w),
      h,
      dx0 - taperShift * 0.25,
      Math.max(0, dy),
      dw,
      h
    );
  }
  return out;
}

/**
 * True Photoshop Smart-Object Pixel-Level Luminance Compositor:
 * Preserves 100% of the underlying photograph's real material grain, shadows, palm leaf shadows,
 * cotton weave, and specular highlights across BOTH colored prints AND white/dark inks.
 */
function compositePhotoshopSmartObject(
  ctx: CanvasRenderingContext2D,
  artCanvas: HTMLCanvasElement,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    inkOpacity?: number;
    featherPx?: number;
    cylindricalCurve?: number;
    taperBottomRatio?: number;
    circularMask?: boolean;
    roundedMaskRadius?: number;
    trapezoidMask?: { topInset: number; bottomInset: number };
  }
) {
  const rx = Math.max(0, Math.round(opts.x));
  const ry = Math.max(0, Math.round(opts.y));
  const rw = Math.max(1, Math.round(opts.w));
  const rh = Math.max(1, Math.round(opts.h));

  const preparedArt =
    opts.cylindricalCurve && Math.abs(opts.cylindricalCurve) > 0.5
      ? warpCylindrical(
          artCanvas,
          opts.cylindricalCurve,
          opts.taperBottomRatio ?? 1.0
        )
      : artCanvas;

  // Rasterize prepared artwork into exact target bounding box
  const fitCanvas = document.createElement("canvas");
  fitCanvas.width = rw;
  fitCanvas.height = rh;
  const fctx = fitCanvas.getContext("2d");
  if (!fctx) return;

  if (opts.circularMask) {
    fctx.beginPath();
    fctx.arc(rw / 2, rh / 2, Math.min(rw, rh) / 2 - 1, 0, Math.PI * 2);
    fctx.clip();
  } else if (opts.roundedMaskRadius) {
    drawRoundedRect(fctx, 0, 0, rw, rh, opts.roundedMaskRadius);
    fctx.clip();
  } else if (opts.trapezoidMask) {
    const ti = opts.trapezoidMask.topInset;
    const bi = opts.trapezoidMask.bottomInset;
    fctx.beginPath();
    fctx.moveTo(ti, 0);
    fctx.lineTo(rw - ti, 0);
    fctx.lineTo(rw - bi, rh);
    fctx.lineTo(bi, rh);
    fctx.closePath();
    fctx.clip();
  }

  fctx.drawImage(preparedArt, 0, 0, rw, rh);

  const bgImg = ctx.getImageData(rx, ry, rw, rh);
  const artImg = fctx.getImageData(0, 0, rw, rh);
  const bg = bgImg.data;
  const art = artImg.data;

  // Compute 92nd percentile luminance of the underlying blank physical surface
  const lumSamples: number[] = [];
  const stride = Math.max(4, Math.floor((rw * rh) / 2500)) * 4;
  for (let i = 0; i < bg.length; i += stride) {
    const lum = 0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2];
    lumSamples.push(lum);
  }
  lumSamples.sort((a, b) => a - b);
  const lHi = Math.max(
    140,
    lumSamples[Math.floor(lumSamples.length * 0.92)] || 225
  );

  const feather = opts.featherPx ?? 2.5;
  const maxOpacity = opts.inkOpacity ?? 0.94;

  for (let py = 0; py < rh; py++) {
    const edgeY = Math.min(py, rh - 1 - py);
    for (let px = 0; px < rw; px++) {
      const idx = (py * rw + px) * 4;
      const artA = art[idx + 3] / 255;
      if (artA <= 0.002) continue;

      const edgeX = Math.min(px, rw - 1 - px);
      const edgeFade =
        feather > 0 ? Math.min(1, Math.min(edgeX, edgeY) / feather) : 1;
      const effA = artA * maxOpacity * edgeFade;

      const bgR = bg[idx];
      const bgG = bg[idx + 1];
      const bgB = bg[idx + 2];
      const lum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

      // Normalized surface shading factor (preserves palm shadows, cotton weave, cup curvature)
      const lNorm = Math.max(0.28, Math.min(1.06, lum / lHi));
      // Subtle real specular highlight recapture on brightest pixels
      const spec = Math.max(0, lum - lHi * 0.93) * 0.32;

      // Blend artwork color modulated by true surface luminance + micro-grain
      const litR = Math.min(255, art[idx] * lNorm + spec);
      const litG = Math.min(255, art[idx + 1] * lNorm + spec);
      const litB = Math.min(255, art[idx + 2] * lNorm + spec);

      bg[idx] = Math.round(bgR * (1 - effA) + litR * effA);
      bg[idx + 1] = Math.round(bgG * (1 - effA) + litG * effA);
      bg[idx + 2] = Math.round(bgB * (1 - effA) + litB * effA);
    }
  }

  ctx.putImageData(bgImg, rx, ry);
}

/**
 * Apply Camera Framing & Mood Post-Processing (`studio` | `closeup` | `moody`)
 */
function applyCameraAndMood(
  srcCanvas: HTMLCanvasElement,
  cameraMode: MockupCameraMode,
  focusPoint: { cx: number; cy: number }
): HTMLCanvasElement {
  const W = srcCanvas.width;
  const H = srcCanvas.height;
  if (cameraMode === "studio") return srcCanvas;

  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) return srcCanvas;

  if (cameraMode === "closeup") {
    // Editorial 1.38x macro zoom centered cleanly on the hero printed zone
    const zoom = 1.38;
    const cropW = W / zoom;
    const cropH = H / zoom;
    const sx = Math.max(0, Math.min(W - cropW, W * focusPoint.cx - cropW / 2));
    const sy = Math.max(0, Math.min(H - cropH, H * focusPoint.cy - cropH / 2));
    ctx.drawImage(srcCanvas, sx, sy, cropW, cropH, 0, 0, W, H);
    // Subtle editorial crisp vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(15,12,10,0.14)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    return out;
  }

  // "moody" — Warm Espresso / Twilight Bar Aesthetic (inspired by NOVA Night Ratio)
  ctx.drawImage(srcCanvas, 0, 0);
  // Warm espresso grade
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(186, 154, 126, 0.34)";
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Dramatic warm directional spotlight + dark perimeter vignette
  ctx.save();
  const vig = ctx.createRadialGradient(
    W * focusPoint.cx,
    H * focusPoint.cy,
    W * 0.14,
    W * focusPoint.cx,
    H * focusPoint.cy,
    W * 0.68
  );
  vig.addColorStop(0, "rgba(255, 232, 200, 0.08)");
  vig.addColorStop(0.55, "rgba(18, 12, 8, 0.18)");
  vig.addColorStop(1, "rgba(10, 7, 5, 0.62)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  return out;
}

export async function rasterizeLogoToPngDataUrl(
  logoDataUrl: string,
  size = 512
): Promise<string> {
  if (/^data:image\/(?:png|jpeg|webp);base64,/.test(logoDataUrl)) {
    return logoDataUrl;
  }
  const img = await loadImageElement(logoDataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return logoDataUrl;
  const pad = Math.round(size * 0.08);
  drawImageContain(ctx, img, pad, pad, size - pad * 2, size - pad * 2);
  return canvas.toDataURL("image/png");
}

const PHOTO_SRCS: Partial<Record<MockupSceneKey, string>> = {
  "coffee-cup": "/mockups/coffee-cup.jpg",
  "takeaway-box": "/mockups/takeaway-box.jpg",
  "tote-bag": "/mockups/tote-bag.jpg",
  "serum-bottle": "/mockups/serum-bottle.jpg",
  "apparel-tee": "/mockups/apparel-tee.jpg",
  "barista-apron": "/mockups/barista-apron.jpg",
  "storefront-sign": "/mockups/storefront-sign.jpg",
  "business-card": "/mockups/business-card.jpg",
  "lanyard-badge": "/mockups/lanyard-badge.jpg",
  "laptop-desk": "/mockups/laptop-desk.jpg",
};

const SCENE_FOCUS: Record<MockupSceneKey, { cx: number; cy: number }> = {
  "coffee-cup": { cx: 0.5, cy: 0.58 },
  "takeaway-box": { cx: 0.5, cy: 0.53 },
  "tote-bag": { cx: 0.5, cy: 0.54 },
  "serum-bottle": { cx: 0.5, cy: 0.62 },
  "apparel-tee": { cx: 0.5, cy: 0.45 },
  "barista-apron": { cx: 0.5, cy: 0.48 },
  "storefront-sign": { cx: 0.5, cy: 0.5 },
  "business-card": { cx: 0.5, cy: 0.48 },
  "lanyard-badge": { cx: 0.5, cy: 0.64 },
  "laptop-desk": { cx: 0.5, cy: 0.44 },
  "menu-standee": { cx: 0.5, cy: 0.5 },
  "smartphone-ui": { cx: 0.5, cy: 0.5 },
  "sticker-sheet": { cx: 0.5, cy: 0.5 },
};

export function detectPhotoScene(prompt: string): MockupSceneKey {
  const p = prompt.toLowerCase();
  if (/(ผ้ากันเปื้อน|apron|barista)/.test(p)) return "barista-apron";
  if (/(สายคล้อง|บัตรพนักงาน|lanyard|badge|name tag|id card)/.test(p))
    return "lanyard-badge";
  if (/(เมนู|qr|อะคริลิก|standee|menu|acrylic)/.test(p)) return "menu-standee";
  if (/(มือถือ|ไอคอนแอป|สมาร์ทโฟน|smartphone|mobile|app icon|iphone|ios|ig profile)/.test(p))
    return "smartphone-ui";
  if (/(สติกเกอร์|sticker|seal|ไดคัท)/.test(p)) return "sticker-sheet";
  if (/(ขวด|เซรั่ม|เทียน|น้ำมันหอม|bottle|dropper|serum|candle|jar|aroma|skincare)/.test(p))
    return "serum-bottle";
  if (/(แล็ปท็อป|เว็บ|สไลด์|laptop|website|saas|landing)/.test(p))
    return "laptop-desk";
  if (/(แก้ว|กาแฟ|cup|mug|coffee|tumbler|coaster)/.test(p))
    return "coffee-cup";
  if (/(ถุง|กระเป๋า|bag|tote|pouch|shopping|ribbon)/.test(p))
    return "tote-bag";
  if (/(กล่อง|บรรจุภัณฑ์|กิ๊ฟเซ็ต|box|pack|bakery|เบเกอรี่|mailer|gift|takeaway|bowl)/.test(p))
    return "takeaway-box";
  if (/(เสื้อ|โปโล|หมวก|ยูนิฟอร์ม|shirt|tee|hoodie|cap|polo|uniform)/.test(p))
    return "apparel-tee";
  if (/(ป้าย|หน้าร้าน|ธง|ออฟฟิศ|sign|lightbox|billboard|wall|wayfinding|j-flag|plaque|storefront)/.test(p))
    return "storefront-sign";
  if (/(นามบัตร|สมุด|แฟ้ม|การ์ด|card|notebook|stationery|binder|letterhead)/.test(p))
    return "business-card";
  return "tote-bag";
}

interface ArtRenderContext {
  brandName: string;
  brandUpper: string;
  tagline: string;
  shortTagline: string;
  handle: string;
  year: string;
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  light: string;
  headFont: string;
  bodyFont: string;
  imgFull: HTMLImageElement;
  imgWhite: HTMLImageElement;
  imgBlack: HTMLImageElement;
  iconFull: HTMLImageElement;
  iconWhite: HTMLImageElement;
  pickLogo: (bg: string) => HTMLImageElement;
  palette: BrandProject["palette"];
}

/**
 * Generates an offscreen print artwork canvas with 5 RADICALLY DIFFERENT design systems:
 * 1. minimal   -> Asymmetric Swiss Left-Aligned Grid (Ginggaanbai / Kinfolk)
 * 2. signature -> Centered Ornamental Crest & 4-Point Star (NOVA / Sukhara)
 * 3. editorial -> Magazine Poster Typography + Rotated Vertical Label (Mola Mola / Jinling)
 * 4. pattern   -> Full Monogram Wrap + Angled Crisp Stamp Label (KorEekChin / Luxury)
 * 5. bold      -> Full-Color / Diagonal Architectural Slash + High-Contrast Reversed Print
 */
function createPackagingArtCanvas(
  w: number,
  h: number,
  variant: MockupDesignVariant,
  a: ArtRenderContext,
  opts?: {
    compact?: boolean;
    subtitle?: string;
    footerText?: string;
  }
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const pad = Math.round(Math.min(w, h) * (opts?.compact ? 0.08 : 0.1));
  const sub = opts?.subtitle ?? a.shortTagline;
  const foot = opts?.footerText ?? `@${a.handle}  ·  www.${a.handle}.com`;

  if (variant === "minimal") {
    // 1. SWISS LEFT-ALIGNED ASYMMETRIC GRID (Zero centered clutter!)
    // Top-left crisp logo
    drawImageContain(ctx, a.imgFull, pad, pad, w * 0.34, h * 0.24);
    // Top-right index number
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.55;
    ctx.font = `600 ${Math.max(10, Math.round(h * 0.042))}px monospace`;
    ctx.textAlign = "right";
    ctx.fillText(`01 / ${a.year}`, w - pad, pad + Math.round(h * 0.055));

    // Fine Swiss hairline rule across lower third
    const ruleY = h * 0.68;
    ctx.strokeStyle = a.dark;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad, ruleY);
    ctx.lineTo(w - pad, ruleY);
    ctx.stroke();

    // Bottom-left crisp brand typography
    ctx.textAlign = "left";
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = a.dark;
    ctx.font = `700 ${Math.max(12, Math.round(h * 0.068))}px ${a.headFont}`;
    ctx.fillText(a.brandUpper.slice(0, 18), pad, ruleY + Math.round(h * 0.105));

    ctx.globalAlpha = 0.62;
    ctx.font = `500 ${Math.max(9, Math.round(h * 0.04))}px ${a.bodyFont}`;
    ctx.fillText(sub.slice(0, 28), pad, ruleY + Math.round(h * 0.175));

    ctx.globalAlpha = 0.55;
    ctx.font = `500 ${Math.max(8, Math.round(h * 0.034))}px monospace`;
    ctx.fillText(foot.slice(0, 32), pad, h - pad * 0.7);
  } else if (variant === "signature") {
    // 2. LUXURY CREST & DOUBLE FRAME + 4-POINT STAR (NOVA / Sukhara / Jinling)
    ctx.strokeStyle = a.primary;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad * 0.65, pad * 0.65, w - pad * 1.3, h - pad * 1.3);
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad * 0.85, pad * 0.85, w - pad * 1.7, h - pad * 1.7);

    // Subtle oversized watermark in lower right
    ctx.save();
    ctx.globalAlpha = 0.06;
    drawImageContain(ctx, a.iconFull, w * 0.48, h * 0.38, w * 0.6, h * 0.6);
    ctx.restore();

    ctx.globalAlpha = 0.72;
    ctx.fillStyle = a.primary;
    ctx.font = `600 ${Math.max(9, Math.round(h * 0.038))}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(`ESTD. ${a.year}  ✦  SIGNATURE EDITION`, w / 2, pad + Math.round(h * 0.06));

    ctx.globalAlpha = 0.96;
    drawImageContain(ctx, a.imgFull, w * 0.22, h * 0.26, w * 0.56, h * 0.34);

    drawStarDivider(ctx, w / 2, h * 0.66, w * 0.24, a.primary, 0.72);

    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.84;
    ctx.font = `600 ${Math.max(10, Math.round(h * 0.048))}px ${a.bodyFont}`;
    ctx.fillText(sub.slice(0, 28), w / 2, h * 0.75);

    ctx.globalAlpha = 0.58;
    ctx.font = `500 ${Math.max(8, Math.round(h * 0.034))}px monospace`;
    ctx.fillText(foot.slice(0, 34), w / 2, h - pad * 0.95);
  } else if (variant === "editorial") {
    // 3. MAGAZINE POSTER TYPOGRAPHY + VERTICAL ROTATED SIDE-TEXT
    // Left vertical accent stripe
    ctx.fillStyle = a.primary;
    ctx.fillRect(0, 0, Math.max(6, Math.round(w * 0.025)), h);

    // Oversized bold 2-line display typography taking top 58%
    ctx.textAlign = "left";
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.92;
    const bigSize = Math.max(20, Math.round(h * 0.145));
    ctx.font = `900 ${bigSize}px ${a.headFont}`;
    const words = a.brandUpper.split(/\s+/);
    const line1 = words[0] || a.brandUpper.slice(0, 10);
    const line2 = words.slice(1).join(" ") || sub.split(/\s+/).slice(0, 2).join(" ").toUpperCase();
    ctx.fillText(line1.slice(0, 12), pad * 1.1, pad + bigSize * 0.95);
    ctx.fillStyle = a.primary;
    ctx.fillText(line2.slice(0, 14), pad * 1.1, pad + bigSize * 1.98);

    // Rotated vertical side metadata on right edge
    ctx.save();
    ctx.translate(w - pad * 0.65, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.45;
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(8, Math.round(h * 0.034))}px monospace`;
    ctx.fillText(`BRAND IDENTITY  ·  ESTD. ${a.year}  ·  @${a.handle}`, 0, 0);
    ctx.restore();

    // Bottom bar: tagline left + crisp logo anchored bottom-right
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.72;
    ctx.textAlign = "left";
    ctx.font = `500 ${Math.max(9, Math.round(h * 0.042))}px ${a.bodyFont}`;
    ctx.fillText(sub.slice(0, 26), pad * 1.1, h - pad * 1.05);

    ctx.globalAlpha = 0.96;
    drawImageContain(ctx, a.imgFull, w - pad * 1.4 - w * 0.28, h - pad - h * 0.24, w * 0.28, h * 0.24);
  } else if (variant === "pattern") {
    // 4. FULL-BLEED MONOGRAM PATTERN WRAP + ANGLED DIE-CUT STAMP LABEL
    drawBrandPatternFill(ctx, a.iconFull, 0, 0, w, h, Math.max(22, Math.round(Math.min(w, h) * 0.14)), 0.13);

    // Crisp framed sticker label in center-bottom
    const lw = w * 0.66;
    const lh = h * 0.56;
    const lx = (w - lw) / 2;
    const ly = (h - lh) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,0.16)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, lx, ly, lw, lh, 12);
    ctx.fillStyle = "#FCFBF8";
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = a.primary;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, lx + 7, ly + 7, lw - 14, lh - 14, 8);
    ctx.stroke();

    ctx.globalAlpha = 0.96;
    drawImageContain(ctx, a.imgFull, lx + lw * 0.16, ly + lh * 0.14, lw * 0.68, lh * 0.48);

    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.76;
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(9, Math.round(lh * 0.095))}px ${a.bodyFont}`;
    ctx.fillText(sub.slice(0, 24), w / 2, ly + lh * 0.76);
    ctx.globalAlpha = 0.55;
    ctx.font = `600 ${Math.max(8, Math.round(lh * 0.075))}px monospace`;
    ctx.fillText(`@${a.handle}  ·  ${a.year}`, w / 2, ly + lh * 0.89);
  } else {
    // 5. BOLD ARCHITECTURAL COLOR-BLOCK + DIAGONAL ACCENT SLASH (High-Contrast Reversed)
    ctx.fillStyle = a.primary;
    ctx.fillRect(0, 0, w, h);

    // Subtle diagonal darker/secondary architectural slash
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.58, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.34, h);
    ctx.closePath();
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.restore();

    // Subtle oversized reversed watermark icon
    ctx.save();
    ctx.globalAlpha = 0.07;
    drawImageContain(ctx, a.iconWhite, w * 0.45, h * 0.25, w * 0.65, h * 0.65);
    ctx.restore();

    const ink = getReadableTextColor(a.primary);
    const revLogo = a.pickLogo(a.primary);

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.74;
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(9, Math.round(h * 0.038))}px monospace`;
    ctx.fillText(`ESTD. ${a.year}  ✦  ${a.brandUpper.slice(0, 14)}`, w / 2, pad + Math.round(h * 0.055));

    ctx.globalAlpha = 0.96;
    drawImageContain(ctx, revLogo, w * 0.2, h * 0.24, w * 0.6, h * 0.38);

    drawStarDivider(ctx, w / 2, h * 0.68, w * 0.24, ink, 0.52);

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.9;
    ctx.font = `800 ${Math.max(11, Math.round(h * 0.056))}px ${a.headFont}`;
    ctx.fillText(sub.slice(0, 26).toUpperCase(), w / 2, h * 0.78);

    ctx.globalAlpha = 0.7;
    ctx.font = `500 ${Math.max(8, Math.round(h * 0.034))}px monospace`;
    ctx.fillText(foot.slice(0, 32), w / 2, h - pad * 0.8);
  }

  return c;
}

export async function renderInstantPromptMockup(
  project: BrandProject,
  prompt: string,
  options?: {
    sceneKey?: MockupSceneKey;
    variant?: MockupDesignVariant;
    cameraMode?: MockupCameraMode;
  }
): Promise<string> {
  const W = 1264;
  const H = 848;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const primary = project.palette[0]?.hex ?? "#141619";
  const secondary = project.palette[1]?.hex ?? "#C99747";
  const accent = project.palette[2]?.hex ?? primary;
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#1C1C1C";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#F7F4EF";
  const pairing = getFontPairingById(project.fontPairingId);
  const headFont = `"${pairing.headingFont}", "Kanit", sans-serif`;
  const bodyFont = `"${pairing.bodyFont}", "Kanit", sans-serif`;

  const brandName = (project.brandName || "BRAND").trim();
  const brandUpper = brandName.toUpperCase();
  const tagline = (project.tagline || "CRAFTED WITH INTENTION").trim();
  const shortTagline = tagline.slice(0, 34);
  const handle = slugHandle(brandName);
  const year = project.createdDate?.slice(0, 4) || "2026";
  const iconSource = (project.iconLogo ?? project.logo).variants;

  const sceneKey = options?.sceneKey ?? detectPhotoScene(prompt);
  const variant: MockupDesignVariant = options?.variant ?? "signature";
  const cameraMode: MockupCameraMode = options?.cameraMode ?? "studio";

  const [imgFull, imgWhite, imgBlack, iconFull, iconWhite] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
    loadImageElement(iconSource.full),
    loadImageElement(iconSource.white),
  ]);

  const pickLogo = (bg: string) =>
    getReadableTextColor(bg) === "#FFFFFF" ? imgWhite : imgBlack;

  const artCtx: ArtRenderContext = {
    brandName,
    brandUpper,
    tagline,
    shortTagline,
    handle,
    year,
    primary,
    secondary,
    accent,
    dark,
    light,
    headFont,
    bodyFont,
    imgFull,
    imgWhite,
    imgBlack,
    iconFull,
    iconWhite,
    pickLogo,
    palette: project.palette,
  };

  const photoSrc = PHOTO_SRCS[sceneKey];
  let bgPhoto: HTMLImageElement | null = null;
  if (photoSrc) {
    try {
      bgPhoto = await loadImageElement(photoSrc);
    } catch {
      bgPhoto = null;
    }
  }

  // ==================== 1. COFFEE CUP (48-Strip 3D Cylindrical Warp + Pixel Luminance) ====================
  if (sceneKey === "coffee-cup" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createPackagingArtCanvas(340, 240, variant, artCtx, {
      compact: true,
      footerText: `@${handle}  ·  8OZ`,
    });
    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.394,
      y: H * 0.484,
      w: W * 0.212,
      h: H * 0.238,
      cylindricalCurve: 14,
      taperBottomRatio: 0.9,
      trapezoidMask: { topInset: 0, bottomInset: 18 },
      featherPx: 3,
      inkOpacity: variant === "bold" ? 0.93 : 0.9,
    });
  }

  // ==================== 2. TAKEAWAY BOX (Pixel Luminance Smart Object) ====================
  else if (sceneKey === "takeaway-box" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createPackagingArtCanvas(520, 510, variant, artCtx, {
      footerText: `@${handle}  ·  HANDCRAFTED`,
    });
    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.315,
      y: H * 0.258,
      w: W * 0.37,
      h: H * 0.544,
      featherPx: 3,
      inkOpacity: variant === "bold" ? 0.93 : 0.9,
    });
  }

  // ==================== 3. BOUTIQUE BAG (Pixel Luminance Smart Object) ====================
  else if (sceneKey === "tote-bag" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createPackagingArtCanvas(560, 520, variant, artCtx, {
      footerText: `@${handle}  ·  www.${handle}.com  ·  ESTD. ${year}`,
    });
    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.287,
      y: H * 0.268,
      w: W * 0.426,
      h: variant === "bold" ? H * 0.566 : H * 0.466,
      featherPx: 3,
      inkOpacity: variant === "bold" ? 0.92 : 0.9,
    });
  }

  // ==================== 4. SERUM BOTTLE (3D Cylindrical Warp + Skincare Label Specs) ====================
  else if (sceneKey === "serum-bottle" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = document.createElement("canvas");
    art.width = 240;
    art.height = 340;
    const actx = art.getContext("2d");
    if (actx) {
      if (variant === "bold") {
        actx.fillStyle = dark;
        actx.fillRect(0, 0, 240, 340);
        actx.fillStyle = primary;
        actx.fillRect(0, 0, 240, 12);
        drawImageContain(actx, imgWhite, 42, 34, 156, 78);
        drawStarDivider(actx, 120, 134, 72, secondary, 0.75);
        actx.fillStyle = "#FFFFFF";
        actx.textAlign = "center";
        actx.font = `700 16px ${headFont}`;
        actx.fillText("NOCTURNE ELIXIR", 120, 174);
        actx.globalAlpha = 0.72;
        actx.font = `400 11px ${bodyFont}`;
        actx.fillText("Pure Cold-Pressed Botanical", 120, 200);
        actx.fillText(shortTagline.slice(0, 22), 120, 220);
        actx.globalAlpha = 0.85;
        actx.font = `600 12px monospace`;
        actx.fillText("30 ml  e  1.0 fl.oz.", 120, 294);
        actx.globalAlpha = 0.55;
        actx.font = `500 10px monospace`;
        actx.fillText(`${brandUpper.slice(0, 14)} · THAILAND`, 120, 318);
      } else if (variant === "minimal") {
        // Swiss Left-Aligned Aesop-inspired Botanical Label
        drawImageContain(actx, imgFull, 22, 24, 96, 54);
        actx.strokeStyle = dark;
        actx.globalAlpha = 0.28;
        actx.beginPath();
        actx.moveTo(22, 96);
        actx.lineTo(218, 96);
        actx.stroke();
        actx.globalAlpha = 0.92;
        actx.fillStyle = dark;
        actx.textAlign = "left";
        actx.font = `700 17px ${headFont}`;
        actx.fillText("Botanical", 22, 134);
        actx.fillText("Essence", 22, 158);
        actx.globalAlpha = 0.65;
        actx.font = `400 11px ${bodyFont}`;
        actx.fillText("Concentrated Serum", 22, 190);
        actx.fillText("For Daily Ritual", 22, 208);
        actx.globalAlpha = 0.78;
        actx.font = `600 11px monospace`;
        actx.fillText("30 mL   1.0 fl oz", 22, 304);
      } else if (variant === "editorial") {
        // Big Vertical Number + Modern Apothecary Layout
        actx.fillStyle = primary;
        actx.fillRect(0, 0, 14, 340);
        actx.fillStyle = primary;
        actx.textAlign = "left";
        actx.font = `900 42px ${headFont}`;
        actx.fillText("01", 28, 64);
        drawImageContain(actx, imgFull, 110, 24, 108, 56);
        actx.fillStyle = dark;
        actx.font = `700 15px ${headFont}`;
        actx.fillText(brandUpper.slice(0, 14), 28, 132);
        actx.globalAlpha = 0.68;
        actx.font = `500 11px ${bodyFont}`;
        actx.fillText(shortTagline.slice(0, 22), 28, 156);
        actx.globalAlpha = 0.25;
        actx.fillRect(28, 178, 184, 1.5);
        actx.globalAlpha = 0.72;
        actx.font = `500 10.5px monospace`;
        actx.fillText("PURE EXTRACT · 100%", 28, 212);
        actx.fillText("30 ML  /  1.0 FL.OZ.", 28, 304);
      } else if (variant === "pattern") {
        drawBrandPatternFill(actx, iconFull, 0, 0, 240, 340, 30, 0.11);
        drawRoundedRect(actx, 22, 40, 196, 260, 10);
        actx.fillStyle = "rgba(252,249,244,0.94)";
        actx.fill();
        drawImageContain(actx, imgFull, 56, 62, 128, 72);
        drawStarDivider(actx, 120, 158, 58, primary, 0.7);
        actx.fillStyle = dark;
        actx.textAlign = "center";
        actx.font = `700 14px ${headFont}`;
        actx.fillText("PURE ESSENCE", 120, 194);
        actx.font = `600 11px monospace`;
        actx.fillText("30 ml · 1.0 fl.oz.", 120, 268);
      } else {
        // Signature Sukhara Label
        actx.fillStyle = primary;
        actx.fillRect(0, 0, 240, 10);
        drawImageContain(actx, imgFull, 44, 28, 152, 76);
        drawStarDivider(actx, 120, 126, 70, primary, 0.65);
        actx.fillStyle = dark;
        actx.textAlign = "center";
        actx.font = `700 15px ${headFont}`;
        actx.fillText("SIGNATURE ESSENCE", 120, 166);
        actx.globalAlpha = 0.68;
        actx.font = `400 11px ${bodyFont}`;
        actx.fillText("Botanical Blend · Pure Extract", 120, 192);
        actx.fillText(shortTagline.slice(0, 22), 120, 212);
        actx.globalAlpha = 0.25;
        actx.fillRect(36, 252, 168, 1);
        actx.globalAlpha = 0.8;
        actx.font = `600 12px monospace`;
        actx.fillText("30 ml  e  1.0 fl.oz.", 120, 286);
        actx.globalAlpha = 0.55;
        actx.font = `500 10px monospace`;
        actx.fillText(`${brandUpper.slice(0, 14)} · THAILAND`, 120, 310);
      }
    }

    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.436,
      y: H * 0.525,
      w: W * 0.132,
      h: H * 0.25,
      cylindricalCurve: 12,
      featherPx: 2.5,
      inkOpacity: 0.92,
    });
  }

  // ==================== 5. APPAREL TEE (Cotton Weave Luminance Compositing) ====================
  else if (sceneKey === "apparel-tee" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = document.createElement("canvas");
    art.width = 420;
    art.height = 420;
    const actx = art.getContext("2d");
    if (actx) {
      if (variant === "minimal") {
        // Left-chest quiet studio embroidery (Ginggaanbai)
        drawImageContain(actx, imgFull, 235, 36, 130, 82);
        actx.fillStyle = dark;
        actx.globalAlpha = 0.58;
        actx.font = `600 11px monospace`;
        actx.textAlign = "center";
        actx.fillText(`ESTD. ${year}`, 300, 136);
      } else if (variant === "editorial") {
        // Giant editorial back/front typography statement
        actx.fillStyle = dark;
        actx.textAlign = "left";
        actx.font = `900 48px ${headFont}`;
        actx.fillText(brandUpper.slice(0, 10), 28, 92);
        actx.fillStyle = primary;
        actx.font = `800 22px ${headFont}`;
        actx.fillText(shortTagline.slice(0, 24).toUpperCase(), 28, 132);
        actx.fillStyle = dark;
        actx.globalAlpha = 0.25;
        actx.fillRect(28, 152, 364, 1.5);
        actx.globalAlpha = 0.94;
        drawImageContain(actx, imgFull, 28, 178, 130, 82);
        actx.textAlign = "right";
        actx.globalAlpha = 0.62;
        actx.font = `600 12px monospace`;
        actx.fillText(`COLLECTION ${year}`, 392, 212);
        actx.fillText(`@${handle}`, 392, 236);
      } else if (variant === "pattern") {
        // Framed Graphic Box Print on Chest
        drawRoundedRect(actx, 54, 34, 312, 312, 16);
        actx.strokeStyle = primary;
        actx.lineWidth = 2.5;
        actx.stroke();
        actx.save();
        actx.clip();
        drawBrandPatternFill(actx, iconFull, 54, 34, 312, 312, 42, 0.14);
        actx.restore();
        drawImageContain(actx, imgFull, 118, 98, 184, 128);
        actx.fillStyle = dark;
        actx.textAlign = "center";
        actx.font = `700 14px monospace`;
        actx.fillText(`${brandUpper.slice(0, 14)} · ${year}`, 210, 296);
      } else if (variant === "bold") {
        // Full-Width Chest Color Banner Print with Cotton Texture Recapture
        drawRoundedRect(actx, 22, 68, 376, 204, 12);
        actx.fillStyle = primary;
        actx.fill();
        const ink = getReadableTextColor(primary);
        drawImageContain(actx, pickLogo(primary), 110, 92, 200, 112);
        actx.fillStyle = ink;
        actx.textAlign = "center";
        actx.font = `700 14px ${headFont}`;
        actx.fillText(shortTagline.slice(0, 26).toUpperCase(), 210, 240);
      } else {
        // Signature NOVA Centered Chest Lockup
        drawImageContain(actx, imgFull, 100, 32, 220, 136);
        drawStarDivider(actx, 210, 198, 105, primary, 0.72);
        actx.fillStyle = dark;
        actx.textAlign = "center";
        actx.globalAlpha = 0.8;
        actx.font = `700 16px ${headFont}`;
        actx.fillText(shortTagline.toUpperCase(), 210, 236);
        actx.globalAlpha = 0.56;
        actx.font = `600 12px monospace`;
        actx.fillText(`ESTD. ${year}  ·  ${brandUpper} STUDIO`, 210, 266);
      }
    }

    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.34,
      y: H * 0.28,
      w: W * 0.32,
      h: H * 0.46,
      featherPx: 2,
      inkOpacity: 0.9,
    });
  }

  // ==================== 6. BARISTA APRON (Canvas Weave Luminance Compositing) ====================
  else if (sceneKey === "barista-apron" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    // Chest bib artwork
    const bibArt = createPackagingArtCanvas(300, 220, variant === "bold" ? "signature" : variant, artCtx, {
      compact: true,
      footerText: `ESTD. ${year}`,
    });
    compositePhotoshopSmartObject(ctx, bibArt, {
      x: W * 0.39,
      y: H * 0.33,
      w: W * 0.22,
      h: H * 0.23,
      featherPx: 2.5,
      inkOpacity: 0.9,
    });

    // Pocket treatment for Bold / Pattern / Signature
    if (variant === "bold" || variant === "pattern") {
      const pocketArt = document.createElement("canvas");
      pocketArt.width = 280;
      pocketArt.height = 160;
      const pctx = pocketArt.getContext("2d");
      if (pctx) {
        if (variant === "bold") {
          pctx.fillStyle = primary;
          pctx.fillRect(0, 0, 280, 160);
          pctx.fillStyle = getReadableTextColor(primary);
          pctx.textAlign = "center";
          pctx.font = `700 14px monospace`;
          pctx.fillText(`ESTD. ${year} · @${handle}`, 140, 88);
        } else {
          drawBrandPatternFill(pctx, iconFull, 0, 0, 280, 160, 32, 0.16);
        }
      }
      compositePhotoshopSmartObject(ctx, pocketArt, {
        x: W * 0.39,
        y: H * 0.602,
        w: W * 0.224,
        h: H * 0.184,
        featherPx: 3,
        inkOpacity: 0.88,
      });
    }
  }

  // ==================== 7. STOREFRONT LIGHTBOX SIGN (Circular Mask + Backlit Glow) ====================
  else if (sceneKey === "storefront-sign" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const rad = W * 0.172;
    const art = createPackagingArtCanvas(460, 460, variant, artCtx, {
      compact: true,
      footerText: `ESTD. ${year}`,
    });
    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.498 - rad,
      y: H * 0.5 - rad,
      w: rad * 2,
      h: rad * 2,
      circularMask: true,
      featherPx: 3,
      inkOpacity: 0.93,
    });
  }

  // ==================== 8. BUSINESS CARD (Exact Top Card + Cotton & Palm Shadow Recapture) ====================
  else if (sceneKey === "business-card" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createPackagingArtCanvas(560, 350, variant, artCtx, {
      footerText: `hello@${handle}.com  ·  www.${handle}.com`,
    });
    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.308,
      y: H * 0.298,
      w: W * 0.382,
      h: H * 0.352,
      featherPx: 2.5,
      inkOpacity: 0.93,
    });
  }

  // ==================== 9. LANYARD STAFF ID BADGE (PVC Card Luminance Recapture) ====================
  else if (sceneKey === "lanyard-badge" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = document.createElement("canvas");
    art.width = 260;
    art.height = 400;
    const actx = art.getContext("2d");
    if (actx) {
      const isDarkBadge = variant === "bold";
      if (isDarkBadge) {
        actx.fillStyle = dark;
        actx.fillRect(0, 0, 260, 400);
        actx.fillStyle = primary;
        actx.fillRect(0, 386, 260, 14);
      } else if (variant === "pattern") {
        drawBrandPatternFill(actx, iconFull, 0, 0, 260, 400, 30, 0.1);
      } else if (variant === "editorial") {
        actx.fillStyle = primary;
        actx.fillRect(0, 0, 260, 170);
      } else if (variant === "signature") {
        actx.fillStyle = primary;
        actx.fillRect(0, 56, 260, 7);
      }

      const topIsDark = isDarkBadge || variant === "editorial";
      const mainInk = isDarkBadge ? "#FFFFFF" : dark;
      drawImageContain(
        actx,
        topIsDark ? pickLogo(variant === "editorial" ? primary : dark) : imgFull,
        62,
        74,
        136,
        76
      );

      actx.fillStyle = mainInk;
      actx.textAlign = variant === "minimal" ? "left" : "center";
      const tx = variant === "minimal" ? 26 : 130;
      actx.font = `700 16px ${headFont}`;
      actx.fillText("CREATIVE LEAD", tx, 224);
      actx.globalAlpha = 0.68;
      actx.font = `500 11.5px ${bodyFont}`;
      actx.fillText(brandName.slice(0, 18), tx, 248);
      actx.font = `600 10px monospace`;
      actx.fillText(`ID: ${year}-001  ·  STUDIO`, tx, 272);

      actx.globalAlpha = 0.78;
      for (let i = 0; i < 26; i++) {
        actx.fillRect(28 + i * 7.8, 326, i % 3 === 0 ? 4 : 2, 32);
      }
    }

    compositePhotoshopSmartObject(ctx, art, {
      x: W * 0.408,
      y: H * 0.418,
      w: W * 0.183,
      h: H * 0.434,
      roundedMaskRadius: 12,
      featherPx: 2,
      inkOpacity: 0.93,
    });
  }

  // ==================== 10. LAPTOP WEBSITE HERO (5 Distinct Website UIs) ====================
  else if (sceneKey === "laptop-desk" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const sx = W * 0.301;
    const sy = H * 0.251;
    const sw = W * 0.402;
    const sh = H * 0.384;

    ctx.save();
    drawRoundedRect(ctx, sx, sy, sw, sh, 6);
    ctx.clip();

    const isDarkSite = variant === "bold";
    const pageBg = isDarkSite ? dark : variant === "minimal" ? "#FFFFFF" : light;
    const pageInk = isDarkSite ? "#FFFFFF" : dark;
    const mutedInk = isDarkSite ? "rgba(255,255,255,0.65)" : "#64748B";

    ctx.fillStyle = pageBg;
    ctx.fillRect(sx, sy, sw, sh);

    if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, sx, sy, sw, sh, 36, 0.055);
    }

    const navY = sy + 20;
    const navH = 32;
    ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.04)" : "#FFFFFF";
    ctx.fillRect(sx, sy, sw, navH + 20);
    ctx.strokeStyle = isDarkSite ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, navY + navH);
    ctx.lineTo(sx + sw, navY + navH);
    ctx.stroke();

    drawImageContain(ctx, isDarkSite ? imgWhite : imgFull, sx + 18, navY + 5, 52, 22);
    ctx.fillStyle = mutedInk;
    ctx.font = `500 9.5px ${bodyFont}`;
    ctx.textAlign = "center";
    ["About", "Services", "Showcase", "Contact"].forEach((label, idx) => {
      ctx.fillText(label, sx + sw * 0.38 + idx * 46, navY + 20);
    });
    drawRoundedRect(ctx, sx + sw - 74, navY + 7, 56, 18, 9);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.fillStyle = getReadableTextColor(primary);
    ctx.font = `600 8.5px ${bodyFont}`;
    ctx.fillText("Explore", sx + sw - 46, navY + 19);

    if (variant === "editorial") {
      // 50/50 Editorial Split Magazine Website
      const halfW = sw / 2;
      const bodyY = navY + navH;
      const bodyH = sh - (navH + 20);
      ctx.fillStyle = primary;
      ctx.fillRect(sx + halfW, bodyY, halfW, bodyH);
      drawImageContain(ctx, pickLogo(primary), sx + halfW + 46, bodyY + bodyH / 2 - 48, halfW - 92, 96);

      const leftX = sx + 24;
      ctx.fillStyle = primary;
      ctx.font = `700 8.5px monospace`;
      ctx.textAlign = "left";
      ctx.fillText(`ESTD. ${year} · EDITORIAL`, leftX, bodyY + 48);
      ctx.fillStyle = dark;
      ctx.font = `800 24px ${headFont}`;
      ctx.fillText(brandName.slice(0, 15), leftX, bodyY + 80);
      ctx.fillStyle = "#475569";
      ctx.font = `500 11px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), leftX, bodyY + 104);
      drawRoundedRect(ctx, leftX, bodyY + 132, 88, 26, 6);
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.font = `600 9.5px ${bodyFont}`;
      ctx.fillText("Explore Now", leftX + 44, bodyY + 148);
    } else if (variant === "minimal") {
      // Ultra-Clean Centered SaaS / Studio Hero
      const bodyY = navY + navH;
      ctx.fillStyle = primary;
      ctx.textAlign = "center";
      ctx.font = `700 8.5px monospace`;
      ctx.fillText(`ESTD. ${year}  ✦  ${brandUpper}`, sx + sw / 2, bodyY + 48);
      ctx.fillStyle = dark;
      ctx.font = `800 28px ${headFont}`;
      ctx.fillText(shortTagline.slice(0, 26), sx + sw / 2, bodyY + 86);
      ctx.fillStyle = "#64748B";
      ctx.font = `400 10px ${bodyFont}`;
      ctx.fillText((project.description || "Crafted for timeless clarity.").slice(0, 54), sx + sw / 2, bodyY + 112);
      drawRoundedRect(ctx, sx + sw / 2 - 48, bodyY + 132, 96, 26, 13);
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 9.5px ${bodyFont}`;
      ctx.fillText("Start Project", sx + sw / 2, bodyY + 148);
    } else {
      const heroY = navY + navH + 22;
      const leftX = sx + 22;
      ctx.fillStyle = isDarkSite ? secondary : primary;
      ctx.font = `700 8.5px monospace`;
      ctx.textAlign = "left";
      ctx.fillText(`ESTD. ${year}  ·  OFFICIAL EXPERIENCE`, leftX, heroY + 10);
      ctx.fillStyle = pageInk;
      ctx.font = `800 22px ${headFont}`;
      ctx.fillText(brandName.slice(0, 18), leftX, heroY + 38);
      ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.85)" : "#334155";
      ctx.font = `600 11.5px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 30), leftX, heroY + 58);

      const desc = (
        project.description ||
        "Modern brand identity crafted for timeless clarity and memorable customer experience."
      ).trim();
      ctx.fillStyle = mutedInk;
      ctx.font = `400 9px ${bodyFont}`;
      ctx.fillText(desc.slice(0, 44), leftX, heroY + 78);
      ctx.fillText(desc.slice(44, 88), leftX, heroY + 91);

      drawRoundedRect(ctx, leftX, heroY + 106, 78, 24, 6);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.font = `600 9.5px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.fillText("Get Started", leftX + 39, heroY + 121);

      drawRoundedRect(ctx, leftX + 86, heroY + 106, 72, 24, 6);
      ctx.strokeStyle = isDarkSite ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.22)";
      ctx.stroke();
      ctx.fillStyle = pageInk;
      ctx.fillText("Learn More", leftX + 122, heroY + 121);

      const cardX = sx + sw * 0.56;
      const cardY = heroY - 4;
      const cardW = sw * 0.4;
      const cardH = 148;
      const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
      cardGrad.addColorStop(0, primary);
      cardGrad.addColorStop(1, isDarkSite ? secondary : dark);
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12);
      ctx.fillStyle = cardGrad;
      ctx.fill();
      drawImageContain(ctx, imgWhite, cardX + cardW * 0.2, cardY + 26, cardW * 0.6, 72);

      const swBarW = cardW - 28;
      const swBarY = cardY + cardH - 22;
      project.palette.slice(0, 5).forEach((c, idx) => {
        const segW = swBarW / Math.min(5, project.palette.length);
        ctx.fillStyle = c.hex;
        ctx.fillRect(cardX + 14 + idx * segW, swBarY, segW, 7);
      });

      const stripY = sy + sh - 48;
      ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.05)" : "#FFFFFF";
      ctx.fillRect(sx, stripY, sw, 48);
      ctx.strokeStyle = isDarkSite ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)";
      ctx.beginPath();
      ctx.moveTo(sx, stripY);
      ctx.lineTo(sx + sw, stripY);
      ctx.stroke();

      [
        { num: "01", title: "Brand Identity" },
        { num: "02", title: "Signature Craft" },
        { num: "03", title: "Experience" },
      ].forEach((p, idx) => {
        const px = sx + 22 + idx * (sw / 3);
        ctx.textAlign = "left";
        ctx.fillStyle = isDarkSite ? secondary : primary;
        ctx.font = `700 8px monospace`;
        ctx.fillText(p.num, px, stripY + 18);
        ctx.fillStyle = pageInk;
        ctx.font = `600 9.5px ${bodyFont}`;
        ctx.fillText(p.title, px, stripY + 33);
      });
    }

    const glare = ctx.createLinearGradient(sx, sy, sx + sw * 0.6, sy + sh);
    glare.addColorStop(0, "rgba(255,255,255,0.09)");
    glare.addColorStop(0.5, "rgba(255,255,255,0)");
    ctx.fillStyle = glare;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();
  }

  // ==================== 11. MENU A4 & ACRYLIC QR STANDEE ====================
  else if (sceneKey === "menu-standee") {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#E7DFD3");
    bgGrad.addColorStop(1, "#D4C8B8");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const mx = 110;
    const my = 72;
    const mw = 520;
    const mh = 704;
    const menuBg =
      variant === "bold" ? primary : variant === "minimal" ? "#FAF8F4" : "#F6EFE4";
    const menuInk =
      variant === "bold" ? getReadableTextColor(primary) : dark;

    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,0.22)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetX = 14;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, mx, my, mw, mh, 10);
    ctx.fillStyle = menuBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, mx, my, mw, mh, 10);
    ctx.clip();

    if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, mx, my, mw, mh, 40, 0.055);
    }
    if (variant === "editorial") {
      ctx.fillStyle = primary;
      ctx.fillRect(mx, my, mw, 168);
    }

    ctx.strokeStyle = variant === "bold" ? menuInk : primary;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx + 22, my + 22, mw - 44, mh - 44);
    ctx.globalAlpha = 1;

    const headerIsBrand = variant === "bold" || variant === "editorial";
    const headerInk = headerIsBrand ? getReadableTextColor(primary) : menuInk;

    drawImageContain(
      ctx,
      headerIsBrand ? pickLogo(primary) : imgFull,
      mx + mw / 2 - 68,
      my + 42,
      136,
      72
    );
    ctx.fillStyle = headerInk;
    ctx.textAlign = "center";
    ctx.font = `700 18px ${headFont}`;
    ctx.fillText("SIGNATURE MENU", mx + mw / 2, my + 144);
    drawStarDivider(ctx, mx + mw / 2, my + 162, 110, headerIsBrand ? headerInk : primary, 0.65);

    const menuCols = [
      {
        heading: "COFFEE & ESPRESSO",
        items: [
          ["Espresso Single / Double", "75"],
          ["Americano Hot / Iced", "85"],
          ["Flat White Velvet", "95"],
          ["Signature House Latte", "110"],
          ["Dirty Espresso", "115"],
        ],
      },
      {
        heading: "SIGNATURE & TEA",
        items: [
          ["Ceremonial Matcha", "125"],
          ["Yuzu Sparkling Fizz", "110"],
          ["Hojicha Roasted Latte", "105"],
          ["Artisan Croissant", "95"],
          ["House Seasonal Tart", "135"],
        ],
      },
    ];

    menuCols.forEach((col, cIdx) => {
      const colX = mx + 44 + cIdx * 228;
      let curY = my + 210;
      ctx.textAlign = "left";
      ctx.fillStyle = variant === "bold" ? menuInk : primary;
      ctx.font = `700 11px monospace`;
      ctx.fillText(col.heading, colX, curY);
      curY += 26;

      col.items.forEach(([item, price]) => {
        ctx.fillStyle = menuInk;
        ctx.globalAlpha = 0.88;
        ctx.font = `600 12px ${bodyFont}`;
        ctx.textAlign = "left";
        ctx.fillText(item, colX, curY);
        ctx.textAlign = "right";
        ctx.font = `700 12px monospace`;
        ctx.fillText(price, colX + 202, curY);
        curY += 38;
      });
    });

    ctx.globalAlpha = 0.65;
    ctx.fillStyle = menuInk;
    ctx.textAlign = "center";
    ctx.font = `500 10px monospace`;
    ctx.fillText(`OPEN DAILY 08:00 – 20:00  ·  @${handle}`, mx + mw / 2, my + mh - 46);
    ctx.restore();

    // Right: Frosted Acrylic QR Standee
    const qx = 760;
    const qy = 178;
    const qw = 350;
    const qh = 490;

    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,0.28)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, qx - 24, qy + qh - 14, qw + 48, 52, 10);
    ctx.fillStyle = "#3A281E";
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,0.16)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, qx, qy, qw, qh, 18);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.98)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    drawRoundedRect(ctx, qx + 18, qy + 18, qw - 36, 10, 5);
    ctx.fillStyle = primary;
    ctx.fill();
    drawImageContain(ctx, imgFull, qx + qw / 2 - 64, qy + 44, 128, 68);
    drawQrMatrix(ctx, qx + qw / 2 - 92, qy + 142, 184, dark);
    ctx.fillStyle = primary;
    ctx.textAlign = "center";
    ctx.font = `700 15px ${headFont}`;
    ctx.fillText("SCAN FOR E-MENU", qx + qw / 2, qy + 372);
    ctx.fillStyle = "#64748B";
    ctx.font = `500 11px monospace`;
    ctx.fillText(`@${handle} · FREE WI-FI`, qx + qw / 2, qy + 402);
  }

  // ==================== 12. SMARTPHONE MOBILE APP / IG PROFILE ====================
  else if (sceneKey === "smartphone-ui") {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#E5E3DF");
    bgGrad.addColorStop(1, "#CFCBC4");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const pw = 368;
    const ph = 744;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,0.35)";
    ctx.shadowBlur = 45;
    ctx.shadowOffsetX = 18;
    ctx.shadowOffsetY = 24;
    drawRoundedRect(ctx, px, py, pw, ph, 52);
    ctx.fillStyle = "#18191D";
    ctx.fill();
    ctx.strokeStyle = "#4B4E57";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    const sx = px + 14;
    const sy = py + 14;
    const sw = pw - 28;
    const sh = ph - 28;
    ctx.save();
    drawRoundedRect(ctx, sx, sy, sw, sh, 40);
    ctx.clip();

    if (variant === "bold" || variant === "editorial") {
      const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      g.addColorStop(0, primary);
      g.addColorStop(1, variant === "editorial" ? secondary : dark);
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, sw, sh);

      if (variant === "editorial") {
        drawRoundedRect(ctx, sx, sy + sh * 0.56, sw, sh * 0.48, 32);
        ctx.fillStyle = light;
        ctx.fill();
        drawImageContain(ctx, pickLogo(primary), sx + sw / 2 - 80, sy + 145, 160, 120);
        ctx.fillStyle = dark;
        ctx.textAlign = "center";
        ctx.font = `800 22px ${headFont}`;
        ctx.fillText(brandUpper.slice(0, 14), sx + sw / 2, sy + sh * 0.65);
        ctx.fillStyle = "#475569";
        ctx.font = `500 12px ${bodyFont}`;
        ctx.fillText(shortTagline.slice(0, 28), sx + sw / 2, sy + sh * 0.7);
        drawRoundedRect(ctx, sx + 48, sy + sh - 110, sw - 96, 46, 23);
        ctx.fillStyle = primary;
        ctx.fill();
        ctx.fillStyle = getReadableTextColor(primary);
        ctx.font = `700 13px ${bodyFont}`;
        ctx.fillText("Explore Brand", sx + sw / 2, sy + sh - 82);
      } else {
        const ink = getReadableTextColor(primary);
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.font = `600 11px monospace`;
        ctx.globalAlpha = 0.72;
        ctx.fillText(`ESTD. ${year}  ✦  MOBILE APP`, sx + sw / 2, sy + 110);
        ctx.globalAlpha = 0.96;
        drawImageContain(ctx, pickLogo(primary), sx + sw / 2 - 90, sy + 180, 180, 130);
        ctx.font = `800 28px ${headFont}`;
        ctx.fillText(brandUpper.slice(0, 14), sx + sw / 2, sy + 380);
        ctx.globalAlpha = 0.82;
        ctx.font = `500 13px ${bodyFont}`;
        ctx.fillText(shortTagline.slice(0, 28), sx + sw / 2, sy + 414);
        drawRoundedRect(ctx, sx + 48, sy + sh - 125, sw - 96, 48, 24);
        ctx.fillStyle = "#FFFFFF";
        ctx.globalAlpha = 0.96;
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.font = `700 14px ${bodyFont}`;
        ctx.fillText("Get Started", sx + sw / 2, sy + sh - 96);
      }
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 12px ${bodyFont}`;
      ctx.textAlign = "left";
      ctx.fillText("9:41", sx + 26, sy + 32);
      ctx.textAlign = "center";
      ctx.font = `700 14px ${bodyFont}`;
      ctx.fillText(`@${handle}`, sx + sw / 2, sy + 64);

      ctx.beginPath();
      ctx.arc(sx + 58, sy + 118, 34, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      drawImageContain(ctx, iconWhite, sx + 34, sy + 94, 48, 48);

      [
        ["50", "Posts"],
        ["24.8K", "Followers"],
        ["650", "Following"],
      ].forEach(([val, lbl], i) => {
        const tx = sx + 145 + i * 74;
        ctx.textAlign = "center";
        ctx.fillStyle = "#0F172A";
        ctx.font = `700 14px ${bodyFont}`;
        ctx.fillText(val, tx, sy + 114);
        ctx.fillStyle = "#64748B";
        ctx.font = `400 10px ${bodyFont}`;
        ctx.fillText(lbl, tx, sy + 130);
      });

      ctx.textAlign = "left";
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 13px ${headFont}`;
      ctx.fillText(brandName, sx + 22, sy + 178);
      ctx.fillStyle = "#475569";
      ctx.font = `400 11px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 32), sx + 22, sy + 196);
      ctx.fillStyle = primary;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`www.${handle}.com`, sx + 22, sy + 214);

      drawRoundedRect(ctx, sx + 22, sy + 228, 144, 30, 8);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.textAlign = "center";
      ctx.font = `600 11px ${bodyFont}`;
      ctx.fillText("Follow", sx + 94, sy + 247);

      drawRoundedRect(ctx, sx + 174, sy + 228, 144, 30, 8);
      ctx.fillStyle = "#F1F5F9";
      ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.fillText("Message", sx + 246, sy + 247);

      const hlColors = [primary, dark, secondary, accent];
      const hlLabels = ["Story", "Menu", "Review", "Store"];
      hlColors.forEach((hex, idx) => {
        const hx = sx + 48 + idx * 80;
        const hy = sy + 296;
        ctx.beginPath();
        ctx.arc(hx, hy, 22, 0, Math.PI * 2);
        ctx.fillStyle = hex;
        ctx.fill();
        drawImageContain(
          ctx,
          getReadableTextColor(hex) === "#FFFFFF" ? iconWhite : iconFull,
          hx - 12,
          hy - 12,
          24,
          24
        );
        ctx.fillStyle = "#475569";
        ctx.font = `500 9.5px ${bodyFont}`;
        ctx.textAlign = "center";
        ctx.fillText(hlLabels[idx], hx, hy + 34);
      });

      const gridY = sy + 350;
      const cell = (sw - 4) / 3;
      const tones =
        variant === "minimal"
          ? [light, "#FFFFFF", light, "#FFFFFF", primary, "#FFFFFF", light, "#FFFFFF", light]
          : [primary, light, dark, secondary, primary, light, dark, accent, primary];
      tones.forEach((tone, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const gx = sx + c * (cell + 2);
        const gy = gridY + r * (cell + 2);
        ctx.fillStyle = tone;
        ctx.fillRect(gx, gy, cell, cell);
        if (idx % 2 === 0) {
          drawImageContain(ctx, pickLogo(tone), gx + 18, gy + 18, cell - 36, cell - 36);
        } else {
          ctx.fillStyle = getReadableTextColor(tone);
          ctx.textAlign = "center";
          ctx.font = `700 11px ${headFont}`;
          ctx.fillText(brandUpper.slice(0, 10), gx + cell / 2, gy + cell / 2 + 4);
        }
      });
    }

    drawRoundedRect(ctx, sx + sw / 2 - 46, sy + 12, 92, 24, 12);
    ctx.fillStyle = "#0B0C0E";
    ctx.fill();
    ctx.restore();
  }

  // ==================== 13. DIE-CUT STICKER SHEET ====================
  else if (sceneKey === "sticker-sheet") {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, variant === "bold" ? dark : "#F2ECE3");
    bgGrad.addColorStop(1, variant === "bold" ? "#111216" : "#E4DBCE");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const stickers = [
      { cx: 380, cy: 255, r: 142, bg: primary, kind: "logo" as const },
      { cx: 884, cy: 255, r: 142, bg: dark, kind: "seal" as const },
      { cx: 380, cy: 595, r: 142, bg: secondary, kind: "tagline" as const },
      { cx: 884, cy: 595, r: 142, bg: light, kind: "icon" as const },
    ];

    stickers.forEach((st) => {
      ctx.save();
      ctx.shadowColor = "rgba(15,23,42,0.22)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 12;
      if (variant === "editorial") {
        drawRoundedRect(ctx, st.cx - st.r - 14, st.cy - st.r - 14, (st.r + 14) * 2, (st.r + 14) * 2, 42);
      } else {
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, st.r + 14, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      ctx.save();
      if (variant === "editorial") {
        drawRoundedRect(ctx, st.cx - st.r, st.cy - st.r, st.r * 2, st.r * 2, 32);
      } else {
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, st.r, 0, Math.PI * 2);
      }
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.clip();

      if (variant === "pattern") {
        drawBrandPatternFill(ctx, iconFull, st.cx - st.r, st.cy - st.r, st.r * 2, st.r * 2, 32, 0.08);
      }

      const ink = getReadableTextColor(st.bg);
      if (st.kind === "logo") {
        drawImageContain(ctx, pickLogo(st.bg), st.cx - 88, st.cy - 68, 176, 136);
      } else if (st.kind === "seal") {
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, st.r - 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.95;
        drawImageContain(ctx, pickLogo(st.bg), st.cx - 72, st.cy - 64, 144, 92);
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.font = `600 11px monospace`;
        ctx.fillText(`ESTD. ${year} · OFFICIAL`, st.cx, st.cy + 62);
      } else if (st.kind === "tagline") {
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.font = `800 20px ${headFont}`;
        ctx.fillText(brandUpper.slice(0, 12), st.cx, st.cy - 12);
        drawStarDivider(ctx, st.cx, st.cy + 14, 64, ink, 0.65);
        ctx.font = `600 12px ${bodyFont}`;
        ctx.fillText(shortTagline.slice(0, 22), st.cx, st.cy + 46);
      } else {
        drawImageContain(ctx, iconFull, st.cx - 64, st.cy - 72, 128, 100);
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.font = `600 12px monospace`;
        ctx.fillText(`@${handle}`, st.cx, st.cy + 64);
      }
      ctx.restore();
    });
  } else {
    ctx.fillStyle = "#EAE6DF";
    ctx.fillRect(0, 0, W, H);
    drawImageContain(ctx, imgFull, W / 2 - 140, H / 2 - 140, 280, 280);
  }

  // Apply Camera Framing / Mood Grade (Studio / Macro Close-Up / Moody Night)
  const finalCanvas = applyCameraAndMood(
    canvas,
    cameraMode,
    SCENE_FOCUS[sceneKey] ?? { cx: 0.5, cy: 0.5 }
  );
  return finalCanvas.toDataURL("image/jpeg", 0.93);
}
