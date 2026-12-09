import type { BrandColor, BrandProject } from "./types";
import {
  renderDarkSpotlightFrame,
  renderKineticEditorialFrame,
  renderLiquidLookbookFrame,
  renderVectorBlueprintFrame,
  type MotionPresetId,
} from "./motion-presets";

export type { MotionPresetId } from "./motion-presets";

export type MotionAspectRatio = "4:5" | "9:16" | "16:9";

export interface MotionSpecCard {
  title: string;
  subtitle: string;
  badge: string;
}

export interface MotionReelConfig {
  presetId: MotionPresetId;
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  fps: number;
  values: string[];
  headline: string;
  statementLines: [string, string, string];
  cards: MotionSpecCard[];
  headingFont: string;
  bodyFont: string;
  showWatermark: boolean;
}

export interface MotionLoadedAssets {
  logoFull: HTMLImageElement | null;
  logoWhite: HTMLImageElement | null;
  logoBlack: HTMLImageElement | null;
  secondaryLogo: HTMLImageElement | null;
  mockups: HTMLImageElement[];
}

export const ASPECT_DIMENSIONS: Record<
  MotionAspectRatio,
  { width: number; height: number; label: string }
> = {
  "4:5": { width: 1080, height: 1350, label: "4:5 IG Showcase" },
  "9:16": { width: 1080, height: 1920, label: "9:16 Reels / TikTok" },
  "16:9": { width: 1920, height: 1080, label: "16:9 Presentation" },
};

export interface MotionFontOption {
  label: string;
  family: string;
  googleQuery?: string;
}

export const MOTION_FONT_PRESETS: MotionFontOption[] = [
  { label: "Kanit (TH/EN)", family: "Kanit", googleQuery: "Kanit:wght@400;500;600;700" },
  { label: "Prompt (TH/EN)", family: "Prompt", googleQuery: "Prompt:wght@400;500;600;700" },
  { label: "IBM Plex Sans Thai", family: "IBM Plex Sans Thai", googleQuery: "IBM+Plex+Sans+Thai:wght@400;500;600;700" },
  { label: "Plus Jakarta Sans", family: "Plus Jakarta Sans", googleQuery: "Plus+Jakarta+Sans:wght@400;600;700;800" },
  { label: "Space Grotesk", family: "Space Grotesk", googleQuery: "Space+Grotesk:wght@400;500;700" },
  { label: "Syne Display", family: "Syne", googleQuery: "Syne:wght@500;700;800" },
  { label: "Playfair Display", family: "Playfair Display", googleQuery: "Playfair+Display:wght@500;700" },
  { label: "Roboto Mono", family: "Roboto Mono", googleQuery: "Roboto+Mono:wght@400;500;700" },
];

export async function ensureGoogleFontLoaded(option: MotionFontOption): Promise<string> {
  if (typeof document === "undefined") return option.family;
  if (option.googleQuery) {
    const linkId = `motion-gfont-${option.family.toLowerCase().replace(/\s+/g, "-")}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${option.googleQuery}&display=swap`;
      document.head.appendChild(link);
    }
  }
  try {
    await document.fonts.load(`700 48px "${option.family}"`);
    await document.fonts.load(`400 32px "${option.family}"`);
  } catch {
    // Fallback gracefully if offline
  }
  return option.family;
}

export async function loadCustomBrandFont(file: File): Promise<{
  family: string;
  label: string;
}> {
  const cleanLabel = file.name.replace(/\.[^.]+$/, "").trim() || "Custom Brand Font";
  const family = `BrandMotionFont_${Date.now()}`;
  const buffer = await file.arrayBuffer();
  const face = new FontFace(family, buffer);
  const loaded = await face.load();
  document.fonts.add(loaded);
  return { family, label: cleanLabel };
}

// --- Color & Easing Helpers ---

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isDarkColor(hex: string): boolean {
  return getLuminance(hex) < 0.42;
}

