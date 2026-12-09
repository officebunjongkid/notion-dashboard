import type { BrandColor, BrandProject } from "./types";
import {
  ASPECT_DIMENSIONS,
  type MotionLoadedAssets,
  type MotionReelConfig,
} from "./motion-engine";

export type MotionPresetId =
  | "bento-swiss"
  | "vector-precision"
  | "kinetic-editorial"
  | "liquid-lookbook"
  | "dark-spotlight";

export interface MotionPresetMeta {
  id: MotionPresetId;
  name: string;
  nameTh: string;
  reference: string;
  descTh: string;
  descEn: string;
  acts: [string, string, string];
  actsTh: [string, string, string];
}

export const MOTION_PRESETS: MotionPresetMeta[] = [
  {
    id: "bento-swiss",
    name: "Bento Grid",
    nameTh: "Bento Grid (กริดโมดูลาร์)",
    reference: "Kollab Style",
    descTh: "กริดสวิสขยับสัดส่วนได้ ม่านสลับสี โลโก้ ฟอนต์วิ่ง คีย์เวิร์ด แถบสี และ Mockup",
    descEn: "Morphing Swiss bento grid with curtain wipes, kinetic marquee type & palette conveyor",
    acts: ["01 Logo & Type", "02 Values & Cards", "03 Palette & Copy"],
    actsTh: ["01 โลโก้ & ฟอนต์", "02 คีย์เวิร์ด & Mockup", "03 คู่สี & สโลแกน"],
  },
  {
    id: "vector-precision",
    name: "Vector Blueprint",
    nameTh: "Vector Blueprint (กริด & เคอร์เซอร์)",
    reference: "Acrea / Framer / Newnix",
    descTh: "ซูมเวกเตอร์ Anchor 450% → เคอร์เซอร์ลากกรอบ → แท่งสี HEX เด้งสลับ → Scanline & 3D Phone",
    descEn: "450% macro bezier zoom, cursor-drag blueprint, slamming HEX bars, scanline & 3D phone",
    acts: ["01 Macro & Cursor", "02 Scope & HEX Bars", "03 Scanline & Phone"],
    actsTh: ["01 ซูมเวกเตอร์ & เคอร์เซอร์", "02 สโคป & แท่งสี HEX", "03 Scanline & 3D Phone"],
  },
  {
    id: "kinetic-editorial",
    name: "Kinetic Story",
    nameTh: "Kinetic Story (เล่าเรื่อง & แท็กป้าย)",
    reference: "iBrandlabs Style",
    descTh: "สแลมคำจังหวะเร็ว หน้าปัดเข็มนับถอยหลัง 3 หกเหลี่ยม แท็กแคปซูลบินเข้า และวงรีวาดมือ",
    descEn: "Snappy word slams, sweeping dial & countdown, 3 hex pillars, flying pills & oval highlight",
    acts: ["01 Slam & Dial", "02 Hex & Flying Pills", "03 Oval & Outro"],
    actsTh: ["01 สแลมคำ & หน้าปัด", "02 หกเหลี่ยม & แท็กบิน", "03 วงไฮไลต์ & ปิดท้าย"],
  },
  {
    id: "liquid-lookbook",
    name: "Liquid Lookbook",
    nameTh: "Liquid Lookbook (บล็อบ & กริดภาพ)",
    reference: "Vessi Style",
    descTh: "บล็อบยืดรวมตัว ลูกศรวิ่งไล่น้ำหนักฟอนต์ แคปซูลเชื่อมดัมเบล กริด Parallax & แฟลชไอคอน",
    descEn: "Merging liquid blobs, animated weight ladder, connected dumbbell pills, parallax grid & icon flashes",
    acts: ["01 Blob & Ladder", "02 Dumbbell & Strip", "03 Parallax & Flash"],
    actsTh: ["01 บล็อบ & น้ำหนักฟอนต์", "02 แคปซูล & แถบฟิล์ม", "03 กริด Parallax & แฟลช"],
  },
  {
    id: "dark-spotlight",
    name: "Dark Spotlight",
    nameTh: "Dark Spotlight (ดาร์กลักชัวรี)",
    reference: "Framer Dark Style",
    descTh: "ลำแสงไขว้ 3D Emblem คลื่นแสง เมนู Glass UI เลื่อนคลิก แฟลชคัต & สปอตไลต์ปิดท้าย",
    descEn: "Crossing light beams, pulsing holo-emblem, animated glass command menu, strobe cuts & spotlight",
    acts: ["01 Beams & Emblem", "02 Glass UI & Strobe", "03 3D Mockup & Cone"],
    actsTh: ["01 ลำแสง & โลโก้ 3D", "02 เมนู Glass & แฟลช", "03 Mockup & สปอตไลต์"],
  },
];

// --- Shared Color & High-Punch Easing Helpers ---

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

function isDark(hex: string): boolean {
  return getLuminance(hex) < 0.42;
}

function withAlpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function seg(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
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
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function springSnap(t: number): number {
  const c = clamp01(t);
  return 1 - Math.exp(-7.5 * c) * Math.cos(10.5 * c);
}

function pickColors(palette: BrandColor[]) {
  const byRole = (role: BrandColor["role"]) =>
    palette.find((c) => c.role === role)?.hex;
  const sorted = [...palette].sort(
    (a, b) => getLuminance(a.hex) - getLuminance(b.hex)
  );
  const darkest = sorted[0]?.hex || "#141816";
  const lightest = sorted[sorted.length - 1]?.hex || "#F4F2ED";
  const primary = byRole("primary") || darkest;
  const accent =
    byRole("accent") ||
    palette.find((c) => c.hex !== darkest && c.hex !== lightest)?.hex ||
    "#2563EB";
  const dark = isDark(primary) ? primary : byRole("dark") || darkest;
  const light = !isDark(lightest) ? lightest : "#F5F4F0";
  const secondary = byRole("secondary") || palette[1]?.hex || accent;
  return {
    primary,
    accent,
    dark,
    light,
    secondary,
    darkInk: "#111316",
    lightInk: "#FFFFFF",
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

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const ir = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
  const br = w / h;
  let dw = w;
  let dh = h;
  if (ir > br) dh = w / ir;
  else dw = h * ir;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1
) {
  const ir = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
  const br = w / h;
  let dw = w * zoom;
  let dh = h * zoom;
  if (ir > br) dw = dh * ir;
  else dh = dw / ir;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawCursorArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size * 0.85, size * 0.36);
  ctx.lineTo(size * 0.45, size * 0.5);
  ctx.lineTo(size * 0.32, size * 0.9);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  arm: number,
  color: string,
  lineWidth: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  ctx.moveTo(x + w, y + h - arm);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - arm, y + h);
  ctx.moveTo(x + arm, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - arm);
  ctx.stroke();
  ctx.restore();
}

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ============================================================================
// PRESET 2: VECTOR BLUEPRINT (8 Snappy Beats — Acrea + Framer + Newnix)
// ============================================================================

