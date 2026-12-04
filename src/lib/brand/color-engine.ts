import type { BrandColor, ColorRole } from "./types";

export function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function normalizeHex(hex: string): string {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return "#4B8BF5";
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex).slice(1);
  const num = parseInt(norm, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => clampByte(v).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

export function rgbToCmyk(
  r: number,
  g: number,
  b: number
): [number, number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 0.999) {
    return [0, 0, 0, 100];
  }
  const c = ((1 - rn - k) / (1 - k)) * 100;
  const m = ((1 - gn - k) / (1 - k)) * 100;
  const y = ((1 - bn - k) / (1 - k)) * 100;
  return [
    Math.round(c),
    Math.round(m),
    Math.round(y),
    Math.round(k * 100),
  ];
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number
): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return [0, 0, Math.round(l * 100)];
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    case bn:
      h = (rn - gn) / d + 4;
      break;
  }
  h /= 6;
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToRgb(
  h: number,
  s: number,
  l: number
): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = clampByte(ln * 255);
    return [v, v, v];
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return [
    clampByte(hue2rgb(p, q, hn + 1 / 3) * 255),
    clampByte(hue2rgb(p, q, hn) * 255),
    clampByte(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const srgb = c / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(...hexToRgb(hexA));
  const lumB = relativeLuminance(...hexToRgb(hexB));
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
}

export function getReadableTextColor(bgHex: string): string {
  return getContrastRatio(bgHex, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#111316";
}

function colorDistanceSq(
  a: [number, number, number],
  b: [number, number, number]
): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * Extracts dominant non-transparent colors from an HTMLImageElement using
 * deterministic bucket quantization + distance filtering.
 */
export function extractColorsFromImage(
  img: HTMLImageElement,
  count = 5
): string[] {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return ["#4B8BF5"];

  ctx.clearRect(0, 0, size, size);
  const scale = Math.min(size / (img.width || size), size / (img.height || size));
  const dw = Math.max(1, Math.round((img.width || size) * scale));
  const dh = Math.max(1, Math.round((img.height || size) * scale));
  const dx = Math.floor((size - dw) / 2);
  const dy = Math.floor((size - dh) / 2);
  ctx.drawImage(img, dx, dy, dw, dh);

  const { data } = ctx.getImageData(0, 0, size, size);
  const buckets = new Map<
    string,
    { rSum: number; gSum: number; bSum: number; count: number; satScore: number }
  >();
  const allBuckets = new Map<
    string,
    { rSum: number; gSum: number; bSum: number; count: number }
  >();

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existingAll = allBuckets.get(key);
    if (existingAll) {
      existingAll.rSum += r;
      existingAll.gSum += g;
      existingAll.bSum += b;
      existingAll.count += 1;
    } else {
      allBuckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
    }

    const [, s, l] = rgbToHsl(r, g, b);
    // Filter out near-white and near-black background noise for vibrant extraction
    if (l > 94 || l < 7) continue;

    const existing = buckets.get(key);
    const weight = 1 + (s / 100) * 1.6;
    if (existing) {
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.count += 1;
      existing.satScore += weight;
    } else {
      buckets.set(key, {
        rSum: r,
        gSum: g,
        bSum: b,
        count: 1,
        satScore: weight,
      });
    }
  }

  const ranked = Array.from(buckets.values())
    .sort((a, b) => b.satScore - a.satScore)
    .map(
      (b) =>
        [
          Math.round(b.rSum / b.count),
          Math.round(b.gSum / b.count),
          Math.round(b.bSum / b.count),
        ] as [number, number, number]
    );

  const selected: Array<[number, number, number]> = [];
  for (const rgb of ranked) {
    if (selected.every((s) => colorDistanceSq(s, rgb) > 2200)) {
      selected.push(rgb);
      if (selected.length >= count) break;
    }
  }

  // Fallback for monochrome / black-and-white logos
  if (selected.length === 0) {
    const fallbackRanked = Array.from(allBuckets.values())
      .sort((a, b) => b.count - a.count)
      .map(
        (b) =>
          [
            Math.round(b.rSum / b.count),
            Math.round(b.gSum / b.count),
            Math.round(b.bSum / b.count),
          ] as [number, number, number]
      );
    for (const rgb of fallbackRanked) {
      if (selected.every((s) => colorDistanceSq(s, rgb) > 1600)) {
        selected.push(rgb);
        if (selected.length >= count) break;
      }
    }
  }

  if (selected.length === 0) {
    return ["#4B8BF5"];
  }

  return selected.map(([r, g, b]) => rgbToHex(r, g, b));
}

function makeBrandColor(role: ColorRole, name: string, hex: string): BrandColor {
  const norm = normalizeHex(hex);
  const rgb = hexToRgb(norm);
  return {
    id: role,
    role,
    name,
    hex: norm,
    rgb,
    cmyk: rgbToCmyk(...rgb),
  };
}

/**
 * Builds a complete 6-swatch Brand Palette (Primary, Secondary, Accent, Dark, Light, Neutral)
 * using extracted logo colors + smart HSL harmony when fewer colors exist.
 */
export function buildBrandPalette(extractedHexes: string[]): BrandColor[] {
  const primaryHex = normalizeHex(extractedHexes[0] || "#4B8BF5");
  const [pr, pg, pb] = hexToRgb(primaryHex);
  const [ph, ps, pl] = rgbToHsl(pr, pg, pb);

  const secondaryHex = extractedHexes[1]
    ? normalizeHex(extractedHexes[1])
    : rgbToHex(...hslToRgb((ph + 32) % 360, Math.max(35, ps), Math.min(72, Math.max(34, pl))));

  const accentHex = extractedHexes[2]
    ? normalizeHex(extractedHexes[2])
    : rgbToHex(...hslToRgb((ph + 195) % 360, Math.max(48, ps), Math.min(64, Math.max(42, pl + 6))));

  const darkHex = rgbToHex(...hslToRgb(ph, Math.min(28, Math.max(12, ps * 0.35)), 11));
  const lightHex = rgbToHex(...hslToRgb(ph, Math.min(35, Math.max(14, ps * 0.4)), 97));
  const neutralHex = rgbToHex(...hslToRgb(ph, Math.min(18, Math.max(6, ps * 0.2)), 58));

  return [
    makeBrandColor("primary", "Primary Brand", primaryHex),
    makeBrandColor("secondary", "Secondary Support", secondaryHex),
    makeBrandColor("accent", "Accent Highlight", accentHex),
    makeBrandColor("dark", "Deep Surface", darkHex),
    makeBrandColor("light", "Soft Canvas", lightHex),
    makeBrandColor("neutral", "Neutral Slate", neutralHex),
  ];
}

export function updateColorHex(color: BrandColor, newHex: string): BrandColor {
  const norm = normalizeHex(newHex);
  const rgb = hexToRgb(norm);
  return {
    ...color,
    hex: norm,
    rgb,
    cmyk: rgbToCmyk(...rgb),
  };
}
