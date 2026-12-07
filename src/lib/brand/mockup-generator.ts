import { getReadableTextColor } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import type { BrandProject } from "./types";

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

type SceneType =
  | "cup"
  | "bottle"
  | "bag"
  | "box"
  | "menu"
  | "apparel"
  | "signage"
  | "card"
  | "lanyard"
  | "laptop"
  | "stickers"
  | "plinth";

function detectScene(prompt: string): SceneType {
  const p = prompt.toLowerCase();
  if (/(ขวด|เซรั่ม|เทียน|น้ำมันหอม|bottle|dropper|serum|candle|jar|aroma|skincare)/.test(p))
    return "bottle";
  if (/(แล็ปท็อป|เว็บ|สไลด์|มือถือ|laptop|website|saas|screen|smartphone|mobile|app icon)/.test(p))
    return "laptop";
  if (/(เมนู|qr|อะคริลิก|standee|menu|acrylic)/.test(p)) return "menu";
  if (/(สายคล้อง|บัตรพนักงาน|lanyard|badge|name tag|hangtag|แท็ก)/.test(p))
    return "lanyard";
  if (/(สติกเกอร์|sticker|seal|ไดคัท)/.test(p)) return "stickers";
  if (/(แก้ว|กาแฟ|cup|mug|coffee|tumbler|coaster)/.test(p)) return "cup";
  if (/(ถุง|กระเป๋า|bag|tote|pouch)/.test(p)) return "bag";
  if (/(กล่อง|บรรจุภัณฑ์|กิ๊ฟเซ็ต|box|pack|bakery|เบเกอรี่|mailer|gift|takeaway)/.test(p))
    return "box";
  if (/(เสื้อ|ผ้ากันเปื้อน|โปโล|หมวก|ยูนิฟอร์ม|ผ้าขนหนู|shirt|tee|hoodie|apron|cap|polo|uniform|linen|bathrobe|towel)/.test(p))
    return "apparel";
  if (/(ป้าย|หน้าร้าน|ธง|ออฟฟิศ|sign|lightbox|billboard|wall|wayfinding|j-flag|plaque|storefront)/.test(p))
    return "signage";
  if (/(นามบัตร|สมุด|แฟ้ม|การ์ด|card|notebook|stationery|binder|letterhead)/.test(p))
    return "card";
  return "plinth";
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

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#F5F3EF";

  const [imgFull, imgWhite, imgBlack] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
  ]);

  const pickLogo = (bg: string) =>
    getReadableTextColor(bg) === "#FFFFFF" ? imgWhite : imgBlack;

  const pLower = prompt.toLowerCase();
  const isDarkMood = /(มืด|ดำ|night|dark|black|luxury)/.test(pLower);
  const isWarmWood = /(ไม้|คาเฟ่|อุ่น|wood|warm|cafe)/.test(pLower);

  // Studio Backdrop
  const bgTop = isDarkMood ? "#16181D" : isWarmWood ? "#EAE2D6" : "#F3F4F8";
  const bgBottom = isDarkMood ? "#0D0E12" : isWarmWood ? "#DDD1C0" : "#E5E8F0";
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle studio spotlight
  const spot = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, 420);
  spot.addColorStop(0, isDarkMood ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.65)");
  spot.addColorStop(1, "transparent");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // Table surface line
  ctx.fillStyle = isDarkMood ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.05)";
  ctx.fillRect(0, 470, W, H - 470);

  // Contact shadow
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.filter = "blur(18px)";
  ctx.beginPath();
  ctx.ellipse(W / 2, 485, 175, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const scene = detectScene(prompt);

  if (scene === "cup") {
    // Lid
    drawRoundedRect(ctx, W / 2 - 108, 155, 216, 30, 10);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    // Cup body (tapered)
    ctx.beginPath();
    ctx.moveTo(W / 2 - 98, 185);
    ctx.lineTo(W / 2 + 98, 185);
    ctx.lineTo(W / 2 + 74, 472);
    ctx.lineTo(W / 2 - 74, 472);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    // Sleeve
    ctx.fillStyle = light;
    ctx.fillRect(W / 2 - 86, 260, 172, 110);
    drawImageContain(ctx, imgFull, W / 2 - 42, 274, 84, 84);
  } else if (scene === "bottle") {
    // Amber / Frosted Dropper Bottle + Aroma Candle (Sukhara / Beauty style)
    // Dropper cap
    drawRoundedRect(ctx, W / 2 - 110, 148, 36, 52, 8);
    ctx.fillStyle = dark;
    ctx.fill();
    drawRoundedRect(ctx, W / 2 - 118, 195, 52, 22, 6);
    ctx.fillStyle = "#2A2D34";
    ctx.fill();
    // Bottle body
    drawRoundedRect(ctx, W / 2 - 150, 218, 116, 250, 22);
    ctx.fillStyle = primary;
    ctx.fill();
    // Ivory label on bottle
    drawRoundedRect(ctx, W / 2 - 142, 272, 100, 145, 6);
    ctx.fillStyle = light;
    ctx.fill();
    drawImageContain(ctx, imgFull, W / 2 - 124, 294, 64, 64);
    ctx.fillStyle = "#334155";
    ctx.font = `600 11px "Kanit", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("30 ML · ESSENCE", W / 2 - 92, 392);

    // Companion aroma candle jar
    drawRoundedRect(ctx, W / 2 + 12, 310, 152, 158, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();
    drawRoundedRect(ctx, W / 2 + 26, 338, 124, 96, 8);
    ctx.fillStyle = light;
    ctx.fill();
    drawImageContain(ctx, imgFull, W / 2 + 54, 352, 68, 68);
  } else if (scene === "laptop") {
    // Architectural Laptop Presentation (Ginggaanbai / Digital style)
    drawRoundedRect(ctx, W / 2 - 210, 155, 420, 265, 16);
    ctx.fillStyle = "#111316";
    ctx.fill();
    drawRoundedRect(ctx, W / 2 - 196, 170, 392, 236, 8);
    ctx.fillStyle = isDarkMood ? dark : primary;
    ctx.fill();
    drawImageContain(
      ctx,
      pickLogo(isDarkMood ? dark : primary),
      W / 2 - 68,
      218,
      136,
      100
    );
    ctx.fillStyle = getReadableTextColor(isDarkMood ? dark : primary);
    ctx.font = `700 18px "Kanit", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(project.brandName.toUpperCase(), W / 2, 354);
    // Silver base
    drawRoundedRect(ctx, W / 2 - 255, 422, 510, 22, 8);
    ctx.fillStyle = "#CBD5E1";
    ctx.fill();
    drawRoundedRect(ctx, W / 2 - 42, 422, 84, 8, 4);
    ctx.fillStyle = "#94A3B8";
    ctx.fill();
  } else if (scene === "menu") {
    // Print Menu Book + Acrylic QR Standee (Jinling / F&B style)
    drawRoundedRect(ctx, W / 2 - 190, 165, 200, 300, 10);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 174, 181, 168, 268);
    drawImageContain(ctx, pickLogo(primary), W / 2 - 140, 235, 100, 100);
    ctx.fillStyle = getReadableTextColor(primary);
    ctx.font = `600 14px "Kanit", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("MENU", W / 2 - 90, 378);

    // Frosted Acrylic QR Standee
    drawRoundedRect(ctx, W / 2 + 46, 220, 146, 224, 14);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.14)";
    ctx.stroke();
    drawImageContain(ctx, imgFull, W / 2 + 86, 240, 66, 52);
    // QR placeholder block
    ctx.fillStyle = dark;
    ctx.fillRect(W / 2 + 78, 308, 82, 82);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(W / 2 + 88, 318, 24, 24);
    ctx.fillRect(W / 2 + 126, 318, 24, 24);
    ctx.fillRect(W / 2 + 88, 356, 24, 24);
    ctx.fillRect(W / 2 + 118, 348, 16, 16);
    // Acrylic base
    drawRoundedRect(ctx, W / 2 + 34, 444, 170, 22, 6);
    ctx.fillStyle = dark;
    ctx.fill();
  } else if (scene === "lanyard") {
    // Staff Name Tag & Lanyard (Ginggaanbai style)
    ctx.strokeStyle = dark;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 48, 0);
    ctx.lineTo(W / 2, 185);
    ctx.lineTo(W / 2 + 48, 0);
    ctx.stroke();
    // Clip
    drawRoundedRect(ctx, W / 2 - 18, 175, 36, 30, 6);
    ctx.fillStyle = "#64748B";
    ctx.fill();
    // Badge card
    drawRoundedRect(ctx, W / 2 - 98, 200, 196, 275, 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();
    drawRoundedRect(ctx, W / 2 - 98, 200, 196, 62, 16);
    ctx.fillStyle = primary;
    ctx.fill();
    drawImageContain(ctx, imgFull, W / 2 - 52, 286, 104, 88);
    ctx.fillStyle = "#141619";
    ctx.font = `700 16px "Kanit", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(project.brandName, W / 2, 412);
    ctx.fillStyle = "#64748B";
    ctx.font = `500 12px "Kanit", sans-serif`;
    ctx.fillText("STUDIO TEAM", W / 2, 434);
  } else if (scene === "stickers") {
    // 4-Colorway Die-cut Stickers
    const tones = [primary, secondary, dark, light];
    const coords = [
      [W / 2 - 140, 260],
      [W / 2 + 100, 240],
      [W / 2 - 95, 400],
      [W / 2 + 125, 395],
    ];
    tones.forEach((tone, idx) => {
      const [cx, cy] = coords[idx];
      ctx.beginPath();
      ctx.arc(cx, cy, 76, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.fillStyle = tone;
      ctx.fill();
      drawImageContain(ctx, pickLogo(tone), cx - 38, cy - 38, 76, 76);
    });
  } else if (scene === "bag") {
    // Handles
    ctx.strokeStyle = dark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(W / 2, 195, 58, Math.PI, 0);
    ctx.stroke();
    // Bag body
    drawRoundedRect(ctx, W / 2 - 125, 195, 250, 280, 16);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();
    drawImageContain(ctx, imgFull, W / 2 - 65, 270, 130, 130);
  } else if (scene === "box") {
    // Box front
    drawRoundedRect(ctx, W / 2 - 165, 210, 330, 255, 14);
    ctx.fillStyle = primary;
    ctx.fill();
    // Box lid accent
    drawRoundedRect(ctx, W / 2 - 172, 195, 344, 48, 10);
    ctx.fillStyle = dark;
    ctx.fill();
    drawImageContain(ctx, pickLogo(primary), W / 2 - 65, 285, 130, 130);
  } else if (scene === "apparel") {
    // T-Shirt silhouette
    ctx.beginPath();
    ctx.moveTo(W / 2 - 70, 155);
    ctx.lineTo(W / 2 + 70, 155);
    ctx.lineTo(W / 2 + 190, 225);
    ctx.lineTo(W / 2 + 155, 295);
    ctx.lineTo(W / 2 + 110, 275);
    ctx.lineTo(W / 2 + 110, 475);
    ctx.lineTo(W / 2 - 110, 475);
    ctx.lineTo(W / 2 - 110, 275);
    ctx.lineTo(W / 2 - 155, 295);
    ctx.lineTo(W / 2 - 190, 225);
    ctx.closePath();
    ctx.fillStyle = isDarkMood ? dark : "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.1)";
    ctx.stroke();
    drawImageContain(
      ctx,
      isDarkMood ? imgWhite : imgFull,
      W / 2 - 58,
      230,
      116,
      116
    );
  } else if (scene === "signage") {
    // Wall bracket + circular lightbox
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(W / 2 - 160, 295, 60, 24);
    ctx.beginPath();
    ctx.arc(W / 2 + 10, 307, 132, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = dark;
    ctx.stroke();
    drawImageContain(ctx, imgFull, W / 2 - 65, 232, 150, 150);
  } else if (scene === "card") {
    // Tilted back card + front card
    ctx.save();
    ctx.translate(W / 2 - 30, 320);
    ctx.rotate(-0.08);
    drawRoundedRect(ctx, -165, -95, 330, 190, 14);
    ctx.fillStyle = primary;
    ctx.fill();
    drawImageContain(ctx, pickLogo(primary), -45, -45, 90, 90);
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2 + 40, 360);
    ctx.rotate(0.04);
    drawRoundedRect(ctx, -165, -95, 330, 190, 14);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.12)";
    ctx.stroke();
    drawImageContain(ctx, imgFull, -135, -65, 70, 70);
    ctx.fillStyle = "#141619";
    ctx.font = `700 20px "Kanit", sans-serif`;
    ctx.fillText(project.brandName, -135, 55);
    ctx.restore();
  } else {
    // Editorial Product Plinth
    drawRoundedRect(ctx, W / 2 - 145, 190, 290, 280, 26);
    const pGrad = ctx.createLinearGradient(W / 2 - 145, 190, W / 2 + 145, 470);
    pGrad.addColorStop(0, primary);
    pGrad.addColorStop(1, secondary);
    ctx.fillStyle = pGrad;
    ctx.fill();
    drawImageContain(ctx, imgWhite, W / 2 - 75, 260, 150, 150);
  }

  // Subtle bottom caption
  ctx.fillStyle = isDarkMood ? "rgba(255,255,255,0.65)" : "rgba(15,23,42,0.6)";
  ctx.font = `500 16px "Kanit", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(
    `${project.brandName} · ${prompt.slice(0, 60)}`,
    W / 2,
    565
  );

  return canvas.toDataURL("image/jpeg", 0.88);
}
