import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import { getFontPairingById } from "./typography";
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

  // 4-point star motif (inspired by NOVA)
  ctx.beginPath();
  ctx.moveTo(cx, y - 5);
  ctx.quadraticCurveTo(cx, y, cx + 5, y);
  ctx.quadraticCurveTo(cx, y, cx, y + 5);
  ctx.quadraticCurveTo(cx, y, cx - 5, y);
  ctx.quadraticCurveTo(cx, y, cx, y - 5);
  ctx.fill();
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

type PhotoSceneKey =
  | "coffee-cup"
  | "takeaway-box"
  | "tote-bag"
  | "serum-bottle"
  | "apparel-tee"
  | "storefront-sign"
  | "business-card"
  | "laptop-desk";

const PHOTO_SRCS: Record<PhotoSceneKey, string> = {
  "coffee-cup": "/mockups/coffee-cup.jpg",
  "takeaway-box": "/mockups/takeaway-box.jpg",
  "tote-bag": "/mockups/tote-bag.jpg",
  "serum-bottle": "/mockups/serum-bottle.jpg",
  "apparel-tee": "/mockups/apparel-tee.jpg",
  "storefront-sign": "/mockups/storefront-sign.jpg",
  "business-card": "/mockups/business-card.jpg",
  "laptop-desk": "/mockups/laptop-desk.jpg",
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
  const W = 1264;
  const H = 848;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const primary = project.palette[0]?.hex ?? "#141619";
  const secondary = project.palette[1]?.hex ?? "#C99747";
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

  const sceneKey = detectPhotoScene(prompt);
  const [imgFull, imgWhite, imgBlack, iconFull] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
    loadImageElement(iconSource.full),
  ]);

  let bgPhoto: HTMLImageElement | null = null;
  try {
    bgPhoto = await loadImageElement(PHOTO_SRCS[sceneKey]);
  } catch {
    bgPhoto = null;
  }

  if (!bgPhoto) {
    ctx.fillStyle = "#EAE6DF";
    ctx.fillRect(0, 0, W, H);
    drawImageContain(ctx, imgFull, W / 2 - 140, H / 2 - 140, 280, 280);
    return canvas.toDataURL("image/jpeg", 0.9);
  }

  // Draw base studio photograph at full resolution (1264x848)
  drawImageCover(ctx, bgPhoto, W, H);

  // ==================== 1. COFFEE CUP (8oz Sleeve Editorial) ====================
  if (sceneKey === "coffee-cup") {
    // Sleeve bounds: x 0.395..0.605, y 0.488..0.720
    const cx = W * 0.498;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.88;

    // Top micro caption
    ctx.fillStyle = dark;
    ctx.font = `600 9px ${bodyFont}`;
    ctx.textAlign = "center";
    ctx.fillText(`ESTD. ${year}  ·  CRAFTED DAILY`, cx, H * 0.515);

    // Primary logo centered on sleeve
    drawImageContain(ctx, imgFull, cx - 74, H * 0.526, 148, 96);

    // Hairline star divider + handle
    drawStarDivider(ctx, cx, H * 0.654, 58, primary, 0.7);
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.72;
    ctx.font = `500 10px ${bodyFont}`;
    ctx.fillText(shortTagline.slice(0, 26), cx, H * 0.68);
    ctx.font = `600 9px monospace`;
    ctx.fillText(`@${handle}  ·  8OZ`, cx, H * 0.701);
    ctx.restore();
  }

  // ==================== 2. TAKEAWAY BOX (Kraft Box + Brand Belly-Band) ====================
  else if (sceneKey === "takeaway-box") {
    // Front face bounds: x 0.315..0.685, y 0.262..0.798
    const bx = W * 0.316;
    const bw = W * 0.368;
    const cx = W * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = "multiply";

    // Top subtle header above band
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.68;
    ctx.font = `600 11px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(`ESTD. ${year}   ✦   HANDCRAFTED PACKAGING`, cx, H * 0.33);

    // Brand Belly-Band across front face (Jinling / Mola Mola style)
    const bandY = H * 0.41;
    const bandH = H * 0.24;
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.86;
    ctx.fillRect(bx, bandY, bw, bandH);

    // Subtle hairline borders on belly-band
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

    // Crisp logo on belly-band (source-over for high contrast on dark brand band)
    ctx.save();
    const bandText = getReadableTextColor(primary);
    const bandLogo = bandText === "#FFFFFF" ? imgWhite : imgBlack;
    ctx.globalAlpha = 0.94;
    drawImageContain(ctx, bandLogo, cx - 100, bandY + 34, 200, 130);
    ctx.restore();

    // Bottom kraft print details (multiply)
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

  // ==================== 3. BOUTIQUE BAG (NOVA / Sukhara Style) ====================
  else if (sceneKey === "tote-bag") {
    // Bag front panel bounds: x 0.288..0.712, y 0.270..0.735 (above bottom fold)
    const cx = W * 0.5;
    const panelX = W * 0.29;
    const panelY = H * 0.272;
    const panelW = W * 0.42;
    const panelH = H * 0.46;

    // Clipped subtle oversized brand watermark (inspired by NOVA bakery bag)
    ctx.save();
    ctx.beginPath();
    ctx.rect(panelX, panelY, panelW, panelH);
    ctx.clip();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.055;
    drawImageContain(
      ctx,
      iconFull,
      panelX + panelW * 0.45,
      panelY + panelH * 0.28,
      360,
      360
    );
    ctx.restore();

    // Main print on bag front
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
    ctx.fillText(
      `@${handle}   ·   www.${handle}.com   ·   ESTD. ${year}`,
      cx,
      H * 0.695
    );
    ctx.restore();
  }

  // ==================== 4. SERUM BOTTLE (Sukhara / Aesop Label Layout) ====================
  else if (sceneKey === "serum-bottle") {
    // Label bounds: x 0.440..0.566, y 0.530..0.770
    const cx = W * 0.501;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.88;

    // Top logo on ivory label
    drawImageContain(ctx, imgFull, cx - 44, H * 0.542, 88, 52);

    // Thin divider rule
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 48, H * 0.618);
    ctx.lineTo(cx + 48, H * 0.618);
    ctx.stroke();

    // Editorial product typography
    ctx.fillStyle = dark;
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.86;
    ctx.font = `700 10px ${headFont}`;
    ctx.fillText("SIGNATURE ESSENCE", cx, H * 0.646);

    ctx.globalAlpha = 0.65;
    ctx.font = `400 8.5px ${bodyFont}`;
    ctx.fillText("Botanical Blend · Pure Extract", cx, H * 0.669);
    ctx.fillText(shortTagline.slice(0, 22), cx, H * 0.688);

    // Bottom spec line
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

  // ==================== 5. APPAREL TEE (NOVA / Ginggaanbai Chest Print) ====================
  else if (sceneKey === "apparel-tee") {
    // Chest zone: cx 0.50, y 0.33..0.58
    const cx = W * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.86;

    // Centered chest logo
    drawImageContain(ctx, imgFull, cx - 95, H * 0.325, 190, 115);

    // NOVA-style hairline + star + typography lockup
    drawStarDivider(ctx, cx, H * 0.482, 85, primary, 0.7);

    ctx.fillStyle = dark;
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.76;
    ctx.font = `700 12px ${headFont}`;
    ctx.fillText(shortTagline.toUpperCase(), cx, H * 0.516);

    ctx.globalAlpha = 0.55;
    ctx.font = `600 9.5px monospace`;
    ctx.fillText(`ESTD. ${year}  ·  ${brandUpper} STUDIO`, cx, H * 0.542);
    ctx.restore();
  }

  // ==================== 6. STOREFRONT LIGHTBOX SIGN ====================
  else if (sceneKey === "storefront-sign") {
    // Circular lightbox face: center (0.498, 0.500), radius ~0.165*W
    const cx = W * 0.498;
    const cy = H * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.92;

    // Primary logo with generous clear space inside circle
    drawImageContain(ctx, imgFull, cx - 125, cy - 110, 250, 165);

    // Subtle divider + ESTD / tagline in lower arc
    drawStarDivider(ctx, cx, cy + 72, 72, primary, 0.65);
    ctx.fillStyle = dark;
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.72;
    ctx.font = `600 12px monospace`;
    ctx.fillText(`ESTD. ${year}  ·  ${brandUpper.slice(0, 18)}`, cx, cy + 102);
    ctx.restore();
  }

  // ==================== 7. BUSINESS CARD (Full Editorial Stationery Layout) ====================
  else if (sceneKey === "business-card") {
    // Exact top card rectangle: x 0.308..0.690, y 0.298..0.650
    const cardX = W * 0.308;
    const cardY = H * 0.298;
    const cardW = W * 0.382;
    const cardH = H * 0.352;
    const pad = 32;

    ctx.save();
    ctx.globalCompositeOperation = "multiply";

    // Top brand color accent strip (4px)
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(cardX, cardY, cardW, 6);

    // Top-left crisp Brand Logo
    ctx.globalAlpha = 0.92;
    drawImageContain(ctx, imgFull, cardX + pad, cardY + pad + 4, 115, 68);

    // Top-right ESTD & Star motif
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.55;
    ctx.font = `600 10px monospace`;
    ctx.textAlign = "right";
    ctx.fillText(`ESTD. ${year}  ✦`, cardX + cardW - pad, cardY + pad + 18);

    // Hairline divider across lower third
    const divY = cardY + cardH - 102;
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + pad, divY);
    ctx.lineTo(cardX + cardW - pad, divY);
    ctx.stroke();

    // Bottom-left: Brand Name & Tagline
    ctx.textAlign = "left";
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.9;
    ctx.font = `700 16px ${headFont}`;
    ctx.fillText(brandName.slice(0, 22), cardX + pad, divY + 30);

    ctx.globalAlpha = 0.62;
    ctx.font = `400 11px ${bodyFont}`;
    ctx.fillText(shortTagline.slice(0, 28), cardX + pad, divY + 50);

    // Subtle color palette micro-dots
    project.palette.slice(0, 4).forEach((c, i) => {
      ctx.fillStyle = c.hex;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cardX + pad + 5 + i * 14, divY + 72, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Bottom-right: Real Contact Block
    ctx.textAlign = "right";
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.72;
    ctx.font = `500 10.5px monospace`;
    ctx.fillText(`hello@${handle}.com`, cardX + cardW - pad, divY + 28);
    ctx.fillText(`www.${handle}.com`, cardX + cardW - pad, divY + 48);
    ctx.fillText(`@${handle}`, cardX + cardW - pad, divY + 68);
    ctx.restore();
  }

  // ==================== 8. LAPTOP WEBSITE HERO (Complete Editorial Website UI) ====================
  else if (sceneKey === "laptop-desk") {
    // Exact screen bounds: x 0.301..0.703, y 0.250..0.635
    const sx = W * 0.301;
    const sy = H * 0.251;
    const sw = W * 0.402;
    const sh = H * 0.384;

    ctx.save();
    // Clip cleanly inside screen area
    drawRoundedRect(ctx, sx, sy, sw, sh, 6);
    ctx.clip();

    // Website background (light editorial canvas)
    ctx.fillStyle = light;
    ctx.fillRect(sx, sy, sw, sh);

    // Top Navigation Bar (below MacBook notch)
    const navY = sy + 20;
    const navH = 32;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(sx, sy, sw, navH + 20);
    ctx.strokeStyle = "rgba(15,23,42,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, navY + navH);
    ctx.lineTo(sx + sw, navY + navH);
    ctx.stroke();

    // Nav: Mini Brand Logo left
    drawImageContain(ctx, imgFull, sx + 18, navY + 5, 52, 22);

    // Nav: Menu items center
    ctx.fillStyle = "#475569";
    ctx.font = `500 9.5px ${bodyFont}`;
    ctx.textAlign = "center";
    const navItems = ["About", "Services", "Showcase", "Contact"];
    navItems.forEach((label, idx) => {
      ctx.fillText(label, sx + sw * 0.38 + idx * 46, navY + 20);
    });

    // Nav: Primary CTA pill right
    drawRoundedRect(ctx, sx + sw - 74, navY + 7, 56, 18, 9);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.fillStyle = getReadableTextColor(primary);
    ctx.font = `600 8.5px ${bodyFont}`;
    ctx.textAlign = "center";
    ctx.fillText("Explore", sx + sw - 46, navY + 19);

    // Hero Section — Left Column (Copy + CTAs)
    const heroY = navY + navH + 22;
    const leftX = sx + 22;

    // Eyebrow pill
    ctx.fillStyle = primary;
    ctx.font = `700 8.5px monospace`;
    ctx.textAlign = "left";
    ctx.fillText(`ESTD. ${year}  ·  OFFICIAL EXPERIENCE`, leftX, heroY + 10);

    // Bold Hero Headline
    ctx.fillStyle = dark;
    ctx.font = `800 22px ${headFont}`;
    ctx.fillText(brandName.slice(0, 18), leftX, heroY + 38);

    // Tagline subheadline
    ctx.fillStyle = "#334155";
    ctx.font = `600 11.5px ${bodyFont}`;
    ctx.fillText(shortTagline.slice(0, 30), leftX, heroY + 58);

    // Short 2-line description
    const desc = (
      project.description ||
      "Modern brand identity crafted for timeless clarity and memorable customer experience."
    ).trim();
    ctx.fillStyle = "#64748B";
    ctx.font = `400 9px ${bodyFont}`;
    ctx.fillText(desc.slice(0, 44), leftX, heroY + 78);
    ctx.fillText(desc.slice(44, 88), leftX, heroY + 91);

    // Hero Primary + Secondary CTA Buttons
    drawRoundedRect(ctx, leftX, heroY + 106, 78, 24, 6);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.fillStyle = getReadableTextColor(primary);
    ctx.font = `600 9.5px ${bodyFont}`;
    ctx.textAlign = "center";
    ctx.fillText("Get Started", leftX + 39, heroY + 121);

    drawRoundedRect(ctx, leftX + 86, heroY + 106, 72, 24, 6);
    ctx.strokeStyle = "rgba(15,23,42,0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.fillText("Learn More", leftX + 122, heroY + 121);

    // Hero Section — Right Column (Editorial Brand Visual Card)
    const cardX = sx + sw * 0.56;
    const cardY = heroY - 4;
    const cardW = sw * 0.4;
    const cardH = 148;
    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, primary);
    cardGrad.addColorStop(1, dark);
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // Centered white logo inside hero showcase card
    drawImageContain(
      ctx,
      imgWhite,
      cardX + cardW * 0.2,
      cardY + 26,
      cardW * 0.6,
      72
    );

    // Mini palette swatch bar inside hero card
    const swBarW = cardW - 28;
    const swBarY = cardY + cardH - 22;
    project.palette.slice(0, 5).forEach((c, idx) => {
      const segW = swBarW / Math.min(5, project.palette.length);
      ctx.fillStyle = c.hex;
      ctx.fillRect(cardX + 14 + idx * segW, swBarY, segW, 7);
    });

    // Bottom Feature Strip (3 editorial pillars)
    const stripY = sy + sh - 48;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(sx, stripY, sw, 48);
    ctx.strokeStyle = "rgba(15,23,42,0.08)";
    ctx.beginPath();
    ctx.moveTo(sx, stripY);
    ctx.lineTo(sx + sw, stripY);
    ctx.stroke();

    const pillars = [
      { num: "01", title: "Brand Identity" },
      { num: "02", title: "Signature Craft" },
      { num: "03", title: "Experience" },
    ];
    pillars.forEach((p, idx) => {
      const px = sx + 22 + idx * (sw / 3);
      ctx.textAlign = "left";
      ctx.fillStyle = primary;
      ctx.font = `700 8px monospace`;
      ctx.fillText(p.num, px, stripY + 18);
      ctx.fillStyle = dark;
      ctx.font = `600 9.5px ${bodyFont}`;
      ctx.fillText(p.title, px, stripY + 33);
    });

    // Subtle realistic screen glass glare
    const glare = ctx.createLinearGradient(sx, sy, sx + sw * 0.6, sy + sh);
    glare.addColorStop(0, "rgba(255,255,255,0.09)");
    glare.addColorStop(0.5, "rgba(255,255,255,0)");
    ctx.fillStyle = glare;
    ctx.fillRect(sx, sy, sw, sh);

    ctx.restore();
  }

  return canvas.toDataURL("image/jpeg", 0.92);
}
