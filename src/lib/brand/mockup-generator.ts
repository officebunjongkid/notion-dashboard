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
  // Deterministic crisp QR pattern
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

  // Load base studio photo when available
  const photoSrc = PHOTO_SRCS[sceneKey];
  let bgPhoto: HTMLImageElement | null = null;
  if (photoSrc) {
    try {
      bgPhoto = await loadImageElement(photoSrc);
    } catch {
      bgPhoto = null;
    }
  }

  // ==================== 1. COFFEE CUP (8oz Sleeve) ====================
  if (sceneKey === "coffee-cup" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.498;

    if (variant === "bold") {
      // Full brand-colored sleeve print (KorEekChin / NOVA dark style)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.beginPath();
      ctx.moveTo(W * 0.394, H * 0.486);
      ctx.lineTo(W * 0.606, H * 0.486);
      ctx.lineTo(W * 0.592, H * 0.722);
      ctx.lineTo(W * 0.408, H * 0.722);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.restore();

      ctx.save();
      const ink = getReadableTextColor(primary);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.8;
      ctx.font = `600 9px monospace`;
      ctx.fillText(`ESTD. ${year}  ✦  SPECIALTY`, cx, H * 0.518);
      ctx.globalAlpha = 0.95;
      drawImageContain(ctx, pickLogo(primary), cx - 72, H * 0.532, 144, 94);
      ctx.globalAlpha = 0.82;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText(shortTagline.slice(0, 24).toUpperCase(), cx, H * 0.678);
      ctx.font = `500 9px monospace`;
      ctx.fillText(`@${handle}`, cx, H * 0.702);
      ctx.restore();
    } else if (variant === "minimal") {
      // Pure Minimal (Sukhara / Kinfolk): crisp logo + quiet ESTD line
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      drawImageContain(ctx, imgFull, cx - 74, H * 0.54, 148, 96);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.58;
      ctx.font = `500 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`${brandUpper.slice(0, 16)} · ESTD. ${year}`, cx, H * 0.685);
      ctx.restore();
    } else {
      // Signature Editorial (NOVA / Mola Mola)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = dark;
      ctx.font = `600 9px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}  ·  CRAFTED DAILY`, cx, H * 0.515);
      drawImageContain(ctx, imgFull, cx - 74, H * 0.526, 148, 96);
      drawStarDivider(ctx, cx, H * 0.654, 58, primary, 0.7);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      ctx.font = `500 10px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), cx, H * 0.68);
      ctx.font = `600 9px monospace`;
      ctx.fillText(`@${handle}  ·  8OZ`, cx, H * 0.701);
      ctx.restore();
    }
  }

  // ==================== 2. TAKEAWAY BOX ====================
  else if (sceneKey === "takeaway-box" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const bx = W * 0.316;
    const bw = W * 0.368;
    const cx = W * 0.5;

    if (variant === "bold") {
      // Full brand-colored front panel (KorEekChin bold box)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(bx, H * 0.26, bw, H * 0.54);
      ctx.restore();

      const ink = getReadableTextColor(primary);
      ctx.save();
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.75;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`ESTD. ${year}  ✦  ${brandUpper}`, cx, H * 0.33);
      ctx.globalAlpha = 0.96;
      drawImageContain(ctx, pickLogo(primary), cx - 115, H * 0.38, 230, 150);
      ctx.globalAlpha = 0.9;
      ctx.font = `800 18px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.635);
      drawStarDivider(ctx, cx, H * 0.675, 90, ink, 0.45);
      ctx.globalAlpha = 0.72;
      ctx.font = `500 11px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.725);
      ctx.restore();
    } else if (variant === "minimal") {
      // Minimal kraft box with framed corner stamp
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 26, H * 0.295, bw - 52, H * 0.47);
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 105, H * 0.41, 210, 140);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.65;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`${shortTagline.toUpperCase()}  ·  @${handle}`, cx, H * 0.695);
      ctx.restore();
    } else {
      // Signature Belly-Band (Jinling / Mola Mola)
      ctx.save();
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
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.94;
      drawImageContain(ctx, pickLogo(primary), cx - 100, H * 0.41 + 34, 200, 130);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.82;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.708);
      ctx.globalAlpha = 0.62;
      ctx.font = `500 11px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.742);
      ctx.restore();
    }
  }

  // ==================== 3. BOUTIQUE BAG ====================
  else if (sceneKey === "tote-bag" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.5;
    const panelX = W * 0.288;
    const panelY = H * 0.27;
    const panelW = W * 0.424;
    const panelH = H * 0.465;

    if (variant === "bold") {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(panelX, panelY, panelW, H * 0.562);
      ctx.restore();

      const ink = getReadableTextColor(primary);
      ctx.save();
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.95;
      drawImageContain(ctx, pickLogo(primary), cx - 125, H * 0.37, 250, 155);
      drawStarDivider(ctx, cx, H * 0.585, 100, ink, 0.5);
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.85;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.632);
      ctx.globalAlpha = 0.68;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`@${handle}  ·  www.${handle}.com`, cx, H * 0.695);
      ctx.restore();
    } else if (variant === "minimal") {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 110, H * 0.41, 220, 140);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.55;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`www.${handle}.com`, cx, H * 0.69);
      ctx.restore();
    } else {
      // Signature NOVA / Sukhara style with oversized watermark
      ctx.save();
      ctx.beginPath();
      ctx.rect(panelX, panelY, panelW, panelH);
      ctx.clip();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.055;
      drawImageContain(ctx, iconFull, panelX + panelW * 0.45, panelY + panelH * 0.28, 360, 360);
      ctx.restore();

      ctx.save();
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
      ctx.restore();
    }
  }

  // ==================== 4. SERUM BOTTLE ====================
  else if (sceneKey === "serum-bottle" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.501;

    if (variant === "bold") {
      // Dark luxury label (Aesop / Night Spa style)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(W * 0.436, H * 0.528, W * 0.132, H * 0.244);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.95;
      drawImageContain(ctx, imgWhite, cx - 44, H * 0.545, 88, 52);
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx - 46, H * 0.62);
      ctx.lineTo(cx + 46, H * 0.62);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.92;
      ctx.font = `700 10px ${headFont}`;
      ctx.fillText("NOCTURNE ELIXIR", cx, H * 0.65);
      ctx.globalAlpha = 0.7;
      ctx.font = `400 8px ${bodyFont}`;
      ctx.fillText("Botanical Essential Oil", cx, H * 0.674);
      ctx.font = `600 8.5px monospace`;
      ctx.fillText("30 ml  e  1.0 fl.oz.", cx, H * 0.742);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.88;
      if (variant === "signature") {
        ctx.fillStyle = primary;
        ctx.fillRect(W * 0.438, H * 0.528, W * 0.128, 6);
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
      ctx.restore();
    }
  }

  // ==================== 5. APPAREL TEE ====================
  else if (sceneKey === "apparel-tee" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.86;

    if (variant === "minimal") {
      // Left-chest subtle studio embroidery (Ginggaanbai polo/tee style)
      drawImageContain(ctx, imgFull, W * 0.535, H * 0.33, 96, 62);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.55;
      ctx.font = `600 8px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}`, W * 0.583, H * 0.415);
    } else if (variant === "bold") {
      // Big graphic editorial back/front print (NOVA p.28 / KorEekChin p.28)
      ctx.fillStyle = primary;
      ctx.textAlign = "center";
      ctx.font = `900 32px ${headFont}`;
      ctx.fillText(brandUpper.slice(0, 14), cx, H * 0.38);
      drawStarDivider(ctx, cx, H * 0.42, 115, primary, 0.75);
      ctx.fillStyle = dark;
      ctx.font = `700 15px ${headFont}`;
      ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.465);
      drawImageContain(ctx, imgFull, cx - 75, H * 0.495, 150, 95);
      ctx.globalAlpha = 0.55;
      ctx.font = `600 10px monospace`;
      ctx.fillText(`@${handle}  ·  ESTD. ${year}`, cx, H * 0.635);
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

  // ==================== 6. BARISTA APRON (NOVA p.31 / KorEekChin p.29) ====================
  else if (sceneKey === "barista-apron" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.502;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.88;

    if (variant === "bold") {
      // Colored pocket accent + bold chest emblem
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.82;
      ctx.fillRect(W * 0.39, H * 0.602, W * 0.225, H * 0.184);
      ctx.globalAlpha = 0.9;
      drawImageContain(ctx, imgFull, cx - 76, H * 0.35, 152, 96);
      drawStarDivider(ctx, cx, H * 0.485, 65, primary, 0.75);
      ctx.fillStyle = dark;
      ctx.font = `700 11px ${headFont}`;
      ctx.textAlign = "center";
      ctx.fillText(`CRAFTED BY ${brandUpper}`, cx, H * 0.52);
    } else if (variant === "minimal") {
      // Clean chest embroidered logo only
      drawImageContain(ctx, imgFull, cx - 72, H * 0.38, 144, 92);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.55;
      ctx.font = `600 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText(`ESTD. ${year}`, cx, H * 0.51);
    } else {
      // Signature NOVA Apron: chest logo + star + woven pocket corner tag
      drawImageContain(ctx, imgFull, cx - 76, H * 0.355, 152, 96);
      drawStarDivider(ctx, cx, H * 0.492, 68, primary, 0.7);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.74;
      ctx.font = `600 10.5px ${bodyFont}`;
      ctx.fillText(shortTagline.slice(0, 26), cx, H * 0.528);

      // Subtle woven pocket label on right pocket
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(W * 0.555, H * 0.618, 52, 18);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.font = `700 8px monospace`;
      ctx.fillText(`EST.${year}`, W * 0.555 + 26, H * 0.631);
    }
    ctx.restore();
  }

  // ==================== 7. STOREFRONT LIGHTBOX SIGN ====================
  else if (sceneKey === "storefront-sign" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cx = W * 0.498;
    const cy = H * 0.5;

    if (variant === "bold") {
      // Full colored glowing lightbox face (KorEekChin p.27)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.172, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.fill();
      ctx.globalAlpha = 0.96;
      drawImageContain(ctx, pickLogo(primary), cx - 125, cy - 105, 250, 165);
      ctx.fillStyle = getReadableTextColor(primary);
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.78;
      ctx.font = `600 11px monospace`;
      ctx.fillText(`ESTD. ${year}  ·  ${brandUpper.slice(0, 16)}`, cx, cy + 96);
      ctx.restore();
    } else if (variant === "minimal") {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 130, cy - 95, 260, 190);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 125, cy - 110, 250, 165);
      drawStarDivider(ctx, cx, cy + 72, 72, primary, 0.65);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = `600 12px monospace`;
      ctx.fillText(`ESTD. ${year}  ·  ${brandUpper.slice(0, 18)}`, cx, cy + 102);
      ctx.restore();
    }
  }

  // ==================== 8. BUSINESS CARD ====================
  else if (sceneKey === "business-card" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    const cardX = W * 0.308;
    const cardY = H * 0.298;
    const cardW = W * 0.382;
    const cardH = H * 0.352;
    const pad = 32;

    if (variant === "bold") {
      // Dark / Brand full-bleed card (Ginggaanbai / NOVA p.33)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.94;
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.restore();

      const ink = getReadableTextColor(primary);
      ctx.save();
      ctx.globalAlpha = 0.96;
      drawImageContain(ctx, pickLogo(primary), cardX + cardW / 2 - 90, cardY + 62, 180, 110);
      drawStarDivider(ctx, cardX + cardW / 2, cardY + 195, 85, ink, 0.5);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.85;
      ctx.font = `600 12px ${bodyFont}`;
      ctx.fillText(shortTagline, cardX + cardW / 2, cardY + 225);
      ctx.globalAlpha = 0.68;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`hello@${handle}.com  ·  @${handle}`, cardX + cardW / 2, cardY + 258);
      ctx.restore();
    } else if (variant === "minimal") {
      // Quiet centered luxury card
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cardX + cardW / 2 - 80, cardY + 68, 160, 100);
      ctx.fillStyle = dark;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.62;
      ctx.font = `500 10.5px monospace`;
      ctx.fillText(`www.${handle}.com   ·   hello@${handle}.com`, cardX + cardW / 2, cardY + cardH - 38);
      ctx.restore();
    } else {
      // Signature full stationery layout
      ctx.save();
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
      ctx.restore();
    }
  }

  // ==================== 9. LANYARD STAFF ID BADGE (Ginggaanbai) ====================
  else if (sceneKey === "lanyard-badge" && bgPhoto) {
    drawImageCover(ctx, bgPhoto, W, H);
    // Badge bounds: x 0.408..0.591, y 0.418..0.852 (slot punch at y 0.44..0.465)
    const bx = W * 0.408;
    const by = H * 0.418;
    const bw = W * 0.183;
    const bh = H * 0.434;
    const cx = bx + bw / 2;

    if (variant === "bold") {
      // Dark architectural PVC card (Ginggaanbai black badge)
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      drawRoundedRect(ctx, bx, by, bw, bh, 12);
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.94;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = primary;
      ctx.fillRect(bx, by + bh - 10, bw, 10);
      drawImageContain(ctx, imgWhite, cx - 58, by + 62, 116, 72);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.font = `700 13px ${headFont}`;
      ctx.fillText("DESIGN DIRECTOR", cx, by + 185);
      ctx.globalAlpha = 0.65;
      ctx.font = `500 10px monospace`;
      ctx.fillText(`${brandUpper.slice(0, 14)} · ID 001`, cx, by + 207);
      // Barcode strip
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 26; i++) {
        ctx.fillRect(bx + 26 + i * 7, by + bh - 56, i % 3 === 0 ? 4 : 2, 26);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      // Top brand accent band (below slot)
      if (variant === "signature") {
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(bx, by + 56, bw, 6);
      }
      // Logo
      ctx.globalAlpha = 0.92;
      drawImageContain(ctx, imgFull, cx - 56, by + 76, 112, 68);
      // Staff Role Pill
      drawRoundedRect(ctx, cx - 56, by + 162, 112, 22, 11);
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.font = `700 9px monospace`;
      ctx.textAlign = "center";
      ctx.fillText("STUDIO TEAM", cx, by + 176);

      // Staff Name & Title
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.9;
      ctx.font = `700 14px ${headFont}`;
      ctx.fillText("CREATIVE LEAD", cx, by + 216);
      ctx.globalAlpha = 0.58;
      ctx.font = `500 10px ${bodyFont}`;
      ctx.fillText(brandName.slice(0, 18), cx, by + 236);
      ctx.font = `500 9px monospace`;
      ctx.fillText(`ID: ${year}-001`, cx, by + 256);

      // Clean Barcode at bottom
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(bx + 30 + i * 7.2, by + bh - 60, i % 4 === 0 ? 4 : 2, 26);
      }
      ctx.restore();
    }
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

    // Top Navigation Bar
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

    // Hero Left Column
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

    // Hero Right Showcase Card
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

    // Bottom Feature Strip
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

    const glare = ctx.createLinearGradient(sx, sy, sx + sw * 0.6, sy + sh);
    glare.addColorStop(0, "rgba(255,255,255,0.09)");
    glare.addColorStop(0.5, "rgba(255,255,255,0)");
    ctx.fillStyle = glare;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();
  }

  // ==================== 11. MENU A4 & ACRYLIC QR STANDEE (NOVA p.27 + Jinling) ====================
  else if (sceneKey === "menu-standee") {
    // Warm editorial stone table backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#E7DFD3");
    bgGrad.addColorStop(1, "#D4C8B8");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle sunlight diagonal glow
    const sun = ctx.createLinearGradient(0, 0, W * 0.8, H);
    sun.addColorStop(0, "rgba(255,255,255,0.35)");
    sun.addColorStop(0.6, "rgba(255,255,255,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    // --- LEFT: A4 PRINT MENU BOARD ---
    const mx = 110;
    const my = 72;
    const mw = 520;
    const mh = 704;
    const menuBg =
      variant === "bold" ? primary : variant === "minimal" ? "#FAF8F4" : "#F6EFE4";
    const menuInk =
      variant === "bold" ? getReadableTextColor(primary) : dark;

    // Cast shadow
    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,0.22)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetX = 14;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, mx, my, mw, mh, 10);
    ctx.fillStyle = menuBg;
    ctx.fill();
    ctx.restore();

    // Inner double-hairline editorial frame
    ctx.save();
    ctx.strokeStyle = variant === "bold" ? menuInk : primary;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx + 22, my + 22, mw - 44, mh - 44);
    ctx.restore();

    // Menu Header Logo & Title
    drawImageContain(
      ctx,
      variant === "bold" ? pickLogo(primary) : imgFull,
      mx + mw / 2 - 68,
      my + 44,
      136,
      72
    );
    ctx.fillStyle = menuInk;
    ctx.textAlign = "center";
    ctx.font = `700 18px ${headFont}`;
    ctx.fillText("SIGNATURE MENU", mx + mw / 2, my + 146);
    drawStarDivider(ctx, mx + mw / 2, my + 164, 110, variant === "bold" ? menuInk : primary, 0.65);

    // 2-Column Realistic Menu Items (inspired by NOVA p.27)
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

    // Menu Footer
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = menuInk;
    ctx.textAlign = "center";
    ctx.font = `500 10px monospace`;
    ctx.fillText(`OPEN DAILY 08:00 – 20:00  ·  @${handle}`, mx + mw / 2, my + mh - 46);
    ctx.globalAlpha = 1;

    // --- RIGHT: FROSTED ACRYLIC QR TABLE STANDEE ---
    const qx = 760;
    const qy = 178;
    const qw = 350;
    const qh = 490;

    // Wood base shadow + base
    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,0.28)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, qx - 24, qy + qh - 14, qw + 48, 52, 10);
    ctx.fillStyle = "#3A281E";
    ctx.fill();
    ctx.restore();

    // Frosted acrylic card body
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

    // Top brand header strip on standee
    drawRoundedRect(ctx, qx + 18, qy + 18, qw - 36, 10, 5);
    ctx.fillStyle = primary;
    ctx.fill();

    // Standee Logo + QR Matrix + Caption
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

  // ==================== 12. SMARTPHONE MOBILE APP / IG PROFILE (NOVA p.36 + KorEekChin p.34) ====================
  else if (sceneKey === "smartphone-ui") {
    // Architectural concrete studio backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#E5E3DF");
    bgGrad.addColorStop(1, "#CFCBC4");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal sunlight
    const lightBeam = ctx.createLinearGradient(0, 0, W, H);
    lightBeam.addColorStop(0, "rgba(255,255,255,0.32)");
    lightBeam.addColorStop(0.55, "rgba(255,255,255,0)");
    ctx.fillStyle = lightBeam;
    ctx.fillRect(0, 0, W, H);

    // Modern Titanium Smartphone centered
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

    // Inner Screen
    const sx = px + 14;
    const sy = py + 14;
    const sw = pw - 28;
    const sh = ph - 28;
    ctx.save();
    drawRoundedRect(ctx, sx, sy, sw, sh, 40);
    ctx.clip();

    if (variant === "bold") {
      // Full-Bleed Mobile App Splash / Promo Screen
      const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      g.addColorStop(0, primary);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, sw, sh);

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
    } else {
      // Instagram Brand Profile + 3x3 Curated Feed (NOVA p.36 / KorEekChin p.34)
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(sx, sy, sw, sh);

      // Status bar + handle
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 12px ${bodyFont}`;
      ctx.textAlign = "left";
      ctx.fillText("9:41", sx + 26, sy + 32);
      ctx.textAlign = "center";
      ctx.font = `700 14px ${bodyFont}`;
      ctx.fillText(`@${handle}`, sx + sw / 2, sy + 64);

      // Avatar circle
      ctx.beginPath();
      ctx.arc(sx + 58, sy + 118, 34, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      drawImageContain(ctx, iconWhite, sx + 34, sy + 94, 48, 48);

      // Stats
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

      // Bio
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

      // Follow / Message buttons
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

      // 4 Brand-colored Story Highlights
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

      // 3x3 Curated Brand Feed Grid
      const gridY = sy + 350;
      const cell = (sw - 4) / 3;
      const tones = [
        primary,
        light,
        dark,
        secondary,
        primary,
        light,
        dark,
        accent,
        primary,
      ];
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

    // Dynamic Island pill
    drawRoundedRect(ctx, sx + sw / 2 - 46, sy + 12, 92, 24, 12);
    ctx.fillStyle = "#0B0C0E";
    ctx.fill();
    ctx.restore();
  }

  // ==================== 13. DIE-CUT STICKER SHEET (4 Colorways — Mola Mola & KorEekChin) ====================
  else if (sceneKey === "sticker-sheet") {
    // Textured warm studio art paper backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, variant === "bold" ? dark : "#F2ECE3");
    bgGrad.addColorStop(1, variant === "bold" ? "#111216" : "#E4DBCE");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 4 Die-cut stickers with 3mm crisp white bleed borders + realistic cast shadows
    const stickers = [
      { cx: 380, cy: 255, r: 142, bg: primary, kind: "logo" as const },
      { cx: 884, cy: 255, r: 142, bg: dark, kind: "seal" as const },
      { cx: 380, cy: 595, r: 142, bg: secondary, kind: "tagline" as const },
      { cx: 884, cy: 595, r: 142, bg: light, kind: "icon" as const },
    ];

    stickers.forEach((st) => {
      // White die-cut bleed border + realistic shadow
      ctx.save();
      ctx.shadowColor = "rgba(15,23,42,0.22)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 12;
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r + 14, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      // Inner colored vinyl sticker face
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r, 0, Math.PI * 2);
      ctx.fillStyle = st.bg;
      ctx.fill();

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
    // Ultimate clean fallback
    ctx.fillStyle = "#EAE6DF";
    ctx.fillRect(0, 0, W, H);
    drawImageContain(ctx, imgFull, W / 2 - 140, H / 2 - 140, 280, 280);
  }

  return canvas.toDataURL("image/jpeg", 0.92);
}
