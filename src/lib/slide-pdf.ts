import { jsPDF } from "jspdf";
import { resolveSlideTheme } from "@/components/slides/slide-themes";
import type { PresentationDeckRecord, SlideItem } from "@/types/phase5";

const W = 1600;
const H = 900;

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text.trim()) return [];
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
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
  }
  return lines;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const probe = document.createElement("canvas");
        probe.width = 1;
        probe.height = 1;
        const pCtx = probe.getContext("2d");
        pCtx?.drawImage(img, 0, 0, 1, 1);
        probe.toDataURL("image/png");
        resolve(img);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderSlideToDataUrl(
  ctx: CanvasRenderingContext2D,
  deck: PresentationDeckRecord,
  slide: SlideItem,
  idx: number
): Promise<string> {
  const theme = resolveSlideTheme(deck.themeId);
  const accent = deck.accentColor || theme.defaultAccent;
  const surfaceBg = theme.surface;
  const borderStroke = theme.border;

  // Clean flat editorial ground + top 5px architectural accent bar
  ctx.fillStyle = theme.bg;
  // Free-form canvas slide export (1600x900)
  if (slide.elements && slide.elements.length > 0) {
    const scale = W / 960;
    ctx.fillStyle = slide.bgColor || theme.bg;
    ctx.fillRect(0, 0, W, H);

    const sorted = [...slide.elements].sort(
      (a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1)
    );

    for (const el of sorted) {
      const ex = (el.x / 100) * W;
      const ey = (el.y / 100) * H;
      const ew = (el.w / 100) * W;
      const eh = (el.h / 100) * H;
      const radius = Math.min((el.borderRadius ?? 0) * scale, ew / 2, eh / 2);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (el.opacity ?? 100) / 100));

      if (el.shadow) {
        ctx.shadowColor = "rgba(0,0,0,0.14)";
        ctx.shadowBlur = 24 * scale;
        ctx.shadowOffsetY = 10 * scale;
      }

      if (el.bgColor) {
        drawRoundedRect(ctx, ex, ey, ew, eh, radius);
        ctx.fillStyle = el.bgColor;
        ctx.fill();
      }

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (el.type === "image" && el.imageUrl) {
        const img = await loadImageSafe(el.imageUrl);
        if (img) {
          ctx.save();
          drawRoundedRect(ctx, ex, ey, ew, eh, radius);
          ctx.clip();
          const imgRatio = img.width / img.height;
          const boxRatio = ew / eh;
          let dw = ew;
          let dh = eh;
          let dx = ex;
          let dy = ey;
          if ((el.objectFit || "cover") === "cover") {
            if (imgRatio > boxRatio) {
              dw = eh * imgRatio;
              dx = ex - (dw - ew) / 2;
            } else {
              dh = ew / imgRatio;
              dy = ey - (dh - eh) / 2;
            }
          } else {
            if (imgRatio > boxRatio) {
              dh = ew / imgRatio;
              dy = ey + (eh - dh) / 2;
            } else {
              dw = eh * imgRatio;
              dx = ex + (ew - dw) / 2;
            }
          }
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
        }
      }

      if ((el.borderWidth ?? 0) > 0) {
        drawRoundedRect(ctx, ex, ey, ew, eh, radius);
        ctx.strokeStyle = el.borderColor || "#111111";
        ctx.lineWidth = (el.borderWidth ?? 1) * scale;
        ctx.stroke();
      }

      if (el.type === "text" && el.text) {
        const pad = (el.padding ?? 0) * scale;
        const fontSize = (el.fontSize ?? 16) * scale;
        const fontWeight = el.fontWeight ?? 400;
        const fontFamily = el.fontFamily || "Prompt";
        const lineHeight = fontSize * (el.lineHeight ?? 1.35);
        const align = el.textAlign ?? "left";

        ctx.save();
        drawRoundedRect(ctx, ex, ey, ew, eh, radius);
        ctx.clip();

        ctx.fillStyle = el.color || "#111111";
        ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "Prompt", sans-serif`;
        ctx.textAlign = align;
        ctx.textBaseline = "top";

        const maxTextW = Math.max(20, ew - pad * 2);
        const rawParagraphs = el.text.split("\n");
        const allLines: string[] = [];
        for (const para of rawParagraphs) {
          if (!para) {
            allLines.push("");
          } else {
            allLines.push(...wrapLines(ctx, para, maxTextW));
          }
        }

        const anchorX =
          align === "center"
            ? ex + ew / 2
            : align === "right"
            ? ex + ew - pad
            : ex + pad;
        let curY = ey + pad;
        for (const ln of allLines) {
          if (curY > ey + eh) break;
          ctx.fillText(ln, anchorX, curY);
          curY += lineHeight;
        }
        ctx.restore();
      }

      ctx.restore();
    }

    return ctx.canvas.toDataURL("image/jpeg", 0.92);
  }

  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 6);

  // Header Chrome
  ctx.strokeStyle = borderStroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 84);
  ctx.lineTo(1520, 84);
  ctx.moveTo(80, 816);
  ctx.lineTo(1520, 816);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = `500 18px "Prompt", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(
    deck.clientName || deck.title || "BUNJONGKID Studio",
    80,
    56
  );

  ctx.textAlign = "right";
  ctx.fillText(
    `${String(idx + 1).padStart(2, "0")} / ${String(deck.slides.length).padStart(2, "0")}`,
    1520,
    56
  );
  ctx.textAlign = "left";

  // Footer Chrome
  ctx.fillStyle = theme.muted;
  ctx.font = `400 16px "Prompt", sans-serif`;
  ctx.fillText(deck.title || "Presentation", 80, 856);
  ctx.textAlign = "right";
  ctx.fillStyle = theme.text;
  ctx.font = `500 16px "Prompt", sans-serif`;
  ctx.fillText("BUNJONGKID Studio", 1520, 856);
  ctx.textAlign = "left";

  const drawEyebrowTitle = (x: number, y: number, maxW: number) => {
    if (slide.eyebrow) {
      ctx.fillStyle = accent;
      ctx.font = `600 18px "Prompt", sans-serif`;
      ctx.fillText(slide.eyebrow.toUpperCase(), x, y);
    }
    ctx.fillStyle = theme.text;
    ctx.font = `700 46px "Prompt", sans-serif`;
    const tLines = wrapLines(ctx, slide.title, maxW).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, x, y + 54 + i * 56));
    const afterTitleY = y + 54 + tLines.length * 56;
    if (slide.subtitle) {
      ctx.fillStyle = theme.muted;
      ctx.font = `400 22px "Prompt", sans-serif`;
      wrapLines(ctx, slide.subtitle, maxW)
        .slice(0, 2)
        .forEach((ln, i) => ctx.fillText(ln, x, afterTitleY + 12 + i * 32));
    }
    return afterTitleY + 86;
  };

  if (slide.layout === "cover") {
    const img0 = slide.imageUrls[0] ? await loadImageSafe(slide.imageUrls[0]) : null;
    const textMaxW = img0 ? 900 : 1320;
    if (slide.eyebrow) {
      ctx.fillStyle = accent;
      ctx.font = `600 22px "Prompt", sans-serif`;
      ctx.fillText(slide.eyebrow.toUpperCase(), 80, 240);
    }
    ctx.fillStyle = theme.text;
    ctx.font = `700 76px "Prompt", sans-serif`;
    const tLines = wrapLines(ctx, slide.title || deck.title, textMaxW).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 80, 330 + i * 88));

    const subY = 330 + tLines.length * 88 + 16;
    if (slide.subtitle) {
      ctx.fillStyle = theme.muted;
      ctx.font = `400 28px "Prompt", sans-serif`;
      wrapLines(ctx, slide.subtitle, textMaxW)
        .slice(0, 2)
        .forEach((ln, i) => ctx.fillText(ln, 80, subY + i * 40));
    }

    let chipX = 80;
    const chipY = subY + 110;
    ctx.font = `500 18px "Prompt", sans-serif`;
    for (const tag of slide.bullets.slice(0, 4)) {
      const w = Math.min(280, ctx.measureText(tag).width + 44);
      drawRoundedRect(ctx, chipX, chipY, w, 40, 20);
      ctx.fillStyle = `${accent}26`;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillText(tag, chipX + 22, chipY + 26);
      chipX += w + 14;
    }

    if (img0) {
      drawRoundedRect(ctx, 1080, 175, 440, 540, 24);
      ctx.save();
      ctx.clip();
      ctx.drawImage(img0, 1080, 175, 440, 540);
      ctx.restore();
    }
  } else if (slide.layout === "agenda") {
    ctx.fillStyle = accent;
    ctx.font = `600 18px "Prompt", sans-serif`;
    ctx.fillText(slide.eyebrow.toUpperCase(), 80, 170);
    ctx.fillStyle = theme.text;
    ctx.font = `700 44px "Prompt", sans-serif`;
    wrapLines(ctx, slide.title, 520)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, 80, 230 + i * 54));

    if (slide.subtitle) {
      ctx.fillStyle = theme.muted;
      ctx.font = `400 21px "Prompt", sans-serif`;
      wrapLines(ctx, slide.subtitle, 520)
        .slice(0, 3)
        .forEach((ln, i) => ctx.fillText(ln, 80, 355 + i * 32));
    }

    slide.bullets.slice(0, 6).forEach((b, i) => {
      const y = 160 + i * 102;
      drawRoundedRect(ctx, 660, y, 860, 82, 18);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();

      drawRoundedRect(ctx, 682, y + 18, 46, 46, 12);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 18px "Prompt", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1).padStart(2, "0"), 705, y + 47);
      ctx.textAlign = "left";

      ctx.fillStyle = theme.text;
      ctx.font = `500 22px "Prompt", sans-serif`;
      ctx.fillText(b.slice(0, 64), 750, y + 49);
    });
  } else if (slide.layout === "two_column") {
    const startY = drawEyebrowTitle(80, 155, 1380);
    const boxY = Math.max(300, startY);
    const boxH = 470;
    const cols = [
      { title: "Column 01 · Strategy / Core", items: slide.bullets, x: 80, border: borderStroke },
      {
        title: slide.secondaryTitle || "Column 02 · Deliverables",
        items: slide.secondaryBullets,
        x: 820,
        border: accent,
      },
    ];
    cols.forEach((col) => {
      drawRoundedRect(ctx, col.x, boxY, 700, boxH, 24);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = col.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = `600 20px "Prompt", sans-serif`;
      ctx.fillText(col.title, col.x + 36, boxY + 54);

      let iy = boxY + 110;
      ctx.fillStyle = theme.text;
      ctx.font = `400 22px "Prompt", sans-serif`;
      for (const item of col.items.slice(0, 5)) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(col.x + 44, iy - 7, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.text;
        const wrapped = wrapLines(ctx, item, 590).slice(0, 2);
        wrapped.forEach((ln, li) => ctx.fillText(ln, col.x + 64, iy + li * 30));
        iy += Math.max(54, wrapped.length * 32 + 16);
      }
    });
  } else if (slide.layout === "moodboard") {
    ctx.fillStyle = accent;
    ctx.font = `600 18px "Prompt", sans-serif`;
    ctx.fillText(slide.eyebrow.toUpperCase(), 80, 165);
    ctx.fillStyle = theme.text;
    ctx.font = `700 40px "Prompt", sans-serif`;
    wrapLines(ctx, slide.title, 520)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, 80, 220 + i * 50));

    if (slide.body) {
      ctx.fillStyle = theme.muted;
      ctx.font = `400 20px "Prompt", sans-serif`;
      wrapLines(ctx, slide.body, 520)
        .slice(0, 4)
        .forEach((ln, i) => ctx.fillText(ln, 80, 345 + i * 32));
    }

    // Swatches
    slide.secondaryBullets.slice(0, 4).forEach((hex, i) => {
      const sx = 80 + i * 125;
      drawRoundedRect(ctx, sx, 560, 105, 105, 18);
      ctx.fillStyle = hex.startsWith("#") ? hex : accent;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();
      ctx.fillStyle = theme.muted;
      ctx.font = `500 15px "Prompt", sans-serif`;
      ctx.fillText(hex, sx, 692);
    });

    const imgs = await Promise.all(
      [0, 1, 2, 3].map((i) =>
        slide.imageUrls[i] ? loadImageSafe(slide.imageUrls[i]) : Promise.resolve(null)
      )
    );
    [0, 1, 2, 3].forEach((slot) => {
      const col = slot % 2;
      const row = Math.floor(slot / 2);
      const bx = 660 + col * 440;
      const by = 150 + row * 325;
      drawRoundedRect(ctx, bx, by, 415, 295, 22);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();

      const img = imgs[slot];
      if (img) {
        ctx.save();
        drawRoundedRect(ctx, bx, by, 415, 295, 22);
        ctx.clip();
        ctx.drawImage(img, bx, by, 415, 295);
        ctx.restore();
      } else {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 20px "Prompt", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(
          slide.bullets[slot] || `Moodboard #${slot + 1}`,
          bx + 207,
          by + 155
        );
        ctx.textAlign = "left";
      }
    });
  } else if (slide.layout === "timeline") {
    const startY = drawEyebrowTitle(80, 160, 1380);
    const cardY = Math.max(320, startY);
    slide.bullets.slice(0, 4).forEach((step, idx) => {
      const [head, detail] = step.split("—").map((s) => s.trim());
      const cx = 80 + idx * 365;
      drawRoundedRect(ctx, cx, cardY, 340, 420, 22);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();

      drawRoundedRect(ctx, cx + 28, cardY + 28, 120, 34, 17);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 15px "Prompt", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`PHASE 0${idx + 1}`, cx + 88, cardY + 51);
      ctx.textAlign = "left";

      ctx.fillStyle = theme.text;
      ctx.font = `700 24px "Prompt", sans-serif`;
      wrapLines(ctx, head || "", 284)
        .slice(0, 3)
        .forEach((ln, i) => ctx.fillText(ln, cx + 28, cardY + 112 + i * 34));

      if (detail) {
        ctx.fillStyle = theme.muted;
        ctx.font = `400 19px "Prompt", sans-serif`;
        wrapLines(ctx, detail, 284)
          .slice(0, 5)
          .forEach((ln, i) => ctx.fillText(ln, cx + 28, cardY + 230 + i * 30));
      }
    });
  } else if (slide.layout === "pricing") {
    const startY = drawEyebrowTitle(80, 150, 1380);
    const cardY = Math.max(295, startY);
    slide.bullets.slice(0, 3).forEach((tier, idx) => {
      const [leftPart, scopePart] = tier.split("|").map((s) => s.trim());
      const [pkgName, pkgPrice] = (leftPart || "").split("·").map((s) => s.trim());
      const isFeatured = idx === 1;
      const cx = 80 + idx * 490;
      drawRoundedRect(ctx, cx, cardY, 460, 380, 24);
      ctx.fillStyle = isFeatured ? `${accent}1C` : surfaceBg;
      ctx.fill();
      ctx.strokeStyle = isFeatured ? accent : borderStroke;
      ctx.lineWidth = isFeatured ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = isFeatured ? accent : theme.muted;
      ctx.font = `600 20px "Prompt", sans-serif`;
      ctx.fillText(pkgName || `Package ${idx + 1}`, cx + 32, cardY + 52);

      ctx.fillStyle = theme.text;
      ctx.font = `700 42px "Prompt", sans-serif`;
      ctx.fillText(pkgPrice || "-", cx + 32, cardY + 114);

      if (scopePart) {
        ctx.fillStyle = theme.text;
        ctx.font = `400 20px "Prompt", sans-serif`;
        wrapLines(ctx, scopePart, 396)
          .slice(0, 6)
          .forEach((ln, i) => ctx.fillText(ln, cx + 32, cardY + 178 + i * 32));
      }
    });

    if (slide.body) {
      drawRoundedRect(ctx, 80, 710, 1440, 70, 18);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();
      ctx.fillStyle = theme.muted;
      ctx.font = `400 20px "Prompt", sans-serif`;
      ctx.fillText(slide.body, 112, 752);
    }
  } else if (slide.layout === "thank_you") {
    ctx.textAlign = "center";
    ctx.fillStyle = accent;
    ctx.font = `600 22px "Prompt", sans-serif`;
    ctx.fillText((slide.eyebrow || "THANK YOU").toUpperCase(), W / 2, 270);

    ctx.fillStyle = theme.text;
    ctx.font = `700 64px "Prompt", sans-serif`;
    wrapLines(ctx, slide.title, 1200)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, W / 2, 365 + i * 76));

    if (slide.subtitle) {
      ctx.fillStyle = theme.muted;
      ctx.font = `400 26px "Prompt", sans-serif`;
      ctx.fillText(slide.subtitle, W / 2, 515);
    }
    if (slide.body) {
      ctx.fillStyle = accent;
      ctx.font = `500 24px "Prompt", sans-serif`;
      ctx.fillText(slide.body, W / 2, 595);
    }
    ctx.textAlign = "left";
  } else {
    // big_idea default
    const startY = drawEyebrowTitle(80, 160, 1180);
    if (slide.highlightStat) {
      drawRoundedRect(ctx, 1300, 160, 220, 96, 20);
      ctx.fillStyle = `${accent}22`;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.font = `700 30px "Prompt", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(slide.highlightStat, 1410, 218);
      ctx.textAlign = "left";
    }

    let bodyEndY = startY;
    if (slide.body) {
      drawRoundedRect(ctx, 80, startY, 1440, 118, 20);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();
      ctx.fillStyle = theme.text;
      ctx.font = `400 22px "Prompt", sans-serif`;
      wrapLines(ctx, slide.body, 1360)
        .slice(0, 3)
        .forEach((ln, i) => ctx.fillText(ln, 114, startY + 42 + i * 32));
      bodyEndY = startY + 148;
    }

    slide.bullets.slice(0, 3).forEach((b, i) => {
      const bx = 80 + i * 490;
      const by = Math.max(480, bodyEndY);
      drawRoundedRect(ctx, bx, by, 460, 250, 22);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.strokeStyle = borderStroke;
      ctx.stroke();

      drawRoundedRect(ctx, bx + 32, by + 32, 60, 8, 4);
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.fillStyle = theme.text;
      ctx.font = `500 22px "Prompt", sans-serif`;
      wrapLines(ctx, b, 396)
        .slice(0, 4)
        .forEach((ln, li) => ctx.fillText(ln, bx + 32, by + 90 + li * 34));
    });
  }

  return canvasToDataUrl(ctx);
}

function canvasToDataUrl(ctx: CanvasRenderingContext2D): string {
  try {
    return ctx.canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return "";
  }
}

export async function exportPresentationDeckPdf(
  deck: PresentationDeckRecord
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [W, H],
    hotfixes: ["px_scaling"],
  });

  for (let i = 0; i < deck.slides.length; i += 1) {
    const dataUrl = await renderSlideToDataUrl(ctx, deck, deck.slides[i], i);
    if (i > 0) {
      pdf.addPage([W, H], "landscape");
    }
    if (dataUrl) {
      pdf.addImage(dataUrl, "JPEG", 0, 0, W, H);
    }
  }

  return pdf.output("blob");
}
