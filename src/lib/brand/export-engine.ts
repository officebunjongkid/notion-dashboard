import { jsPDF } from "jspdf";
import JSZip from "jszip";
import type { Locale } from "@/lib/settings";
import { getReadableTextColor } from "./color-engine";
import { loadImageElement, wrapRasterAsSvg } from "./logo-processor";
import { ensureGoogleFontLoaded, getFontPairingById } from "./typography";
import { renderEditorialPresentationSlides } from "./pdf-deck-renderer";
import type { BrandProject, ExportOptions } from "./types";

function slugifyBrandName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "brand-kit";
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
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text.trim()) return [];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSlideChrome(
  ctx: CanvasRenderingContext2D,
  project: BrandProject,
  slideNum: number,
  totalSlides: number,
  sectionTitle: string,
  darkBg: boolean,
  bodyFont: string
) {
  const fg = darkBg ? "rgba(255,255,255,0.55)" : "rgba(17,19,22,0.52)";
  const line = darkBg ? "rgba(255,255,255,0.12)" : "rgba(17,19,22,0.1)";

  ctx.strokeStyle = line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 82);
  ctx.lineTo(1520, 82);
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = `500 18px "${bodyFont}", "Kanit", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(
    `${project.brandName.toUpperCase()}  •  ${sectionTitle.toUpperCase()}`,
    80,
    60
  );

  ctx.textAlign = "right";
  ctx.fillText(
    `${String(slideNum).padStart(2, "0")} / ${String(totalSlides).padStart(2, "0")}`,
    1520,
    60
  );

  ctx.textAlign = "left";
  ctx.font = `400 15px "${bodyFont}", "Kanit", sans-serif`;
  ctx.fillText(
    `Prepared by ${project.studioName || "Bunjongkid"}  •  ${project.createdDate}`,
    80,
    858
  );
}

async function renderPresentationSlides(
  project: BrandProject,
  locale: Locale
): Promise<string[]> {
  const pairing = getFontPairingById(project.fontPairingId);
  await ensureGoogleFontLoaded(pairing);

  const [imgFull, imgWhite, imgBlack] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
  ]);

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? "#06B6D4";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#0E1117";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#F8FAFC";
  const neutral =
    project.palette.find((c) => c.role === "neutral")?.hex ?? "#64748B";

  const W = 1600;
  const H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const slides: string[] = [];
  const totalSlides = 6;
  const hFont = pairing.headingFont;
  const bFont = pairing.bodyFont;

  // --- SLIDE 1: COVER ---
  {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, dark);
    grad.addColorStop(1, "#141923");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(1250, 220, 40, 1250, 220, 620);
    glow.addColorStop(0, `${primary}55`);
    glow.addColorStop(0.55, `${secondary}22`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    drawSlideChrome(
      ctx,
      project,
      1,
      totalSlides,
      locale === "th" ? "Brand Presentation" : "Brand Presentation",
      true,
      bFont
    );

    drawRoundedRect(ctx, 80, 180, 340, 340, 44);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();
    drawImageContain(ctx, imgFull, 125, 225, 250, 250);

    ctx.fillStyle = primary;
    ctx.font = `600 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("BRAND IDENTITY GUIDELINES", 480, 255);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 84px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(project.brandName || "Brand Name", 480, 355);

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = `400 30px "${bFont}", "Kanit", sans-serif`;
    const taglineLines = wrapTextLines(
      ctx,
      project.tagline ||
        (locale === "th"
          ? "คู่มืออัตลักษณ์แบรนด์และชุดไฟล์พร้อมใช้งาน"
          : "Visual Identity System & Client Brand Kit"),
      980
    );
    taglineLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, 480, 420 + idx * 42);
    });

    // Color bar accent
    const barColors = [primary, secondary, accent];
    barColors.forEach((c, idx) => {
      ctx.fillStyle = c;
      drawRoundedRect(ctx, 480 + idx * 116, 540, 100, 12, 6);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(255,255,255,0.52)";
    ctx.font = `400 22px "${bFont}", "Kanit", sans-serif`;
    const descLines = wrapTextLines(ctx, project.description || "", 980);
    descLines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, 480, 610 + idx * 34);
    });

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- SLIDE 2: LOGO USAGE ---
  {
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
    drawSlideChrome(
      ctx,
      project,
      2,
      totalSlides,
      locale === "th" ? "Logo Usage & Variants" : "Logo Usage & Variants",
      false,
      bFont
    );

    ctx.fillStyle = "#111316";
    ctx.font = `700 46px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th" ? "การใช้งานโลโก้และเวอร์ชันสี" : "Logo System & Color Variants",
      80,
      165
    );

    const cards = [
      {
        title: "Full Color on Light",
        sub: "Primary digital & print usage",
        bg: "#FFFFFF",
        border: "#E2E8F0",
        fg: "#111316",
        img: imgFull,
      },
      {
        title: "White on Dark",
        sub: "Dark surfaces & photography",
        bg: dark,
        border: dark,
        fg: "#FFFFFF",
        img: imgWhite,
      },
      {
        title: "Monochrome Black",
        sub: "Single-ink print & stamping",
        bg: "#F1F5F9",
        border: "#CBD5E1",
        fg: "#111316",
        img: imgBlack,
      },
    ];

    cards.forEach((card, i) => {
      const cx = 80 + i * 490;
      const cy = 220;
      const cw = 460;
      const ch = 430;
      drawRoundedRect(ctx, cx, cy, cw, ch, 28);
      ctx.fillStyle = card.bg;
      ctx.fill();
      ctx.strokeStyle = card.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      drawImageContain(ctx, card.img, cx + 80, cy + 75, cw - 160, 230);

      ctx.fillStyle = card.fg;
      ctx.font = `600 24px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(card.title, cx + 32, cy + 365);

      ctx.fillStyle =
        card.fg === "#FFFFFF" ? "rgba(255,255,255,0.65)" : "rgba(17,19,22,0.6)";
      ctx.font = `400 18px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(card.sub, cx + 32, cy + 398);
    });

    drawRoundedRect(ctx, 80, 685, 1440, 115, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#111316";
    ctx.font = `600 22px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th"
        ? "Clearspace & Minimum Size"
        : "Clearspace & Minimum Size",
      115,
      732
    );
    ctx.fillStyle = "#475569";
    ctx.font = `400 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th"
        ? "เว้นระยะห่างรอบโลโก้อย่างน้อย 1x ของความสูงสัญลักษณ์ • ขนาดเล็กสุดแนะนำ 24px (Digital) / 12mm (Print)"
        : "Maintain at least 1x mark-height clearspace on all sides • Minimum size: 24px Digital / 12mm Print",
      115,
      770
    );

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- SLIDE 3: COLOR PALETTE ---
  {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);
    drawSlideChrome(
      ctx,
      project,
      3,
      totalSlides,
      locale === "th" ? "Color Palette" : "Color Palette",
      false,
      bFont
    );

    ctx.fillStyle = "#111316";
    ctx.font = `700 46px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th" ? "ชุดสีประจำแบรนด์ (HEX / RGB / CMYK)" : "Brand Color System (HEX / RGB / CMYK)",
      80,
      165
    );

    project.palette.slice(0, 6).forEach((color, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = 80 + col * 490;
      const cy = 220 + row * 300;
      const cw = 460;
      const ch = 270;

      drawRoundedRect(ctx, cx, cy, cw, ch, 24);
      ctx.fillStyle = "#F8FAFC";
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawRoundedRect(ctx, cx + 16, cy + 16, cw - 32, 130, 18);
      ctx.fillStyle = color.hex;
      ctx.fill();
      ctx.strokeStyle = "rgba(15,23,42,0.08)";
      ctx.stroke();

      ctx.fillStyle = getReadableTextColor(color.hex);
      ctx.font = `700 28px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(color.hex, cx + 36, cy + 122);

      ctx.fillStyle = "#111316";
      ctx.font = `600 22px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(`${color.name} (${color.role.toUpperCase()})`, cx + 24, cy + 185);

      ctx.fillStyle = "#475569";
      ctx.font = `400 18px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(`RGB: ${color.rgb.join(", ")}`, cx + 24, cy + 218);
      ctx.fillText(
        `CMYK: ${color.cmyk.map((v) => `${v}%`).join(" / ")}`,
        cx + 24,
        cy + 246
      );
    });

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- SLIDE 4: TYPOGRAPHY ---
  {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, W, H);
    drawSlideChrome(
      ctx,
      project,
      4,
      totalSlides,
      locale === "th" ? "Typography System" : "Typography System",
      true,
      bFont
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 46px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th"
        ? `คู่ฟอนต์แบรนด์: ${pairing.label}`
        : `Typography Pairing: ${pairing.label}`,
      80,
      165
    );

    // Left: Heading Specimen
    drawRoundedRect(ctx, 80, 220, 690, 560, 28);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `600 18px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("HEADING FONT", 120, 275);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 116px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText("Aa กข", 120, 415);

    ctx.font = `600 32px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(pairing.headingFont, 120, 485);

    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = `500 28px "${hFont}", "Kanit", sans-serif`;
    const thLines = wrapTextLines(ctx, pairing.sampleThai, 600);
    thLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, 120, 560 + idx * 42);
    });

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = `400 22px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789", 120, 690);
    ctx.fillText("ก ข ค ง จ ฉ ช ซ ฌ ญ ฎ ฏ ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป", 120, 730);

    // Right: Body & Type Scale
    drawRoundedRect(ctx, 810, 220, 710, 560, 28);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = `600 18px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(`BODY FONT • ${pairing.bodyFont.toUpperCase()}`, 850, 275);

    const scaleItems = [
      { tag: "H1 / 48px", font: `700 44px "${hFont}", "Kanit", sans-serif`, text: project.brandName || "Brand Headline" },
      { tag: "H2 / 30px", font: `600 28px "${hFont}", "Kanit", sans-serif`, text: pairing.category },
      { tag: "Body / 18px", font: `400 20px "${bFont}", "Kanit", sans-serif`, text: pairing.sampleLatin },
      { tag: "Caption / 14px", font: `400 16px "${bFont}", "Kanit", sans-serif`, text: "UI labels, metadata, legal & packaging footnotes" },
    ];

    scaleItems.forEach((item, idx) => {
      const sy = 345 + idx * 105;
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.font = `500 15px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(item.tag, 850, sy);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = item.font;
      ctx.fillText(item.text, 850, sy + 42);
    });

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- SLIDE 5: LOGO REVIEW ---
  {
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
    drawSlideChrome(
      ctx,
      project,
      5,
      totalSlides,
      locale === "th" ? "Logo Review & Diagnostics" : "Logo Review & Diagnostics",
      false,
      bFont
    );

    ctx.fillStyle = "#111316";
    ctx.font = `700 46px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th" ? "ผลวิเคราะห์ความพร้อมของโลโก้" : "Logo Readiness & Review",
      80,
      165
    );

    // Score card
    drawRoundedRect(ctx, 80, 220, 440, 560, 28);
    ctx.fillStyle = dark;
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `500 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("OVERALL BRAND SCORE", 125, 285);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 128px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(String(project.analysis.overallScore), 125, 430);

    ctx.fillStyle = primary;
    ctx.font = `600 32px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText("/ 100", 300, 430);

    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = `400 21px "${bFont}", "Kanit", sans-serif`;
    const sumLines = wrapTextLines(
      ctx,
      locale === "th" ? project.analysis.summaryTh : project.analysis.summaryEn,
      350
    );
    sumLines.slice(0, 6).forEach((ln, idx) => {
      ctx.fillText(ln, 125, 515 + idx * 32);
    });

    // Metric bars
    project.analysis.metrics.forEach((m, idx) => {
      const my = 220 + idx * 145;
      drawRoundedRect(ctx, 560, my, 960, 125, 22);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#111316";
      ctx.font = `600 24px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(locale === "th" ? m.labelTh : m.labelEn, 595, my + 45);

      ctx.textAlign = "right";
      ctx.fillStyle = primary;
      ctx.font = `700 28px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(`${m.score}/100`, 1485, my + 45);
      ctx.textAlign = "left";

      drawRoundedRect(ctx, 595, my + 62, 890, 12, 6);
      ctx.fillStyle = "#E2E8F0";
      ctx.fill();

      drawRoundedRect(ctx, 595, my + 62, (890 * m.score) / 100, 12, 6);
      ctx.fillStyle = primary;
      ctx.fill();

      ctx.fillStyle = "#475569";
      ctx.font = `400 18px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(locale === "th" ? m.noteTh : m.noteEn, 595, my + 104);
    });

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- SLIDE 6: APPLICATIONS & MOCKUPS ---
  {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, W, H);
    drawSlideChrome(
      ctx,
      project,
      6,
      totalSlides,
      locale === "th" ? "Brand Applications" : "Brand Applications",
      false,
      bFont
    );

    ctx.fillStyle = "#111316";
    ctx.font = `700 46px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      locale === "th" ? "ตัวอย่างการนำไปใช้งานจริง" : "Real-World Applications",
      80,
      165
    );

    // App Icon Card
    drawRoundedRect(ctx, 80, 220, 440, 270, 26);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.stroke();
    ctx.fillStyle = "#64748B";
    ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("APP ICON (iOS / ANDROID)", 112, 262);

    drawRoundedRect(ctx, 130, 290, 150, 150, 36);
    ctx.fillStyle = dark;
    ctx.fill();
    drawImageContain(ctx, imgFull, 152, 312, 106, 106);

    drawRoundedRect(ctx, 315, 290, 150, 150, 36);
    ctx.fillStyle = primary;
    ctx.fill();
    drawImageContain(ctx, imgWhite, 337, 312, 106, 106);

    // Social Cover Card
    drawRoundedRect(ctx, 550, 220, 970, 270, 26);
    ctx.fillStyle = dark;
    ctx.fill();
    const sGrad = ctx.createLinearGradient(550, 220, 1520, 490);
    sGrad.addColorStop(0, `${primary}44`);
    sGrad.addColorStop(1, "transparent");
    ctx.fillStyle = sGrad;
    drawRoundedRect(ctx, 550, 220, 970, 270, 26);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("SOCIAL COVER (1200×630)", 588, 262);

    drawImageContain(ctx, imgWhite, 590, 305, 130, 130);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 44px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(project.brandName || "Brand Name", 750, 368);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = `400 22px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(project.tagline || pairing.sampleLatin, 750, 412);

    // Business Card Front & Back
    drawRoundedRect(ctx, 80, 520, 700, 275, 26);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.stroke();
    drawImageContain(ctx, imgFull, 120, 565, 110, 110);
    ctx.fillStyle = "#111316";
    ctx.font = `700 28px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(project.brandName || "Brand Name", 120, 720);
    ctx.fillStyle = neutral;
    ctx.font = `400 18px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(`hello@${slugifyBrandName(project.brandName)}.com`, 120, 754);

    drawRoundedRect(ctx, 820, 520, 700, 275, 26);
    ctx.fillStyle = primary;
    ctx.fill();
    drawImageContain(ctx, imgWhite, 1100, 585, 140, 140);

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  return slides;
}

