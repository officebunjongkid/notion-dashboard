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

/** Auto-fitted text drawer — guarantees ZERO overflow or cutoff for any Thai/English brand name */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: number | string,
  maxPx: number,
  fontFamily: string,
  align: CanvasTextAlign = "left"
) {
  const clean = text.trim();
  if (!clean) return;
  let size = maxPx;
  ctx.textAlign = align;
  while (size > 7) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(clean).width <= maxWidth) break;
    size -= 1;
  }
  ctx.fillText(clean, x, y, maxWidth);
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

/** 56-strip 3D Cylindrical Mesh Warp for curved packaging (Coffee Cups & Serum Bottles) */
function warpCylindrical(
  srcCanvas: HTMLCanvasElement,
  curvePx: number,
  taperBottomRatio = 1.0
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h + Math.ceil(Math.abs(curvePx) * 1.35);
  const ctx = out.getContext("2d");
  if (!ctx) return srcCanvas;

  const strips = 56;
  const normMax = Math.sin(Math.PI * 0.44);
  for (let i = 0; i < strips; i++) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const tm = (t0 + t1) / 2;
    const angle0 = (t0 - 0.5) * Math.PI * 0.88;
    const angle1 = (t1 - 0.5) * Math.PI * 0.88;
    const dx0 = w * (0.5 + (0.5 * Math.sin(angle0)) / normMax);
    const dx1 = w * (0.5 + (0.5 * Math.sin(angle1)) / normMax);
    const dw = Math.max(1, dx1 - dx0 + 0.8);
    const dy = curvePx * Math.cos((tm - 0.5) * Math.PI);
    const taperShift = (dx0 - w / 2) * (1 - taperBottomRatio) * 0.5;

    ctx.drawImage(
      srcCanvas,
      t0 * w,
      0,
      Math.max(1, (t1 - t0) * w),
      h,
      dx0 - taperShift * 0.22,
      Math.max(0, dy),
      dw,
      h
    );
  }
  return out;
}

/**
 * Photoshop Smart-Object Pixel-Level Luminance Compositor:
 * - Preserves 100% of real paper grain, cotton weave, palm shadows, and studio highlights.
 * - Soft 2.5px anti-aliased edge feathering prevents harsh digital cutout borders.
 */
function compositeSmartObject(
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

  // Sample 94th percentile highlight luminance of the physical blank material
  const lumSamples: number[] = [];
  const stride = Math.max(4, Math.floor((rw * rh) / 2400)) * 4;
  for (let i = 0; i < bg.length; i += stride) {
    lumSamples.push(0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2]);
  }
  lumSamples.sort((a, b) => a - b);
  const lHi = Math.max(
    145,
    lumSamples[Math.floor(lumSamples.length * 0.94)] || 228
  );

  const feather = opts.featherPx ?? 2.5;
  const maxOpacity = opts.inkOpacity ?? 0.92;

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

      const lNorm = Math.max(0.28, Math.min(1.05, lum / lHi));
      const spec = Math.max(0, lum - lHi * 0.94) * 0.34;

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
 * Generates razor-sharp `mockups-design.com` studio artwork with strict 13–15% safe margins,
 * auto-fitted typography (zero cutoff), and 5 genuinely distinct European-studio layout systems:
 * - minimal:   Swiss Clean (pure ink, left-aligned 2-tone typography, >60% open negative space)
 * - signature: Editorial Serif / Studio Ferm (pure ink, generous negative space, crisp hairline)
 * - editorial: Bold Condensed Display (pure ink, oversized typographic statement + corner mark)
 * - pattern:   #MOCKGLOW Grid (square color accent thumbnail + vertical rule + clean sans hierarchy)
 * - bold:      Full-Object Studio Dye (edge-to-edge brand color + crisp reversed Swiss typography)
 */
