import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import { getFontPairingById } from "./typography";
import type {
  BrandProject,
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
  alpha = 0.55
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx - 10, y);
  ctx.moveTo(cx + 10, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, y - 5);
  ctx.quadraticCurveTo(cx, y, cx + 5, y);
  ctx.quadraticCurveTo(cx, y, cx, y + 5);
  ctx.quadraticCurveTo(cx, y, cx - 5, y);
  ctx.quadraticCurveTo(cx, y, cx, y - 5);
  ctx.fill();
  ctx.restore();
}

/**
 * Photoshop / Freepik 3-Pass Surface Recapture:
 * Re-applies the original photograph's real paper/fabric grain & lighting highlights
 * via `soft-light` + subtle directional cylinder/studio sheen ON TOP of colored prints.
 */
function applySurfaceTextureRecapture(
  ctx: CanvasRenderingContext2D,
  bgPhoto: HTMLImageElement,
  W: number,
  H: number,
  region: {
    x: number;
    y: number;
    w: number;
    h: number;
    cylindrical?: boolean;
    softLightAlpha?: number;
  }
) {
  // Pass A: Recapture original photograph micro-grain & shadows with soft-light
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = region.softLightAlpha ?? 0.36;
  drawImageCover(ctx, bgPhoto, W, H);
  ctx.restore();

  // Pass B: Directional studio light falloff (cylindrical for cups/bottles, soft diagonal for flat surfaces)
  ctx.save();
  if (region.cylindrical) {
    // Cylindrical wrap lighting: soft highlight on left-center, ambient falloff on right edge
    const cyl = ctx.createLinearGradient(region.x, 0, region.x + region.w, 0);
    cyl.addColorStop(0, "rgba(0,0,0,0.16)");
    cyl.addColorStop(0.28, "rgba(255,255,255,0.14)");
    cyl.addColorStop(0.62, "rgba(255,255,255,0.03)");
    cyl.addColorStop(1, "rgba(0,0,0,0.24)");
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = cyl;
    ctx.fillRect(region.x, region.y, region.w, region.h);
  } else {
    // Soft directional studio sheen
    const sheen = ctx.createLinearGradient(
      region.x,
      region.y,
      region.x + region.w,
      region.y + region.h
    );
    sheen.addColorStop(0, "rgba(255,255,255,0.12)");
    sheen.addColorStop(0.55, "rgba(255,255,255,0.0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = sheen;
    ctx.fillRect(region.x, region.y, region.w, region.h);
  }
  ctx.restore();
}

/** Draw subtle repeating diagonal brand monogram pattern inside current clip */
function drawBrandPatternFill(
  ctx: CanvasRenderingContext2D,
  iconImg: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  tileSize = 44,
  alpha = 0.085,
  blend: GlobalCompositeOperation = "multiply"
) {
  ctx.save();
  ctx.globalCompositeOperation = blend;
  ctx.globalAlpha = alpha;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  ctx.rotate(-0.22);
  const span = Math.max(w, h) * 1.4;
  const step = tileSize * 1.55;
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

export async function renderInstantPromptMockup(
  project: BrandProject,
  prompt: string,
  options?: {
    sceneKey?: MockupSceneKey;
    variant?: MockupDesignVariant;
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

  const [imgFull, imgWhite, imgBlack, iconFull, iconWhite] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
    loadImageElement(iconSource.full),
    loadImageElement(iconSource.white),
  ]);

  const pickLogo = (bg: string) =>
    getReadableTextColor(bg) === "#FFFFFF" ? imgWhite : imgBlack;

  const photoSrc = PHOTO_SRCS[sceneKey];
  let bgPhoto: HTMLImageElement | null = null;
  if (photoSrc) {
    try {
      bgPhoto = await loadImageElement(photoSrc);
    } catch {
      bgPhoto = null;
    }
  }

  // ==================== 1. COFFEE CUP (8oz Tapered Sleeve — 5 Variants) ====================
  if (sceneKey === "coffee-cup" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.498;
    const clipSleeve = () => {
      ctx.beginPath();
      ctx.moveTo(W * 0.394, H * 0.486);
      ctx.lineTo(W * 0.606, H * 0.486);
      ctx.lineTo(W * 0.592, H * 0.722);
      ctx.lineTo(W * 0.408, H * 0.722);
      ctx.closePath();
      ctx.clip();
    };
    const region = {
      x: W * 0.394,
      y: H * 0.486,
      w: W * 0.212,
      h: H * 0.236,
      cylindrical: true,
      softLightAlpha: 0.44,
    };

    ctx.save();
    clipSleeve();

    if (variant === "bold") {
      // Full brand-color dyed sleeve + 3-pass cylindrical recapture
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(region.x, region.y, region.w, region.h);

      ctx.globalCompositeOperation = "source-over";
      const ink = getReadableTextColor(primary);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.75;
      ctx.font = `600 9px monospace`;
      ctx.fillText(`ESTD. ${year}  ✦  SPECIALTY`, cx, H * 0.518);
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 70, H * 0.532, 140, 92);
      ctx.globalAlpha = 0.8;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText(shortTagline.slice(0, 24).toUpperCase(), cx, H * 0.678);
      ctx.font = `500 9px monospace`;
      ctx.fillText(`@${handle}`, cx, H * 0.702);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Duotone Split: top 42% brand band, bottom natural kraft
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(region.x, region.y, region.w, region.h * 0.45);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 56, H * 0.502, 112, 62);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.82;
      ctx.font = `700 11px ${headFont}`;
      ctx.fillText(brandUpper.slice(0, 18), cx, H * 0.635);
      ctx.globalAlpha = 0.65;
      ctx.font = `500 9.5px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 24), cx, H * 0.662);
      ctx.font = `600 8.5px monospace`;
      ctx.fillText(`@${handle} · 8OZ`, cx, H * 0.692);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      // Repeating monogram sleeve + framed center badge
      drawBrandPatternFill(ctx, iconFull, region.x, region.y, region.w, region.h, 28, 0.12, "multiply");
      ctx.globalCompositeOperation = "source-over";
      drawRoundedRect(ctx, cx - 72, H * 0.535, 144, 116, 10);
      ctx.fillStyle = "rgba(252,250,246,0.92)";
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 58, H * 0.548, 116, 70);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `600 8.5px monospace`;
      ctx.fillText(`@${handle}`, cx, H * 0.652);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "minimal") {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      drawImageContain(ctx, imgFull, cx - 72, H * 0.54, 144, 94);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.56;
      ctx.font = `500 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`${brandUpper.slice(0, 16)} · ESTD. ${year}`, cx, H * 0.686);
    } else {
      // Signature Editorial
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = dark;
      ctx.font = `600 9px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}  ·  CRAFTED DAILY`, cx, H * 0.515);
      drawImageContain(ctx, imgFull, cx - 72, H * 0.526, 144, 94);
      drawStarDivider(ctx, cx, H * 0.654, 58, primary, 0.7);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      ctx.font = `500 10px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), cx, H * 0.68);
      ctx.font = `600 9px monospace`;
      ctx.fillText(`@${handle}  ·  8OZ`, cx, H * 0.701);
    }
    ctx.restore();
  }

  // ==================== 2. TAKEAWAY BOX (5 Variants + 3-Pass Recapture) ====================
  else if (sceneKey === "takeaway-box" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const bx = W * 0.315;
    const by = H * 0.258;
    const bw = W * 0.37;
    const bh = H * 0.544;
    const cx = W * 0.5;
    const region = { x: bx, y: by, w: bw, h: bh, softLightAlpha: 0.42 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(bx, by, bw, bh);

      const ink = getReadableTextColor(primary);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`ESTD. ${year}  ✦  ${brandUpper}`, cx, H * 0.33);
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 110, H * 0.38, 220, 145);
      ctx.globalAlpha = 0.88;
      ctx.font = `800 18px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.635);
      drawStarDivider(ctx, cx, H * 0.675, 90, ink, 0.45);
      ctx.globalAlpha = 0.72;
      ctx.font = `500 11px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.725);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Modern Swiss Vertical Split (left 38% brand color, right 62% kraft)
      const splitW = bw * 0.38;
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(bx, by, splitW, bh);

      const ink = getReadableTextColor(primary);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), bx + 22, by + bh * 0.34, splitW - 44, 120);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.75;
      ctx.font = `600 9.5px monospace`;
      ctx.fillText(`ESTD. ${year}`, bx + splitW / 2, by + bh - 36);

      ctx.globalCompositeOperation = "multiply";
      const rx = bx + splitW + 28;
      ctx.textAlign = "left";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.88;
      ctx.font = `800 22px ${headFont}`;
      ctx.fillText(brandName.slice(0, 14), rx, by + bh * 0.42);
      ctx.globalAlpha = 0.7;
      ctx.font = `500 12px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 24), rx, by + bh * 0.49);
      ctx.fillStyle = primary;
      ctx.fillRect(rx, by + bh * 0.54, 48, 3);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.6;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`@${handle}`, rx, by + bh - 56);
      ctx.fillText(`www.${handle}.com`, rx, by + bh - 36);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      // Full Kraft Pattern + Crisp Center Label Seal
      drawBrandPatternFill(ctx, iconFull, bx, by, bw, bh, 42, 0.11, "multiply");
      ctx.globalCompositeOperation = "source-over";
      drawRoundedRect(ctx, cx - 128, by + bh * 0.25, 256, 224, 14);
      ctx.fillStyle = "rgba(252,250,246,0.94)";
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 86, by + bh * 0.3, 172, 108);
      drawStarDivider(ctx, cx, by + bh * 0.58, 72, primary, 0.65);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `600 11px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), cx, by + bh * 0.64);
      ctx.font = `500 9.5px monospace`;
      ctx.fillText(`@${handle}  ·  ESTD. ${year}`, cx, by + bh * 0.7);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "minimal") {
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 26, by + 26, bw - 52, bh - 52);
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 105, H * 0.41, 210, 140);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.65;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`${shortTagline.toUpperCase()}  ·  @${handle}`, cx, H * 0.695);
    } else {
      // Signature Belly-Band (Jinling / Mola Mola) + 3-Pass Recapture
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.68;
      ctx.font = `600 11px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}   ✦   HANDCRAFTED PACKAGING`, cx, H * 0.33);
      const bandY = H * 0.41;
      const bandH = H * 0.24;
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(bx, bandY, bw, bandH);
      ctx.strokeStyle = getReadableTextColor(primary);
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx + 18, bandY + 12);
      ctx.lineTo(bx + bw - 18, bandY + 12);
      ctx.moveTo(bx + 18, bandY + bandH - 12);
      ctx.lineTo(bx + bw - 18, bandY + bandH - 12);
      ctx.stroke();

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 100, bandY + 34, 200, 130);

      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.82;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.708);
      ctx.globalAlpha = 0.62;
      ctx.font = `500 11px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.742);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    }
    ctx.restore();
  }

  // ==================== 3. BOUTIQUE BAG (5 Variants + 3-Pass Recapture) ====================
  else if (sceneKey === "tote-bag" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.5;
    const panelX = W * 0.286;
    const panelY = H * 0.268;
    const panelW = W * 0.428;
    const panelH = H * 0.566;
    const region = { x: panelX, y: panelY, w: panelW, h: panelH, softLightAlpha: 0.44 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(panelX, panelY, panelW, panelH);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(panelX, panelY, panelW, panelH);

      const ink = getReadableTextColor(primary);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 125, H * 0.37, 250, 155);
      drawStarDivider(ctx, cx, H * 0.585, 100, ink, 0.5);
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.85;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.632);
      ctx.globalAlpha = 0.68;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.695);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Bottom fold color-block (Freepik Luxury Boutique Bag trend)
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(panelX, H * 0.65, panelW, panelY + panelH - H * 0.65);

      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 120, H * 0.37, 240, 155);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = `600 12px ${bodyFont}`;
      ctx.fillText(shortTagline, cx, H * 0.6);

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.globalAlpha = 0.88;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`@${handle}   ·   www.${handle}.com   ·   ESTD. ${year}`, cx, H * 0.705);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, panelX, panelY, panelW, H * 0.46, 48, 0.09, "multiply");
      ctx.globalCompositeOperation = "source-over";
      drawRoundedRect(ctx, cx - 135, H * 0.39, 270, 178, 14);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fill();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 105, H * 0.41, 210, 115);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `600 10px monospace`;
      ctx.fillText(`ESTD. ${year} · @${handle}`, cx, H * 0.575);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "minimal") {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 110, H * 0.41, 220, 140);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.55;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`www.${handle}.com`, cx, H * 0.69);
    } else {
      // Signature NOVA / Sukhara with subtle corner watermark
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.055;
      drawImageContain(ctx, iconFull, panelX + panelW * 0.45, panelY + H * 0.14, 360, 360);
      ctx.restore();

      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 115, H * 0.365, 230, 145);
      drawStarDivider(ctx, cx, H * 0.565, 95, primary, 0.65);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.78;
      ctx.font = `600 13px ${bodyFont}`;
      ctx.fillText(shortTagline, cx, H * 0.605);
      ctx.globalAlpha = 0.58;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`@${handle}   ·   www.${handle}.com   ·   ESTD. ${year}`, cx, H * 0.695);
    }
    ctx.restore();
  }

  // ==================== 4. SERUM BOTTLE (5 Variants + Cylindrical Recapture) ====================
  else if (sceneKey === "serum-bottle" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const lx = W * 0.436;
    const ly = H * 0.526;
    const lw = W * 0.132;
    const lh = H * 0.248;
    const cx = W * 0.501;
    const region = { x: lx, y: ly, w: lw, h: lh, cylindrical: true, softLightAlpha: 0.46 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(lx, ly, lw, lh);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(lx, ly, lw, lh);

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgWhite, cx - 44, H * 0.545, 88, 52);
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx - 46, H * 0.62);
      ctx.lineTo(cx + 46, H * 0.62);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.9;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText("NOCTURNE ELIXIR", cx, H * 0.65);
      ctx.globalAlpha = 0.7;
      ctx.font = `400 8px ${bodyFont}`;
      ctx.fillText("Botanical Essential Oil", cx, H * 0.674);
      ctx.font = `600 8.5px monospace`;
      ctx.fillText("30 ml  e  1.0 fl.oz.", cx, H * 0.742);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Top 42% brand color header, bottom cream spec block
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(lx, ly, lw, lh * 0.42);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 40, H * 0.54, 80, 50);

      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.86;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText("BOTANICAL SERUM", cx, H * 0.662);
      ctx.globalAlpha = 0.65;
      ctx.font = `400 8px ${bodyFont}`;
      ctx.fillText("Pure Cold-Pressed", cx, H * 0.684);
      ctx.font = `600 8.5px monospace`;
      ctx.fillText("30 ml  e  1.0 fl.oz.", cx, H * 0.742);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, lx, ly, lw, lh, 22, 0.1, "multiply");
      ctx.globalCompositeOperation = "source-over";
      drawRoundedRect(ctx, cx - 54, H * 0.555, 108, 152, 6);
      ctx.fillStyle = "rgba(252,249,243,0.92)";
      ctx.fill();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 38, H * 0.568, 76, 48);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `700 9px ${headFont}`;
      ctx.fillText("PURE ESSENCE", cx, H * 0.648);
      ctx.font = `600 8px monospace`;
      ctx.fillText("30 ml · 1.0 fl.oz.", cx, H * 0.712);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      if (variant === "signature") {
        ctx.fillStyle = primary;
        ctx.fillRect(lx, ly, lw, 6);
      }
      drawImageContain(ctx, imgFull, cx - 44, H * 0.542, 88, 52);
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 48, H * 0.618);
      ctx.lineTo(cx + 48, H * 0.618);
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.86;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText(variant === "minimal" ? brandUpper.slice(0, 14) : "SIGNATURE ESSENCE", cx, H * 0.646);
      ctx.globalAlpha = 0.65;
      ctx.font = `400 8.5px ${bodyFont}`;
      ctx.fillText("Botanical Blend · Pure Extract", cx, H * 0.669);
      ctx.fillText(shortTagline.slice(0, 22), cx, H * 0.688);
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.moveTo(cx - 48, H * 0.715);
      ctx.lineTo(cx + 48, H * 0.715);
      ctx.stroke();
      ctx.globalAlpha = 0.78;
      ctx.font = `600 8.5px monospace`;
      ctx.fillText("30 ml  e  1.0 fl.oz.", cx, H * 0.74);
      ctx.globalAlpha = 0.55;
      ctx.font = `500 7.5px monospace`;
      ctx.fillText(`${brandUpper.slice(0, 14)} · THAILAND`, cx, H * 0.757);
    }
    ctx.restore();
  }

  // ==================== 5. APPAREL TEE (5 Variants + Fabric Recapture) ====================
  else if (sceneKey === "apparel-tee" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.5;
    const region = { x: W * 0.33, y: H * 0.27, w: W * 0.34, h: H * 0.52, softLightAlpha: 0.42 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(region.x, region.y, region.w, region.h);
    ctx.clip();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.86;

    if (variant === "minimal") {
      // Left-chest quiet studio embroidery (Ginggaanbai)
      drawImageContain(ctx, imgFull, W * 0.535, H * 0.33, 96, 62);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.55;
      ctx.font = `600 8px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}`, W * 0.583, H * 0.415);
    } else if (variant === "bold") {
      // Oversized streetwear typographic print
      ctx.fillStyle = primary;
      ctx.textAlign = "center";
      ctx.font = `900 34px ${headFont}`;
      ctx.fillText(brandUpper.slice(0, 14), cx, H * 0.385);
      drawStarDivider(ctx, cx, H * 0.425, 115, primary, 0.75);
      ctx.fillStyle = dark;
      ctx.font = `700 15px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.47);
      drawImageContain(ctx, imgFull, cx - 75, H * 0.5, 150, 95);
      ctx.globalAlpha = 0.55;
      ctx.font = `600 10px monospace`;
      ctx.fillText(`@${handle}  ·  ESTD. ${year}`, cx, H * 0.64);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Horizontal chest banner strip print
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.84;
      ctx.fillRect(W * 0.345, H * 0.37, W * 0.31, H * 0.14);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 70, H * 0.385, 140, 88);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`${shortTagline.toUpperCase()} · ${year}`, cx, H * 0.548);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      // Subtle framed botanical/monogram graphic box on chest
      drawRoundedRect(ctx, cx - 108, H * 0.33, 216, 224, 12);
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.save();
      ctx.clip();
      drawBrandPatternFill(ctx, iconFull, cx - 108, H * 0.33, 216, 224, 34, 0.12, "multiply");
      ctx.restore();
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 72, H * 0.38, 144, 96);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `700 11px monospace`;
      ctx.fillText(`${brandUpper.slice(0, 14)} · ${year}`, cx, H * 0.555);
    } else {
      // Signature centered chest lockup (NOVA sand tee)
      drawImageContain(ctx, imgFull, cx - 95, H * 0.325, 190, 115);
      drawStarDivider(ctx, cx, H * 0.482, 85, primary, 0.7);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.76;
      ctx.font = `700 12px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.516);
      ctx.globalAlpha = 0.55;
      ctx.font = `600 9.5px monospace`;
      ctx.fillText(`ESTD. ${year}  ·  ${brandUpper} STUDIO`, cx, H * 0.542);
    }
    ctx.restore();
  }

  // ==================== 6. BARISTA APRON (5 Variants + Canvas Recapture) ====================
  else if (sceneKey === "barista-apron" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.502;
    const pocketRect = { x: W * 0.39, y: H * 0.602, w: W * 0.225, h: H * 0.184, softLightAlpha: 0.46 };

    if (variant === "bold") {
      // Colored pocket accent with 3-pass canvas weave recapture
      ctx.save();
      ctx.beginPath();
      ctx.rect(pocketRect.x, pocketRect.y, pocketRect.w, pocketRect.h);
      ctx.clip();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.84;
      ctx.fillRect(pocketRect.x, pocketRect.y, pocketRect.w, pocketRect.h);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, pocketRect);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 76, H * 0.35, 152, 96);
      drawStarDivider(ctx, cx, H * 0.485, 65, primary, 0.75);
      ctx.fillStyle = dark;
      ctx.font = `700 11px ${headFont}`;
      ctx.textAlign = "center";
      ctx.fillText(`CRAFTED BY ${brandUpper}`, cx, H * 0.52);
      ctx.restore();
    } else if (variant === "split") {
      // Two-tone chest strap band + embroidered logo
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.84;
      ctx.fillRect(W * 0.382, H * 0.34, W * 0.24, H * 0.14);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cx - 68, H * 0.355, 136, 86);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, {
        x: W * 0.382,
        y: H * 0.34,
        w: W * 0.24,
        h: H * 0.14,
        softLightAlpha: 0.45,
      });
      ctx.restore();
    } else if (variant === "pattern") {
      // Pattern-printed front pocket + clean chest logo
      ctx.save();
      ctx.beginPath();
      ctx.rect(pocketRect.x, pocketRect.y, pocketRect.w, pocketRect.h);
      ctx.clip();
      drawBrandPatternFill(ctx, iconFull, pocketRect.x, pocketRect.y, pocketRect.w, pocketRect.h, 30, 0.14, "multiply");
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 74, H * 0.365, 148, 94);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `600 9.5px monospace`;
      ctx.fillText(`@${handle}`, cx, H * 0.51);
      ctx.restore();
    } else if (variant === "minimal") {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      drawImageContain(ctx, imgFull, cx - 72, H * 0.38, 144, 92);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.55;
      ctx.font = `600 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}`, cx, H * 0.51);
      ctx.restore();
    } else {
      // Signature NOVA Apron
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      drawImageContain(ctx, imgFull, cx - 76, H * 0.355, 152, 96);
      drawStarDivider(ctx, cx, H * 0.492, 68, primary, 0.7);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.74;
      ctx.font = `600 10.5px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), cx, H * 0.528);
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(W * 0.555, H * 0.618, 52, 18);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.font = `700 8px monospace`;
      ctx.fillText(`EST.${year}`, W * 0.555 + 26, H * 0.631);
      ctx.restore();
    }
  }

  // ==================== 7. STOREFRONT LIGHTBOX SIGN (5 Variants + Glow Recapture) ====================
  else if (sceneKey === "storefront-sign" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.498;
    const cy = H * 0.5;
    const rad = W * 0.172;
    const region = { x: cx - rad, y: cy - rad, w: rad * 2, h: rad * 2, softLightAlpha: 0.4 };

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(region.x, region.y, region.w, region.h);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.94;
      drawImageContain(ctx, pickLogo(primary), cx - 125, cy - 105, 250, 165);
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.78;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`ESTD. ${year}  ·  ${brandUpper.slice(0, 16)}`, cx, cy + 96);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Bottom 35% dark/brand arc split
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(region.x, cy + rad * 0.25, region.w, rad * 0.8);
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 118, cy - 112, 236, 150);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.textAlign = "center";
      ctx.font = `700 12px ${headFont}`;
      ctx.fillText(shortTagline.slice(0, 22).toUpperCase(), cx, cy + rad * 0.56);
      ctx.font = `500 10px monospace`;
      ctx.fillText(`ESTD. ${year}`, cx, cy + rad * 0.74);
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      // Double circular ring border + subtle icon ring
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, rad - 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rad - 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 115, cy - 95, 230, 145);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `600 11px monospace`;
      ctx.fillText(`✦  ${brandUpper.slice(0, 16)}  ✦`, cx, cy + 88);
    } else if (variant === "minimal") {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 130, cy - 95, 260, 190);
    } else {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 125, cy - 110, 250, 165);
      drawStarDivider(ctx, cx, cy + 72, 72, primary, 0.65);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = `600 12px monospace`;
      ctx.fillText(`ESTD. ${year}  ·  ${brandUpper.slice(0, 18)}`, cx, cy + 102);
    }
    ctx.restore();
  }

  // ==================== 8. BUSINESS CARD (5 Variants + Cotton Paper Recapture) ====================
  else if (sceneKey === "business-card" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cardX = W * 0.308;
    const cardY = H * 0.298;
    const cardW = W * 0.382;
    const cardH = H * 0.352;
    const pad = 32;
    const region = { x: cardX, y: cardY, w: cardW, h: cardH, softLightAlpha: 0.46 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(cardX, cardY, cardW, cardH);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      const ink = getReadableTextColor(primary);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cardX + cardW / 2 - 90, cardY + 58, 180, 110);
      drawStarDivider(ctx, cardX + cardW / 2, cardY + 192, 85, ink, 0.5);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.85;
      ctx.font = `600 12px ${bodyFont}`;
      ctx.fillText(shortTagline, cardX + cardW / 2, cardY + 224);
      ctx.globalAlpha = 0.68;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`hello@${handle}.com  ·  @${handle}`, cardX + cardW / 2, cardY + 256);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Swiss Left Color Rail (36%) + Cotton Contact Right (64%)
      const leftW = cardW * 0.36;
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(cardX, cardY, leftW, cardH);

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, pickLogo(primary), cardX + 20, cardY + cardH / 2 - 48, leftW - 40, 96);

      ctx.globalCompositeOperation = "multiply";
      const rx = cardX + leftW + 26;
      ctx.textAlign = "left";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.font = `700 17px ${headFont}`;
      ctx.fillText(brandName.slice(0, 18), rx, cardY + 72);
      ctx.globalAlpha = 0.65;
      ctx.font = `500 11px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), rx, cardY + 94);

      ctx.fillStyle = primary;
      ctx.fillRect(rx, cardY + 112, 36, 2.5);

      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`E.  hello@${handle}.com`, rx, cardY + 178);
      ctx.fillText(`W.  www.${handle}.com`, rx, cardY + 200);
      ctx.fillText(`IG. @${handle}`, rx, cardY + 222);

      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      // Subtle diagonal watermark pattern + centered bordered card
      drawBrandPatternFill(ctx, iconFull, cardX, cardY, cardW, cardH, 36, 0.08, "multiply");
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cardX + 18, cardY + 18, cardW - 36, cardH - 36);
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cardX + cardW / 2 - 82, cardY + 58, 164, 102);
      drawStarDivider(ctx, cardX + cardW / 2, cardY + 184, 72, primary, 0.65);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `700 13px ${headFont}`;
      ctx.fillText(brandName, cardX + cardW / 2, cardY + 216);
      ctx.globalAlpha = 0.62;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`hello@${handle}.com  ·  www.${handle}.com`, cardX + cardW / 2, cardY + 242);
    } else if (variant === "minimal") {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cardX + cardW / 2 - 80, cardY + 68, 160, 100);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.62;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`www.${handle}.com   ·   hello@${handle}.com`, cardX + cardW / 2, cardY + cardH - 38);
    } else {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(cardX, cardY, cardW, 6);
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cardX + pad, cardY + pad + 4, 115, 68);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.55;
      ctx.font = `600 10px monospace`;
      ctx.textAlign = "right";
      ctx.fillText(`ESTD. ${year}  ✦`, cardX + cardW - pad, cardY + pad + 18);

      const divY = cardY + cardH - 102;
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + pad, divY);
      ctx.lineTo(cardX + cardW - pad, divY);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.font = `700 16px ${headFont}`;
      ctx.fillText(brandName.slice(0, 22), cardX + pad, divY + 30);
      ctx.globalAlpha = 0.62;
      ctx.font = `400 11px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 28), cardX + pad, divY + 50);

      project.palette.slice(0, 4).forEach((c, i) => {
        ctx.fillStyle = c.hex;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(cardX + pad + 5 + i * 14, divY + 72, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.textAlign = "right";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`hello@${handle}.com`, cardX + cardW - pad, divY + 28);
      ctx.fillText(`www.${handle}.com`, cardX + cardW - pad, divY + 48);
      ctx.fillText(`@${handle}`, cardX + cardW - pad, divY + 68);
    }
    ctx.restore();
  }

  // ==================== 9. LANYARD STAFF ID BADGE (5 Variants + PVC Recapture) ====================
  else if (sceneKey === "lanyard-badge" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const bx = W * 0.408;
    const by = H * 0.418;
    const bw = W * 0.183;
    const bh = H * 0.434;
    const cx = bx + bw / 2;
    const region = { x: bx, y: by, w: bw, h: bh, softLightAlpha: 0.38 };

    ctx.save();
    drawRoundedRect(ctx, bx, by, bw, bh, 12);
    ctx.clip();

    if (variant === "bold") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(bx, by, bw, bh);

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = primary;
      ctx.fillRect(bx, by + bh - 12, bw, 12);
      ctx.globalAlpha = 0.94;
      drawImageContain(ctx, imgWhite, cx - 58, by + 62, 116, 72);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.font = `700 13px ${headFont}`;
      ctx.fillText("DESIGN DIRECTOR", cx, by + 185);
      ctx.globalAlpha = 0.65;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`${brandUpper.slice(0, 14)} · ID 001`, cx, by + 207);
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 26; i++) {
        ctx.fillRect(bx + 26 + i * 7, by + bh - 58, i % 3 === 0 ? 4 : 2, 26);
      }
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "split") {
      // Top 44% Brand Color Header Block + White ID Details
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(bx, by, bw, bh * 0.44);

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.94;
      drawImageContain(ctx, pickLogo(primary), cx - 52, by + 64, 104, 68);

      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.9;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText("CREATIVE LEAD", cx, by + bh * 0.56);
      ctx.globalAlpha = 0.6;
      ctx.font = `500 10px ${bodyFont}`;
      ctx.fillText(brandName.slice(0, 18), cx, by + bh * 0.62);
      ctx.font = `500 9px monospace`;
      ctx.fillText(`ID: ${year}-001`, cx, by + bh * 0.68);
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(bx + 30 + i * 7.2, by + bh - 56, i % 4 === 0 ? 4 : 2, 24);
      }
      applySurfaceTextureRecapture(ctx, bgPhoto, W, H, region);
    } else if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, bx, by, bw, bh, 26, 0.09, "multiply");
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 54, by + 76, 108, 66);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.font = `700 13px ${headFont}`;
      ctx.fillText("BRAND TEAM", cx, by + 190);
      ctx.globalAlpha = 0.6;
      ctx.font = `500 9.5px monospace`;
      ctx.fillText(`@${handle} · 001`, cx, by + 212);
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(bx + 30 + i * 7.2, by + bh - 58, i % 4 === 0 ? 4 : 2, 24);
      }
    } else {
      ctx.globalCompositeOperation = "multiply";
      if (variant === "signature") {
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(bx, by + 56, bw, 6);
      }
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 56, by + 76, 112, 68);
      drawRoundedRect(ctx, cx - 56, by + 162, 112, 22, 11);
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.font = `700 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText("STUDIO TEAM", cx, by + 176);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText("CREATIVE LEAD", cx, by + 216);
      ctx.globalAlpha = 0.58;
      ctx.font = `500 10px ${bodyFont}`;
      ctx.fillText(brandName.slice(0, 18), cx, by + 236);
      ctx.font = `500 9px monospace`;
      ctx.fillText(`ID: ${year}-001`, cx, by + 256);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(bx + 30 + i * 7.2, by + bh - 60, i % 4 === 0 ? 4 : 2, 26);
      }
    }
    ctx.restore();
  }

  // ==================== 10. LAPTOP WEBSITE HERO (5 Distinct Web UI Layouts) ====================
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
    const pageBg =
      isDarkSite
        ? dark
        : variant === "minimal"
        ? "#FFFFFF"
        : variant === "split"
        ? "#FFFFFF"
        : light;
    const pageInk = isDarkSite ? "#FFFFFF" : dark;
    const mutedInk = isDarkSite ? "rgba(255,255,255,0.65)" : "#64748B";

    ctx.fillStyle = pageBg;
    ctx.fillRect(sx, sy, sw, sh);

    if (variant === "pattern") {
      drawBrandPatternFill(ctx, iconFull, sx, sy, sw, sh, 36, 0.05, "multiply");
    }

    // Top Nav Bar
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

    if (variant === "split") {
      // 50/50 Editorial Split Hero Website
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
      ctx.fillText(`ESTD. ${year} · STUDIO`, leftX, bodyY + 48);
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
    } else {
      // Classic Split Hero + Feature Strip (Minimal / Signature / Pattern / Bold Dark)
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

      // Right Hero Card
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

  // ==================== 11. MENU A4 & ACRYLIC QR STANDEE (5 Variants) ====================
  else if (sceneKey === "menu-standee") {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#E7DFD3");
    bgGrad.addColorStop(1, "#D4C8B8");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createLinearGradient(0, 0, W * 0.8, H);
    sun.addColorStop(0, "rgba(255,255,255,0.35)");
    sun.addColorStop(0.6, "rgba(255,255,255,0)");
    ctx.fillStyle = sun;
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
      drawBrandPatternFill(ctx, iconFull, mx, my, mw, mh, 40, 0.055, "multiply");
    }
    if (variant === "split") {
      ctx.fillStyle = primary;
      ctx.fillRect(mx, my, mw, 168);
    }

    ctx.strokeStyle = variant === "bold" ? menuInk : primary;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx + 22, my + 22, mw - 44, mh - 44);
    ctx.globalAlpha = 1;

    const headerIsBrand = variant === "bold" || variant === "split";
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
    drawStarDivider(
      ctx,
      mx + mw / 2,
      my + 162,
      110,
      headerIsBrand ? headerInk : primary,
      0.65
    );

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

    // Right: Frosted Acrylic QR Table Standee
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

  // ==================== 12. SMARTPHONE MOBILE APP / IG PROFILE (5 Variants) ====================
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

    if (variant === "bold" || variant === "split") {
      // Mobile App Splash / Editorial Story Screen
      const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      g.addColorStop(0, primary);
      g.addColorStop(1, variant === "split" ? secondary : dark);
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, sw, sh);

      if (variant === "split") {
        // Bottom curved cream editorial sheet (NOVA Story p.37)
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
      // IG Brand Profile + 3x3 Curated Feed (Minimal / Signature / Pattern)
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

  // ==================== 13. DIE-CUT STICKER SHEET (5 Variants) ====================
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
      if (variant === "split") {
        drawRoundedRect(ctx, st.cx - st.r - 14, st.cy - st.r - 14, (st.r + 14) * 2, (st.r + 14) * 2, 42);
      } else {
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, st.r + 14, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      ctx.save();
      if (variant === "split") {
        drawRoundedRect(ctx, st.cx - st.r, st.cy - st.r, st.r * 2, st.r * 2, 32);
      } else {
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, st.r, 0, Math.PI * 2);
      }
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.clip();

      if (variant === "pattern") {
        drawBrandPatternFill(ctx, iconFull, st.cx - st.r, st.cy - st.r, st.r * 2, st.r * 2, 32, 0.08, "multiply");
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

  return canvas.toDataURL("image/jpeg", 0.92);
}