export async function generatePresentationPdf(
  project: BrandProject,
  locale: Locale
): Promise<Blob> {
  const slides = await renderEditorialPresentationSlides(project, locale);
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [1600, 900],
    hotfixes: ["px_scaling"],
  });

  slides.forEach((dataUrl, index) => {
    if (index > 0) {
      pdf.addPage([1600, 900], "landscape");
    }
    pdf.addImage(dataUrl, "JPEG", 0, 0, 1600, 900);
  });

  return pdf.output("blob");
}

export async function generateLogoSheetPdf(
  project: BrandProject
): Promise<Blob> {
  const pairing = getFontPairingById(project.fontPairingId);
  await ensureGoogleFontLoaded(pairing);

  const [imgFull, imgWhite, imgBlack] = await Promise.all([
    loadImageElement(project.logo.variants.full),
    loadImageElement(project.logo.variants.white),
    loadImageElement(project.logo.variants.black),
  ]);

  const W = 1754;
  const H = 1240;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#111316";
  ctx.font = `700 44px "${pairing.headingFont}", "Kanit", sans-serif`;
  ctx.fillText(`${project.brandName || "Brand"} — Print Logo & Color Spec Sheet`, 80, 105);

  ctx.fillStyle = "#64748B";
  ctx.font = `400 22px "${pairing.bodyFont}", "Kanit", sans-serif`;
  ctx.fillText(
    `Prepared by ${project.studioName || "Bunjongkid"} • ${project.createdDate} • Font: ${pairing.label}`,
    80,
    146
  );

  const boxes = [
    { label: "Full Color", bg: "#FFFFFF", border: "#CBD5E1", fg: "#111316", img: imgFull },
    { label: "White (Reversed)", bg: "#111316", border: "#111316", fg: "#FFFFFF", img: imgWhite },
    { label: "Black (Mono)", bg: "#F1F5F9", border: "#CBD5E1", fg: "#111316", img: imgBlack },
  ];

  boxes.forEach((box, idx) => {
    const bx = 80 + idx * 545;
    const by = 200;
    drawRoundedRect(ctx, bx, by, 505, 430, 24);
    ctx.fillStyle = box.bg;
    ctx.fill();
    ctx.strokeStyle = box.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawImageContain(ctx, box.img, bx + 85, by + 65, 335, 255);
    ctx.fillStyle = box.fg;
    ctx.font = `600 24px "${pairing.headingFont}", "Kanit", sans-serif`;
    ctx.fillText(box.label, bx + 32, by + 390);
  });

  ctx.fillStyle = "#111316";
  ctx.font = `700 30px "${pairing.headingFont}", "Kanit", sans-serif`;
  ctx.fillText("Color Specifications (HEX / RGB / CMYK)", 80, 710);

  project.palette.slice(0, 6).forEach((c, idx) => {
    const cx = 80 + idx * 270;
    const cy = 745;
    drawRoundedRect(ctx, cx, cy, 245, 360, 20);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.stroke();

    drawRoundedRect(ctx, cx + 14, cy + 14, 217, 150, 14);
    ctx.fillStyle = c.hex;
    ctx.fill();

    ctx.fillStyle = "#111316";
    ctx.font = `700 22px "${pairing.headingFont}", "Kanit", sans-serif`;
    ctx.fillText(c.hex, cx + 18, cy + 205);

    ctx.fillStyle = "#475569";
    ctx.font = `600 17px "${pairing.bodyFont}", "Kanit", sans-serif`;
    ctx.fillText(c.name, cx + 18, cy + 236);
    ctx.font = `400 16px "${pairing.bodyFont}", "Kanit", sans-serif`;
    ctx.fillText(`RGB ${c.rgb.join(", ")}`, cx + 18, cy + 272);
    ctx.fillText(`C${c.cmyk[0]} M${c.cmyk[1]} Y${c.cmyk[2]} K${c.cmyk[3]}`, cx + 18, cy + 300);
  });

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [W, H],
    hotfixes: ["px_scaling"],
  });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, W, H);
  return pdf.output("blob");
}

