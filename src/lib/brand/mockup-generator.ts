import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import { getFontPairingById } from "./typography";
import type {
  BrandProject,
  MockupDesignVariant,
  MockupSceneKey,
  MockupSceneVariantIndex,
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

function slugHandle(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  return clean || "brandstudio";
}

/** 56-strip 3D Cylindrical Mesh Warp for curved packaging (Coffee Cups, Bottles, Pouches) */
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
 * - Preserves 100% of real paper grain, cotton weave, shadows, and studio highlights.
 * - Supports both light surfaces (paper, ceramic, matte white) and dark fabrics (charcoal cotton).
 * - Soft anti-aliased edge feathering prevents harsh digital cutout borders.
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
    isDarkSurface?: boolean;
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
  }

  fctx.drawImage(preparedArt, 0, 0, rw, rh);

  const bgImg = ctx.getImageData(rx, ry, rw, rh);
  const artImg = fctx.getImageData(0, 0, rw, rh);
  const bg = bgImg.data;
  const art = artImg.data;

  const lumSamples: number[] = [];
  const stride = Math.max(4, Math.floor((rw * rh) / 2400)) * 4;
  for (let i = 0; i < bg.length; i += stride) {
    lumSamples.push(0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2]);
  }
  lumSamples.sort((a, b) => a - b);
  const lHi = opts.isDarkSurface
    ? Math.max(60, lumSamples[Math.floor(lumSamples.length * 0.85)] || 85)
    : Math.max(145, lumSamples[Math.floor(lumSamples.length * 0.94)] || 228);

  const feather = opts.featherPx ?? 2.5;
  const maxOpacity = opts.inkOpacity ?? (opts.isDarkSurface ? 0.9 : 0.92);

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

      const lNorm = opts.isDarkSurface
        ? Math.max(0.58, Math.min(1.12, lum / lHi))
        : Math.max(0.28, Math.min(1.05, lum / lHi));
      const spec = opts.isDarkSurface
        ? Math.max(0, lum - lHi * 0.95) * 0.22
        : Math.max(0, lum - lHi * 0.94) * 0.34;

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

// ============================================================================
// V2 MOCKUPS-DESIGN.COM STUDIO PHOTO CATALOG (8 CATEGORIES × 3 REAL SCENES)
// ============================================================================

export type V2CategoryId =
  | "coffee"
  | "card"
  | "box"
  | "bag"
  | "cosmetic"
  | "apparel"
  | "signage"
  | "device";

interface V2SurfacePlacement {
  x: number;
  y: number;
  w: number;
  h: number;
  role: "primary" | "complementary" | "mark" | "screen-laptop" | "screen-phone";
  artW?: number;
  artH?: number;
  compact?: boolean;
  specLabel?: string;
  footerKind?: "web" | "email" | "handle";
  cylindricalCurve?: number;
  taperBottomRatio?: number;
  circularMask?: boolean;
  roundedMaskRadius?: number;
  inkOpacity?: number;
  isDarkSurface?: boolean;
}

export interface V2SceneOption {
  index: MockupSceneVariantIndex;
  id: string;
  labelTh: string;
  labelEn: string;
  photoSrc: string;
  surfaces: V2SurfacePlacement[];
}

export const V2_SCENE_CATALOG: Record<
  V2CategoryId,
  [V2SceneOption, V2SceneOption, V2SceneOption]