function createMockupsDesignArt(
  w: number,
  h: number,
  variant: MockupDesignVariant,
  a: ArtRenderContext,
  opts?: {
    specLabel?: string;
    footerText?: string;
    compact?: boolean;
  }
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const padX = Math.round(w * (opts?.compact ? 0.13 : 0.14));
  const padY = Math.round(h * (opts?.compact ? 0.12 : 0.13));
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const spec = opts?.specLabel ?? `ESTD. ${a.year}`;
  const foot = opts?.footerText ?? `www.${a.handle}.com`;

  if (variant === "minimal") {
    // 1. SWISS CLEAN (Mockups-Design "Free Mailer Box" / "MONO PARK" DNA)
    // Pure ink directly on material — zero pasted boxes!
    drawImageContain(ctx, a.imgFull, padX, padY, innerW * 0.34, innerH * 0.24);

    // Micro corner spec top-right
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.5;
    drawFittedText(
      ctx,
      spec,
      w - padX,
      padY + Math.max(10, Math.round(innerH * 0.06)),
      innerW * 0.42,
      600,
      Math.max(9, Math.round(innerH * 0.048)),
      "monospace",
      "right"
    );

    // Crisp 2-tone left-aligned typographic block (Primary Accent + Dark Charcoal)
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = a.primary;
    drawFittedText(
      ctx,
      a.brandName,
      padX,
      padY + innerH * 0.62,
      innerW,
      800,
      Math.max(14, Math.round(innerH * 0.12)),
      a.headFont,
      "left"
    );

    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.82;
    drawFittedText(
      ctx,
      a.shortTagline,
      padX,
      padY + innerH * 0.74,
      innerW,
      500,
      Math.max(10, Math.round(innerH * 0.062)),
      a.bodyFont,
      "left"
    );

    // Ultra-fine hairline + micro footer
    ctx.strokeStyle = a.dark;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padY + innerH * 0.85);
    ctx.lineTo(w - padX, padY + innerH * 0.85);
    ctx.stroke();

    ctx.globalAlpha = 0.52;
    drawFittedText(
      ctx,
      foot,
      padX,
      padY + innerH * 0.96,
      innerW * 0.7,
      500,
      Math.max(8, Math.round(innerH * 0.044)),
      "monospace",
      "left"
    );
    // Tiny brand square badge bottom-right (exact MONO PARK detail)
    const sq = Math.max(7, Math.round(innerH * 0.042));
    ctx.fillStyle = a.primary;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(w - padX - sq, padY + innerH - sq, sq, sq);
  } else if (variant === "signature") {
    // 2. EDITORIAL QUIET LUXURY (Mockups-Design "BRANCHIA" / "STUDIO FERM" DNA)
    // Pure ink, >60% open negative space, centered refined precision
    ctx.globalAlpha = 0.94;
    drawImageContain(
      ctx,
      a.imgFull,
      padX + innerW * 0.2,
      padY + innerH * 0.16,
      innerW * 0.6,
      innerH * 0.36
    );

    // Single whisper-thin horizontal rule
    ctx.strokeStyle = a.dark;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2 - innerW * 0.18, padY + innerH * 0.61);
    ctx.lineTo(w / 2 + innerW * 0.18, padY + innerH * 0.61);
    ctx.stroke();

    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.88;
    drawFittedText(
      ctx,
      a.brandUpper,
      w / 2,
      padY + innerH * 0.74,
      innerW * 0.86,
      700,
      Math.max(11, Math.round(innerH * 0.075)),
      a.headFont,
      "center"
    );

    ctx.globalAlpha = 0.55;
    drawFittedText(
      ctx,
      `${spec}  ·  ${foot}`,
      w / 2,
      padY + innerH * 0.92,
      innerW * 0.9,
      500,
      Math.max(8, Math.round(innerH * 0.042)),
      "monospace",
      "center"
    );
  } else if (variant === "editorial") {
    // 3. BOLD CONDENSED DISPLAY (Mockups-Design "Folded T-Shirt" / "Tile Card" DNA)
    // Pure ink, massive crisp display wordmark + tight leading + anchored corner mark
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.92;
    const words = a.brandUpper.split(/\s+/);
    const l1 = words[0] || a.brandUpper;
    const l2 = words.slice(1).join(" ") || a.shortTagline.toUpperCase();

    drawFittedText(
      ctx,
      l1,
      padX,
      padY + innerH * 0.3,
      innerW,
      900,
      Math.max(20, Math.round(innerH * 0.24)),
      a.headFont,
      "left"
    );
    ctx.fillStyle = a.primary;
    drawFittedText(
      ctx,
      l2,
      padX,
      padY + innerH * 0.54,
      innerW,
      800,
      Math.max(14, Math.round(innerH * 0.14)),
      a.headFont,
      "left"
    );

    // Bottom row: micro specs left, anchored brand mark right
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.58;
    drawFittedText(
      ctx,
      spec,
      padX,
      padY + innerH * 0.86,
      innerW * 0.52,
      600,
      Math.max(8, Math.round(innerH * 0.045)),
      "monospace",
      "left"
    );
    drawFittedText(
      ctx,
      foot,
      padX,
      padY + innerH * 0.96,
      innerW * 0.56,
      500,
      Math.max(8, Math.round(innerH * 0.042)),
      "monospace",
      "left"
    );

    ctx.globalAlpha = 0.94;
    drawImageContain(
      ctx,
      a.imgFull,
      w - padX - innerW * 0.32,
      padY + innerH * 0.7,
      innerW * 0.32,
      innerH * 0.28
    );
  } else if (variant === "pattern") {
    // 4. #MOCKGLOW EDITORIAL GRID (Square Color Thumbnail + Vertical Rule + Sans Hierarchy)
    // Inspired directly by the #MOCKGLOW set on mockups-design.com!
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.55;
    drawFittedText(
      ctx,
      `#${a.handle.toUpperCase()}`,
      padX,
      padY + Math.max(9, Math.round(innerH * 0.055)),
      innerW * 0.5,
      700,
      Math.max(8, Math.round(innerH * 0.045)),
      "monospace",
      "left"
    );

    // Crisp brand-colored editorial thumbnail square on left-middle
    const thumbSize = Math.min(innerW * 0.42, innerH * 0.48);
    const thumbY = padY + innerH * 0.2;
    const grad = ctx.createLinearGradient(padX, thumbY, padX + thumbSize, thumbY + thumbSize);
    grad.addColorStop(0, a.primary);
    grad.addColorStop(1, a.secondary);
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = grad;
    ctx.fillRect(padX, thumbY, thumbSize, thumbSize);
    drawImageContain(
      ctx,
      a.pickLogo(a.primary),
      padX + thumbSize * 0.18,
      thumbY + thumbSize * 0.18,
      thumbSize * 0.64,
      thumbSize * 0.64
    );

    // Vertical hairline + structured sans copy on right
    const rx = padX + thumbSize + Math.max(10, Math.round(innerW * 0.06));
    const rw = w - padX - rx;
    ctx.strokeStyle = a.primary;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx - Math.max(5, Math.round(innerW * 0.03)), thumbY);
    ctx.lineTo(rx - Math.max(5, Math.round(innerW * 0.03)), thumbY + thumbSize);
    ctx.stroke();

    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.92;
    drawFittedText(
      ctx,
      a.brandUpper,
      rx,
      thumbY + thumbSize * 0.34,
      rw,
      800,
      Math.max(11, Math.round(innerH * 0.085)),
      a.headFont,
      "left"
    );
    ctx.globalAlpha = 0.68;
    drawFittedText(
      ctx,
      a.shortTagline,
      rx,
      thumbY + thumbSize * 0.6,
      rw,
      500,
      Math.max(9, Math.round(innerH * 0.052)),
      a.bodyFont,
      "left"
    );
    ctx.globalAlpha = 0.52;
    drawFittedText(
      ctx,
      spec,
      rx,
      thumbY + thumbSize * 0.88,
      rw,
      600,
      Math.max(8, Math.round(innerH * 0.042)),
      "monospace",
      "left"
    );

    // Bottom palette bar + URL
    const barY = padY + innerH * 0.86;
    a.palette.slice(0, 4).forEach((col, i) => {
      ctx.fillStyle = col.hex;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(padX + i * 16, barY, 12, 4);
    });
    ctx.fillStyle = a.dark;
    ctx.globalAlpha = 0.52;
    drawFittedText(
      ctx,
      foot,
      w - padX,
      barY + 5,
      innerW * 0.55,
      500,
      Math.max(8, Math.round(innerH * 0.04)),
      "monospace",
      "right"
    );
  } else {
    // 5. FULL-OBJECT STUDIO DYE (Mockups-Design Olive Bottle / Cobalt Card / Lime Box)
    // Edge-to-edge dyed surface + crisp reversed white Swiss layout with generous 14% margins
    ctx.fillStyle = a.primary;
    ctx.fillRect(0, 0, w, h);

    const ink = getReadableTextColor(a.primary);
    const revLogo = a.pickLogo(a.primary);

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.65;
    drawFittedText(
      ctx,
      spec,
      padX,
      padY + Math.max(9, Math.round(innerH * 0.055)),
      innerW * 0.5,
      600,
      Math.max(8, Math.round(innerH * 0.044)),
      "monospace",
      "left"
    );

    ctx.globalAlpha = 0.95;
    drawImageContain(
      ctx,
      revLogo,
      padX + innerW * 0.18,
      padY + innerH * 0.2,
      innerW * 0.64,
      innerH * 0.36
    );

    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padY + innerH * 0.68);
    ctx.lineTo(w - padX, padY + innerH * 0.68);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.92;
    drawFittedText(
      ctx,
      a.brandUpper,
      padX,
      padY + innerH * 0.82,
      innerW * 0.6,
      700,
      Math.max(11, Math.round(innerH * 0.072)),
      a.headFont,
      "left"
    );
    ctx.globalAlpha = 0.68;
    drawFittedText(
      ctx,
      foot,
      w - padX,
      padY + innerH * 0.82,
      innerW * 0.42,
      500,
      Math.max(8, Math.round(innerH * 0.042)),
      "monospace",
      "right"
    );
  }

  return c;
}