async function renderRasterBlob(
  dataUrl: string,
  width: number,
  height: number,
  format: "image/png" | "image/jpeg",
  bgHex?: string,
  paddingRatio = 0.08
): Promise<Blob> {
  const img = await loadImageElement(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  if (bgHex) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  const padX = width * paddingRatio;
  const padY = height * paddingRatio;
  drawImageContain(ctx, img, padX, padY, width - padX * 2, height - padY * 2);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode image"));
      },
      format,
      0.94
    );
  });
}

async function renderSocialCoverBlob(
  project: BrandProject,
  width: number,
  height: number
): Promise<Blob> {
  const pairing = getFontPairingById(project.fontPairingId);
  await ensureGoogleFontLoaded(pairing);
  const imgWhite = await loadImageElement(project.logo.variants.white);

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#0E1117";

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(
    width * 0.8,
    height * 0.25,
    20,
    width * 0.8,
    height * 0.25,
    width * 0.6
  );
  grad.addColorStop(0, `${primary}55`);
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const logoSize = Math.round(height * 0.36);
  drawImageContain(
    ctx,
    imgWhite,
    Math.round(width * 0.08),
    Math.round((height - logoSize) / 2),
    logoSize,
    logoSize
  );

  const textX = Math.round(width * 0.08 + logoSize + 44);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${Math.round(height * 0.11)}px "${pairing.headingFont}", "Kanit", sans-serif`;
  ctx.fillText(project.brandName || "Brand Name", textX, Math.round(height * 0.48));

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `400 ${Math.round(height * 0.045)}px "${pairing.bodyFont}", "Kanit", sans-serif`;
  ctx.fillText(
    project.tagline || pairing.sampleLatin,
    textX,
    Math.round(height * 0.58)
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Social cover failed"))),
      "image/png"
    );
  });
}

/**
 * Wraps a 32x32 PNG payload into a valid single-image Windows .ico file.
 */
export function buildIcoFromPng(pngBytes: Uint8Array, size = 32): Uint8Array {
  const headerSize = 6;
  const dirEntrySize = 16;
  const offset = headerSize + dirEntrySize;
  const out = new Uint8Array(offset + pngBytes.length);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // ICO type
  view.setUint16(4, 1, true); // Image count

  out[6] = size >= 256 ? 0 : size;
  out[7] = size >= 256 ? 0 : size;
  out[8] = 0; // Color palette
  out[9] = 0; // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, offset, true);

  out.set(pngBytes, offset);
  return out;
}

export async function generateBrandKitZip(
  project: BrandProject,
  options: ExportOptions,
  locale: Locale,
  onProgress?: (percent: number, label: string) => void
): Promise<Blob> {
  const zip = new JSZip();
  const slug = slugifyBrandName(project.brandName);
  const darkHex = project.palette.find((c) => c.role === "dark")?.hex ?? "#111316";
  const primaryHex = project.palette[0]?.hex ?? "#4B8BF5";

  onProgress?.(10, "Preparing SVG assets...");

  if (options.includeSvg) {
    const svgFolder = zip.folder("01-SVG");
    const svgFull =
      project.logo.variants.svgFull ??
      wrapRasterAsSvg(project.logo.variants.full, project.logo.width, project.logo.height);
    const svgWhite =
      project.logo.variants.svgWhite ??
      wrapRasterAsSvg(project.logo.variants.white, project.logo.width, project.logo.height);
    const svgBlack =
      project.logo.variants.svgBlack ??
      wrapRasterAsSvg(project.logo.variants.black, project.logo.width, project.logo.height);

    svgFolder?.file(`${slug}-logo-full.svg`, svgFull);
    svgFolder?.file(`${slug}-logo-white.svg`, svgWhite);
    svgFolder?.file(`${slug}-logo-black.svg`, svgBlack);

    const extraLockups: Array<{
      folder: string;
      asset: typeof project.logo | undefined;
    }> = [
      { folder: "secondary", asset: project.secondaryLogo },
      { folder: "icon", asset: project.iconLogo },
    ];
    for (const lk of extraLockups) {
      if (!lk.asset) continue;
      const sub = svgFolder?.folder(lk.folder);
      const v = lk.asset.variants;
      sub?.file(
        `${slug}-${lk.folder}-full.svg`,
        v.svgFull ?? wrapRasterAsSvg(v.full, lk.asset.width, lk.asset.height)
      );
      sub?.file(
        `${slug}-${lk.folder}-white.svg`,
        v.svgWhite ?? wrapRasterAsSvg(v.white, lk.asset.width, lk.asset.height)
      );
      sub?.file(
        `${slug}-${lk.folder}-black.svg`,
        v.svgBlack ?? wrapRasterAsSvg(v.black, lk.asset.width, lk.asset.height)
      );
    }
  }

  if (options.includePng) {
    onProgress?.(25, "Rendering PNG (512 / 1024 / 2048px)...");
    const pngFolder = zip.folder("02-PNG");
    const sizes = [512, 1024, 2048];
    const variants: Array<{ key: "full" | "white" | "black"; src: string }> = [
      { key: "full", src: project.logo.variants.full },
      { key: "white", src: project.logo.variants.white },
      { key: "black", src: project.logo.variants.black },
    ];
    for (const v of variants) {
      const sub = pngFolder?.folder(v.key);
      for (const s of sizes) {
        const blob = await renderRasterBlob(v.src, s, s, "image/png");
        sub?.file(`${slug}-${v.key}-${s}px.png`, blob);
      }
    }

    const extraPngLockups: Array<{
      folder: string;
      asset: typeof project.logo | undefined;
      sizes: number[];
    }> = [
      { folder: "secondary", asset: project.secondaryLogo, sizes: [1024] },
      { folder: "icon", asset: project.iconLogo, sizes: [512, 1024] },
    ];
    for (const lk of extraPngLockups) {
      if (!lk.asset) continue;
      const sub = pngFolder?.folder(lk.folder);
      const variantList: Array<{ key: "full" | "white" | "black"; src: string }> = [
        { key: "full", src: lk.asset.variants.full },
        { key: "white", src: lk.asset.variants.white },
        { key: "black", src: lk.asset.variants.black },
      ];
      for (const v of variantList) {
        for (const s of lk.sizes) {
          sub?.file(
            `${slug}-${lk.folder}-${v.key}-${s}px.png`,
            await renderRasterBlob(v.src, s, s, "image/png")
          );
        }
      }
    }
  }

  if (options.includeJpg) {
    onProgress?.(45, "Rendering JPG variants...");
    const jpgFolder = zip.folder("03-JPG");
    for (const s of [1024, 2048]) {
      jpgFolder?.file(
        `${slug}-full-on-white-${s}px.jpg`,
        await renderRasterBlob(project.logo.variants.full, s, s, "image/jpeg", "#FFFFFF")
      );
      jpgFolder?.file(
        `${slug}-white-on-dark-${s}px.jpg`,
        await renderRasterBlob(project.logo.variants.white, s, s, "image/jpeg", darkHex)
      );
      jpgFolder?.file(
        `${slug}-black-on-white-${s}px.jpg`,
        await renderRasterBlob(project.logo.variants.black, s, s, "image/jpeg", "#FFFFFF")
      );
    }
  }

  if (options.includePdfDeck || options.includePdfSheet) {
    onProgress?.(65, "Generating PDF Presentation & Print Sheet...");
    const pdfFolder = zip.folder("04-PDF");
    if (options.includePdfDeck) {
      const deckBlob = await generatePresentationPdf(project, locale);
      pdfFolder?.file(`${slug}-brand-presentation.pdf`, deckBlob);
    }
    if (options.includePdfSheet) {
      const sheetBlob = await generateLogoSheetPdf(project);
      pdfFolder?.file(`${slug}-logo-print-sheet.pdf`, sheetBlob);
    }
  }

  if (options.includeFaviconSocial) {
    onProgress?.(82, "Rendering Favicons & Social sizes...");
    const socialFolder = zip.folder("05-Favicon-Social");
    const faviconLogo = project.iconLogo ?? project.logo;
    for (const fSize of [16, 32, 48]) {
      const fBlob = await renderRasterBlob(
        faviconLogo.variants.full,
        fSize,
        fSize,
        "image/png",
        undefined,
        0.04
      );
      socialFolder?.file(`favicon-${fSize}.png`, fBlob);
      if (fSize === 32) {
        const buf = new Uint8Array(await fBlob.arrayBuffer());
        socialFolder?.file("favicon.ico", buildIcoFromPng(buf, 32));
      }
    }
    socialFolder?.file(
      "apple-touch-icon-180.png",
      await renderRasterBlob(
        faviconLogo.variants.white,
        180,
        180,
        "image/png",
        primaryHex,
        0.16
      )
    );
    socialFolder?.file(
      "social-avatar-1080x1080.png",
      await renderRasterBlob(
        faviconLogo.variants.full,
        1080,
        1080,
        "image/png",
        "#FFFFFF",
        0.16
      )
    );
    socialFolder?.file(
      "social-cover-1200x630.png",
      await renderSocialCoverBlob(project, 1200, 630)
    );
    socialFolder?.file(
      "social-banner-1500x500.png",
      await renderSocialCoverBlob(project, 1500, 500)
    );
  }

  if (options.includeSpecsJson) {
    const pairing = getFontPairingById(project.fontPairingId);
    const specs = {
      brandName: project.brandName,
      tagline: project.tagline,
      description: project.description,
      studioName: project.studioName,
      createdDate: project.createdDate,
      palette: project.palette,
      typography: {
        id: pairing.id,
        label: pairing.label,
        headingFont: pairing.headingFont,
        bodyFont: pairing.bodyFont,
        googleFontsUrl: pairing.googleFontsUrl,
      },
      analysis: project.analysis,
    };
    zip.file("brand-specs.json", JSON.stringify(specs, null, 2));
  }

  onProgress?.(94, "Compressing ZIP package...");
  const blob = await zip.generateAsync({ type: "blob" });
  onProgress?.(100, "Done");
  return blob;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