> = {
  coffee: [
    {
      index: 0,
      id: "coffee-1-carrier",
      labelTh: "ถาดหิ้ว 2 แก้ว",
      labelEn: "2-Cup Carrier",
      photoSrc: "/mockups/v2/coffee-1-carrier.jpg",
      surfaces: [
        {
          x: 0.282,
          y: 0.402,
          w: 0.178,
          h: 0.17,
          role: "mark",
          artW: 260,
          artH: 220,
          cylindricalCurve: 8,
          taperBottomRatio: 0.9,
          inkOpacity: 0.9,
        },
        {
          x: 0.572,
          y: 0.402,
          w: 0.146,
          h: 0.17,
          role: "mark",
          artW: 240,
          artH: 220,
          cylindricalCurve: 8,
          taperBottomRatio: 0.9,
          inkOpacity: 0.9,
        },
        {
          x: 0.272,
          y: 0.584,
          w: 0.454,
          h: 0.262,
          role: "primary",
          artW: 620,
          artH: 340,
          specLabel: "8OZ · 240ML × 2",
          footerKind: "handle",
          inkOpacity: 0.92,
        },
      ],
    },
    {
      index: 1,
      id: "coffee-2-steel",
      labelTh: "เคาน์เตอร์สเตนเลส",
      labelEn: "Espresso Counter",
      photoSrc: "/mockups/v2/coffee-2-steel.jpg",
      surfaces: [
        {
          x: 0.295,
          y: 0.425,
          w: 0.168,
          h: 0.31,
          role: "primary",
          artW: 320,
          artH: 420,
          compact: true,
          specLabel: "8OZ · HOT",
          footerKind: "handle",
          cylindricalCurve: 10,
          taperBottomRatio: 0.86,
          inkOpacity: 0.91,
        },
        {
          x: 0.538,
          y: 0.425,
          w: 0.164,
          h: 0.305,
          role: "complementary",
          artW: 320,
          artH: 420,
          compact: true,
          specLabel: "SINGLE ORIGIN",
          footerKind: "web",
          cylindricalCurve: 10,
          taperBottomRatio: 0.86,
          inkOpacity: 0.91,
        },
      ],
    },
    {
      index: 2,
      id: "coffee-3-hand",
      labelTh: "มือถือกลางแจ้ง",
      labelEn: "Hand-Held Cafe",
      photoSrc: "/mockups/v2/coffee-3-hand.jpg",
      surfaces: [
        {
          x: 0.422,
          y: 0.34,
          w: 0.156,
          h: 0.24,
          role: "primary",
          artW: 320,
          artH: 360,
          compact: true,
          specLabel: "8OZ · 240ML",
          footerKind: "handle",
          cylindricalCurve: 10,
          taperBottomRatio: 0.9,
          inkOpacity: 0.91,
        },
      ],
    },
  ],

  card: [
    {
      index: 0,
      id: "card-1-tile",
      labelTh: "กระเบื้องขาวคู่",
      labelEn: "Ceramic Tile Pair",
      photoSrc: "/mockups/v2/card-1-tile.jpg",
      surfaces: [
        {
          x: 0.12,
          y: 0.338,
          w: 0.344,
          h: 0.327,
          role: "primary",
          artW: 540,
          artH: 340,
          specLabel: "85 × 55 MM",
          footerKind: "email",
          inkOpacity: 0.93,
        },
        {
          x: 0.534,
          y: 0.338,
          w: 0.344,
          h: 0.327,
          role: "complementary",
          artW: 540,
          artH: 340,
          specLabel: "BRAND IDENTITY",
          footerKind: "web",
          inkOpacity: 0.93,
        },
      ],
    },
    {
      index: 1,
      id: "card-2-slate",
      labelTh: "หินชนวนดำ",
      labelEn: "Dark Slate Shadow",
      photoSrc: "/mockups/v2/card-2-slate.jpg",
      surfaces: [
        {
          x: 0.284,
          y: 0.29,
          w: 0.432,
          h: 0.422,
          role: "primary",
          artW: 600,
          artH: 390,
          specLabel: "85 × 55 MM · 400GSM",
          footerKind: "email",
          roundedMaskRadius: 16,
          inkOpacity: 0.93,
        },
      ],
    },
    {
      index: 2,
      id: "card-3-blocks",
      labelTh: "แท่นไม้โอ๊ค",
      labelEn: "Oak & Stone Blocks",
      photoSrc: "/mockups/v2/card-3-blocks.jpg",
      surfaces: [
        {
          x: 0.304,
          y: 0.325,
          w: 0.382,
          h: 0.29,
          role: "primary",
          artW: 560,
          artH: 340,
          specLabel: "90 × 55 MM · COTTON",
          footerKind: "email",
          inkOpacity: 0.93,
        },
      ],
    },
  ],

  box: [
    {
      index: 0,
      id: "box-1-drawer",
      labelTh: "กล่องลิ้นชักสตูดิโอ",
      labelEn: "Sliding Drawer Box",
      photoSrc: "/mockups/v2/box-1-drawer.jpg",
      surfaces: [
        {
          x: 0.248,
          y: 0.316,
          w: 0.38,
          h: 0.37,
          role: "primary",
          artW: 540,
          artH: 360,
          specLabel: "RIGID SLIDE BOX",
          footerKind: "web",
          inkOpacity: 0.92,
        },
      ],
    },
    {
      index: 1,
      id: "box-2-kraft",
      labelTh: "กล่องคราฟต์เข้ม",
      labelEn: "Kraft Mailer Slate",
      photoSrc: "/mockups/v2/box-2-kraft.jpg",
      surfaces: [
        {
          x: 0.274,
          y: 0.252,
          w: 0.45,
          h: 0.498,
          role: "primary",
          artW: 600,
          artH: 450,
          specLabel: "300 × 220 MM · KRAFT",
          footerKind: "web",
          inkOpacity: 0.88,
        },
      ],
    },
    {
      index: 2,
      id: "box-3-pouch",
      labelTh: "ซองตั้งพื้น",
      labelEn: "Stand-Up Pouch",
      photoSrc: "/mockups/v2/box-3-pouch.jpg",
      surfaces: [
        {
          x: 0.378,
          y: 0.32,
          w: 0.244,
          h: 0.505,
          role: "primary",
          artW: 360,
          artH: 500,
          compact: true,
          specLabel: "NET WT. 250G",
          footerKind: "handle",
          cylindricalCurve: 6,
          inkOpacity: 0.92,
        },
      ],
    },
  ],

  bag: [
    {
      index: 0,
      id: "bag-1-tote",
      labelTh: "ถุงผ้าแคนวาส",
      labelEn: "Cotton Tote Bag",
      photoSrc: "/mockups/v2/bag-1-tote.jpg",
      surfaces: [
        {
          x: 0.375,
          y: 0.485,
          w: 0.25,
          h: 0.33,
          role: "primary",
          artW: 420,
          artH: 370,
          specLabel: "HEAVY COTTON · 14OZ",
          footerKind: "handle",
          inkOpacity: 0.88,
        },
      ],
    },
    {
      index: 1,
      id: "bag-2-kraft",
      labelTh: "ถุงคราฟต์หินปูน",
      labelEn: "Kraft Bag Plinth",
      photoSrc: "/mockups/v2/bag-2-kraft.jpg",
      surfaces: [
        {
          x: 0.366,
          y: 0.322,
          w: 0.268,
          h: 0.49,
          role: "primary",
          artW: 400,
          artH: 490,
          specLabel: "ECO KRAFT · 240×300",
          footerKind: "web",
          inkOpacity: 0.87,
        },
      ],
    },
    {
      index: 2,
      id: "bag-3-boutique",
      labelTh: "ถุงบูติกไม้ระแนง",
      labelEn: "Boutique Wood Wall",
      photoSrc: "/mockups/v2/bag-3-boutique.jpg",
      surfaces: [
        {
          x: 0.298,
          y: 0.348,
          w: 0.404,
          h: 0.468,
          role: "primary",
          artW: 560,
          artH: 440,
          specLabel: "BOUTIQUE EDITION",
          footerKind: "web",
          inkOpacity: 0.92,
        },
      ],
    },
  ],

  cosmetic: [
    {
      index: 0,
      id: "cosmetic-1-trio",
      labelTh: "ชุด 3 ขวดหินปูน",
      labelEn: "3-Bottle Travertine",
      photoSrc: "/mockups/v2/cosmetic-1-trio.jpg",
      surfaces: [
        {
          x: 0.3,
          y: 0.385,
          w: 0.102,
          h: 0.39,
          role: "primary",
          artW: 240,
          artH: 460,
          compact: true,
          specLabel: "CLEANSER · 250ML",
          footerKind: "handle",
          cylindricalCurve: 8,
          inkOpacity: 0.91,
        },
        {
          x: 0.456,
          y: 0.43,
          w: 0.096,
          h: 0.345,
          role: "complementary",
          artW: 240,
          artH: 430,
          compact: true,
          specLabel: "TONER · 200ML",
          footerKind: "handle",
          cylindricalCurve: 8,
          inkOpacity: 0.91,
        },
        {
          x: 0.608,
          y: 0.44,
          w: 0.088,
          h: 0.335,
          role: "primary",
          artW: 220,
          artH: 420,
          compact: true,
          specLabel: "MIST · 150ML",
          footerKind: "handle",
          cylindricalCurve: 8,
          inkOpacity: 0.91,
        },
      ],
    },
    {
      index: 1,
      id: "cosmetic-2-basalt",
      labelTh: "เซรั่มหินดำ-น้ำ",
      labelEn: "Amber Dropper Basalt",
      photoSrc: "/mockups/v2/cosmetic-2-basalt.jpg",
      surfaces: [
        {
          x: 0.436,
          y: 0.482,
          w: 0.128,
          h: 0.258,
          role: "primary",
          artW: 260,
          artH: 360,
          compact: true,
          specLabel: "30 ML · 1.0 FL.OZ",
          footerKind: "handle",
          cylindricalCurve: 8,
          inkOpacity: 0.93,
        },
      ],
    },
    {
      index: 2,
      id: "cosmetic-3-set",
      labelTh: "เซ็ตกล่อง+ขวด+กระปุก",
      labelEn: "3-Piece Studio Set",
      photoSrc: "/mockups/v2/cosmetic-3-set.jpg",
      surfaces: [
        {
          x: 0.25,
          y: 0.214,
          w: 0.148,
          h: 0.596,
          role: "primary",
          artW: 300,
          artH: 620,
          compact: true,
          specLabel: "SKINCARE SYSTEM",
          footerKind: "web",
          inkOpacity: 0.92,
        },
        {
          x: 0.45,
          y: 0.465,
          w: 0.098,
          h: 0.325,
          role: "complementary",
          artW: 220,
          artH: 400,
          compact: true,
          specLabel: "SERUM · 100ML",
          footerKind: "handle",
          cylindricalCurve: 8,
          inkOpacity: 0.92,
        },
        {
          x: 0.604,
          y: 0.65,
          w: 0.182,
          h: 0.152,
          role: "mark",
          artW: 300,
          artH: 180,
          cylindricalCurve: 8,
          inkOpacity: 0.92,
        },
      ],
    },
  ],

  apparel: [
    {
      index: 0,
      id: "apparel-1-folded",
      labelTh: "เสื้อพับสตูดิโอ",
      labelEn: "Folded Studio Tee",
      photoSrc: "/mockups/v2/apparel-1-folded.jpg",
      surfaces: [
        {
          x: 0.365,
          y: 0.39,
          w: 0.27,
          h: 0.36,
          role: "primary",
          artW: 440,
          artH: 400,
          specLabel: "260GSM COTTON",
          footerKind: "handle",
          inkOpacity: 0.89,
        },
      ],
    },
    {
      index: 1,
      id: "apparel-2-hanging",
      labelTh: "เสื้อดำแขวนผนัง",
      labelEn: "Charcoal Hanging Tee",
      photoSrc: "/mockups/v2/apparel-2-hanging.jpg",
      surfaces: [
        {
          x: 0.405,
          y: 0.375,
          w: 0.19,
          h: 0.285,
          role: "primary",
          artW: 360,
          artH: 360,
          compact: true,
          specLabel: "HEAVYWEIGHT TEE",
          footerKind: "handle",
          inkOpacity: 0.9,
          isDarkSurface: true,
        },
      ],
    },
    {
      index: 2,
      id: "apparel-3-apron",
      labelTh: "ผ้ากันเปื้อนแคนวาส",
      labelEn: "Canvas Barista Apron",
      photoSrc: "/mockups/v2/apparel-3-apron.jpg",
      surfaces: [
        {
          x: 0.415,
          y: 0.3,
          w: 0.17,
          h: 0.24,
          role: "primary",
          artW: 320,
          artH: 290,
          compact: true,
          specLabel: "STUDIO UNIFORM",
          footerKind: "handle",
          inkOpacity: 0.89,
        },
      ],
    },
  ],

  signage: [
    {
      index: 0,
      id: "signage-1-lightbox",
      labelTh: "ป้ายไฟกลมหน้าร้าน",
      labelEn: "Round Lightbox Sign",
      photoSrc: "/mockups/v2/signage-1-lightbox.jpg",
      surfaces: [
        {
          x: 0.334,
          y: 0.246,
          w: 0.33,
          h: 0.494,
          role: "primary",
          artW: 480,
          artH: 480,
          compact: true,
          specLabel: "FLAGSHIP STORE",
          footerKind: "handle",
          circularMask: true,
          inkOpacity: 0.93,
        },
      ],
    },
    {
      index: 1,
      id: "signage-2-aframe",
      labelTh: "ป้ายตั้งพื้น A-Frame",
      labelEn: "Street A-Frame Sign",
      photoSrc: "/mockups/v2/signage-2-aframe.jpg",
      surfaces: [
        {
          x: 0.375,
          y: 0.178,
          w: 0.252,
          h: 0.55,
          role: "primary",
          artW: 400,
          artH: 580,
          specLabel: "OPEN DAILY",
          footerKind: "handle",
          inkOpacity: 0.93,
        },
      ],
    },
    {
      index: 2,
      id: "signage-3-poster",
      labelTh: "โปสเตอร์กรอบไม้",
      labelEn: "Oak Framed Poster",
      photoSrc: "/mockups/v2/signage-3-poster.jpg",
      surfaces: [
        {
          x: 0.358,
          y: 0.208,
          w: 0.288,
          h: 0.626,
          role: "primary",
          artW: 440,
          artH: 640,
          specLabel: "EXHIBITION · A2",
          footerKind: "web",
          inkOpacity: 0.93,
        },
      ],
    },
  ],

  device: [
    {
      index: 0,
      id: "device-1-laptop",
      labelTh: "แล็ปท็อปสตูดิโอ",
      labelEn: "Studio Laptop",
      photoSrc: "/mockups/v2/device-1-laptop.jpg",
      surfaces: [
        {
          x: 0.27,
          y: 0.2,
          w: 0.46,
          h: 0.443,
          role: "screen-laptop",
          roundedMaskRadius: 6,
        },
      ],
    },
    {
      index: 1,
      id: "device-2-phone",
      labelTh: "มือถือแท่นกลม",
      labelEn: "Smartphone Podium",
      photoSrc: "/mockups/v2/device-2-phone.jpg",
      surfaces: [
        {
          x: 0.422,
          y: 0.238,
          w: 0.156,
          h: 0.526,
          role: "screen-phone",
          roundedMaskRadius: 18,
        },
      ],
    },
    {
      index: 2,
      id: "device-3-desk",
      labelTh: "โต๊ะทำงานคู่",
      labelEn: "Laptop & Phone Desk",
      photoSrc: "/mockups/v2/device-3-desk.jpg",
      surfaces: [
        {
          x: 0.232,
          y: 0.388,
          w: 0.386,
          h: 0.37,
          role: "screen-laptop",
          roundedMaskRadius: 4,
        },
        {
          x: 0.7,
          y: 0.528,
          w: 0.095,
          h: 0.298,
          role: "screen-phone",
          roundedMaskRadius: 12,
        },
      ],
    },
  ],
};

