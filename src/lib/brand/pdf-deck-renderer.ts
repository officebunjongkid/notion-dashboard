import type { Locale } from "@/lib/settings";
import { getReadableTextColor } from "./color-engine";
import {
  DECK_CHAPTERS,
  DECK_SLIDES,
  getEffectiveColorRatios,
} from "./deck-slides";
import { loadImageElement } from "./logo-processor";
import { ensureGoogleFontLoaded, getFontPairingById } from "./typography";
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

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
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

function mixHex(hex1: string, hex2: string, weight: number): string {
  const c1 = hex1.replace("#", "");
  const c2 = hex2.replace("#", "");
  if (c1.length !== 6 || c2.length !== 6) return hex1;
  const r = Math.round(
    parseInt(c1.slice(0, 2), 16) * (1 - weight) +
      parseInt(c2.slice(0, 2), 16) * weight
  );
  const g = Math.round(
    parseInt(c1.slice(2, 4), 16) * (1 - weight) +
      parseInt(c2.slice(2, 4), 16) * weight
  );
  const b = Math.round(
    parseInt(c1.slice(4, 6), 16) * (1 - weight) +
      parseInt(c2.slice(4, 6), 16) * weight
  );
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function drawEditorialChrome(
  ctx: CanvasRenderingContext2D,
  project: BrandProject,
  chapterLabel: string,
  slideNum: number,
  title: string,
  desc: string,
  footnote: string | undefined,
  bodyFont: string,
  headingFont: string
) {
  const W = 1600;
  const H = 900;
  const railW = 390;
  const topY = 72;
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const top5 = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);

  // Editorial warm paper background
  ctx.fillStyle = "#FAF9F6";
  ctx.fillRect(0, 0, W, H);

  // Top hairline & vertical rail divider
  ctx.strokeStyle = "rgba(20,22,25,0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, topY);
  ctx.lineTo(W, topY);
  ctx.moveTo(railW, topY);
  ctx.lineTo(railW, H);
  ctx.stroke();

  // Header text
  ctx.fillStyle = "rgba(20,22,25,0.58)";
  ctx.font = `600 16px "${bodyFont}", "Kanit", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(
    `${(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES`,
    48,
    45
  );
  ctx.fillText(chapterLabel, railW + 40, 45);
  ctx.textAlign = "right";
  ctx.fillText(`${String(slideNum).padStart(2, "0")} /`, W - 48, 45);
  ctx.textAlign = "left";

  // Left Rail: Title + Accent + Desc
  ctx.fillStyle = "#141619";
  ctx.font = `700 26px "${headingFont}", "Kanit", sans-serif`;
  const titleLines = wrapTextLines(ctx, title, railW - 96);
  titleLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, 48, 128 + idx * 34);
  });

  const accentY = 128 + Math.min(2, titleLines.length) * 34 + 6;
  ctx.fillStyle = primary;
  drawRoundedRect(ctx, 48, accentY, 44, 4, 2);
  ctx.fill();
  ctx.globalAlpha = 0.4;
  drawRoundedRect(ctx, 100, accentY, 14, 4, 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#475569";
  ctx.font = `400 18px "${bodyFont}", "Kanit", sans-serif`;
  const descLines = wrapTextLines(ctx, desc, railW - 96);
  descLines.slice(0, 8).forEach((ln, idx) => {
    ctx.fillText(ln, 48, accentY + 42 + idx * 28);
  });

  // Left Rail Bottom: Footnote + Mini Color-Ratio Bar
  if (footnote) {
    ctx.fillStyle = "#64748B";
    ctx.font = `400 14px "${bodyFont}", "Kanit", sans-serif`;
    const fnLines = wrapTextLines(ctx, footnote, railW - 96);
    fnLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, 48, H - 118 + idx * 20);
    });
  }

  let rx = 48;
  const barW = railW - 96;
  top5.forEach((c, idx) => {
    const segW = (barW * (ratios[idx] ?? 20)) / 100;
    ctx.fillStyle = c.hex;
    ctx.fillRect(rx, H - 70, segW, 12);
    rx += segW;
  });

  ctx.fillStyle = "#64748B";
  ctx.font = `500 12px "${bodyFont}", "Kanit", sans-serif`;
  ctx.fillText(top5.map((c) => c.hex).join("  "), 48, H - 38);
}

export async function renderEditorialPresentationSlides(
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

  const [iconFull, iconWhite, iconBlack] = project.iconLogo
    ? await Promise.all([
        loadImageElement(project.iconLogo.variants.full),
        loadImageElement(project.iconLogo.variants.white),
        loadImageElement(project.iconLogo.variants.black),
      ])
    : [imgFull, imgWhite, imgBlack];
  const pickIconMono = (hex: string) =>
    getReadableTextColor(hex) === "#FFFFFF" ? iconWhite : iconBlack;

  const customPackagingSrc =
    project.customMockupPhotos?.packaging ??
    project.generatedMockups?.[0]?.imageDataUrl;
  const customPackagingImg = customPackagingSrc
    ? await loadImageElement(customPackagingSrc).catch(() => null)
    : null;
  const customSignageImg = project.customMockupPhotos?.signage
    ? await loadImageElement(project.customMockupPhotos.signage).catch(() => null)
    : null;
  const brandElementImg = project.brandElementDataUrl
    ? await loadImageElement(project.brandElementDataUrl).catch(() => null)
    : null;

  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const accent = project.palette[2]?.hex ?? "#06B6D4";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";
  const top5 = project.palette.slice(0, 5);
  const ratios = getEffectiveColorRatios(project);
  const minPx = project.minSizeDigitalPx ?? 100;
  const minMm = project.minSizePrintMm ?? 35;
  const clearSpace = project.clearSpaceUnit ?? "1X";
  const patternAlpha = Math.max(0.2, Math.min(1, (project.patternOpacity ?? 85) / 100));
  const hiddenSet = new Set(project.hiddenSlideIds ?? []);
  const shouldInclude = (slideIndex: number) => {
    const id = DECK_SLIDES[slideIndex]?.id;
    return slideIndex === 0 || !id || !hiddenSet.has(id);
  };

  const pickLogo = (hex: string) =>
    getReadableTextColor(hex) === "#FFFFFF" ? imgWhite : imgFull;
  const pickMono = (hex: string) =>
    getReadableTextColor(hex) === "#FFFFFF" ? imgWhite : imgBlack;

  const W = 1600;
  const H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const hFont = pairing.headingFont;
  const bFont = pairing.bodyFont;
  const slides: string[] = [];

  const stageX = 440;
  const stageW = 1100;

  // --- 01: COVER ---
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

    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(80, 78);
    ctx.lineTo(1520, 78);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.font = `500 17px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(
      `${(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES`,
      80,
      54
    );
    ctx.textAlign = "right";
    ctx.fillText(`01 / ${DECK_SLIDES.length}`, 1520, 54);
    ctx.textAlign = "left";

    drawRoundedRect(ctx, 80, 190, 340, 340, 36);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.stroke();
    drawImageContain(ctx, imgFull, 125, 235, 250, 250);

    ctx.fillStyle = primary;
    ctx.font = `600 18px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("BRAND IDENTITY GUIDELINES", 480, 260);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 84px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(project.brandName || "Brand Name", 480, 360);

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = `400 28px "${bFont}", "Kanit", sans-serif`;
    wrapTextLines(
      ctx,
      project.tagline || "Visual Identity System & Brand Guidelines",
      980
    )
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, 480, 425 + i * 40));

    top5.forEach((c, i) => {
      ctx.fillStyle = c.hex;
      drawRoundedRect(ctx, 480 + i * 96, 545, 82, 10, 5);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = `400 16px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(
      `Prepared by ${project.studioName || "Bunjongkid"}  •  ${project.createdDate}`,
      80,
      852
    );
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 02: CONTENTS ---
  {
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(20,22,25,0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(80, 78);
    ctx.lineTo(1520, 78);
    ctx.moveTo(460, 140);
    ctx.lineTo(460, 780);
    ctx.stroke();

    ctx.fillStyle = "rgba(20,22,25,0.55)";
    ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(`${(project.brandName || "BRAND").toUpperCase()} / BRAND GUIDELINES`, 80, 52);
    ctx.textAlign = "right";
    ctx.fillText("02 /", 1520, 52);
    ctx.textAlign = "left";

    ctx.fillStyle = "#141619";
    ctx.font = `700 48px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(locale === "th" ? "สารบัญ" : "Contents", 80, 240);
    ctx.fillStyle = "#64748B";
    ctx.font = `400 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("Table of Contents", 80, 282);

    const chapters = DECK_CHAPTERS.filter((c) => c.id !== "00");
    chapters.forEach((ch, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 520 + col * 510;
      const by = 220 + row * 175;
      drawRoundedRect(ctx, bx, by, 470, 140, 18);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.1)";
      ctx.stroke();

      ctx.fillStyle = primary;
      ctx.font = `700 18px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(`${ch.id} /`, bx + 32, by + 52);

      ctx.fillStyle = "#141619";
      ctx.font = `600 28px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(locale === "th" ? ch.labelTh : ch.labelEn, bx + 32, by + 98);
    });

    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // Helper to apply editorial chrome for slides 3..16
  const startEditorial = (
    slideIndex: number,
    overrideTitle?: string,
    overrideFootnote?: string
  ) => {
    const meta = DECK_SLIDES[slideIndex];
    drawEditorialChrome(
      ctx,
      project,
      meta.chapterLabel,
      slides.length + 1,
      overrideTitle || meta.titleEn,
      locale === "th" ? meta.descTh : meta.descEn,
      overrideFootnote || (locale === "th" ? meta.footnoteTh : meta.footnoteEn),
      bFont,
      hFont
    );
  };

  // --- 03: LOGO CLEAR SPACE ---
  if (shouldInclude(2)) {
    startEditorial(2);
    const boxX = stageX + 200;
    const boxY = 200;
    const boxW = 700;
    const boxH = 500;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    const innerX = boxX + 110;
    const innerY = boxY + 110;
    const innerW = boxW - 220;
    const innerH = boxH - 220;
    ctx.fillStyle = `${primary}10`;
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.strokeStyle = primary;
    ctx.strokeRect(innerX, innerY, innerW, innerH);
    ctx.restore();

    drawImageContain(ctx, imgFull, innerX + 40, innerY + 30, innerW - 80, innerH - 60);

    ctx.fillStyle = "#475569";
    ctx.font = `600 18px "${bFont}", "Kanit", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(clearSpace, boxX + boxW / 2, boxY + 58);
    ctx.fillText(clearSpace, boxX + boxW / 2, boxY + boxH - 42);
    ctx.fillText(clearSpace, boxX + 55, boxY + boxH / 2);
    ctx.fillText(clearSpace, boxX + boxW - 55, boxY + boxH / 2);
    ctx.fillStyle = primary;
    ctx.textAlign = "right";
    ctx.fillText("5X × 3X", innerX + innerW, innerY - 14);
    ctx.textAlign = "left";
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 04: LOGO USAGE & MIN SIZE ---
  if (shouldInclude(3)) {
    startEditorial(3);
    const cards = [
      { title: "Full Color", sub: "Light background", bg: "#FFFFFF", fg: "#141619", img: imgFull },
      { title: "White Reversed", sub: "Dark & photo", bg: dark, fg: "#FFFFFF", img: imgWhite },
      { title: "Mono Black", sub: "Single-ink print", bg: "#F1F5F9", fg: "#141619", img: imgBlack },
    ];
    cards.forEach((c, i) => {
      const cx = stageX + i * 372;
      drawRoundedRect(ctx, cx, 160, 348, 430, 18);
      ctx.fillStyle = c.bg;
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.1)";
      ctx.stroke();
      drawImageContain(ctx, c.img, cx + 64, 225, 220, 210);
      ctx.fillStyle = c.fg;
      ctx.font = `600 22px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(c.title, cx + 28, 520);
      ctx.globalAlpha = 0.65;
      ctx.font = `400 16px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(c.sub, cx + 28, 550);
      ctx.globalAlpha = 1;
    });

    drawRoundedRect(ctx, stageX, 635, stageW, 130, 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();
    drawImageContain(ctx, imgFull, stageX + 35, 670, 60, 60);
    ctx.fillStyle = "#141619";
    ctx.font = `600 22px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(`Online / Digital Min: ${minPx} px`, stageX + 120, 708);
    drawImageContain(ctx, imgBlack, stageX + 590, 670, 60, 60);
    ctx.fillText(`Offline / Print Min: ${minMm} mm`, stageX + 675, 708);
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 05: LOGO PLACEMENT (6-GRID) ---
  if (shouldInclude(4)) {
    startEditorial(4);
    const placements = [
      { code: "01 Top-Left", ax: 0, ay: 0 },
      { code: "02 Top-Center", ax: 0.5, ay: 0 },
      { code: "03 Top-Right", ax: 1, ay: 0 },
      { code: "04 Bottom-Left", ax: 0, ay: 1 },
      { code: "05 Bottom-Center", ax: 0.5, ay: 1 },
      { code: "06 Bottom-Right", ax: 1, ay: 1 },
    ];
    placements.forEach((p, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const px = stageX + col * 375;
      const py = 155 + row * 330;
      const pw = 345;
      const ph = 240;

      drawRoundedRect(ctx, px, py, pw, ph, 14);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.12)";
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "#CBD5E1";
      ctx.strokeRect(px + 22, py + 22, pw - 44, ph - 44);
      ctx.restore();

      const lx = px + 32 + p.ax * (pw - 134);
      const ly = py + 32 + p.ay * (ph - 134);
      drawImageContain(ctx, imgFull, lx, ly, 70, 70);

      ctx.fillStyle = "#334155";
      ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(p.code, px, py + ph + 32);
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 06: LOGO COLOR & 0-100% TINT ---
  if (shouldInclude(5)) {
    startEditorial(5);
    ctx.fillStyle = "#64748B";
    ctx.font = `600 15px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("ON BRAND PALETTE SURFACES", stageX, 148);

    top5.forEach((c, i) => {
      const cx = stageX + i * 224;
      drawRoundedRect(ctx, cx, 170, 204, 240, 16);
      ctx.fillStyle = c.hex;
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.08)";
      ctx.stroke();
      drawImageContain(ctx, pickMono(c.hex), cx + 47, 220, 110, 110);
      ctx.fillStyle = getReadableTextColor(c.hex);
      ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(c.hex, cx + 102, 385);
      ctx.textAlign = "left";
    });

    ctx.fillStyle = "#64748B";
    ctx.font = `600 15px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("0% – 100% BACKGROUND TINT SCALE", stageX, 475);

    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach((w, idx) => {
      const tx = stageX + idx * 183;
      const tint = mixHex("#FFFFFF", primary, w);
      ctx.fillStyle = tint;
      ctx.fillRect(tx, 500, 183, 250);
      drawImageContain(ctx, pickMono(tint), tx + 46, 560, 90, 90);
      ctx.fillStyle = getReadableTextColor(tint);
      ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(w * 100)}%`, tx + 91, 705);
      ctx.textAlign = "left";
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 07: LOGO DON'T (6 RULES) ---
  if (shouldInclude(6)) {
    startEditorial(6);
    const rules = [
      { label: locale === "th" ? "ห้ามหมุนเอียง" : "Don't Rotate", mode: "rotate" },
      { label: locale === "th" ? "ห้ามเปลี่ยนสี" : "Don't Recolor", mode: "recolor" },
      { label: locale === "th" ? "ห้ามใส่เส้นขอบ" : "Don't Outline", mode: "outline" },
      { label: locale === "th" ? "ห้ามยืดหด" : "Don't Stretch", mode: "stretch" },
      { label: locale === "th" ? "ห้ามใส่เงา" : "Don't Drop Shadow", mode: "shadow" },
      { label: locale === "th" ? "ห้ามลดความทึบ" : "Don't Low Opacity", mode: "opacity" },
    ];
    rules.forEach((r, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const rx = stageX + col * 375;
      const ry = 155 + row * 330;
      const rw = 345;
      const rh = 285;

      drawRoundedRect(ctx, rx, ry, rw, rh, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "rgba(239,68,68,0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      const cx = rx + rw / 2;
      const cy = ry + 125;
      if (r.mode === "rotate") {
        ctx.translate(cx, cy);
        ctx.rotate((18 * Math.PI) / 180);
        drawImageContain(ctx, imgFull, -55, -55, 110, 110);
      } else if (r.mode === "recolor") {
        ctx.filter = "hue-rotate(170deg) saturate(2)";
        drawImageContain(ctx, imgFull, cx - 55, cy - 55, 110, 110);
      } else if (r.mode === "outline") {
        ctx.strokeStyle = "#EF4444";
        ctx.lineWidth = 3;
        ctx.strokeRect(cx - 58, cy - 58, 116, 116);
        drawImageContain(ctx, imgFull, cx - 55, cy - 55, 110, 110);
      } else if (r.mode === "stretch") {
        ctx.drawImage(imgFull, cx - 95, cy - 35, 190, 70);
      } else if (r.mode === "shadow") {
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetX = 8;
        ctx.shadowOffsetY = 8;
        drawImageContain(ctx, imgFull, cx - 55, cy - 55, 110, 110);
      } else {
        ctx.globalAlpha = 0.25;
        drawImageContain(ctx, imgFull, cx - 55, cy - 55, 110, 110);
      }
      ctx.restore();

      // Red X badge
      ctx.fillStyle = "#EF4444";
      ctx.beginPath();
      ctx.arc(rx + rw - 28, ry + 28, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 16px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("✕", rx + rw - 28, ry + 34);

      ctx.fillStyle = "#B91C1C";
      ctx.font = `600 18px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(r.label, cx, ry + rh - 30);
      ctx.textAlign = "left";
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 08: COLOR PALETTE (5 PILLARS) ---
  if (shouldInclude(7)) {
    startEditorial(7);
    top5.forEach((c, i) => {
      const cx = stageX + i * 224;
      drawRoundedRect(ctx, cx, 145, 204, 650, 18);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.1)";
      ctx.stroke();

      drawRoundedRect(ctx, cx + 10, 155, 184, 420, 12);
      ctx.fillStyle = c.hex;
      ctx.fill();

      ctx.fillStyle = getReadableTextColor(c.hex);
      ctx.font = `700 22px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(c.hex, cx + 24, 550);

      ctx.fillStyle = "#141619";
      ctx.font = `600 19px "${hFont}", "Kanit", sans-serif`;
      ctx.fillText(c.name, cx + 18, 615);
      ctx.fillStyle = "#64748B";
      ctx.font = `400 15px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(c.role.toUpperCase(), cx + 18, 645);
      ctx.fillText(`RGB: ${c.rgb.join(", ")}`, cx + 18, 682);
      ctx.fillText(
        `CMYK: ${c.cmyk.map((v) => `${v}%`).join("/")}`,
        cx + 18,
        712
      );
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 09: COLOR RATIO & USAGE ---
  if (shouldInclude(8)) {
    startEditorial(8);
    let rx = stageX;
    top5.forEach((c, idx) => {
      const w = (stageW * (ratios[idx] ?? 20)) / 100;
      ctx.fillStyle = c.hex;
      ctx.fillRect(rx, 170, w, 130);
      ctx.fillStyle = getReadableTextColor(c.hex);
      ctx.font = `700 22px "${hFont}", "Kanit", sans-serif`;
      if (w > 60) ctx.fillText(`${ratios[idx]}%`, rx + 18, 245);
      rx += w;
    });

    const comps = [
      { title: "Social Post", bg: light, fg: dark, bar: primary },
      { title: "Hero Banner", bg: dark, fg: "#FFFFFF", bar: accent },
      { title: "Promo Card", bg: primary, fg: getReadableTextColor(primary), bar: secondary },
    ];
    comps.forEach((ex, i) => {
      const exX = stageX + i * 375;
      drawRoundedRect(ctx, exX, 370, 345, 380, 18);
      ctx.fillStyle = ex.bg;
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.1)";
      ctx.stroke();

      ctx.fillStyle = ex.fg;
      ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(ex.title.toUpperCase(), exX + 28, 415);
      drawImageContain(ctx, pickLogo(ex.bg), exX + 28, 580, 95, 95);
      ctx.fillStyle = ex.bar;
      drawRoundedRect(ctx, exX + 220, 620, 90, 14, 7);
      ctx.fill();
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 10: ENGLISH TYPOGRAPHY ---
  if (shouldInclude(9)) {
    startEditorial(9);
    drawRoundedRect(ctx, stageX, 160, 440, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `600 16px "${bFont}", sans-serif`;
    ctx.fillText(`HEADING • ${hFont}`, stageX + 36, 215);
    ctx.fillStyle = "#141619";
    ctx.font = `700 96px "${hFont}", sans-serif`;
    ctx.fillText("AaBb", stageX + 36, 355);
    ctx.fillStyle = "#475569";
    ctx.font = `400 20px "${bFont}", sans-serif`;
    ctx.fillText("ABCDEFGHIJKLM", stageX + 36, 450);
    ctx.fillText("NOPQRSTUVWXYZ", stageX + 36, 485);
    ctx.fillText("0123456789 !@#$%", stageX + 36, 520);

    drawRoundedRect(ctx, stageX + 470, 160, 630, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.font = `600 16px "${bFont}", sans-serif`;
    ctx.fillText(`BODY • ${bFont}`, stageX + 510, 215);
    ctx.fillStyle = "#141619";
    ctx.font = `700 44px "${hFont}", sans-serif`;
    ctx.fillText(project.brandName || "Brand Headline", stageX + 510, 315);
    ctx.fillStyle = "#475569";
    ctx.font = `400 24px "${bFont}", sans-serif`;
    wrapTextLines(ctx, pairing.sampleLatin, 540)
      .slice(0, 4)
      .forEach((ln, idx) => ctx.fillText(ln, stageX + 510, 395 + idx * 38));
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 11: THAI TYPOGRAPHY ---
  if (shouldInclude(10)) {
    startEditorial(10);
    drawRoundedRect(ctx, stageX, 160, 440, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(`THAI HEADING • ${hFont}`, stageX + 36, 215);
    ctx.fillStyle = "#141619";
    ctx.font = `700 96px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText("กขคง", stageX + 36, 355);
    ctx.fillStyle = "#475569";
    ctx.font = `400 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("ก ข ค ง จ ฉ ช ซ ฌ ญ ฎ ฏ", stageX + 36, 455);
    ctx.fillText("ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป", stageX + 36, 492);
    ctx.fillText("ผ ฝ พ ฟ ภ ม ย ร ล ว ศ ษ ส ห ฬ อ ฮ", stageX + 36, 529);

    drawRoundedRect(ctx, stageX + 470, 160, 630, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(`THAI BODY • ${bFont}`, stageX + 510, 215);
    ctx.fillStyle = "#141619";
    ctx.font = `700 34px "${hFont}", "Kanit", sans-serif`;
    wrapTextLines(ctx, pairing.sampleThai, 540)
      .slice(0, 2)
      .forEach((ln, idx) => ctx.fillText(ln, stageX + 510, 310 + idx * 46));
    ctx.fillStyle = "#475569";
    ctx.font = `400 22px "${bFont}", "Kanit", sans-serif`;
    wrapTextLines(
      ctx,
      "อัตลักษณ์แบรนด์ที่ชัดเจนช่วยให้ลูกค้าจดจำได้ตั้งแต่แรกเห็น ทั้งบนสื่อสิ่งพิมพ์ บรรจุภัณฑ์ และหน้าจอดิจิทัล",
      540
    )
      .slice(0, 4)
      .forEach((ln, idx) => ctx.fillText(ln, stageX + 510, 445 + idx * 36));
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 12: BRAND PATTERN SYSTEM ---
  if (shouldInclude(11)) {
    startEditorial(11);
    const tileLight = brandElementImg ?? iconFull;
    const tileDark = brandElementImg ?? iconWhite;
    // Pattern 1: Grid Tile
    drawRoundedRect(ctx, stageX, 160, 530, 600, 18);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = patternAlpha;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        drawImageContain(ctx, tileLight, stageX + 45 + c * 115, 210 + r * 115, 70, 70);
      }
    }
    ctx.restore();
    ctx.fillStyle = "#141619";
    ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("Pattern 01 · Grid Tile", stageX + 28, 730);

    // Pattern 2: Diagonal Wrap
    drawRoundedRect(ctx, stageX + 570, 160, 530, 600, 18);
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(stageX + 570, 160, 530, 600);
    ctx.clip();
    ctx.globalAlpha = patternAlpha;
    ctx.translate(stageX + 835, 460);
    ctx.rotate((-14 * Math.PI) / 180);
    for (let r = -2; r <= 1; r++) {
      for (let c = -2; c <= 1; c++) {
        drawImageContain(ctx, tileDark, c * 125 + 15, r * 125 + 15, 70, 70);
      }
    }
    ctx.restore();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 17px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("Pattern 02 · Diagonal Wrap", stageX + 598, 730);
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 13: ASSET PACKAGING & MERCH ---
  if (shouldInclude(12)) {
    startEditorial(
      12,
      project.mockupOverrides?.packaging?.title?.toUpperCase(),
      project.mockupOverrides?.packaging?.spec
    );
    drawRoundedRect(ctx, stageX, 160, 530, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    if (customPackagingImg) {
      drawImageCover(ctx, customPackagingImg, stageX + 20, 180, 490, 560);
    } else {
      drawRoundedRect(ctx, stageX + 145, 250, 240, 350, 24);
      ctx.fillStyle = primary;
      ctx.fill();
      drawImageContain(ctx, pickLogo(primary), stageX + 205, 360, 120, 120);
      ctx.fillStyle = "#64748B";
      ctx.font = `500 17px "${bFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("Packaging & Cup Mockup", stageX + 265, 660);
      ctx.textAlign = "left";
    }

    drawRoundedRect(ctx, stageX + 570, 160, 530, 285, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();
    ctx.fillStyle = "#64748B";
    ctx.font = `600 15px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("FRONT SPEC", stageX + 605, 210);
    ctx.fillStyle = "#141619";
    ctx.font = `700 26px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(project.brandName, stageX + 605, 255);
    drawImageContain(ctx, imgFull, stageX + 930, 235, 130, 130);

    drawRoundedRect(ctx, stageX + 570, 475, 530, 285, 18);
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = `600 15px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText("BACK SPEC", stageX + 605, 525);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `400 20px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(project.tagline || "Official Brand Spec", stageX + 605, 570);
    drawImageContain(ctx, imgWhite, stageX + 930, 550, 130, 130);
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 14: ASSET SIGNAGE & STICKERS ---
  if (shouldInclude(13)) {
    startEditorial(13);
    drawRoundedRect(ctx, stageX, 160, 530, 600, 18);
    ctx.fillStyle = "#0F172A";
    ctx.fill();
    if (customSignageImg) {
      drawImageCover(ctx, customSignageImg, stageX + 20, 180, 490, 560);
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(stageX + 265, 430, 145, 0, Math.PI * 2);
      ctx.fill();
      drawImageContain(ctx, imgFull, stageX + 185, 350, 160, 160);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = `500 17px "${bFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("Circular Lightbox · 600×600 mm", stageX + 265, 650);
      ctx.textAlign = "left";
    }

    top5.slice(0, 4).forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const sx = stageX + 570 + col * 275;
      const sy = 160 + row * 310;
      drawRoundedRect(ctx, sx, sy, 255, 290, 18);
      ctx.fillStyle = "#F1F5F9";
      ctx.fill();
      ctx.fillStyle = c.hex;
      ctx.beginPath();
      ctx.arc(sx + 127, sy + 130, 75, 0, Math.PI * 2);
      ctx.fill();
      drawImageContain(ctx, pickIconMono(c.hex), sx + 82, sy + 85, 90, 90);
      ctx.fillStyle = "#475569";
      ctx.font = `600 16px "${bFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(c.hex, sx + 127, sy + 250);
      ctx.textAlign = "left";
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 15: SOCIAL BANNER & IG PROFILE ---
  if (shouldInclude(14)) {
    startEditorial(14);
    drawRoundedRect(ctx, stageX, 160, 600, 600, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    const gridColors = [primary, light, dark, secondary, light, primary, dark, accent, light];
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const gx = stageX + 24 + col * 188;
      const gy = 184 + row * 188;
      drawRoundedRect(ctx, gx, gy, 176, 176, 10);
      ctx.fillStyle = gridColors[i];
      ctx.fill();
      if (i % 2 === 0) {
        drawImageContain(ctx, pickIconMono(gridColors[i]), gx + 48, gy + 48, 80, 80);
      } else {
        ctx.fillStyle = getReadableTextColor(gridColors[i]);
        ctx.font = `700 20px "${hFont}", "Kanit", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(project.brandName, gx + 88, gy + 95);
        ctx.textAlign = "left";
      }
    }

    drawRoundedRect(ctx, stageX + 635, 160, 465, 340, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,22,25,0.1)";
    ctx.stroke();

    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(stageX + 705, 240, 42, 0, Math.PI * 2);
    ctx.fill();
    drawImageContain(ctx, iconFull, stageX + 675, 210, 60, 60);

    ctx.fillStyle = "#141619";
    ctx.font = `700 22px "${hFont}", "Kanit", sans-serif`;
    ctx.fillText(
      `@${project.brandName.toLowerCase().replace(/\s+/g, "") || "brand"}`,
      stageX + 768,
      238
    );
    ctx.fillStyle = "#64748B";
    ctx.font = `400 16px "${bFont}", "Kanit", sans-serif`;
    ctx.fillText(project.tagline || "Official Channel", stageX + 768, 268);

    top5.slice(0, 4).forEach((c, idx) => {
      const hx = stageX + 695 + idx * 98;
      ctx.fillStyle = c.hex;
      ctx.beginPath();
      ctx.arc(hx, 395, 32, 0, Math.PI * 2);
      ctx.fill();
      drawImageContain(ctx, pickIconMono(c.hex), hx - 16, 379, 32, 32);
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  // --- 16: SOCIAL STORY 9:16 ---
  if (shouldInclude(15)) {
    startEditorial(15);
    const stories = [
      { title: "01 Solid Brand", bg: primary, fg: getReadableTextColor(primary) },
      { title: "02 Editorial Split", bg: light, fg: dark },
      { title: "03 Dark Showcase", bg: dark, fg: "#FFFFFF" },
    ];
    stories.forEach((st, i) => {
      const sx = stageX + 20 + i * 365;
      drawRoundedRect(ctx, sx, 155, 330, 590, 22);
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.strokeStyle = "rgba(20,22,25,0.1)";
      ctx.stroke();

      ctx.fillStyle = st.fg;
      ctx.font = `500 14px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(project.brandName, sx + 28, 200);
      ctx.textAlign = "right";
      ctx.fillText("9:16", sx + 302, 200);
      ctx.textAlign = "left";

      drawImageContain(ctx, pickMono(st.bg), sx + 105, 340, 120, 120);
      ctx.font = `700 22px "${hFont}", "Kanit", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(project.brandName, sx + 165, 515);
      ctx.font = `400 15px "${bFont}", "Kanit", sans-serif`;
      ctx.fillText(st.title, sx + 165, 705);
      ctx.textAlign = "left";
    });
    slides.push(canvas.toDataURL("image/jpeg", 0.92));
  }

  return slides;
}
