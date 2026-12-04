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

type SceneType =
  | "cup"
  | "bag"
  | "box"
  | "apparel"
  | "signage"
  | "card"
  | "plinth";

function detectScene(prompt: string): SceneType {
  const p = prompt.toLowerCase();
  if (/(แก้ว|กาแฟ|cup|mug|coffee|bottle|ขวด|tumbler)/.test(p)) return "cup";
  if (/(ถุง|กระเป๋า|bag|tote|pouch)/.test(p)) return "bag";
  if (/(กล่อง|บรรจุภัณฑ์|box|pack|bakery|เบเกอรี่)/.test(p)) return "box";
  if (/(เสื้อ|ผ้ากันเปื้อน|shirt|tee|hoodie|apron|cap|หมวก)/.test(p))
    return "apparel";
  if (/(ป้าย|หน้าร้าน|sign|lightbox|billboard|wall)/.test(p))
    return "signage";
  if (/(นามบัตร|สมุด|เมนู|card|notebook|menu|stationery)/.test(p))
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