export function mapSceneKeyToV2Category(sceneKey: MockupSceneKey): V2CategoryId {
  switch (sceneKey) {
    case "coffee-cup":
      return "coffee";
    case "business-card":
    case "lanyard-badge":
      return "card";
    case "takeaway-box":
    case "sticker-sheet":
      return "box";
    case "tote-bag":
      return "bag";
    case "serum-bottle":
      return "cosmetic";
    case "apparel-tee":
    case "barista-apron":
      return "apparel";
    case "storefront-sign":
    case "menu-standee":
      return "signage";
    case "laptop-desk":
    case "smartphone-ui":
      return "device";
    default:
      return "bag";
  }
}

export function getDefaultSceneVariantIndex(
  sceneKey: MockupSceneKey
): MockupSceneVariantIndex {
  if (sceneKey === "barista-apron") return 2;
  if (sceneKey === "menu-standee") return 1;
  if (sceneKey === "smartphone-ui") return 1;
  return 0;
}

export function getSceneVariantsForKey(
  sceneKey: MockupSceneKey
): [V2SceneOption, V2SceneOption, V2SceneOption] {
  return V2_SCENE_CATALOG[mapSceneKeyToV2Category(sceneKey)];
}

export function detectPhotoScene(prompt: string): MockupSceneKey {
  const p = prompt.toLowerCase();
  if (/(ผ้ากันเปื้อน|apron|barista)/.test(p)) return "barista-apron";
  if (/(สายคล้อง|บัตรพนักงาน|lanyard|badge|name tag|id card)/.test(p))
    return "lanyard-badge";
  if (/(เมนู|qr|อะคริลิก|standee|menu|acrylic|a-frame|โปสเตอร์|poster)/.test(p))
    return "menu-standee";
  if (/(มือถือ|ไอคอนแอป|สมาร์ทโฟน|smartphone|mobile|app icon|iphone|ios|ig profile)/.test(p))
    return "smartphone-ui";
  if (/(สติกเกอร์|sticker|seal|ไดคัท)/.test(p)) return "sticker-sheet";
  if (/(ขวด|เซรั่ม|เทียน|น้ำมันหอม|bottle|dropper|serum|candle|jar|aroma|skincare|สกินแคร์|กระปุก)/.test(p))
    return "serum-bottle";
  if (/(แล็ปท็อป|เว็บ|สไลด์|laptop|website|saas|landing|โต๊ะทำงาน)/.test(p))
    return "laptop-desk";
  if (/(แก้ว|กาแฟ|cup|mug|coffee|tumbler|coaster)/.test(p))
    return "coffee-cup";
  if (/(ถุง|กระเป๋า|bag|tote|shopping|ribbon)/.test(p))
    return "tote-bag";
  if (/(กล่อง|ซอง|บรรจุภัณฑ์|กิ๊ฟเซ็ต|box|pack|bakery|เบเกอรี่|mailer|gift|takeaway|bowl|pouch)/.test(p))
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
  description: string;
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
 * Generates razor-sharp `mockups-design.com` studio artwork with strict 13–14% safe margins,
 * auto-fitted typography (zero cutoff), dark-fabric reversed ink support, and 5 distinct layouts:
 * - minimal:   Swiss Clean
 * - signature: Editorial Quiet Luxury
 * - editorial: Bold Condensed Display
 * - pattern:   #MOCKGLOW Grid
 * - bold:      Full-Object Studio Dye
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
    onDarkSurface?: boolean;
    markOnly?: boolean;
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

  const onDark = Boolean(opts?.onDarkSurface);
  const ink = onDark ? "#F5F4F0" : a.dark;
  const accentInk = onDark ? "#FFFFFF" : a.primary;
  const activeLogo = onDark ? a.imgWhite : a.imgFull;

  // Compact emblem-only mode (for secondary surfaces like upper cup rims or cream jar body)
  if (opts?.markOnly) {
    if (variant === "bold") {
      ctx.fillStyle = a.primary;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.95;
      drawImageContain(
        ctx,
        a.pickLogo(a.primary),
        padX + innerW * 0.14,
        padY + innerH * 0.12,
        innerW * 0.72,
        innerH * 0.76
      );
      return c;
    }
    ctx.globalAlpha = 0.92;
    drawImageContain(
      ctx,
      activeLogo,
      padX + innerW * 0.16,
      padY + innerH * 0.08,
      innerW * 0.68,
      innerH * 0.58
    );
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.85;
    drawFittedText(
      ctx,
      a.brandUpper,
      w / 2,
      padY + innerH * 0.88,
      innerW * 0.92,
      700,
      Math.max(10, Math.round(innerH * 0.14)),
      a.headFont,
      "center"
    );
    return c;
  }

  if (variant === "minimal") {
    drawImageContain(ctx, activeLogo, padX, padY, innerW * 0.34, innerH * 0.24);

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.55;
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

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = accentInk;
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

    ctx.fillStyle = ink;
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

    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padY + innerH * 0.85);
    ctx.lineTo(w - padX, padY + innerH * 0.85);
    ctx.stroke();

    ctx.globalAlpha = 0.58;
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
    const sq = Math.max(7, Math.round(innerH * 0.042));
    ctx.fillStyle = a.primary;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(w - padX - sq, padY + innerH - sq, sq, sq);
  } else if (variant === "signature") {
    ctx.globalAlpha = 0.94;
    drawImageContain(
      ctx,
      activeLogo,
      padX + innerW * 0.2,
      padY + innerH * 0.16,
      innerW * 0.6,
      innerH * 0.36
    );

    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2 - innerW * 0.18, padY + innerH * 0.61);
    ctx.lineTo(w / 2 + innerW * 0.18, padY + innerH * 0.61);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.9;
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

    ctx.globalAlpha = 0.58;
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
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.94;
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
    ctx.fillStyle = onDark ? a.secondary : a.primary;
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

    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.62;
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
      activeLogo,
      w - padX - innerW * 0.32,
      padY + innerH * 0.7,
      innerW * 0.32,
      innerH * 0.28
    );
  } else if (variant === "pattern") {
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.6;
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

    const thumbSize = Math.min(innerW * 0.42, innerH * 0.48);
    const thumbY = padY + innerH * 0.2;
    const grad = ctx.createLinearGradient(
      padX,
      thumbY,
      padX + thumbSize,
      thumbY + thumbSize
    );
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

    const rx = padX + thumbSize + Math.max(10, Math.round(innerW * 0.06));
    const rw = w - padX - rx;
    ctx.strokeStyle = onDark ? "#FFFFFF" : a.primary;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx - Math.max(5, Math.round(innerW * 0.03)), thumbY);
    ctx.lineTo(rx - Math.max(5, Math.round(innerW * 0.03)), thumbY + thumbSize);
    ctx.stroke();

    ctx.fillStyle = ink;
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
    ctx.globalAlpha = 0.72;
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
    ctx.globalAlpha = 0.58;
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

    const barY = padY + innerH * 0.86;
    a.palette.slice(0, 4).forEach((col, i) => {
      ctx.fillStyle = col.hex;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(padX + i * 16, barY, 12, 4);
    });
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.58;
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
    // 5. FULL-OBJECT STUDIO DYE
    ctx.fillStyle = a.primary;
    ctx.fillRect(0, 0, w, h);

    const revInk = getReadableTextColor(a.primary);
    const revLogo = a.pickLogo(a.primary);

    ctx.fillStyle = revInk;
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

    ctx.strokeStyle = revInk;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padY + innerH * 0.68);
    ctx.lineTo(w - padX, padY + innerH * 0.68);
    ctx.stroke();

    ctx.fillStyle = revInk;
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