export function renderVectorBlueprintFrame(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  project: BrandProject,
  config: MotionReelConfig,
  assets: MotionLoadedAssets
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const t = ((progress01 % 1) + 1) % 1;
  const c = pickColors(project.palette);
  const unit = Math.min(W, H);
  const shortName = project.brandName.split(" ")[0] || project.brandName;

  if (t < 0.14) {
    // BEAT 1: Acrea 450% Macro Vector Wireframe Pan + Glowing Bezier Handles
    const bt = t / 0.14;
    const p = easeInOutExpo(bt);
    ctx.fillStyle = "#141D22";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const scale = 3.6 - p * 1.4;
    ctx.translate(W * (0.62 - p * 0.24), H * (0.58 - p * 0.14));
    ctx.scale(scale, scale);

    ctx.font = `700 ${Math.round(unit * 0.28)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(255,255,255,0.68)";
    ctx.lineWidth = 1.6;
    ctx.strokeText(shortName.toLowerCase(), 0, 0);

    // Animated cyan/accent bezier curve tangent & square anchor points
    const ax = -unit * 0.08;
    const ay = unit * 0.04;
    const handleShift = Math.sin(bt * Math.PI) * unit * 0.03;
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay - unit * 0.12);
    ctx.quadraticCurveTo(ax, ay + handleShift, ax + unit * 0.11, ay);
    ctx.stroke();

    [
      [ax, ay - unit * 0.12],
      [ax + unit * 0.11, ay],
    ].forEach(([px, py]) => {
      ctx.fillStyle = c.accent;
      ctx.fillRect(px - 4, py - 4, 8, 8);
    });
    ctx.restore();
  } else if (t < 0.26) {
    // BEAT 2: Snap Zoom-Out from Outline -> Solid Fill Shutter Wipe
    const bt = (t - 0.14) / 0.12;
    const zoomP = easeOutExpo(bt);
    const wipeP = easeInOutExpo(seg(bt, 0.25, 0.85));

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    const s = 2.1 - zoomP * 1.1;
    ctx.scale(s, s);

    // Outline wordmark transforming to solid fill via left-to-right clip wipe
    ctx.font = `700 ${Math.round(unit * 0.14)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "#111316";
    ctx.lineWidth = 2.5;
    ctx.strokeText(shortName, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W * wipeP, H);
    ctx.clip();
    ctx.fillStyle = "#111316";
    ctx.fillText(shortName, 0, 0);
    ctx.restore();

    // Accent scan bar leading the solid wipe
    if (wipeP > 0.02 && wipeP < 0.98) {
      ctx.fillStyle = c.accent;
      ctx.fillRect(-W / 2 + W * wipeP - 6, -unit * 0.12, 12, unit * 0.24);
    }
    ctx.restore();
  } else if (t < 0.40) {
    // BEAT 3: Framer Blueprint Grid + Cursor Dragging Wireframe Bounding Box!
    const bt = (t - 0.26) / 0.14;
    const dragP = easeOutBack(seg(bt, 0.05, 0.78));
    ctx.fillStyle = c.accent;
    ctx.fillRect(0, 0, W, H);

    // Dashed blueprint coordinate grid
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.34)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    [0.2, 0.5, 0.8].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(W * x, 0);
      ctx.lineTo(W * x, H);
      ctx.stroke();
    });
    [0.25, 0.5, 0.75].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(0, H * y);
      ctx.lineTo(W, H * y);
      ctx.stroke();
    });
    // Diagonal construction guide
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Wireframe box actively dragged open by cursor
    const maxS = unit * 0.48;
    const curS = Math.max(24, maxS * dragP);
    const bx = W / 2 - maxS / 2;
    const by = H / 2 - maxS / 2;

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(bx, by, curS, curS);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, curS, curS);

    // Logo revealed inside dragged selection
    const logo = isDark(c.accent) ? assets.logoWhite || assets.logoFull : assets.logoBlack || assets.logoFull;
    if (logo) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, curS, curS);
      ctx.clip();
      drawContain(ctx, logo, bx + maxS * 0.15, by + maxS * 0.15, maxS * 0.7, maxS * 0.7);
      ctx.restore();
    }

    // Live X/Y dimension badge + Golden Framer Cursor at drag corner
    ctx.fillStyle = "#111316";
    roundedRect(ctx, bx + curS + 14, by + curS - 18, 132, 32, 8);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 16px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.round(curS)}×${Math.round(curS)}`, bx + curS + 80, by + curS - 2);

    drawCursorArrow(ctx, bx + curS, by + curS, unit * 0.055, "#FACC15");
    ctx.restore();
  } else if (t < 0.52) {
    // BEAT 4: Newnix Snapping Corner Brackets [ Tagline ]
    const bt = (t - 0.40) / 0.12;
    const snapP = springSnap(bt);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    // Brackets slam inward from outer edges to tight frame around tagline
    const bw = W * (0.94 - snapP * 0.24);
    const bh = unit * (0.34 - snapP * 0.14);
    drawCornerBrackets(ctx, (W - bw) / 2, (H - bh) / 2, bw, bh, unit * 0.04, c.accent, 7);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    const s = 1.25 - snapP * 0.25;
    ctx.scale(s, s);
    ctx.fillStyle = "#111316";
    ctx.font = `700 ${Math.round(unit * 0.068)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(project.tagline || config.headline.slice(0, 26), 0, 0);
    ctx.restore();
  } else if (t < 0.65) {
    // BEAT 5: Framer Alternating Slam Vertical HEX Color Bars!
    const bt = (t - 0.52) / 0.13;
    ctx.fillStyle = "#E5E7EB";
    ctx.fillRect(0, 0, W, H);

    const swatches = c.swatches.slice(0, 5);
    const barW = Math.min(unit * 0.155, (W * 0.78) / swatches.length);
    const startX = (W - barW * swatches.length) / 2;
    const heights = [0.44, 0.64, 0.52, 0.4, 0.58];

    swatches.forEach((sw, i) => {
      const p = springSnap(seg(bt, i * 0.08, 0.6 + i * 0.08));
      const bh = H * heights[i % heights.length];
      const bx = startX + i * barW;
      const fromTop = i % 2 === 0;
      const targetY = (H - bh) / 2;
      const by = fromTop ? -bh + (targetY + bh) * p : H - (H - targetY) * p;

      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = sw.hex;
      ctx.fillRect(bx, by, barW - 4, bh);
      ctx.shadowColor = "transparent";

      ctx.translate(bx + barW / 2 - 2, by + bh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = isDark(sw.hex) ? "#FFFFFF" : "#111316";
      ctx.font = `700 ${Math.round(barW * 0.22)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.hex.toUpperCase(), 0, 0);
      ctx.restore();
    });
  } else if (t < 0.77) {
    // BEAT 6: Framer Scanline Slit-Scan Wordmark Assembly on Obsidian Black!
    const bt = (t - 0.65) / 0.12;
    const p = easeOutExpo(bt);
    ctx.fillStyle = "#06070A";
    ctx.fillRect(0, 0, W, H);

    // Subtle horizontal scanlines
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    for (let y = 0; y < H; y += 14) {
      ctx.fillRect(0, y, W, 2);
    }

    // Horizontal motion-stretched slices snapping into crisp wordmark
    const slices = 10;
    const textH = unit * 0.16;
    const topY = H / 2 - textH / 2;
    for (let s = 0; s < slices; s++) {
      const sy = topY + (s / slices) * textH;
      const sh = textH / slices + 1;
      const offset = (1 - p) * (s % 2 === 0 ? 1 : -1) * W * 0.45;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, sy, W, sh);
      ctx.clip();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(unit * 0.13)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(project.brandName, W / 2 + offset, H / 2);
      ctx.restore();
    }
  } else if (t < 0.90) {
    // BEAT 7: Newnix 3D Tilted iPhone Splash Screen Reveal!
    const bt = (t - 0.77) / 0.13;
    const p = springSnap(bt);
    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    // Subtle angled background stripe
    ctx.fillStyle = withAlpha(c.accent, 0.14);
    ctx.beginPath();
    ctx.moveTo(0, H * 0.65);
    ctx.lineTo(W, H * 0.35);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(W / 2, H * (0.54 + (1 - p) * 0.45));
    ctx.rotate(-0.08 * (1 - p * 0.4));

    const pw = unit * 0.56;
    const ph = unit * 0.92;
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 20;
    roundedRect(ctx, -pw / 2, -ph / 2, pw, ph, pw * 0.13);
    ctx.fillStyle = "#16181C";
    ctx.fill();
    ctx.shadowColor = "transparent";

    const bz = pw * 0.038;
    roundedRect(ctx, -pw / 2 + bz, -ph / 2 + bz, pw - bz * 2, ph - bz * 2, pw * 0.105);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    // Dynamic Island
    roundedRect(ctx, -pw * 0.16, -ph / 2 + bz + 16, pw * 0.32, 22, 11);
    ctx.fillStyle = "#0A0B0D";
    ctx.fill();

    // Logo centered in phone splash
    const logo = assets.logoFull || assets.logoBlack;
    if (logo) {
      drawContain(ctx, logo, -pw * 0.34, -ph * 0.14, pw * 0.68, ph * 0.24);
    }

    // Pulsing CTA Pill ("Get Started")
    const pulse = 1 + Math.sin(bt * Math.PI * 3) * 0.04;
    ctx.save();
    ctx.translate(0, ph * 0.26);
    ctx.scale(pulse, pulse);
    roundedRect(ctx, -pw * 0.34, -26, pw * 0.68, 52, 26);
    ctx.fillStyle = c.accent;
    ctx.fill();
    ctx.fillStyle = isDark(c.accent) ? "#FFFFFF" : "#111316";
    ctx.font = `700 ${Math.round(pw * 0.068)}px ${config.bodyFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Get Started", 0, 1);
    ctx.restore();

    ctx.restore();
  } else {
    // BEAT 8: Crisp Acrea Trademark Pop Outro
    const bt = (t - 0.90) / 0.10;
    const p = springSnap(bt);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(0.84 + p * 0.16, 0.84 + p * 0.16);
    const logo = assets.logoFull || assets.logoBlack;
    if (logo) {
      drawContain(ctx, logo, -unit * 0.36, -unit * 0.18, unit * 0.72, unit * 0.36);
    } else {
      ctx.fillStyle = "#111316";
      ctx.font = `700 ${Math.round(unit * 0.11)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${project.brandName}™`, 0, 0);
    }
    ctx.restore();
  }
}

// ============================================================================
// PRESET 3: KINETIC EDITORIAL (7 Punchy Beats — iBrandlabs Style)
// ============================================================================

export function renderKineticEditorialFrame(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  project: BrandProject,
  config: MotionReelConfig,
  assets: MotionLoadedAssets
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const t = ((progress01 % 1) + 1) % 1;
  const c = pickColors(project.palette);
  const unit = Math.min(W, H);

  // Clean Editorial Studio White Canvas
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Subtle floating geometric rings
  ctx.save();
  ctx.strokeStyle = withAlpha(c.accent, 0.15);
  ctx.lineWidth = unit * 0.022;
  ctx.beginPath();
  ctx.arc(W * 0.06, H * 0.08 + Math.sin(t * Math.PI * 2) * 18, unit * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W * 0.94, H * 0.92 - Math.sin(t * Math.PI * 2) * 18, unit * 0.24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (t < 0.14) {
    // BEAT 1: Rapid Word-by-Word Kinetic Slam!
    const words = config.headline.split(/\s+/).filter(Boolean).slice(0, 4);
    const idx = Math.min(words.length - 1, Math.floor((t / 0.14) * words.length));
    const subT = ((t / 0.14) * words.length) % 1;
    const p = springSnap(subT);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(1.45 - p * 0.45, 1.45 - p * 0.45);
    ctx.rotate((1 - p) * (idx % 2 === 0 ? -0.06 : 0.06));
    ctx.fillStyle = idx === words.length - 1 ? c.accent : "#111316";
    ctx.font = `800 ${Math.round(unit * 0.135)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(words[idx] || project.brandName, 0, 0);
    ctx.restore();
  } else if (t < 0.28) {
    // BEAT 2: Sweeping Precision Clock Dial + Countdown Ring (iBrandlabs 00:01–00:06!)
    const bt = (t - 0.14) / 0.14;
    const dp = easeInOutExpo(bt);

    const cx = W * 0.18;
    const cy = H * 0.72;
    const r = unit * 0.64;

    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.75, -Math.PI * 0.12);
    ctx.stroke();

    for (let i = 0; i <= 28; i++) {
      const ang = -Math.PI * 0.72 + (i / 28) * Math.PI * 0.56;
      const inner = i % 4 === 0 ? r - 28 : r - 14;
      ctx.strokeStyle = "rgba(17,19,22,0.22)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      ctx.stroke();
    }

    const handAng = -Math.PI * 0.66 + dp * Math.PI * 0.36;
    ctx.strokeStyle = "#111316";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(handAng) * (r + 22), cy + Math.sin(handAng) * (r + 22));
    ctx.stroke();
    ctx.restore();

    // Crisp countdown progress ring top-right
    const rx = W * 0.78;
    const ry = H * 0.26;
    const rr = unit * 0.1;
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - bt));
    ctx.stroke();
    ctx.fillStyle = "#111316";
    ctx.font = `700 ${Math.round(rr * 0.85)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(Math.max(1, Math.ceil((1 - bt) * 3))), rx, ry + 2);

    ctx.fillStyle = "#6B7280";
    ctx.font = `500 ${Math.round(unit * 0.048)}px ${config.bodyFont}, sans-serif`;
    ctx.fillText(config.statementLines[0] || "Every Second Counts", W / 2, H * 0.74);
    ctx.fillStyle = c.accent;
    ctx.font = `italic 700 ${Math.round(unit * 0.08)}px Georgia, serif`;
    ctx.fillText(project.brandName, W / 2, H * 0.83);
  } else if (t < 0.42) {
    // BEAT 3: Viewfinder Audience Focus (5 Silhouettes + Center Lock!)
    const bt = (t - 0.28) / 0.14;
    const p = springSnap(bt);
    const pad = unit * 0.1;
    drawCornerBrackets(ctx, pad, H * 0.16, W - pad * 2, H * 0.68, unit * 0.06, c.accent, 4);

    ctx.fillStyle = "#111316";
    ctx.font = `600 ${Math.round(unit * 0.072)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(config.statementLines[1] || "Your Audience", W / 2, H * 0.3);

    ctx.fillStyle = c.accent;
    ctx.font = `italic 600 ${Math.round(unit * 0.068)}px Georgia, serif`;
    ctx.fillText(project.tagline || "Notices Clarity", W / 2, H * 0.39);

    // 5 stylized person/dot icons with viewfinder snapping onto the center hero
    [-2, -1, 0, 1, 2].forEach((offset) => {
      const isHero = offset === 0;
      const ix = W / 2 + offset * unit * 0.135;
      const iy = H * 0.58;
      const s = isHero ? 0.9 + p * 0.25 : 0.72;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.scale(s, s);
      ctx.fillStyle = isHero ? "#111316" : withAlpha(c.accent, 0.45);
      // Head
      ctx.beginPath();
      ctx.arc(0, -unit * 0.036, unit * 0.028, 0, Math.PI * 2);
      ctx.fill();
      // Shoulders
      ctx.beginPath();
      ctx.arc(0, unit * 0.042, unit * 0.052, Math.PI, 0);
      ctx.fill();
      ctx.restore();

      if (isHero) {
        const bw = unit * (0.24 - p * 0.07);
        drawCornerBrackets(ctx, ix - bw / 2, iy - bw / 2, bw, bw, unit * 0.025, c.accent, 3.5);
      }
    });
  } else if (t < 0.56) {
    // BEAT 4: 3-Pillar Hexagonal Callout Pop with Elbow Leader Lines (iBrandlabs 00:07–00:10!)
    const bt = (t - 0.42) / 0.14;
    const hexCards = config.cards.slice(0, 3);
    const positions = [
      { x: W * 0.3, y: H * 0.38, lx: W * 0.18, ly: H * 0.22 },
      { x: W * 0.7, y: H * 0.38, lx: W * 0.82, ly: H * 0.22 },
      { x: W * 0.5, y: H * 0.64, lx: W * 0.5, ly: H * 0.82 },
    ];

    positions.forEach((pos, i) => {
      const p = springSnap(seg(bt, i * 0.18, 0.58 + i * 0.18));
      if (p <= 0.01) return;
      const card = hexCards[i] || { title: config.values[i] || "Clarity", badge: `0${i + 1}`, subtitle: "" };
      const r = unit * 0.125 * p;

      // Elbow leader line
      ctx.strokeStyle = "#111316";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.lx, pos.ly);
      ctx.stroke();

      // Solid accent hexagon
      ctx.save();
      drawHexagon(ctx, pos.x, pos.y, r);
      ctx.fillStyle = i === 2 ? c.dark : c.accent;
      ctx.fill();

      ctx.fillStyle = isDark(i === 2 ? c.dark : c.accent) ? "#FFFFFF" : "#111316";
      ctx.font = `700 ${Math.round(r * 0.42)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(card.badge || `0${i + 1}`, pos.x, pos.y);
      ctx.restore();

      // Label text
      ctx.fillStyle = "#111316";
      ctx.font = `600 ${Math.round(unit * 0.036)}px ${config.bodyFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(card.title, pos.lx, pos.ly + (i === 2 ? 28 : -20));
    });
  } else if (t < 0.74) {
    // BEAT 5: Flying Alternating Pill Tag Cloud (iBrandlabs 00:14–00:20!)
    const bt = (t - 0.56) / 0.18;
    const pills = [
      ...config.values.filter(Boolean),
      ...config.cards.map((card) => card.title).filter(Boolean),
    ].slice(0, 6);

    const pillH = unit * 0.088;
    const gapY = unit * 0.032;
    const fontSize = Math.round(unit * 0.044);
    ctx.font = `600 ${fontSize}px ${config.bodyFont}, sans-serif`;

    const rows: string[][] = [];
    for (let i = 0; i < pills.length; i += 2) rows.push(pills.slice(i, i + 2));

    const totalH = rows.length * pillH + (rows.length - 1) * gapY;
    const startY = (H - totalH) / 2;

    let gIdx = 0;
    rows.forEach((row, rIdx) => {
      const widths = row.map((txt) => Math.max(unit * 0.25, ctx.measureText(txt).width + unit * 0.1));
      const rowW = widths.reduce((a, b) => a + b, 0) + (row.length - 1) * unit * 0.03;
      let curX = (W - rowW) / 2;
      const py = startY + rIdx * (pillH + gapY);

      row.forEach((txt, cIdx) => {
        const idx = gIdx++;
        const p = springSnap(seg(bt, idx * 0.1, 0.42 + idx * 0.1));
        const pw = widths[cIdx];
        const filled = idx % 2 === 0;
        const flyFrom = idx % 2 === 0 ? -W * 0.55 : W * 0.55;

        ctx.save();
        ctx.translate(curX + pw / 2 + (1 - p) * flyFrom, py + pillH / 2);
        ctx.rotate((1 - p) * (idx % 2 === 0 ? -0.1 : 0.1));
        roundedRect(ctx, -pw / 2, -pillH / 2, pw, pillH, pillH / 2);

        if (filled) {
          ctx.fillStyle = c.accent;
          ctx.fill();
          ctx.fillStyle = isDark(c.accent) ? "#FFFFFF" : "#111316";
        } else {
          ctx.fillStyle = "#FFFFFF";
          ctx.fill();
          ctx.strokeStyle = "#111316";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#111316";
        }
        ctx.font = `600 ${fontSize}px ${config.bodyFont}, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, 0, 1);
        ctx.restore();

        curX += pw + unit * 0.03;
      });
    });
  } else if (t < 0.88) {
    // BEAT 6: Double-Loop Hand-Drawn Accent Oval Highlight!
    const bt = (t - 0.74) / 0.14;
    const tp = easeOutExpo(seg(bt, 0, 0.35));
    const ovalP = easeInOutExpo(seg(bt, 0.18, 0.88));

    const lead = config.statementLines[0] || "Clarity isn't optional.";
    const punch = config.statementLines[2] || "It's Identity.";

    ctx.fillStyle = "#9CA3AF";
    ctx.font = `500 ${Math.round(unit * 0.056)}px ${config.bodyFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = tp;
    ctx.fillText(lead, W / 2, H * 0.43);

    ctx.fillStyle = "#111316";
    ctx.font = `800 ${Math.round(unit * 0.088)}px ${config.headingFont}, sans-serif`;
    ctx.fillText(punch, W / 2, H * 0.54);
    ctx.globalAlpha = 1;

    const tw = ctx.measureText(punch).width;
    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(
      W / 2,
      H * 0.54,
      tw * 0.62,
      unit * 0.095,
      -0.04,
      -Math.PI * 0.9,
      -Math.PI * 0.9 + Math.PI * 2.25 * ovalP
    );
    ctx.stroke();
    ctx.restore();
  } else {
    // BEAT 7: Elastic Logo & Domain Pop Outro
    const bt = (t - 0.88) / 0.12;
    const p = springSnap(bt);
    ctx.save();
    ctx.translate(W / 2, H * 0.46);
    ctx.scale(p, p);
    const logo = assets.logoFull || assets.logoBlack;
    if (logo) {
      drawContain(ctx, logo, -unit * 0.32, -unit * 0.16, unit * 0.64, unit * 0.32);
    } else {
      ctx.fillStyle = "#111316";
      ctx.font = `800 ${Math.round(unit * 0.1)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(project.brandName, 0, 0);
    }
    ctx.restore();

    ctx.fillStyle = "#6B7280";
    ctx.font = `500 ${Math.round(unit * 0.036)}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(`${project.brandName.toLowerCase().replace(/\s+/g, "")}.com`, W / 2, H * 0.66);
  }
}

// ============================================================================
// PRESET 4: LIQUID LOOKBOOK (7 High-Energy Beats — Vessi Style)
// ============================================================================

export function renderLiquidLookbookFrame(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  project: BrandProject,
  config: MotionReelConfig,
  assets: MotionLoadedAssets
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const t = ((progress01 % 1) + 1) % 1;
  const c = pickColors(project.palette);
  const unit = Math.min(W, H);
  const shortName = project.brandName.split(" ")[0] || project.brandName;

  if (t < 0.16) {
    // BEAT 1: Orbiting Liquid Metaball Blobs Merging & Exploding into Brand Wordmark!
    const bt = t / 0.16;
    const mergeP = easeInOutExpo(seg(bt, 0, 0.58));
    const explodeP = easeInOutExpo(seg(bt, 0.58, 1));

    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    // 3 orbiting blobs converging then expanding to fill screen
    const orbitR = unit * 0.22 * (1 - mergeP);
    const baseR = unit * (0.14 + explodeP * 0.95);
    ctx.fillStyle = c.accent;
    [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((ang) => {
      const a = ang + bt * Math.PI * 2.2;
      ctx.beginPath();
      ctx.arc(W / 2 + Math.cos(a) * orbitR, H / 2 + Math.sin(a) * orbitR, baseR, 0, Math.PI * 2);
      ctx.fill();
    });

    if (bt > 0.62) {
      const lp = springSnap(seg(bt, 0.62, 1));
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(lp, lp);
      const logo = isDark(c.accent) ? assets.logoWhite || assets.logoFull : assets.logoBlack || assets.logoFull;
      if (logo) {
        drawContain(ctx, logo, -unit * 0.3, -unit * 0.18, unit * 0.6, unit * 0.36);
      } else {
        ctx.fillStyle = isDark(c.accent) ? "#FFFFFF" : "#111316";
        ctx.font = `900 ${Math.round(unit * 0.13)}px ${config.headingFont}, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName, 0, 0);
      }
      ctx.restore();
    }
  } else if (t < 0.33) {
    // BEAT 2: Animated Weight Ladder (Arrow `→` Jumping Down Thin -> Black + Capsule Stamp!)
    const bt = (t - 0.16) / 0.17;
    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    const weights = [
      { label: "Thin", w: 200 },
      { label: "Ultra Light", w: 300 },
      { label: "Light", w: 300 },
      { label: "Regular", w: 400 },
      { label: "Medium", w: 500 },
      { label: "Semibold", w: 600 },
      { label: "Bold", w: 700 },
      { label: "Black", w: 900 },
    ];
    const activeIdx = Math.min(weights.length - 1, Math.floor(bt * 10));
    const fs = Math.round(unit * 0.088);
    const lineH = fs * 1.12;
    const startY = (H - weights.length * lineH) / 2;

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    weights.forEach((item, i) => {
      const isAct = i === activeIdx;
      ctx.fillStyle = isAct ? c.accent : c.dark;
      ctx.font = `${item.w} ${fs}px ${config.headingFont}, system-ui, sans-serif`;
      const prefix = isAct ? "→ " : "";
      ctx.fillText(`${prefix}${item.label}`, W * (isAct ? 0.12 : 0.09), startY + i * lineH);
    });

    // Vessi-style Double-Circle Dumbbell Stamp (`{Brand}®`) slamming over the ladder
    if (bt > 0.56) {
      const sp = springSnap(seg(bt, 0.56, 0.9));
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(sp, sp);
      const r = unit * 0.165;
      const offset = unit * 0.14;
      ctx.fillStyle = c.light;
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(-offset, 0, r, 0, Math.PI * 2);
      ctx.arc(offset, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = c.dark;
      ctx.font = `800 ${Math.round(unit * 0.068)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${shortName}®`, 0, 2);
      ctx.restore();
    }
  } else if (t < 0.48) {
    // BEAT 3: Connected Dumbbell Pill Badges Morphing Colors (Vessi 00:09–00:11!)
    const bt = (t - 0.33) / 0.15;
    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    const pairs = [
      { left: "2026", right: config.values[0] || "NEW", y: 0.28, bg: c.accent },
      { left: config.values[1] || "CRAFT", right: config.values[2] || "BOLD", y: 0.5, bg: c.dark },
      { left: shortName, right: config.values[3] || "IDENTITY", y: 0.72, bg: c.secondary },
    ];

    pairs.forEach((pair, i) => {
      const p = springSnap(seg(bt, i * 0.15, 0.55 + i * 0.15));
      const ph = unit * 0.135;
      const pw = unit * 0.34;
      const gap = unit * 0.04;
      const y = H * pair.y;
      const ink = isDark(pair.bg) ? "#FFFFFF" : "#111316";

      ctx.save();
      ctx.translate(W / 2, y);
      ctx.scale(p, p);

      // Liquid bridge connecting the two pills!
      ctx.fillStyle = pair.bg;
      ctx.fillRect(-gap, -ph * 0.26, gap * 2, ph * 0.52);

      // Left pill
      roundedRect(ctx, -pw - gap * 0.6, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      // Right pill
      roundedRect(ctx, gap * 0.6, -ph / 2, pw, ph, ph / 2);
      ctx.fill();

      ctx.fillStyle = ink;
      ctx.font = `700 ${Math.round(unit * 0.046)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pair.left, -pw / 2 - gap * 0.6, 2);
      ctx.fillText(pair.right, pw / 2 + gap * 0.6, 2);
      ctx.restore();
    });
  } else if (t < 0.62) {
    // BEAT 4: Horizontal Filmstrip Glide Zoom-Out (Vessi 00:12–00:14!)
    const bt = (t - 0.48) / 0.14;
    const p = easeInOutExpo(bt);
    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    const cardW = W * (0.82 - p * 0.36);
    const cardH = cardW * 1.1;
    const gap = unit * 0.035;
    const shiftX = -p * (cardW + gap) * 1.6;

    for (let i = 0; i < 4; i++) {
      const cx = (W - cardW) / 2 + i * (cardW + gap) + shiftX;
      const cy = (H - cardH) / 2;
      ctx.save();
      roundedRect(ctx, cx, cy, cardW, cardH, 22);
      ctx.clip();
      if (assets.mockups.length > 0 && i % 2 === 0) {
        drawCover(ctx, assets.mockups[i % assets.mockups.length], cx, cy, cardW, cardH, 1.08);
      } else {
        const sw = c.swatches[i % c.swatches.length];
        ctx.fillStyle = sw.hex;
        ctx.fillRect(cx, cy, cardW, cardH);
        ctx.fillStyle = isDark(sw.hex) ? "#FFFFFF" : "#111316";
        ctx.font = `800 ${Math.round(cardW * 0.14)}px ${config.headingFont}, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(config.values[i % config.values.length] || sw.name, cx + cardW / 2, cy + cardH / 2);
      }
      ctx.restore();
    }
  } else if (t < 0.78) {
    // BEAT 5: True Opposite-Direction Parallax 3×5 Masonry Lookbook Grid!
    const bt = (t - 0.62) / 0.16;
    ctx.fillStyle = c.light;
    ctx.fillRect(0, 0, W, H);

    const cols = config.aspectRatio === "16:9" ? 4 : 3;
    const gap = Math.round(unit * 0.02);
    const cellW = (W - gap * (cols + 1)) / cols;
    const cellH = cellW * 1.08;

    for (let col = 0; col < cols; col++) {
      const dir = col % 2 === 0 ? -1 : 1;
      const scrollY = dir * bt * cellH * 1.8 - (dir > 0 ? cellH * 1.8 : 0);

      for (let r = 0; r < 6; r++) {
        const idx = r * cols + col;
        const x = gap + col * (cellW + gap);
        const y = gap + r * (cellH + gap) + scrollY;
        if (y + cellH < 0 || y > H) continue;

        ctx.save();
        roundedRect(ctx, x, y, cellW, cellH, 16);
        ctx.clip();
        if (assets.mockups.length > 0 && idx % 2 === 0) {
          drawCover(ctx, assets.mockups[idx % assets.mockups.length], x, y, cellW, cellH, 1.08);
        } else {
          const sw = c.swatches[idx % c.swatches.length];
          ctx.fillStyle = sw.hex;
          ctx.fillRect(x, y, cellW, cellH);
          ctx.fillStyle = isDark(sw.hex) ? "#FFFFFF" : "#111316";
          ctx.font = `700 ${Math.round(cellW * 0.15)}px ${config.headingFont}, sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          ctx.fillText(config.values[idx % config.values.length] || sw.name, x + 16, y + cellH - 18);
        }
        ctx.restore();
      }
    }
  } else if (t < 0.90) {
    // BEAT 6: Rapid-Fire 0.2s Beat-Synced Icon Flash Cuts (Vessi 00:17–00:24!)
    const bt = (t - 0.78) / 0.12;
    const symbols = ["✦", "◈", "▲", "◎", "❖"];
    const idx = Math.min(symbols.length - 1, Math.floor(bt * symbols.length));
    const subT = (bt * symbols.length) % 1;
    const p = springSnap(subT);

    if (assets.mockups.length > 0) {
      drawCover(ctx, assets.mockups[idx % assets.mockups.length], 0, 0, W, H, 1.12 + subT * 0.08);
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = c.swatches[idx % c.swatches.length].hex;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(0.6 + p * 0.55, 0.6 + p * 0.55);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(unit * 0.22)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbols[idx], 0, 0);
    ctx.restore();
  } else {
    // BEAT 7: Kinetic Elastic Brand Lockup Outro
    const bt = (t - 0.90) / 0.10;
    const p = springSnap(bt);
    ctx.fillStyle = c.accent;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(0.75 + p * 0.25, 0.75 + p * 0.25);
    const logo = isDark(c.accent) ? assets.logoWhite || assets.logoFull : assets.logoBlack || assets.logoFull;
    if (logo) {
      drawContain(ctx, logo, -unit * 0.36, -unit * 0.2, unit * 0.72, unit * 0.4);
    } else {
      ctx.fillStyle = isDark(c.accent) ? "#FFFFFF" : "#111316";
      ctx.font = `900 ${Math.round(unit * 0.14)}px ${config.headingFont}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(project.brandName, 0, 0);
    }
    ctx.restore();
  }
}

// ============================================================================
// PRESET 5: DARK SPOTLIGHT (6 Cinematic Beats — Framer Dark Luxury Style)
// ============================================================================

export function renderDarkSpotlightFrame(
  ctx: CanvasRenderingContext2D,
  progress01: number,
  project: BrandProject,
  config: MotionReelConfig,
  assets: MotionLoadedAssets
) {
  const { width: W, height: H } = ASPECT_DIMENSIONS[config.aspectRatio];
  const t = ((progress01 % 1) + 1) % 1;
  const c = pickColors(project.palette);
  const unit = Math.min(W, H);

  ctx.fillStyle = "#06070A";
  ctx.fillRect(0, 0, W, H);

  // Ambient brand radial spotlight
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, unit * 0.03, W * 0.5, H * 0.5, unit * 0.75);
  grad.addColorStop(0, withAlpha(c.accent, 0.34));
  grad.addColorStop(0.55, withAlpha(c.dark, 0.18));
  grad.addColorStop(1, "rgba(6,7,10,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (t < 0.18) {
    // BEAT 1: Twin Crossing Diagonal Light Beams + Rotating Rim-Lit 3D Emblem!
    const bt = t / 0.18;
    const p = easeInOutExpo(bt);

    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.translate(W * (0.5 + dir * (-0.7 + p * 1.4)), H * 0.5);
      ctx.rotate(dir * 0.45);
      const bg = ctx.createLinearGradient(-unit * 0.14, 0, unit * 0.14, 0);
      bg.addColorStop(0, "rgba(255,255,255,0)");
      bg.addColorStop(0.5, withAlpha(c.accent, 0.38));
      bg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(-unit * 0.14, -H, unit * 0.28, H * 2);
      ctx.restore();
    });

    const pop = springSnap(seg(bt, 0.1, 0.8));
    const tiltX = Math.cos(bt * Math.PI * 1.5) * 0.18;
    const bs = unit * 0.4 * pop;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(1 - Math.abs(tiltX), 1);
    ctx.shadowColor = withAlpha(c.accent, 0.65);
    ctx.shadowBlur = 52;
    roundedRect(ctx, -bs / 2, -bs / 2, bs, bs, bs * 0.24);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fill();
    ctx.strokeStyle = withAlpha(c.accent, 0.8);
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.shadowColor = "transparent";

    const logo = assets.logoWhite || assets.logoFull;
    if (logo) drawContain(ctx, logo, -bs * 0.36, -bs * 0.36, bs * 0.72, bs * 0.72);
    ctx.restore();
  } else if (t < 0.34) {
    // BEAT 2: Concentric Holo-Glow Ripples Expanding Behind Logo
    const bt = (t - 0.18) / 0.16;
    [0, 0.33, 0.66].forEach((offset) => {
      const rp = (bt + offset) % 1;
      ctx.strokeStyle = withAlpha(c.accent, (1 - rp) * 0.65);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, unit * (0.14 + rp * 0.55), 0, Math.PI * 2);
      ctx.stroke();
    });

    const logo = assets.logoWhite || assets.logoFull;
    if (logo) {
      const pulse = 1 + Math.sin(bt * Math.PI * 4) * 0.04;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(pulse, pulse);
      drawContain(ctx, logo, -unit * 0.28, -unit * 0.18, unit * 0.56, unit * 0.36);
      ctx.restore();
    }
  } else if (t < 0.52) {
    // BEAT 3: Floating Dark Glass Command Menu with Smooth Gliding Highlight Bar + Cursor!
    const bt = (t - 0.34) / 0.18;
    const items = [
      config.values[0] || "LAUNCH",
      config.values[1] || "CRAFT",
      config.values[2] || "IDENTITY",
      config.values[3] || "SYSTEM",
    ];
    const smoothPos = easeInOutExpo(bt) * (items.length - 1);
    const mw = unit * 0.62;
    const rowH = unit * 0.115;
    const mh = rowH * items.length + 28;
    const mx = (W - mw) / 2;
    const my = (H - mh) / 2;

    roundedRect(ctx, mx, my, mw, mh, 24);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Smoothly gliding active selection pill
    const pillY = my + 14 + smoothPos * rowH;
    roundedRect(ctx, mx + 12, pillY + 4, mw - 24, rowH - 8, 14);
    ctx.fillStyle = c.accent;
    ctx.fill();

    items.forEach((item, i) => {
      const ry = my + 14 + i * rowH;
      const isAct = Math.abs(i - smoothPos) < 0.45;
      ctx.fillStyle = isAct ? (isDark(c.accent) ? "#FFFFFF" : "#111316") : "rgba(255,255,255,0.52)";
      ctx.font = `700 ${Math.round(rowH * 0.38)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(item.toUpperCase(), mx + 36, ry + rowH / 2);
    });

    // Cursor riding the highlight pill
    drawCursorArrow(ctx, mx + mw - 56, pillY + rowH * 0.55, unit * 0.048, "#FFFFFF");
  } else if (t < 0.64) {
    // BEAT 4: Rapid 0.2s High-Contrast Strobe Flash Cuts!
    const bt = (t - 0.52) / 0.12;
    const beats = [
      { bg: c.accent, txt: project.brandName.toUpperCase() },
      { bg: "#06070A", txt: (config.values[0] || "CRAFT").toUpperCase() },
      { bg: "#FFFFFF", txt: (config.values[1] || "BOLD").toUpperCase() },
      { bg: c.accent, txt: (config.statementLines[0] || project.brandName).toUpperCase() },
    ];
    const idx = Math.min(beats.length - 1, Math.floor(bt * beats.length));
    const subT = (bt * beats.length) % 1;
    const beat = beats[idx];

    ctx.fillStyle = beat.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    const s = 1.2 - easeOutExpo(subT) * 0.2;
    ctx.scale(s, s);
    ctx.fillStyle = isDark(beat.bg) ? "#FFFFFF" : "#111316";
    ctx.font = `900 ${Math.round(unit * 0.125)}px ${config.headingFont}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(beat.txt, 0, 0);
    ctx.restore();
  } else if (t < 0.84) {
    // BEAT 5: 3D Floating Glass Mockup Card + Orbiting HUD Spec Pills
    const bt = (t - 0.64) / 0.20;
    const p = springSnap(seg(bt, 0, 0.45));
    const mw = W * 0.78;
    const mh = H * 0.48;
    const mx = (W - mw) / 2;
    const my = H * 0.24 + Math.sin(bt * Math.PI * 2) * 14 + (1 - p) * 60;

    ctx.save();
    ctx.shadowColor = withAlpha(c.accent, 0.45);
    ctx.shadowBlur = 44;
    roundedRect(ctx, mx, my, mw, mh, 26);
    ctx.fillStyle = "#12141A";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.clip();

    if (assets.mockups[0]) {
      drawCover(ctx, assets.mockups[0], mx, my, mw, mh, 1.06 + bt * 0.08);
    } else {
      ctx.fillStyle = c.dark;
      ctx.fillRect(mx, my, mw, mh);
    }
    ctx.restore();

    // Glowing glass border
    roundedRect(ctx, mx, my, mw, mh, 26);
    ctx.strokeStyle = withAlpha(c.accent, 0.65);
    ctx.lineWidth = 3;
    ctx.stroke();

    // Floating HUD spec pill
    const pillW = unit * 0.44;
    const pillH = unit * 0.085;
    roundedRect(ctx, mx + 20, my + mh - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fillStyle = "#111316";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 ${Math.round(pillH * 0.34)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(config.cards[0]?.title || project.brandName, mx + 20 + pillW / 2, my + mh);
  } else {
    // BEAT 6: Top-Down Volumetric Spotlight Cone Closing Lockup!
    const bt = (t - 0.84) / 0.16;
    const p = easeOutExpo(bt);

    const coneGrad = ctx.createLinearGradient(W / 2, 0, W / 2, H * 0.85);
    coneGrad.addColorStop(0, withAlpha(c.accent, 0.45 * p));
    coneGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(W * 0.42, 0);
    ctx.lineTo(W * 0.58, 0);
    ctx.lineTo(W * 0.92, H);
    ctx.lineTo(W * 0.08, H);
    ctx.closePath();
    ctx.fill();

    const logo = assets.logoWhite || assets.logoFull;
    if (logo) {
      ctx.save();
      ctx.translate(W / 2, H * 0.46);
      ctx.scale(0.85 + p * 0.15, 0.85 + p * 0.15);
      drawContain(ctx, logo, -unit * 0.32, -unit * 0.18, unit * 0.64, unit * 0.36);
      ctx.restore();
    }

    ctx.fillStyle = withAlpha("#FFFFFF", 0.72 * p);
    ctx.font = `500 ${Math.round(unit * 0.036)}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(project.tagline || project.brandName, W / 2, H * 0.7);
  }
}