/**
 * Renders `mockups-design.com`-style Seamless Light-Gray Studio Duo / Multi-Item Scenes!
 * Gives every mockup a genuinely different 2nd photographic studio composition (Front+Back, Duo Cups, 3-Bottle Trio, etc.).
 */
function renderSeamlessDuoScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sceneKey: MockupSceneKey,
  variant: MockupDesignVariant,
  a: ArtRenderContext
) {
  // Signature mockups-design.com clean light studio seamless backdrop (#F3F4F6 -> #E3E5E9)
  const bg = ctx.createRadialGradient(W * 0.42, H * 0.36, 80, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, "#F5F6F8");
  bg.addColorStop(1, "#DFE2E7");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle floor horizon line
  const floorGrad = ctx.createLinearGradient(0, H * 0.72, 0, H);
  floorGrad.addColorStop(0, "rgba(15,23,42,0.03)");
  floorGrad.addColorStop(1, "rgba(15,23,42,0.08)");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, H * 0.72, W, H * 0.28);

  if (sceneKey === "business-card") {
    // Front + Back Angled Pair on Ceramic/Seamless Studio (exact mockups-design.com DNA!)
    const cw = 460;
    const ch = 285;
    const backArt = createMockupsDesignArt(cw, ch, "bold", a, {
      specLabel: "85 × 55 MM",
      footerText: `@${a.handle}`,
    });
    const frontArt = createMockupsDesignArt(
      cw,
      ch,
      variant === "bold" ? "minimal" : variant,
      a,
      {
        specLabel: `ESTD. ${a.year}`,
        footerText: `hello@${a.handle}.com`,
      }
    );

    // Back Card (angled -9 deg, upper-left)
    ctx.save();
    ctx.translate(W * 0.37, H * 0.44);
    ctx.rotate(-0.15);
    ctx.shadowColor = "rgba(15,23,42,0.22)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = -16;
    ctx.shadowOffsetY = 22;
    drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, 4);
    ctx.fillStyle = a.primary;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.drawImage(backArt, -cw / 2, -ch / 2);
    ctx.restore();

    // Front Card (angled +6 deg, lower-right overlapping)
    ctx.save();
    ctx.translate(W * 0.62, H * 0.57);
    ctx.rotate(0.1);
    ctx.shadowColor = "rgba(15,23,42,0.24)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetX = -18;
    ctx.shadowOffsetY = 26;
    drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, 4);
    ctx.fillStyle = "#FCFBF9";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.drawImage(frontArt, -cw / 2, -ch / 2);
    ctx.restore();
    return;
  }

  if (sceneKey === "coffee-cup") {
    // Duo Paper Cups (White Matte + Brand-Colored Cup side-by-side — mockups-design.com style!)
    const drawStudioCup = (
      cx: number,
      baseY: number,
      cupH: number,
      topW: number,
      botW: number,
      bodyColor: string,
      artVariant: MockupDesignVariant
    ) => {
      // Hard directional studio shadow bottom-left
      ctx.save();
      ctx.fillStyle = "rgba(15,23,42,0.16)";
      ctx.filter = "blur(14px)";
      ctx.beginPath();
      ctx.ellipse(cx - 26, baseY + 6, botW * 0.72, 18, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Cup body trapezoid
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - topW / 2, baseY - cupH);
      ctx.lineTo(cx + topW / 2, baseY - cupH);
      ctx.lineTo(cx + botW / 2, baseY);
      ctx.lineTo(cx - botW / 2, baseY);
      ctx.closePath();
      ctx.fillStyle = bodyColor;
      ctx.fill();
      ctx.clip();

      // Cylindrical artwork wrapped onto cup
      const art = createMockupsDesignArt(260, 240, artVariant, a, {
        compact: true,
        specLabel: "8OZ · 240ML",
        footerText: `@${a.handle}`,
      });
      const warped = warpCylindrical(art, 12, botW / topW);
      ctx.drawImage(
        warped,
        cx - topW * 0.46,
        baseY - cupH * 0.78,
        topW * 0.92,
        cupH * 0.62
      );

      // Realistic 3D cylindrical studio lighting overlay
      const cyl = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0);
      cyl.addColorStop(0, "rgba(0,0,0,0.2)");
      cyl.addColorStop(0.26, "rgba(255,255,255,0.22)");
      cyl.addColorStop(0.65, "rgba(0,0,0,0.03)");
      cyl.addColorStop(1, "rgba(0,0,0,0.26)");
      ctx.fillStyle = cyl;
      ctx.fillRect(cx - topW / 2, baseY - cupH, topW, cupH);
      ctx.restore();

      // Matte black plastic lid
      ctx.save();
      drawRoundedRect(ctx, cx - topW * 0.54, baseY - cupH - 30, topW * 1.08, 32, 8);
      ctx.fillStyle = "#1D1F23";
      ctx.fill();
      drawRoundedRect(ctx, cx - topW * 0.48, baseY - cupH - 52, topW * 0.96, 26, 6);
      ctx.fillStyle = "#26292E";
      ctx.fill();
      ctx.restore();
    };

    drawStudioCup(W * 0.37, H * 0.77, 390, 250, 178, "#FAF9F6", variant === "bold" ? "minimal" : variant);
    drawStudioCup(W * 0.64, H * 0.79, 410, 260, 184, a.primary, "bold");
    return;
  }

  if (sceneKey === "serum-bottle") {
    // 3-Bottle Cosmetic Stone Trio (exact mockups-design.com screenshot layout!)
    // Travertine stone slab at bottom
    ctx.fillStyle = "#D8CEBF";
    ctx.fillRect(0, H * 0.76, W, H * 0.24);
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(0, H * 0.76, W, 6);

    const drawBottle = (
      cx: number,
      baseY: number,
      bw: number,
      bh: number,
      bodyHex: string,
      capH: number,
      artVar: MockupDesignVariant,
      vol: string
    ) => {
      // Contact shadow
      ctx.save();
      ctx.fillStyle = "rgba(15,23,42,0.18)";
      ctx.filter = "blur(10px)";
      ctx.beginPath();
      ctx.ellipse(cx - 10, baseY + 4, bw * 0.6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Cap
      drawRoundedRect(ctx, cx - bw * 0.26, baseY - bh - capH, bw * 0.52, capH + 8, 8);
      ctx.fillStyle = "#1C1E22";
      ctx.fill();

      // Cylindrical Bottle Body
      ctx.save();
      drawRoundedRect(ctx, cx - bw / 2, baseY - bh, bw, bh, 24);
      ctx.fillStyle = bodyHex;
      ctx.fill();
      ctx.clip();

      const art = createMockupsDesignArt(200, 280, artVar, a, {
        compact: true,
        specLabel: vol,
        footerText: `${a.brandUpper.slice(0, 12)}`,
      });
      const warped = warpCylindrical(art, 8, 1);
      ctx.drawImage(warped, cx - bw * 0.44, baseY - bh * 0.84, bw * 0.88, bh * 0.72);

      // Soft-touch cylindrical lighting
      const cyl = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
      cyl.addColorStop(0, "rgba(0,0,0,0.16)");
      cyl.addColorStop(0.28, "rgba(255,255,255,0.24)");
      cyl.addColorStop(0.7, "rgba(0,0,0,0.02)");
      cyl.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = cyl;
      ctx.fillRect(cx - bw / 2, baseY - bh, bw, bh);
      ctx.restore();
    };

    drawBottle(W * 0.31, H * 0.76, 168, 360, "#F7F6F3", 78, variant === "bold" ? "minimal" : variant, "250 ML");
    drawBottle(W * 0.5, H * 0.76, 174, 320, a.primary, 62, "bold", "150 ML");
    drawBottle(W * 0.69, H * 0.76, 168, 370, "#F7F6F3", 86, "signature", "200 ML");
    return;
  }

  // Default Clean Studio Duo Pair (Front White/Natural + Brand-Colored Companion)
  const cw = 390;
  const ch = 460;
  const artLeft = createMockupsDesignArt(cw, ch, variant === "bold" ? "minimal" : variant, a);
  const artRight = createMockupsDesignArt(cw, ch, "bold", a);

  // Left Light Piece
  ctx.save();
  ctx.shadowColor = "rgba(15,23,42,0.18)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = -14;
  ctx.shadowOffsetY = 22;
  drawRoundedRect(ctx, W * 0.16, H * 0.2, cw, ch, 10);
  ctx.fillStyle = "#FCFBF9";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.drawImage(artLeft, W * 0.16, H * 0.2);
  ctx.restore();

  // Right Brand-Colored Piece
  ctx.save();
  ctx.shadowColor = "rgba(15,23,42,0.22)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetX = -14;
  ctx.shadowOffsetY = 24;
  drawRoundedRect(ctx, W * 0.53, H * 0.24, cw, ch, 10);
  ctx.fillStyle = a.primary;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.drawImage(artRight, W * 0.53, H * 0.24);
  ctx.restore();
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
  const variant: MockupDesignVariant = options?.variant ?? "minimal";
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

  // --- SCENE MODE: "duo" (Clean mockups-design.com Seamless Multi-Item Studio!) ---
  if (cameraMode === "duo" && sceneKey !== "laptop-desk" && sceneKey !== "smartphone-ui" && sceneKey !== "menu-standee" && sceneKey !== "sticker-sheet") {
    renderSeamlessDuoScene(ctx, W, H, sceneKey, variant, artCtx);
    return canvas.toDataURL("image/jpeg", 0.93);
  }

  const photoSrc = PHOTO_SRCS[sceneKey];
  let bgPhoto: HTMLImageElement | null = null;
  if (photoSrc) {
    try {
      bgPhoto = await loadImageElement(photoSrc);
    } catch {
      bgPhoto = null;
    }
  }

  // ==================== 1. COFFEE CUP ====================
  if (sceneKey === "coffee-cup" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(320, 230, variant, artCtx, {
      compact: true,
      specLabel: "8OZ · 240ML",
      footerText: `@${handle}`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.394,
      y: H * 0.484,
      w: W * 0.212,
      h: H * 0.238,
      cylindricalCurve: 13,
      taperBottomRatio: 0.9,
      trapezoidMask: { topInset: 0, bottomInset: 18 },
      featherPx: 2.5,
      inkOpacity: variant === "bold" ? 0.93 : 0.9,
    });
  }

  // ==================== 2. TAKEAWAY BOX ====================
  else if (sceneKey === "takeaway-box" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(520, 510, variant, artCtx, {
      specLabel: `180 × 130 MM`,
      footerText: `@${handle}  ·  ESTD. ${year}`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.315,
      y: H * 0.258,
      w: W * 0.37,
      h: H * 0.544,
      featherPx: 3,
      inkOpacity: variant === "bold" ? 0.93 : 0.9,
    });
  }

  // ==================== 3. BOUTIQUE BAG ====================
  else if (sceneKey === "tote-bag" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(560, 520, variant, artCtx, {
      specLabel: `ESTD. ${year}`,
      footerText: `www.${handle}.com`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.287,
      y: H * 0.268,
      w: W * 0.426,
      h: variant === "bold" ? H * 0.566 : H * 0.466,
      featherPx: 3,
      inkOpacity: variant === "bold" ? 0.92 : 0.9,
    });
  }

  // ==================== 4. SERUM BOTTLE ====================
  else if (sceneKey === "serum-bottle" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(220, 320, variant, artCtx, {
      compact: true,
      specLabel: "30 ML · 1.0 FL.OZ.",
      footerText: `THAILAND`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.436,
      y: H * 0.525,
      w: W * 0.132,
      h: H * 0.25,
      cylindricalCurve: 11,
      featherPx: 2.5,
      inkOpacity: 0.92,
    });
  }

  // ==================== 5. APPAREL TEE ====================
  else if (sceneKey === "apparel-tee" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(420, 400, variant, artCtx, {
      specLabel: `260GSM COTTON`,
      footerText: `@${handle}`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.34,
      y: H * 0.28,
      w: W * 0.32,
      h: H * 0.44,
      featherPx: 2.5,
      inkOpacity: 0.89,
    });
  }

  // ==================== 6. BARISTA APRON ====================
  else if (sceneKey === "barista-apron" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(300, 220, variant, artCtx, {
      compact: true,
      specLabel: `ESTD. ${year}`,
      footerText: `@${handle}`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.39,
      y: H * 0.33,
      w: W * 0.22,
      h: H * 0.23,
      featherPx: 2.5,
      inkOpacity: 0.9,
    });
  }

  // ==================== 7. STOREFRONT LIGHTBOX SIGN ====================
  else if (sceneKey === "storefront-sign" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const rad = W * 0.172;
    const art = createMockupsDesignArt(460, 460, variant, artCtx, {
      compact: true,
      specLabel: `ESTD. ${year}`,
      footerText: `@${handle}`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.498 - rad,
      y: H * 0.5 - rad,
      w: rad * 2,
      h: rad * 2,
      circularMask: true,
      featherPx: 3,
      inkOpacity: 0.93,
    });
  }

  // ==================== 8. BUSINESS CARD ====================
  else if (sceneKey === "business-card" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(560, 350, variant, artCtx, {
      specLabel: "85 × 55 MM",
      footerText: `hello@${handle}.com`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.308,
      y: H * 0.298,
      w: W * 0.382,
      h: H * 0.352,
      featherPx: 2.5,
      inkOpacity: 0.93,
    });
  }

  // ==================== 9. LANYARD STAFF ID BADGE ====================
  else if (sceneKey === "lanyard-badge" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const art = createMockupsDesignArt(260, 400, variant, artCtx, {
      compact: true,
      specLabel: `ID ${year}-001`,
      footerText: `STUDIO TEAM`,
    });
    compositeSmartObject(ctx, art, {
      x: W * 0.408,
      y: H * 0.418,
      w: W * 0.183,
      h: H * 0.434,
      roundedMaskRadius: 12,
      featherPx: 2,
      inkOpacity: 0.93,
    });
  }

  // ==================== 10. LAPTOP WEBSITE HERO ====================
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

    const heroY = navY + navH + 22;
    const leftX = sx + 22;
    ctx.fillStyle = isDarkSite ? secondary : primary;
    drawFittedText(ctx, `ESTD. ${year} · OFFICIAL EXPERIENCE`, leftX, heroY + 10, sw * 0.48, 700, 8.5, "monospace", "left");
    ctx.fillStyle = pageInk;
    drawFittedText(ctx, brandName, leftX, heroY + 38, sw * 0.48, 800, 22, headFont, "left");
    ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.85)" : "#334155";
    drawFittedText(ctx, shortTagline, leftX, heroY + 58, sw * 0.48, 600, 11.5, bodyFont, "left");

    const desc = (project.description || "Modern brand identity crafted for timeless clarity.").trim();
    ctx.fillStyle = mutedInk;
    drawFittedText(ctx, desc.slice(0, 44), leftX, heroY + 78, sw * 0.48, 400, 9, bodyFont, "left");
    drawFittedText(ctx, desc.slice(44, 88), leftX, heroY + 91, sw * 0.48, 400, 9, bodyFont, "left");

    drawRoundedRect(ctx, leftX, heroY + 106, 78, 24, 6);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.fillStyle = getReadableTextColor(primary);
    ctx.font = `600 9.5px ${bodyFont}`;
    ctx.textAlign = "center";
    ctx.fillText("Get Started", leftX + 39, heroY + 121);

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
    ctx.restore();
  }

  // ==================== 11. MENU A4 & ACRYLIC QR STANDEE ====================
  else if (sceneKey === "menu-standee") {
    const bgGrad = ctx.createRadialGradient(W * 0.45, H * 0.4, 80, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, "#F3F1ED");
    bgGrad.addColorStop(1, "#DED9D0");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const mx = 110;
    const my = 72;
    const mw = 520;
    const mh = 704;
    const menuBg = variant === "bold" ? primary : "#FAF8F4";
    const menuInk = variant === "bold" ? getReadableTextColor(primary) : dark;

    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,0.18)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = -12;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, mx, my, mw, mh, 6);
    ctx.fillStyle = menuBg;
    ctx.fill();
    ctx.restore();

    drawImageContain(
      ctx,
      variant === "bold" ? pickLogo(primary) : imgFull,
      mx + mw / 2 - 64,
      my + 44,
      128,
      68
    );
    ctx.fillStyle = menuInk;
    drawFittedText(ctx, "SIGNATURE MENU", mx + mw / 2, my + 146, mw - 100, 700, 17, headFont, "center");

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
      let curY = my + 206;
      ctx.textAlign = "left";
      ctx.fillStyle = variant === "bold" ? menuInk : primary;
      ctx.font = `700 11px monospace`;
      ctx.fillText(col.heading, colX, curY);
      curY += 28;
      col.items.forEach(([item, price]) => {
        ctx.fillStyle = menuInk;
        ctx.globalAlpha = 0.88;
        ctx.font = `500 12px ${bodyFont}`;
        ctx.textAlign = "left";
        ctx.fillText(item, colX, curY);
        ctx.textAlign = "right";
        ctx.font = `700 12px monospace`;
        ctx.fillText(price, colX + 202, curY);
        curY += 38;
      });
    });
    ctx.globalAlpha = 1;

    // Right: Minimalist Acrylic QR Standee
    const qx = 760;
    const qy = 178;
    const qw = 350;
    const qh = 490;
    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,0.22)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, qx - 20, qy + qh - 14, qw + 40, 48, 8);
    ctx.fillStyle = "#262320";
    ctx.fill();
    drawRoundedRect(ctx, qx, qy, qw, qh, 14);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    drawImageContain(ctx, imgFull, qx + qw / 2 - 60, qy + 42, 120, 64);
    drawQrMatrix(ctx, qx + qw / 2 - 90, qy + 138, 180, dark);
    ctx.fillStyle = primary;
    drawFittedText(ctx, "SCAN FOR E-MENU", qx + qw / 2, qy + 368, qw - 48, 700, 14, headFont, "center");
    ctx.fillStyle = "#64748B";
    drawFittedText(ctx, `@${handle}`, qx + qw / 2, qy + 396, qw - 48, 500, 11, "monospace", "center");
  }

  // ==================== 12. SMARTPHONE MOBILE UI ====================
  else if (sceneKey === "smartphone-ui") {
    const bgGrad = ctx.createRadialGradient(W * 0.45, H * 0.4, 80, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, "#F3F4F6");
    bgGrad.addColorStop(1, "#DFE2E7");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const pw = 368;
    const ph = 744;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,0.28)";
    ctx.shadowBlur = 42;
    ctx.shadowOffsetX = -16;
    ctx.shadowOffsetY = 24;
    drawRoundedRect(ctx, px, py, pw, ph, 52);
    ctx.fillStyle = "#18191D";
    ctx.fill();
    ctx.restore();

    const sx = px + 14;
    const sy = py + 14;
    const sw = pw - 28;
    const sh = ph - 28;
    ctx.save();
    drawRoundedRect(ctx, sx, sy, sw, sh, 40);
    ctx.clip();

    if (variant === "bold") {
      ctx.fillStyle = primary;
      ctx.fillRect(sx, sy, sw, sh);
      const ink = getReadableTextColor(primary);
      ctx.fillStyle = ink;
      drawImageContain(ctx, pickLogo(primary), sx + sw / 2 - 84, sy + 185, 168, 120);
      drawFittedText(ctx, brandUpper, sx + sw / 2, sy + 375, sw - 48, 800, 24, headFont, "center");
      drawFittedText(ctx, shortTagline, sx + sw / 2, sy + 410, sw - 48, 500, 12, bodyFont, "center");
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = "#0F172A";
      drawFittedText(ctx, `@${handle}`, sx + sw / 2, sy + 64, sw - 60, 700, 14, bodyFont, "center");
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
      ctx.fillStyle = "#0F172A";
      drawFittedText(ctx, brandName, sx + 22, sy + 178, sw - 44, 700, 13, headFont, "left");
      ctx.fillStyle = "#475569";
      drawFittedText(ctx, shortTagline, sx + 22, sy + 196, sw - 44, 400, 11, bodyFont, "left");

      const gridY = sy + 240;
      const cell = (sw - 4) / 3;
      const tones = [primary, light, dark, secondary, primary, light, dark, accent, primary];
      tones.forEach((tone, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const gx = sx + c * (cell + 2);
        const gy = gridY + r * (cell + 2);
        ctx.fillStyle = tone;
        ctx.fillRect(gx, gy, cell, cell);
        drawImageContain(ctx, pickLogo(tone), gx + 20, gy + 20, cell - 40, cell - 40);
      });
    }

    drawRoundedRect(ctx, sx + sw / 2 - 46, sy + 12, 92, 24, 12);
    ctx.fillStyle = "#0B0C0E";
    ctx.fill();
    ctx.restore();
  }

  // ==================== 13. DIE-CUT STICKER SHEET ====================
  else if (sceneKey === "sticker-sheet") {
    const bgGrad = ctx.createRadialGradient(W * 0.45, H * 0.4, 80, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, variant === "bold" ? dark : "#F4F3F0");
    bgGrad.addColorStop(1, variant === "bold" ? "#111216" : "#E3E1DC");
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
      ctx.shadowColor = "rgba(15,23,42,0.18)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = -8;
      ctx.shadowOffsetY = 14;
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r + 14, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r, 0, Math.PI * 2);
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.clip();

      const ink = getReadableTextColor(st.bg);
      if (st.kind === "logo") {
        drawImageContain(ctx, pickLogo(st.bg), st.cx - 84, st.cy - 64, 168, 128);
      } else if (st.kind === "seal") {
        drawImageContain(ctx, pickLogo(st.bg), st.cx - 68, st.cy - 64, 136, 86);
        ctx.fillStyle = ink;
        drawFittedText(ctx, `ESTD. ${year}`, st.cx, st.cy + 58, 180, 600, 11, "monospace", "center");
      } else if (st.kind === "tagline") {
        ctx.fillStyle = ink;
        drawFittedText(ctx, brandUpper, st.cx, st.cy - 6, 210, 800, 19, headFont, "center");
        drawFittedText(ctx, shortTagline, st.cx, st.cy + 32, 200, 500, 11, bodyFont, "center");
      } else {
        drawImageContain(ctx, iconFull, st.cx - 60, st.cy - 68, 120, 96);
        ctx.fillStyle = ink;
        drawFittedText(ctx, `@${handle}`, st.cx, st.cy + 58, 180, 600, 11, "monospace", "center");
      }
      ctx.restore();
    });
  } else {
    ctx.fillStyle = "#ECEEF0";
    ctx.fillRect(0, 0, W, H);
    drawImageContain(ctx, imgFull, W / 2 - 140, H / 2 - 140, 280, 280);
  }

  // Apply Macro Close-Up Crop if requested
  if (cameraMode === "closeup") {
    const focus = SCENE_FOCUS[sceneKey] ?? { cx: 0.5, cy: 0.5 };
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const octx = out.getContext("2d");
    if (octx) {
      const zoom = 1.38;
      const cropW = W / zoom;
      const cropH = H / zoom;
      const sx = Math.max(0, Math.min(W - cropW, W * focus.cx - cropW / 2));
      const sy = Math.max(0, Math.min(H - cropH, H * focus.cy - cropH / 2));
      octx.drawImage(canvas, sx, sy, cropW, cropH, 0, 0, W, H);
      return out.toDataURL("image/jpeg", 0.93);
    }
  }

  return canvas.toDataURL("image/jpeg", 0.93);
}