/** Renders crisp brand website hero directly onto a laptop screen rectangle */
function renderLaptopScreen(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  radius: number,
  variant: MockupDesignVariant,
  a: ArtRenderContext
) {
  ctx.save();
  drawRoundedRect(ctx, sx, sy, sw, sh, radius);
  ctx.clip();

  const isDarkSite = variant === "bold";
  const pageBg = isDarkSite
    ? a.dark
    : variant === "minimal"
    ? "#FFFFFF"
    : a.light;
  const pageInk = isDarkSite ? "#FFFFFF" : a.dark;
  const mutedInk = isDarkSite ? "rgba(255,255,255,0.65)" : "#64748B";

  ctx.fillStyle = pageBg;
  ctx.fillRect(sx, sy, sw, sh);

  const navH = Math.max(24, Math.round(sh * 0.11));
  ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.04)" : "#FFFFFF";
  ctx.fillRect(sx, sy, sw, navH);
  ctx.strokeStyle = isDarkSite
    ? "rgba(255,255,255,0.1)"
    : "rgba(15,23,42,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy + navH);
  ctx.lineTo(sx + sw, sy + navH);
  ctx.stroke();

  drawImageContain(
    ctx,
    isDarkSite ? a.imgWhite : a.imgFull,
    sx + sw * 0.04,
    sy + navH * 0.18,
    sw * 0.14,
    navH * 0.64
  );

  ctx.fillStyle = mutedInk;
  ctx.font = `500 ${Math.max(8, Math.round(sh * 0.028))}px ${a.bodyFont}`;
  ctx.textAlign = "center";
  ["About", "Services", "Work", "Contact"].forEach((label, idx) => {
    ctx.fillText(label, sx + sw * (0.38 + idx * 0.11), sy + navH * 0.62);
  });

  const ctaW = sw * 0.13;
  const ctaH = navH * 0.56;
  drawRoundedRect(
    ctx,
    sx + sw - ctaW - sw * 0.04,
    sy + (navH - ctaH) / 2,
    ctaW,
    ctaH,
    ctaH / 2
  );
  ctx.fillStyle = a.primary;
  ctx.fill();
  ctx.fillStyle = getReadableTextColor(a.primary);
  ctx.font = `600 ${Math.max(7.5, Math.round(sh * 0.024))}px ${a.bodyFont}`;
  ctx.fillText("Explore", sx + sw - ctaW / 2 - sw * 0.04, sy + navH * 0.6);

  const heroY = sy + navH + sh * 0.08;
  const leftX = sx + sw * 0.05;
  ctx.fillStyle = isDarkSite ? a.secondary : a.primary;
  drawFittedText(
    ctx,
    `ESTD. ${a.year} · OFFICIAL STUDIO`,
    leftX,
    heroY + sh * 0.04,
    sw * 0.46,
    700,
    Math.max(7.5, Math.round(sh * 0.026)),
    "monospace",
    "left"
  );
  ctx.fillStyle = pageInk;
  drawFittedText(
    ctx,
    a.brandName,
    leftX,
    heroY + sh * 0.15,
    sw * 0.46,
    800,
    Math.max(15, Math.round(sh * 0.072)),
    a.headFont,
    "left"
  );
  ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.85)" : "#334155";
  drawFittedText(
    ctx,
    a.shortTagline,
    leftX,
    heroY + sh * 0.23,
    sw * 0.46,
    600,
    Math.max(9, Math.round(sh * 0.036)),
    a.bodyFont,
    "left"
  );

  ctx.fillStyle = mutedInk;
  drawFittedText(
    ctx,
    a.description.slice(0, 44),
    leftX,
    heroY + sh * 0.31,
    sw * 0.46,
    400,
    Math.max(8, Math.round(sh * 0.028)),
    a.bodyFont,
    "left"
  );

  const btnW = sw * 0.18;
  const btnH = sh * 0.085;
  drawRoundedRect(ctx, leftX, heroY + sh * 0.38, btnW, btnH, 6);
  ctx.fillStyle = a.primary;
  ctx.fill();
  ctx.fillStyle = getReadableTextColor(a.primary);
  ctx.font = `600 ${Math.max(8, Math.round(sh * 0.028))}px ${a.bodyFont}`;
  ctx.textAlign = "center";
  ctx.fillText("Get Started", leftX + btnW / 2, heroY + sh * 0.38 + btnH * 0.65);

  // Right Hero Brand Card
  const cardX = sx + sw * 0.56;
  const cardY = heroY;
  const cardW = sw * 0.39;
  const cardH = sh * 0.52;
  const cardGrad = ctx.createLinearGradient(
    cardX,
    cardY,
    cardX + cardW,
    cardY + cardH
  );
  cardGrad.addColorStop(0, a.primary);
  cardGrad.addColorStop(1, isDarkSite ? a.secondary : a.dark);
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  drawImageContain(
    ctx,
    a.imgWhite,
    cardX + cardW * 0.2,
    cardY + cardH * 0.18,
    cardW * 0.6,
    cardH * 0.5
  );

  const swBarW = cardW - 24;
  const swBarY = cardY + cardH - 18;
  const pal = a.palette.slice(0, 5);
  pal.forEach((c, idx) => {
    const segW = swBarW / Math.max(1, pal.length);
    ctx.fillStyle = c.hex;
    ctx.fillRect(cardX + 12 + idx * segW, swBarY, segW, 6);
  });

  // Bottom Feature Strip
  const stripH = sh * 0.16;
  const stripY = sy + sh - stripH;
  ctx.fillStyle = isDarkSite ? "rgba(255,255,255,0.05)" : "#FFFFFF";
  ctx.fillRect(sx, stripY, sw, stripH);
  [
    { num: "01", title: "Brand Identity" },
    { num: "02", title: "Signature Craft" },
    { num: "03", title: "Experience" },
  ].forEach((p, idx) => {
    const px = sx + sw * 0.05 + idx * (sw * 0.31);
    ctx.textAlign = "left";
    ctx.fillStyle = isDarkSite ? a.secondary : a.primary;
    ctx.font = `700 ${Math.max(7, Math.round(sh * 0.022))}px monospace`;
    ctx.fillText(p.num, px, stripY + stripH * 0.38);
    ctx.fillStyle = pageInk;
    ctx.font = `600 ${Math.max(8, Math.round(sh * 0.028))}px ${a.bodyFont}`;
    ctx.fillText(p.title, px, stripY + stripH * 0.72);
  });
  ctx.restore();
}

