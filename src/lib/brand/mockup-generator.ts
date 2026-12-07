import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import type { BrandProject } from "./types";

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

type PhotoSceneKey =
  | "coffee-cup"
  | "takeaway-box"
  | "tote-bag"
  | "serum-bottle"
  | "apparel-tee"
  | "storefront-sign"
  | "business-card"
  | "laptop-desk";

interface PhotoTemplateSpec {
  src: string;
  /** Center X, Center Y, Max Width, Max Height as ratios of canvas (0..1) */
  cx: number;
  cy: number;
  w: number;
  h: number;
  blend: GlobalCompositeOperation;
  opacity: number;
  screenOverlay?: boolean;
}

const PHOTO_TEMPLATES: Record<PhotoSceneKey, PhotoTemplateSpec> = {
  "coffee-cup": {
    src: "/mockups/coffee-cup.jpg",
    cx: 0.5,
    cy: 0.55,
    w: 0.16,
    h: 0.21,
    blend: "multiply",
    opacity: 0.9,
  },
  "takeaway-box": {
    src: "/mockups/takeaway-box.jpg",
    cx: 0.5,
    cy: 0.57,
    w: 0.22,
    h: 0.23,
    blend: "multiply",
    opacity: 0.88,
  },
  "tote-bag": {
    src: "/mockups/tote-bag.jpg",
    cx: 0.5,
    cy: 0.58,
    w: 0.2,
    h: 0.24,
    blend: "multiply",
    opacity: 0.9,
  },
  "serum-bottle": {
    src: "/mockups/serum-bottle.jpg",
    cx: 0.5,
    cy: 0.63,
    w: 0.11,
    h: 0.16,
    blend: "multiply",
    opacity: 0.88,
  },
  "apparel-tee": {
    src: "/mockups/apparel-tee.jpg",
    cx: 0.5,
    cy: 0.43,
    w: 0.19,
    h: 0.21,
    blend: "multiply",
    opacity: 0.86,
  },
  "storefront-sign": {
    src: "/mockups/storefront-sign.jpg",
    cx: 0.5,
    cy: 0.5,
    w: 0.23,
    h: 0.27,
    blend: "multiply",
    opacity: 0.92,
  },
  "business-card": {
    src: "/mockups/business-card.jpg",
    cx: 0.5,
    cy: 0.5,
    w: 0.24,
    h: 0.24,
    blend: "multiply",
    opacity: 0.9,
  },
  "laptop-desk": {
    src: "/mockups/laptop-desk.jpg",
    cx: 0.5,
    cy: 0.41,
    w: 0.26,
    h: 0.22,
    blend: "source-over",
    opacity: 0.96,
    screenOverlay: true,
  },
};

function detectPhotoScene(prompt: string): PhotoSceneKey {
  const p = prompt.toLowerCase();
  if (/(ขวด|เซรั่ม|เทียน|น้ำมันหอม|bottle|dropper|serum|candle|jar|aroma|skincare)/.test(p))
    return "serum-bottle";
  if (/(แล็ปท็อป|เว็บ|สไลด์|มือถือ|laptop|website|saas|screen|smartphone|mobile|app icon)/.test(p))
    return "laptop-desk";
  if (/(แก้ว|กาแฟ|cup|mug|coffee|tumbler|coaster)/.test(p))
    return "coffee-cup";
  if (/(ถุง|กระเป๋า|bag|tote|pouch|shopping|ribbon)/.test(p))
    return "tote-bag";
  if (/(กล่อง|บรรจุภัณฑ์|กิ๊ฟเซ็ต|box|pack|bakery|เบเกอรี่|mailer|gift|takeaway|bowl)/.test(p))
    return "takeaway-box";
  if (/(เสื้อ|ผ้ากันเปื้อน|โปโล|หมวก|ยูนิฟอร์ม|ผ้าขนหนู|shirt|tee|hoodie|apron|cap|polo|uniform|linen|bathrobe|towel)/.test(p))
    return "apparel-tee";
  if (/(ป้าย|หน้าร้าน|ธง|ออฟฟิศ|sign|lightbox|billboard|wall|wayfinding|j-flag|plaque|storefront)/.test(p))
    return "storefront-sign";
  if (/(นามบัตร|สมุด|แฟ้ม|การ์ด|เมนู|qr|อะคริลิก|สติกเกอร์|สายคล้อง|card|notebook|menu|stationery|binder|letterhead|sticker|seal|lanyard|badge|standee)/.test(p))
    return "business-card";
  return "tote-bag";
}

export async function renderInstantPromptMockup(
  project: BrandProject,
  prompt: string
): Promise<string> {
  const W = 960;
  const H = 640;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const primary = project.palette[0]?.hex ?? "#141619";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";

  const sceneKey = detectPhotoScene(prompt);
  const spec = PHOTO_TEMPLATES[sceneKey];

  const [imgFull, imgWhite, imgBlack] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
  ]);

  let bgPhoto: HTMLImageElement | null = null;
  try {
    bgPhoto = await loadImageElement(spec.src);
  } catch {
    bgPhoto = null;
  }

  if (bgPhoto) {
    // 1. Draw real editorial studio blank photograph
    drawImageCover(ctx, bgPhoto, W, H);

    const boxW = W * spec.w;
    const boxH = H * spec.h;
    const boxX = W * spec.cx - boxW / 2;
    const boxY = H * spec.cy - boxH / 2;

    if (spec.screenOverlay) {
      // Laptop screen: subtle brand-colored editorial hero panel inside the screen
      const scrW = W * 0.42;
      const scrH = H * 0.36;
      const scrX = W * 0.5 - scrW / 2;
      const scrY = H * 0.41 - scrH / 2;
      ctx.save();
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(scrX, scrY, scrW, scrH);
      ctx.globalAlpha = 1;
      const logoForScreen =
        getReadableTextColor(primary) === "#FFFFFF" ? imgWhite : imgBlack;
      drawImageContain(
        ctx,
        logoForScreen,
        scrX + scrW * 0.25,
        scrY + scrH * 0.18,
        scrW * 0.5,
        scrH * 0.46
      );
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.font = `600 14px "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.85;
      ctx.fillText(
        (project.brandName || "BRAND").toUpperCase(),
        W * 0.5,
        scrY + scrH * 0.8
      );
      ctx.restore();
    } else {
      // Physical surface: composite logo with Multiply blend mode so real paper/fabric/light texture shines through
      ctx.save();
      ctx.globalCompositeOperation = spec.blend;
      ctx.globalAlpha = spec.opacity;
      drawImageContain(ctx, imgFull, boxX, boxY, boxW, boxH);
      ctx.restore();
    }
  } else {
    // Minimal clean fallback if static photo fails to load
    ctx.fillStyle = "#EAE6DF";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = dark;
    drawImageContain(ctx, imgFull, W / 2 - 110, H / 2 - 110, 220, 220);
  }

  return canvas.toDataURL("image/jpeg", 0.9);
}