function pickInk(bgHex: string, darkInk: string, lightInk: string): string {
  return isDarkColor(bgHex) ? lightInk : darkInk;
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuart(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

function easeOutExpo(t: number): number {
  const c = clamp01(t);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeInOutExpo(t: number): number {
  const c = clamp01(t);
  if (c === 0 || c === 1) return c;
  return c < 0.5
    ? Math.pow(2, 20 * c - 10) / 2
    : (2 - Math.pow(2, -20 * c + 10)) / 2;
}

function easeOutBack(t: number): number {
  const c = clamp01(t);
  const c1 = 1.75;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function springSnap(t: number): number {
  const c = clamp01(t);
  return 1 - Math.exp(-8 * c) * Math.cos(11 * c);
}

function segmentProgress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

function resolveBrandColors(palette: BrandColor[]) {
  const byRole = (role: BrandColor["role"]) =>
    palette.find((c) => c.role === role)?.hex;

  const sortedByLum = [...palette].sort(
    (a, b) => getLuminance(a.hex) - getLuminance(b.hex)
  );
  const darkest = sortedByLum[0]?.hex || "#141816";
  const lightest = sortedByLum[sortedByLum.length - 1]?.hex || "#F2EFE9";

  const primary = byRole("primary") || darkest;
  const accent =
    byRole("accent") ||
    palette.find((c) => c.hex !== darkest && c.hex !== lightest)?.hex ||
    "#F97126";
  const dark = byRole("dark") || darkest;
  const light = byRole("light") || lightest;
  const secondary = byRole("secondary") || palette[1]?.hex || accent;

  const darkSurface = isDarkColor(primary) ? primary : dark;
  const brightSurface = !isDarkColor(accent) ? accent : light;
  const vibrantAccent = accent;

  return {
    primary,
    accent: vibrantAccent,
    dark: darkSurface,
    light,
    secondary,
    brightSurface,
    darkInk: isDarkColor(darkSurface) ? darkSurface : "#111316",
    lightInk: !isDarkColor(light) ? light : "#F8F7F4",
    swatches:
      palette.length > 0
        ? palette
        : [
            { id: "1", role: "primary", name: "Primary", hex: primary, rgb: hexToRgb(primary), cmyk: [0, 0, 0, 0] },
            { id: "2", role: "accent", name: "Accent", hex: accent, rgb: hexToRgb(accent), cmyk: [0, 0, 0, 0] },
            { id: "3", role: "light", name: "Light", hex: light, rgb: hexToRgb(light), cmyk: [0, 0, 0, 0] },
          ],
  };
}

// --- Canvas Drawing Utilities ---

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
  const imgRatio = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
  const boxRatio = w / h;
  let dw = w;
  let dh = h;
  if (imgRatio > boxRatio) {
    dh = w / imgRatio;
  } else {
    dw = h * imgRatio;
  }
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  offsetX = 0,
  offsetY = 0
) {
  const imgRatio = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
  const boxRatio = w / h;
  let dw = w * zoom;
  let dh = h * zoom;
  if (imgRatio > boxRatio) {
    dw = dh * imgRatio;
  } else {
    dh = dw / imgRatio;
  }
  const dx = x + (w - dw) / 2 + offsetX;
  const dy = y + (h - dh) / 2 + offsetY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxWords?: number
) {
  const words = text.trim().split(/\s+/);
  const visibleWords = maxWords !== undefined ? words.slice(0, maxWords) : words;
  const lines: string[] = [];
  let current = "";

  for (const word of visibleWords) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
  return lines.length;
}

interface TileBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function withClippedTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  bgColor: string,
  radius: number,
  drawFn: () => void
) {
  ctx.save();
  drawRoundedRect(ctx, box.x, box.y, box.w, box.h, radius);
  ctx.clip();
  ctx.fillStyle = bgColor;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  drawFn();
  ctx.restore();
}

// --- Modular Bento Tiles (Kollab-inspired Swiss Motion Choreography) ---

function drawLogoFlipTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  assets: MotionLoadedAssets,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  // Snappy curtain-wipe color flip (Dark -> Accent -> Light) with elastic logo pop
  const wipe1 = easeInOutExpo(segmentProgress(localT, 0.36, 0.54));
  const wipe2 = easeInOutExpo(segmentProgress(localT, 0.76, 0.92));
  const entryPop = springSnap(segmentProgress(localT, 0, 0.3));
  const flipPop =
    localT > 0.36 && localT < 0.62
      ? 1 + Math.sin(segmentProgress(localT, 0.36, 0.62) * Math.PI) * 0.12
      : 1;

  withClippedTile(ctx, box, colors.dark, radius, () => {
    // Rising accent curtain wipe
    if (wipe1 > 0) {
      ctx.fillStyle = colors.accent;
      ctx.fillRect(box.x, box.y + box.h * (1 - wipe1), box.w, box.h * wipe1 + 2);
    }
    // Second subtle light wipe near end of Act 1
    if (wipe2 > 0) {
      ctx.fillStyle = colors.light;
      ctx.fillRect(box.x, box.y, box.w * wipe2 + 2, box.h);
    }

    const activeBg =
      wipe2 > 0.5 ? colors.light : wipe1 > 0.5 ? colors.accent : colors.dark;
    const ink = pickInk(activeBg, colors.darkInk, colors.lightInk);

    // Subtle animated Swiss corner index
    ctx.fillStyle = withAlpha(ink, 0.52);
    ctx.font = `600 ${Math.round(box.w * 0.032)}px monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("01 / MARK", box.x + box.w * 0.07, box.y + box.h * 0.06);

    const logoImg = isDarkColor(activeBg)
      ? assets.logoWhite || assets.logoFull
      : assets.logoBlack || assets.logoFull;

    ctx.save();
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
    const s = (0.78 + entryPop * 0.22) * flipPop;
    ctx.scale(s, s);
    if (logoImg) {
      const padW = box.w * 0.68;
      const padH = box.h * 0.52;
      drawImageContain(ctx, logoImg, -padW / 2, -padH / 2, padW, padH);
    } else {
      ctx.fillStyle = ink;
      ctx.font = `700 ${Math.round(box.w * 0.11)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(project.brandName, 0, 0);
    }
    ctx.restore();
  });
}

function drawPhoneAppIconTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  assets: MotionLoadedAssets,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const slideIn = easeOutCubic(segmentProgress(localT, 0, 0.3));
  const floatY = Math.sin(localT * Math.PI * 2) * box.h * 0.015;

  withClippedTile(ctx, box, "#F8F7F4", radius, () => {
    // Soft ambient gradient glow
    const grad = ctx.createRadialGradient(
      box.x + box.w * 0.7,
      box.y + box.h * 0.3,
      box.w * 0.05,
      box.x + box.w * 0.7,
      box.y + box.h * 0.3,
      box.w * 0.9
    );
    grad.addColorStop(0, withAlpha(colors.accent, 0.18));
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(box.x, box.y, box.w, box.h);

    // Sleek iPhone frame positioned in bottom-right
    const phoneW = box.w * 0.88;
    const phoneH = box.h * 1.04;
    const phoneX = box.x + box.w * 0.14 + (1 - slideIn) * box.w * 0.18;
    const phoneY = box.y + box.h * 0.07 + floatY;

    ctx.save();
    // Outer bezel
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, box.w * 0.14);
    ctx.fillStyle = "#16181A";
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Inner screen
    const bezel = box.w * 0.032;
    drawRoundedRect(
      ctx,
      phoneX + bezel,
      phoneY + bezel,
      phoneW - bezel * 2,
      phoneH - bezel * 2,
      box.w * 0.115
    );
    ctx.fillStyle = "#0C0E10";
    ctx.fill();

    // Status bar time
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 ${Math.round(box.w * 0.052)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("9:41", phoneX + box.w * 0.11, phoneY + box.h * 0.085);

    // Dynamic island pill
    drawRoundedRect(
      ctx,
      phoneX + phoneW * 0.44,
      phoneY + box.h * 0.078,
      phoneW * 0.32,
      box.h * 0.048,
      box.h * 0.024
    );
    ctx.fillStyle = "#000000";
    ctx.fill();

    // App Icons Grid (2x2 visible)
    const iconSize = box.w * 0.25;
    const gap = box.w * 0.075;
    const gridX = phoneX + box.w * 0.11;
    const gridY = phoneY + box.h * 0.24;

    // 1. Brand App Icon (Highlighted with spring pulse)
    const pulse = 1 + Math.sin(localT * Math.PI * 2) * 0.03;
    ctx.save();
    ctx.translate(gridX + iconSize / 2, gridY + iconSize / 2);
    ctx.scale(pulse, pulse);
    drawRoundedRect(
      ctx,
      -iconSize / 2,
      -iconSize / 2,
      iconSize,
      iconSize,
      iconSize * 0.24
    );
    ctx.fillStyle = colors.dark;
    ctx.fill();
    ctx.strokeStyle = withAlpha(colors.accent, 0.55);
    ctx.lineWidth = 3;
    ctx.stroke();

    const appLogo = assets.logoWhite || assets.logoFull;
    if (appLogo) {
      drawImageContain(
        ctx,
        appLogo,
        -iconSize * 0.36,
        -iconSize * 0.36,
        iconSize * 0.72,
        iconSize * 0.72
      );
    } else {
      ctx.fillStyle = colors.accent;
      ctx.font = `700 ${Math.round(iconSize * 0.44)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(project.brandName.slice(0, 1), 0, 2);
    }
    ctx.restore();

    // Brand label
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `500 ${Math.round(box.w * 0.038)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(
      project.brandName.split(" ")[0],
      gridX + iconSize / 2,
      gridY + iconSize + box.h * 0.02
    );

    // 2. Calendar App Icon
    const calX = gridX + iconSize + gap;
    drawRoundedRect(ctx, calX, gridY, iconSize, iconSize, iconSize * 0.24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.font = `700 ${Math.round(iconSize * 0.18)}px system-ui, sans-serif`;
    ctx.fillText("MON", calX + iconSize / 2, gridY + iconSize * 0.14);
    ctx.fillStyle = "#111316";
    ctx.font = `700 ${Math.round(iconSize * 0.44)}px system-ui, sans-serif`;
    ctx.fillText("07", calX + iconSize / 2, gridY + iconSize * 0.36);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = `500 ${Math.round(box.w * 0.036)}px system-ui, sans-serif`;
    ctx.fillText("Calendar", calX + iconSize / 2, gridY + iconSize + box.h * 0.02);

    // 3. Accent Card Icon (bottom-left)
    const row2Y = gridY + iconSize + box.h * 0.14;
    drawRoundedRect(ctx, gridX, row2Y, iconSize, iconSize, iconSize * 0.24);
    ctx.fillStyle = colors.accent;
    ctx.fill();
    ctx.fillStyle = pickInk(colors.accent, colors.darkInk, "#FFFFFF");
    ctx.font = `700 ${Math.round(iconSize * 0.34)}px monospace`;
    ctx.textBaseline = "middle";
    ctx.fillText("CI", gridX + iconSize / 2, row2Y + iconSize / 2);

    // 4. Secondary Icon (bottom-right)
    drawRoundedRect(ctx, calX, row2Y, iconSize, iconSize, iconSize * 0.24);
    ctx.fillStyle = "#24272B";
    ctx.fill();
    ctx.fillStyle = colors.light;
    ctx.beginPath();
    ctx.arc(calX + iconSize / 2, row2Y + iconSize / 2, iconSize * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

function drawTypographyShowcaseTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  config: MotionReelConfig,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const wipe = easeInOutExpo(segmentProgress(localT, 0.42, 0.58));
  const showFontName = wipe > 0.5;
  const bg = colors.accent;

  withClippedTile(ctx, box, bg, radius, () => {
    // Horizontal shutter wipe into light canvas for Giant Font Name
    if (wipe > 0) {
      ctx.fillStyle = colors.light;
      ctx.fillRect(box.x, box.y, box.w * wipe + 2, box.h);
    }

    const activeBg = showFontName ? colors.light : colors.accent;
    const ink = pickInk(activeBg, colors.darkInk, colors.lightInk);
    const padX = box.w * 0.045;
    const padY = box.h * 0.055;

    // Top Swiss hairline metadata
    ctx.fillStyle = withAlpha(ink, 0.72);
    ctx.font = `500 ${Math.round(box.h * 0.032)}px ${config.bodyFont}, system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(project.brandName, padX, padY);
    ctx.fillText("Visual Identity", padX, padY + box.h * 0.042);

    ctx.fillText("Typography", box.x + box.w * 0.4, padY);
    ctx.fillText("Styles & Scale", box.x + box.w * 0.4, padY + box.h * 0.042);

    // Animated expanding divider line
    const lineW = (box.w - padX * 2) * easeOutExpo(segmentProgress(localT, 0, 0.28));
    ctx.strokeStyle = withAlpha(ink, 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(box.x + padX, box.y + box.h * 0.17);
    ctx.lineTo(box.x + padX + lineW, box.y + box.h * 0.17);
    ctx.stroke();

    ctx.fillStyle = ink;
    if (!showFontName) {
      // Opposite-direction kinetic marquee character lines!
      const fontSize = Math.round(box.w * 0.095);
      ctx.font = `600 ${fontSize}px ${config.headingFont}, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      const lines = [
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        "abcdefghijklmnopqrstuvwxyz",
        "1234567890 · !@#$%&*()",
        `${project.brandName.toUpperCase()} · ${project.brandName.toUpperCase()}`,
      ];
      const lineH = fontSize * 1.15;
      const startY = box.y + box.h * 0.25;
      lines.forEach((line, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        const shift = dir * localT * box.w * 0.45;
        const enterY = (1 - easeOutExpo(segmentProgress(localT, i * 0.04, 0.28 + i * 0.04))) * 48;
        ctx.fillText(line, box.x + padX + shift - (dir > 0 ? box.w * 0.25 : 0), startY + i * lineH + enterY);
      });
    } else {
      // Masked baseline slam-up of Giant Font Display Name
      const p = segmentProgress(localT, 0.5, 0.92);
      const fontSize = Math.round(box.w * 0.14);
      ctx.font = `700 ${fontSize}px ${config.headingFont}, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      const titleLines = [
        config.headingFont.split(",")[0].replace(/['"]/g, ""),
        "Display",
        "Identity",
      ];
      const lineH = fontSize * 0.98;
      const startY = box.y + box.h * 0.24;
      titleLines.forEach((word, i) => {
        const wp = easeOutExpo(segmentProgress(p, i * 0.12, 0.55 + i * 0.12));
        ctx.save();
        // Clip each line to its own baseline mask for crisp kinetic reveal!
        ctx.beginPath();
        ctx.rect(box.x, startY + i * lineH - 6, box.w, lineH + 8);
        ctx.clip();
        ctx.fillText(word, box.x + padX, startY + i * lineH + (1 - wp) * lineH);
        ctx.restore();
      });
    }
  });
}

function drawFloatingCardTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  assets: MotionLoadedAssets,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  withClippedTile(ctx, box, colors.dark, radius, () => {
    // Diagonal accent glow strip
    ctx.save();
    ctx.translate(box.x + box.w * 0.5, box.y + box.h * 0.5);
    ctx.rotate(-0.35);
    ctx.fillStyle = withAlpha(colors.accent, 0.14);
    ctx.fillRect(-box.w, -box.h * 0.12, box.w * 2, box.h * 0.24);
    ctx.restore();

    // Two floating brand membership/craft cards sliding vertically
    const drift = Math.sin(localT * Math.PI * 2) * box.h * 0.045;
    const cardW = box.w * 0.74;
    const cardH = cardW * 0.62;

    const cardsData = [
      {
        yOff: -box.h * 0.12 + drift,
        rot: -0.07 + Math.sin(localT * Math.PI * 2) * 0.03,
        bg: colors.accent,
        label: "SIGNATURE MEMBER",
      },
      {
        yOff: box.h * 0.28 - drift * 0.8,
        rot: 0.06 - Math.sin(localT * Math.PI * 2) * 0.03,
        bg: colors.light,
        label: "CRAFT EDITION",
      },
    ];

    cardsData.forEach((card) => {
      const ink = pickInk(card.bg, colors.darkInk, colors.lightInk);
      ctx.save();
      ctx.translate(box.x + box.w * 0.5, box.y + box.h * 0.42 + card.yOff);
      ctx.rotate(card.rot);

      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 14;
      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, cardW * 0.07);
      ctx.fillStyle = card.bg;
      ctx.fill();
      ctx.shadowColor = "transparent";

      // Chip rectangle
      drawRoundedRect(
        ctx,
        -cardW * 0.38,
        -cardH * 0.06,
        cardW * 0.14,
        cardH * 0.22,
        6
      );
      ctx.fillStyle = withAlpha(ink, 0.22);
      ctx.fill();

      // Card Brand Logo / Name
      const cardLogo = isDarkColor(card.bg)
        ? assets.logoWhite || assets.logoFull
        : assets.logoBlack || assets.logoFull;
      if (cardLogo) {
        drawImageContain(
          ctx,
          cardLogo,
          cardW * 0.02,
          -cardH * 0.36,
          cardW * 0.38,
          cardH * 0.34
        );
      } else {
        ctx.fillStyle = ink;
        ctx.font = `700 ${Math.round(cardW * 0.09)}px sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        ctx.fillText(project.brandName.split(" ")[0], cardW * 0.38, -cardH * 0.34);
      }

      // Bottom card caption
      ctx.fillStyle = withAlpha(ink, 0.72);
      ctx.font = `600 ${Math.round(cardW * 0.048)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(card.label, -cardW * 0.38, cardH * 0.36);

      ctx.restore();
    });
  });
}

function drawBrandValuesRollerTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  config: MotionReelConfig,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const bg = colors.accent;
  const ink = pickInk(bg, colors.darkInk, colors.lightInk);
  const words =
    config.values.filter(Boolean).length >= 3
      ? config.values.filter(Boolean)
      : ["Craft", "Bold", "Human", "Modern", "Timeless"];

  withClippedTile(ctx, box, bg, radius, () => {
    const activeFloat = localT * (words.length - 1);
    const stepH = box.h * 0.175;
    const centerY = box.y + box.h * 0.5;
    const baseSize = Math.round(box.w * 0.135);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    words.forEach((word, idx) => {
      const dist = idx - activeFloat;
      const absDist = Math.abs(dist);
      const y = centerY + dist * stepH;
      const opacity = clamp01(1 - absDist * 0.42);
      const scale = 1 - Math.min(absDist, 2) * 0.08;
      const weight = absDist < 0.45 ? 700 : 500;

      ctx.save();
      ctx.translate(box.x + box.w / 2, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = withAlpha(ink, Math.max(0.14, opacity));
      ctx.font = `${weight} ${baseSize}px ${config.headingFont}, system-ui, sans-serif`;
      ctx.fillText(word, 0, 0);
      ctx.restore();
    });
  });
}

function drawAppDockFocusTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  assets: MotionLoadedAssets,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  withClippedTile(ctx, box, colors.dark, radius, () => {
    const dockW = box.w * 0.8;
    const dockH = box.h * 0.24;
    const dockX = box.x + (box.w - dockW) / 2;
    const dockY = box.y + box.h * 0.44;
    const bounce = Math.sin(localT * Math.PI * 2) * box.h * 0.018;

    // Tooltip pill ("Your Brand")
    const pillW = box.w * 0.34;
    const pillH = box.h * 0.068;
    const pillX = box.x + (box.w - pillW) / 2;
    const pillY = dockY - pillH - box.h * 0.055 + bounce;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `500 ${Math.round(pillH * 0.45)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      project.brandName.split(" ")[0],
      pillX + pillW / 2,
      pillY + pillH / 2
    );

    // Glass Dock Container
    drawRoundedRect(ctx, dockX, dockY, dockW, dockH, dockH * 0.32);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const iconS = dockH * 0.68;
    const midY = dockY + (dockH - iconS) / 2;
    const spacing = dockW * 0.06;

    // Left neutral app
    drawRoundedRect(ctx, dockX + spacing, midY, iconS, iconS, iconS * 0.24);
    ctx.fillStyle = colors.light;
    ctx.fill();
    ctx.fillStyle = colors.dark;
    ctx.beginPath();
    ctx.arc(
      dockX + spacing + iconS / 2,
      midY + iconS / 2,
      iconS * 0.22,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Center highlighted Brand App
    const centerS = iconS * 1.14;
    const centerX = box.x + (box.w - centerS) / 2;
    const centerY = dockY + (dockH - centerS) / 2 + bounce * 0.6;
    ctx.save();
    ctx.shadowColor = withAlpha(colors.accent, 0.45);
    ctx.shadowBlur = 24;
    drawRoundedRect(ctx, centerX, centerY, centerS, centerS, centerS * 0.24);
    ctx.fillStyle = colors.accent;
    ctx.fill();
    ctx.shadowColor = "transparent";

    const dockLogo = isDarkColor(colors.accent)
      ? assets.logoWhite || assets.logoFull
      : assets.logoBlack || assets.logoFull;
    if (dockLogo) {
      drawImageContain(
        ctx,
        dockLogo,
        centerX + centerS * 0.14,
        centerY + centerS * 0.14,
        centerS * 0.72,
        centerS * 0.72
      );
    }
    ctx.restore();

    // Right Calendar/Spec app
    const rightX = dockX + dockW - spacing - iconS;
    drawRoundedRect(ctx, rightX, midY, iconS, iconS, iconS * 0.24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.fillStyle = colors.dark;
    ctx.font = `700 ${Math.round(iconS * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CI", rightX + iconS / 2, midY + iconS / 2 + 1);
  });
}

function drawMockupCarouselTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  project: BrandProject,
  assets: MotionLoadedAssets,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  withClippedTile(ctx, box, colors.dark, radius, () => {
    const slideProgress = easeInOutQuart(segmentProgress(localT, 0.18, 0.82));
    const cardW = box.w * 0.74;
    const cardH = box.h * 0.76;
    const gap = box.w * 0.06;
    const startX = box.x + (box.w - cardW) / 2 - slideProgress * (cardW + gap);
    const cardY = box.y + (box.h - cardH) / 2;

    // Card 1: Real Mockup Photo (or stylized editorial poster)
    ctx.save();
    drawRoundedRect(ctx, startX, cardY, cardW, cardH, 16);
    ctx.clip();
    const photo = assets.mockups[0];
    if (photo) {
      drawImageCover(
        ctx,
        photo,
        startX,
        cardY,
        cardW,
        cardH,
        1.06 + localT * 0.08
      );
      const scrim = ctx.createLinearGradient(0, cardY + cardH * 0.4, 0, cardY + cardH);
      scrim.addColorStop(0, "rgba(0,0,0,0)");
      scrim.addColorStop(1, "rgba(0,0,0,0.72)");
      ctx.fillStyle = scrim;
      ctx.fillRect(startX, cardY, cardW, cardH);
    } else {
      ctx.fillStyle = colors.secondary;
      ctx.fillRect(startX, cardY, cardW, cardH);
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(cardW * 0.082)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    drawWrappedText(
      ctx,
      project.tagline || project.brandName,
      startX + cardW * 0.08,
      cardY + cardH * 0.84,
      cardW * 0.84,
      cardW * 0.098
    );
    ctx.restore();

    // Card 2: Swiss Metric / Brand Score Poster Card (like Kollab "85%")
    const card2X = startX + cardW + gap;
    ctx.save();
    drawRoundedRect(ctx, card2X, cardY, cardW, cardH, 16);
    ctx.clip();
    ctx.fillStyle = colors.light;
    ctx.fillRect(card2X, cardY, cardW, cardH);

    const ink = pickInk(colors.light, colors.darkInk, "#FFFFFF");
    ctx.fillStyle = withAlpha(ink, 0.55);
    ctx.font = `600 ${Math.round(cardW * 0.05)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("IDENTITY SCORE", card2X + cardW / 2, cardY + cardH * 0.16);

    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(cardW * 0.28)}px system-ui, sans-serif`;
    ctx.fillText(
      `${project.analysis?.overallScore || 94}%`,
      card2X + cardW / 2,
      cardY + cardH * 0.34
    );

    ctx.fillStyle = withAlpha(ink, 0.72);
    ctx.font = `500 ${Math.round(cardW * 0.052)}px system-ui, sans-serif`;
    ctx.fillText(
      "Brand Consistency",
      card2X + cardW / 2,
      cardY + cardH * 0.68
    );

    // Mini pill CTA
    const btnW = cardW * 0.46;
    const btnH = cardH * 0.095;
    drawRoundedRect(
      ctx,
      card2X + (cardW - btnW) / 2,
      cardY + cardH * 0.8,
      btnW,
      btnH,
      btnH / 2
    );
    ctx.fillStyle = colors.dark;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 ${Math.round(btnH * 0.42)}px system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.fillText(project.brandName.split(" ")[0], card2X + cardW / 2, cardY + cardH * 0.8 + btnH / 2);

    ctx.restore();
  });
}

function drawKineticHeadlineTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  config: MotionReelConfig,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const bg = colors.accent;
  const ink = pickInk(bg, colors.darkInk, colors.lightInk);
  const words = config.headline.trim().split(/\s+/).filter(Boolean);
  const revealCount = Math.max(
    1,
    Math.ceil(easeOutCubic(segmentProgress(localT, 0, 0.68)) * words.length)
  );

  withClippedTile(ctx, box, bg, radius, () => {
    const padX = box.w * 0.08;
    const fontSize = Math.round(box.w * 0.135);
    ctx.fillStyle = ink;
    ctx.font = `700 ${fontSize}px ${config.headingFont}, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    const lineH = fontSize * 1.06;
    // Measure lines for vertical centering
    const allLines: string[] = [];
    let cur = "";
    for (const w of words.slice(0, revealCount)) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > box.w - padX * 2 && cur) {
        allLines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) allLines.push(cur);

    const totalH = allLines.length * lineH;
    const startY = box.y + (box.h - totalH) / 2;
    allLines.forEach((line, idx) => {
      ctx.fillText(line, box.x + box.w / 2, startY + idx * lineH);
    });
  });
}

function drawNotificationStackTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  config: MotionReelConfig,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const cards =
    config.cards.length > 0
      ? config.cards
      : [
          { title: "Primary Palette", subtitle: "Brand System", badge: "100%" },
          { title: "Typography Spec", subtitle: "Display + Body", badge: "READY" },
        ];

  withClippedTile(ctx, box, colors.dark, radius, () => {
    const cardIdx = Math.min(
      cards.length - 1,
      Math.floor(localT * cards.length)
    );
    const subT = (localT * cards.length) % 1;
    const pop = easeOutBack(segmentProgress(subT, 0, 0.32));
    const card = cards[cardIdx];

    const cw = box.w * 0.82;
    const ch = box.h * 0.22;
    const cx = box.x + (box.w - cw) / 2;
    const cy = box.y + (box.h - ch) / 2;

    // Back stacked shadow cards (depth effect like Kollab 00:06–00:09)
    [2, 1].forEach((layer) => {
      const lw = cw * (1 - layer * 0.08);
      const lx = box.x + (box.w - lw) / 2;
      const ly = cy - layer * ch * 0.16;
      drawRoundedRect(ctx, lx, ly, lw, ch, ch * 0.22);
      ctx.fillStyle = `rgba(255,255,255,${0.26 - layer * 0.08})`;
      ctx.fill();
    });

    // Foreground active card
    ctx.save();
    ctx.translate(cx + cw / 2, cy + ch / 2 + (1 - pop) * 26);
    ctx.scale(0.92 + pop * 0.08, 0.92 + pop * 0.08);

    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, ch * 0.22);
    ctx.fillStyle = "#F8F7F4";
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Left colored avatar dot
    const avR = ch * 0.26;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(-cw / 2 + ch * 0.44, 0, avR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pickInk(colors.accent, colors.darkInk, "#FFFFFF");
    ctx.font = `700 ${Math.round(avR * 0.95)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(card.title.slice(0, 1).toUpperCase(), -cw / 2 + ch * 0.44, 1);

    // Title & Subtitle
    ctx.fillStyle = "#111316";
    ctx.font = `600 ${Math.round(ch * 0.23)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(card.title, -cw / 2 + ch * 0.86, -ch * 0.02);

    ctx.fillStyle = "#6B7280";
    ctx.font = `500 ${Math.round(ch * 0.16)}px monospace`;
    ctx.textBaseline = "top";
    ctx.fillText(card.subtitle, -cw / 2 + ch * 0.86, ch * 0.08);

    // Right badge
    ctx.fillStyle = "#111316";
    ctx.font = `700 ${Math.round(ch * 0.22)}px monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(card.badge, cw / 2 - ch * 0.3, 0);

    ctx.restore();
  });
}

function drawColorPaletteStackTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const swatches = colors.swatches;
  withClippedTile(ctx, box, colors.light, radius, () => {
    const bandH = box.h / Math.min(4.2, Math.max(3, swatches.length));
    const scrollOffset = localT * bandH * swatches.length;
    const totalStackH = bandH * swatches.length;

    // Render 2 cycles so the vertical conveyor loops seamlessly
    for (let repeat = -1; repeat <= 1; repeat++) {
      swatches.forEach((swatch, idx) => {
        const y = box.y + idx * bandH - (scrollOffset % totalStackH) + repeat * totalStackH;
        if (y + bandH < box.y - 2 || y > box.y + box.h + 2) return;

        ctx.fillStyle = swatch.hex;
        ctx.fillRect(box.x, y, box.w, bandH + 1);

        const ink = pickInk(swatch.hex, colors.darkInk, "#FFFFFF");
        ctx.fillStyle = withAlpha(ink, 0.86);
        ctx.font = `600 ${Math.round(box.w * 0.036)}px system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(swatch.name, box.x + box.w * 0.05, y + bandH * 0.14);

        ctx.fillStyle = withAlpha(ink, 0.62);
        ctx.font = `500 ${Math.round(box.w * 0.032)}px monospace`;
        ctx.textAlign = "right";
        ctx.fillText(
          swatch.hex.toUpperCase(),
          box.x + box.w * 0.95,
          y + bandH * 0.14
        );
      });
    }
  });
}

function drawBrandStatementTile(
  ctx: CanvasRenderingContext2D,
  box: TileBox,
  localT: number,
  config: MotionReelConfig,
  colors: ReturnType<typeof resolveBrandColors>,
  radius: number
) {
  const lines = config.statementLines;
  const idx = Math.min(2, Math.floor(localT * 3));
  const subT = (localT * 3) % 1;
  const bg = idx === 0 ? colors.dark : colors.accent;
  const ink = pickInk(bg, colors.darkInk, colors.lightInk);

  withClippedTile(ctx, box, bg, radius, () => {
    const enter = easeOutCubic(segmentProgress(subT, 0, 0.35));
    const exit = 1 - easeOutCubic(segmentProgress(subT, 0.82, 1));
    const alpha = Math.min(enter, exit);

    ctx.save();
    ctx.globalAlpha = Math.max(0.05, alpha);
    const fontSize = Math.round(box.w * 0.125);
    ctx.fillStyle = idx === 0 ? colors.accent : ink;
    ctx.font = `700 ${fontSize}px ${config.headingFont}, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const text = lines[idx] || "";
    const words = text.split(/\s+/);
    const wrapped: string[] = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > box.w * 0.82 && cur) {
        wrapped.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) wrapped.push(cur);

    const lh = fontSize * 1.1;
    const startY = box.y + box.h / 2 - ((wrapped.length - 1) * lh) / 2 + (1 - enter) * 28;
    wrapped.forEach((l, i) => {
      ctx.fillText(l, box.x + box.w / 2, startY + i * lh);
    });
    ctx.restore();
  });
}

// --- Main Deterministic Frame Renderer ---

export function renderBentoMotionFrame(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  project: BrandProject,
  config: MotionReelConfig,
  assets: MotionLoadedAssets
) {
  if (config.presetId === "vector-precision") {
    renderVectorBlueprintFrame(ctx, progress01, project, config, assets);
    return;
  }
  if (config.presetId === "kinetic-editorial") {
    renderKineticEditorialFrame(ctx, progress01, project, config, assets);
    return;
  }
  if (config.presetId === "liquid-lookbook") {
    renderLiquidLookbookFrame(ctx, progress01, project, config, assets);
    return;
  }
  if (config.presetId === "dark-spotlight") {
    renderDarkSpotlightFrame(ctx, progress01, project, config, assets);
    return;
  }

  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const t = ((progress01 % 1) + 1) % 1;
  const colors = resolveBrandColors(project.palette);
  const gutter = Math.round(Math.min(W, H) * 0.022);
  const tileRadius = Math.round(Math.min(W, H) * 0.016);

  // Clean Swiss White Canvas Backdrop (forms the crisp Bento gutters)
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Determine Act (0..0.34 = Act 1, 0.34..0.67 = Act 2, 0.67..1.0 = Act 3)
  const act1End = 0.34;
  const act2End = 0.67;

  // Smooth cross-slide transition helper
  const innerW = W - gutter * 2;
  const innerH = H - gutter * 2;
  const isLandscape = config.aspectRatio === "16:9";

  const drawAct1 = (localT: number, offsetX = 0) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    // Living morphing bento splits (cells smoothly shift proportions as scene progresses!)
    const splitShift = easeInOutExpo(segmentProgress(localT, 0.32, 0.62)) * 0.09;
    if (isLandscape) {
      const leftW = Math.round(innerW * (0.44 - splitShift * 0.5));
      const rightW = innerW - leftW - gutter;
      const halfH = Math.round((innerH - gutter) * (0.48 + splitShift));

      drawLogoFlipTile(
        ctx,
        { x: gutter, y: gutter, w: leftW, h: halfH },
        localT,
        project,
        assets,
        colors,
        tileRadius
      );
      drawPhoneAppIconTile(
        ctx,
        { x: gutter, y: gutter + halfH + gutter, w: leftW, h: innerH - halfH - gutter },
        localT,
        project,
        assets,
        colors,
        tileRadius
      );
      drawTypographyShowcaseTile(
        ctx,
        { x: gutter + leftW + gutter, y: gutter, w: rightW, h: innerH },
        localT,
        project,
        config,
        colors,
        tileRadius
      );
    } else {
      const topH = Math.round(innerH * (0.44 + splitShift));
      const botH = innerH - topH - gutter;
      const halfW = Math.round((innerW - gutter) * (0.48 + splitShift * 0.6));

      drawLogoFlipTile(
        ctx,
        { x: gutter, y: gutter, w: halfW, h: topH },
        localT,
        project,
        assets,
        colors,
        tileRadius
      );
      drawPhoneAppIconTile(
        ctx,
        { x: gutter + halfW + gutter, y: gutter, w: innerW - halfW - gutter, h: topH },
        localT,
        project,
        assets,
        colors,
        tileRadius
      );
      drawTypographyShowcaseTile(
        ctx,
        { x: gutter, y: gutter + topH + gutter, w: innerW, h: botH },
        localT,
        project,
        config,
        colors,
        tileRadius
      );
    }
    ctx.restore();
  };

  const drawAct2 = (localT: number, offsetX = 0) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    const shiftX = Math.sin(localT * Math.PI) * 0.06;
    const shiftY = Math.cos(localT * Math.PI) * 0.04;
    const halfW = Math.round((innerW - gutter) * (0.5 + shiftX));
    const halfH = Math.round((innerH - gutter) * (0.5 + shiftY));

    drawFloatingCardTile(
      ctx,
      { x: gutter, y: gutter, w: halfW, h: halfH },
      localT,
      project,
      assets,
      colors,
      tileRadius
    );
    drawBrandValuesRollerTile(
      ctx,
      { x: gutter + halfW + gutter, y: gutter, w: innerW - halfW - gutter, h: halfH },
      localT,
      config,
      colors,
      tileRadius
    );
    drawAppDockFocusTile(
      ctx,
      { x: gutter, y: gutter + halfH + gutter, w: halfW, h: innerH - halfH - gutter },
      localT,
      project,
      assets,
      colors,
      tileRadius
    );
    drawMockupCarouselTile(
      ctx,
      {
        x: gutter + halfW + gutter,
        y: gutter + halfH + gutter,
        w: innerW - halfW - gutter,
        h: innerH - halfH - gutter,
      },
      localT,
      project,
      assets,
      colors,
      tileRadius
    );
    ctx.restore();
  };

  const drawAct3 = (localT: number, offsetX = 0) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    const halfW = Math.round((innerW - gutter) / 2);
    const topH = Math.round(innerH * (isLandscape ? 0.5 : 0.48));
    const botH = innerH - topH - gutter;

    drawKineticHeadlineTile(
      ctx,
      { x: gutter, y: gutter, w: halfW, h: topH },
      localT,
      config,
      colors,
      tileRadius
    );
    drawNotificationStackTile(
      ctx,
      { x: gutter + halfW + gutter, y: gutter, w: innerW - halfW - gutter, h: topH },
      localT,
      config,
      colors,
      tileRadius
    );
    drawColorPaletteStackTile(
      ctx,
      { x: gutter, y: gutter + topH + gutter, w: halfW, h: botH },
      localT,
      colors,
      tileRadius
    );
    drawBrandStatementTile(
      ctx,
      { x: gutter + halfW + gutter, y: gutter + topH + gutter, w: innerW - halfW - gutter, h: botH },
      localT,
      config,
      colors,
      tileRadius
    );
    ctx.restore();
  };

  // Seamless horizontal Bento Camera Pan between Acts
  const transDur = 0.055;
  if (t < act1End - transDur) {
    drawAct1(t / act1End, 0);
  } else if (t < act1End) {
    const p = easeInOutQuart((t - (act1End - transDur)) / transDur);
    drawAct1(1, -p * W);
    drawAct2(0, (1 - p) * W);
  } else if (t < act2End - transDur) {
    drawAct2((t - act1End) / (act2End - act1End), 0);
  } else if (t < act2End) {
    const p = easeInOutQuart((t - (act2End - transDur)) / transDur);
    drawAct2(1, -p * W);
    drawAct3(0, (1 - p) * W);
  } else if (t < 1 - transDur) {
    drawAct3((t - act2End) / (1 - act2End), 0);
  } else {
    // Seamless loop back into Act 1!
    const p = easeInOutQuart((t - (1 - transDur)) / transDur);
    drawAct3(1, -p * W);
    drawAct1(0, (1 - p) * W);
  }

  // Optional subtle studio watermark
  if (config.showWatermark && project.studioName) {
    ctx.save();
    ctx.fillStyle = "rgba(17,19,22,0.45)";
    ctx.font = `600 ${Math.round(Math.min(W, H) * 0.014)}px monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      `${project.studioName.toUpperCase()} · BRAND MOTION`,
      W - gutter * 1.4,
      H - gutter * 0.22
    );
    ctx.restore();
  }
}

// --- Client-side Real-Time HD Video Exporter (MP4 / WebM + Optional Audio Mux) ---

export function pickSupportedVideoMimeType(withAudio = false): {
  mimeType: string;
  extension: "mp4" | "webm";
} {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", extension: "webm" };
  }
  const candidates: Array<{ mimeType: string; extension: "mp4" | "webm" }> = withAudio
    ? [
        { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
        { mimeType: "video/mp4", extension: "mp4" },
        { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
        { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
        { mimeType: "video/webm", extension: "webm" },
      ]
    : [
        { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4" },
        { mimeType: "video/mp4", extension: "mp4" },
        { mimeType: "video/webm;codecs=vp9", extension: "webm" },
        { mimeType: "video/webm;codecs=vp8", extension: "webm" },
        { mimeType: "video/webm", extension: "webm" },
      ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", extension: "webm" };
}

export async function exportMotionReelVideo(options: {
  project: BrandProject;
  config: MotionReelConfig;
  assets: MotionLoadedAssets;
  audioUrl?: string | null;
  audioVolume?: number;
  onProgress?: (percent: number) => void;
}): Promise<{ blob: Blob; extension: "mp4" | "webm" }> {
  const {
    project,
    config,
    assets,
    audioUrl,
    audioVolume = 0.8,
    onProgress,
  } = options;
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];
  const hasAudio = Boolean(audioUrl);
  const { mimeType, extension } = pickSupportedVideoMimeType(hasAudio);

  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder is not supported in this browser");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not initialize 2D canvas for video export");

  const videoStream = canvas.captureStream(config.fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  let audioEl: HTMLAudioElement | null = null;

  if (audioUrl) {
    try {
      audioEl = new Audio(audioUrl);
      audioEl.crossOrigin = "anonymous";
      audioEl.loop = true;
      audioEl.currentTime = 0;

      audioCtx = new AudioContext();
      const source = audioCtx.createMediaElementSource(audioEl);
      const gain = audioCtx.createGain();
      gain.gain.value = Math.max(0, Math.min(1, audioVolume));
      const dest = audioCtx.createMediaStreamDestination();

      source.connect(gain);
      gain.connect(dest);

      tracks.push(...dest.stream.getAudioTracks());
      await audioCtx.resume();
      await audioEl.play();
    } catch {
      // If audio decode/playback fails, proceed cleanly with video-only track
      if (audioEl) {
        audioEl.pause();
        audioEl = null;
      }
      if (audioCtx) {
        void audioCtx.close();
        audioCtx = null;
      }
    }
  }

  const combinedStream = new MediaStream(tracks);
  const recorder = new MediaRecorder(combinedStream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 10_000_000,
    ...(hasAudio ? { audioBitsPerSecond: 192_000 } : {}),
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("Video recording failed"));
    recorder.onstop = () => {
      resolve(
        new Blob(chunks, {
          type: mimeType || (extension === "mp4" ? "video/mp4" : "video/webm"),
        })
      );
    };
  });

  recorder.start(100);
  const durationMs = config.durationSec * 1000;
  const startTime = performance.now();

  try {
    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = clamp01(elapsed / durationMs);
        renderBentoMotionFrame(ctx, progress, project, config, assets);
        onProgress?.(Math.round(progress * 98));

        if (elapsed < durationMs) {
          requestAnimationFrame(tick);
        } else {
          // Render exact closing loop frame
          renderBentoMotionFrame(ctx, 1, project, config, assets);
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  } finally {
    recorder.stop();
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    if (audioCtx) {
      void audioCtx.close();
    }
  }

  const blob = await stopPromise;
  onProgress?.(100);
  return { blob, extension };
}