/** Renders crisp brand mobile app / IG profile UI directly onto a smartphone screen rectangle */
function renderPhoneScreen(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  radius: number,
  variant: MockupDesignVariant,
  a: ArtRenderContext
) {
  ctx.save();
  drawRoundedRect(ctx, sx, sy, sw, sh, radius);
  ctx.clip();

  if (variant === "bold") {
    ctx.fillStyle = a.primary;
    ctx.fillRect(sx, sy, sw, sh);
    const ink = getReadableTextColor(a.primary);
    ctx.fillStyle = ink;
    drawImageContain(
      ctx,
      a.pickLogo(a.primary),
      sx + sw * 0.22,
      sy + sh * 0.28,
      sw * 0.56,
      sh * 0.2
    );
    drawFittedText(
      ctx,
      a.brandUpper,
      sx + sw / 2,
      sy + sh * 0.56,
      sw * 0.8,
      800,
      Math.max(12, Math.round(sw * 0.095)),
      a.headFont,
      "center"
    );
    drawFittedText(
      ctx,
      a.shortTagline,
      sx + sw / 2,
      sy + sh * 0.62,
      sw * 0.8,
      500,
      Math.max(8, Math.round(sw * 0.048)),
      a.bodyFont,
      "center"
    );
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = "#0F172A";
    drawFittedText(
      ctx,
      `@${a.handle}`,
      sx + sw / 2,
      sy + sh * 0.1,
      sw * 0.75,
      700,
      Math.max(9, Math.round(sw * 0.055)),
      a.bodyFont,
      "center"
    );

    const avR = sw * 0.11;
    ctx.beginPath();
    ctx.arc(sx + sw * 0.2, sy + sh * 0.2, avR, 0, Math.PI * 2);
    ctx.fillStyle = a.primary;
    ctx.fill();
    drawImageContain(
      ctx,
      a.iconWhite,
      sx + sw * 0.2 - avR * 0.65,
      sy + sh * 0.2 - avR * 0.65,
      avR * 1.3,
      avR * 1.3
    );

    [
      ["50", "Posts"],
      ["24.8K", "Followers"],
      ["650", "Following"],
    ].forEach(([val, lbl], i) => {
      const tx = sx + sw * (0.44 + i * 0.21);
      ctx.textAlign = "center";
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 ${Math.max(8, Math.round(sw * 0.052))}px ${a.bodyFont}`;
      ctx.fillText(val, tx, sy + sh * 0.195);
      ctx.fillStyle = "#64748B";
      ctx.font = `400 ${Math.max(6.5, Math.round(sw * 0.036))}px ${a.bodyFont}`;
      ctx.fillText(lbl, tx, sy + sh * 0.225);
    });

    ctx.fillStyle = "#0F172A";
    drawFittedText(
      ctx,
      a.brandName,
      sx + sw * 0.08,
      sy + sh * 0.3,
      sw * 0.84,
      700,
      Math.max(9, Math.round(sw * 0.052)),
      a.headFont,
      "left"
    );
    ctx.fillStyle = "#475569";
    drawFittedText(
      ctx,
      a.shortTagline,
      sx + sw * 0.08,
      sy + sh * 0.335,
      sw * 0.84,
      400,
      Math.max(7.5, Math.round(sw * 0.042)),
      a.bodyFont,
      "left"
    );

    const gridY = sy + sh * 0.39;
    const cell = (sw - 4) / 3;
    const tones = [
      a.primary,
      a.light,
      a.dark,
      a.secondary,
      a.primary,
      a.light,
      a.dark,
      a.accent,
      a.primary,
    ];
    tones.forEach((tone, idx) => {
      const r = Math.floor(idx / 3);
      const c = idx % 3;
      const gx = sx + c * (cell + 2);
      const gy = gridY + r * (cell + 2);
      ctx.fillStyle = tone;
      ctx.fillRect(gx, gy, cell, cell);
      drawImageContain(
        ctx,
        a.pickLogo(tone),
        gx + cell * 0.22,
        gy + cell * 0.22,
        cell * 0.56,
        cell * 0.56
      );
    });
  }

  // Subtle top Dynamic Island pill
  const pillW = sw * 0.26;
  const pillH = Math.max(8, Math.round(sh * 0.026));
  drawRoundedRect(ctx, sx + (sw - pillW) / 2, sy + sh * 0.018, pillW, pillH, pillH / 2);
  ctx.fillStyle = "#0B0C0E";
  ctx.fill();

  ctx.restore();
}

/**
 * Renders a photorealistic `mockups-design.com`-grade studio mockup using ONLY
 * our 24 brand-new v2 studio photographs (8 categories × 3 distinct real scenes),
 * Smart-Object pixel-level luminance recapture, and 56-strip 3D cylindrical warping.
 */
export async function renderInstantPromptMockup(
  project: BrandProject,
  prompt: string,
  options?: {
    sceneKey?: MockupSceneKey;
    variant?: MockupDesignVariant;
    sceneVariantIndex?: MockupSceneVariantIndex;
  }
): Promise<string> {
  const W = 1264;
  const H = 848;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const pairing = getFontPairingById(project.fontPairingId);
  const headFont = `"${pairing.headingFont}", "IBM Plex Sans Thai", sans-serif`;
  const bodyFont = `"${pairing.bodyFont}", "IBM Plex Sans Thai", sans-serif`;
  const primary = project.palette[0]?.hex ?? "#18181B";
  const secondary = project.palette[1]?.hex ?? "#52525B";
  const accent = project.palette[2]?.hex ?? primary;
  const dark =
    project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light =
    project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";

  const brandName = (project.brandName || "BRAND STUDIO").trim();
  const brandUpper = brandName.toUpperCase();
  const tagline = (
    project.tagline || "Crafted with timeless clarity."
  ).trim();
  const shortTagline =
    tagline.length > 34 ? `${tagline.slice(0, 32)}…` : tagline;
  const description = (
    project.description || "Modern brand identity crafted for timeless clarity."
  ).trim();
  const handle = slugHandle(brandName);
  const year = new Date().getFullYear().toString();

  const sceneKey = options?.sceneKey ?? detectPhotoScene(prompt);
  const variant: MockupDesignVariant = options?.variant ?? "minimal";
  const sceneVariantIndex: MockupSceneVariantIndex =
    options?.sceneVariantIndex ?? getDefaultSceneVariantIndex(sceneKey);

  const sceneVariants = getSceneVariantsForKey(sceneKey);
  const activeScene = sceneVariants[sceneVariantIndex] ?? sceneVariants[0];

  const [imgFull, imgWhite, imgBlack, iconFull, iconWhite, bgPhoto] =
    await Promise.all([
      loadImageElement(project.logo.variants.full),
      loadImageElement(project.logo.variants.white),
      loadImageElement(project.logo.variants.black),
      loadImageElement((project.iconLogo ?? project.logo).variants.full),
      loadImageElement((project.iconLogo ?? project.logo).variants.white),
      loadImageElement(activeScene.photoSrc).catch(() => null),
    ]);

  const pickLogo = (bgHex: string) =>
    getReadableTextColor(bgHex) === "#FFFFFF" ? imgWhite : imgBlack;

  const artCtx: ArtRenderContext = {
    brandName,
    brandUpper,
    tagline,
    shortTagline,
    description,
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

  if (bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
  } else {
    ctx.fillStyle = "#ECEEF0";
    ctx.fillRect(0, 0, W, H);
  }

  for (const surface of activeScene.surfaces) {
    const sx = W * surface.x;
    const sy = H * surface.y;
    const sw = W * surface.w;
    const sh = H * surface.h;

    if (surface.role === "screen-laptop") {
      renderLaptopScreen(
        ctx,
        sx,
        sy,
        sw,
        sh,
        surface.roundedMaskRadius ?? 6,
        variant,
        artCtx
      );
      continue;
    }

    if (surface.role === "screen-phone") {
      renderPhoneScreen(
        ctx,
        sx,
        sy,
        sw,
        sh,
        surface.roundedMaskRadius ?? 20,
        variant,
        artCtx
      );
      continue;
    }

    const surfaceVariant: MockupDesignVariant =
      surface.role === "complementary"
        ? variant === "bold"
          ? "minimal"
          : "bold"
        : variant;

    const footerText =
      surface.footerKind === "email"
        ? `hello@${handle}.com`
        : surface.footerKind === "handle"
        ? `@${handle}`
        : `www.${handle}.com`;

    const art = createMockupsDesignArt(
      surface.artW ?? Math.round(sw),
      surface.artH ?? Math.round(sh),
      surfaceVariant,
      artCtx,
      {
        compact: surface.compact,
        specLabel: surface.specLabel ?? `ESTD. ${year}`,
        footerText,
        onDarkSurface: surface.isDarkSurface,
        markOnly: surface.role === "mark",
      }
    );

    compositeSmartObject(ctx, art, {
      x: sx,
      y: sy,
      w: sw,
      h: sh,
      cylindricalCurve: surface.cylindricalCurve,
      taperBottomRatio: surface.taperBottomRatio,
      circularMask: surface.circularMask,
      roundedMaskRadius: surface.roundedMaskRadius,
      inkOpacity: surface.inkOpacity ?? 0.92,
      featherPx: 2.5,
      isDarkSurface: surface.isDarkSurface,
    });
  }

  return canvas.toDataURL("image/jpeg", 0.93);
}
