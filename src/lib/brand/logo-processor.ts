import type { LogoAsset } from "./types";

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

function getTrimmedOpaqueBounds(img: HTMLImageElement): CropRect {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const fallback: CropRect = { sx: 0, sy: 0, sw: natW, sh: natH };

  try {
    // Sample on a bounded canvas (max 512px) for fast alpha bounding-box detection
    const maxSample = 512;
    const scale = Math.min(1, maxSample / Math.max(natW, natH));
    const sw = Math.max(1, Math.round(natW * scale));
    const sh = Math.max(1, Math.round(natH * scale));
    const probe = document.createElement("canvas");
    probe.width = sw;
    probe.height = sh;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return fallback;
    pctx.clearRect(0, 0, sw, sh);
    pctx.drawImage(img, 0, 0, sw, sh);
    const { data } = pctx.getImageData(0, 0, sw, sh);

    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < sh; y++) {
      const rowOffset = y * sw * 4;
      for (let x = 0; x < sw; x++) {
        if (data[rowOffset + x * 4 + 3] > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return fallback;

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    // Only trim if transparent padding wastes >10% of width or height
    if (cropW / sw > 0.9 && cropH / sh > 0.9) return fallback;

    const padX = Math.round(cropW * 0.04);
    const padY = Math.round(cropH * 0.04);
    const rx0 = Math.max(0, minX - padX);
    const ry0 = Math.max(0, minY - padY);
    const rx1 = Math.min(sw - 1, maxX + padX);
    const ry1 = Math.min(sh - 1, maxY + padY);

    return {
      sx: Math.floor(rx0 / scale),
      sy: Math.floor(ry0 / scale),
      sw: Math.max(1, Math.min(natW - Math.floor(rx0 / scale), Math.ceil((rx1 - rx0 + 1) / scale))),
      sh: Math.max(1, Math.min(natH - Math.floor(ry0 / scale), Math.ceil((ry1 - ry0 + 1) / scale))),
    };
  } catch {
    return fallback;
  }
}

function createMonochromePngDataUrl(
  img: HTMLImageElement,
  hexColor: string,
  targetSize = 1024
): string {
  const crop = getTrimmedOpaqueBounds(img);
  const aspect = (crop.sw || 1) / (crop.sh || 1);
  const w = aspect >= 1 ? targetSize : Math.max(1, Math.round(targetSize * aspect));
  const h = aspect >= 1 ? Math.max(1, Math.round(targetSize / aspect)) : targetSize;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  return canvas.toDataURL("image/png");
}

function rasterizeFullPngDataUrl(
  img: HTMLImageElement,
  targetSize = 1024
): string {
  const crop = getTrimmedOpaqueBounds(img);
  const aspect = (crop.sw || 1) / (crop.sh || 1);
  const w = aspect >= 1 ? targetSize : Math.max(1, Math.round(targetSize * aspect));
  const h = aspect >= 1 ? Math.max(1, Math.round(targetSize / aspect)) : targetSize;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  return canvas.toDataURL("image/png");
}

function normalizeSvgMarkup(rawSvg: string): string {
  let svg = rawSvg.trim();
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox=/i.test(svg)) {
    const wMatch = svg.match(/\bwidth=["']([\d.]+)(?:px)?["']/i);
    const hMatch = svg.match(/\bheight=["']([\d.]+)(?:px)?["']/i);
    const w = wMatch ? Number(wMatch[1]) : 512;
    const h = hMatch ? Number(hMatch[1]) : 512;
    svg = svg.replace("<svg", `<svg viewBox="0 0 ${w || 512} ${h || 512}"`);
  }
  return svg;
}

function recolorSvgMarkup(rawSvg: string, hexColor: string): string {
  const normalized = normalizeSvgMarkup(rawSvg);
  const styleBlock = `<style>*:not([fill="none"]):not([fill="transparent"]){fill:${hexColor} !important;} *[stroke]:not([stroke="none"]):not([stroke="transparent"]){stroke:${hexColor} !important;}</style>`;
  let updated = normalized.replace(/(<svg\b[^>]*>)/i, `$1${styleBlock}`);
  updated = updated.replace(
    /\bfill=(["'])(?!none|transparent)([^"']+)\1/gi,
    `fill="${hexColor}"`
  );
  updated = updated.replace(
    /\bstroke=(["'])(?!none|transparent)([^"']+)\1/gi,
    `stroke="${hexColor}"`
  );
  return updated;
}

function svgToDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/"/g, "%22");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export function wrapRasterAsSvg(
  pngDataUrl: string,
  width: number,
  height: number
): string {
  const w = Math.max(1, width || 512);
  const h = Math.max(1, height || 512);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><image href="${pngDataUrl}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/></svg>`;
}

export async function processUploadedLogo(file: File): Promise<LogoAsset> {
  const isSvg =
    file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

  if (isSvg) {
    const rawText = await file.text();
    const svgFull = normalizeSvgMarkup(rawText);
    const svgWhite = recolorSvgMarkup(svgFull, "#FFFFFF");
    const svgBlack = recolorSvgMarkup(svgFull, "#111316");

    const fullUrl = svgToDataUrl(svgFull);
    const imgFull = await loadImageElement(fullUrl);
    const w = imgFull.naturalWidth || imgFull.width || 512;
    const h = imgFull.naturalHeight || imgFull.height || 512;

    const fullPng = rasterizeFullPngDataUrl(imgFull, 1024);
    let whitePng = "";
    let blackPng = "";

    try {
      const imgW = await loadImageElement(svgToDataUrl(svgWhite));
      whitePng = rasterizeFullPngDataUrl(imgW, 1024);
    } catch {
      whitePng = createMonochromePngDataUrl(imgFull, "#FFFFFF", 1024);
    }
    try {
      const imgB = await loadImageElement(svgToDataUrl(svgBlack));
      blackPng = rasterizeFullPngDataUrl(imgB, 1024);
    } catch {
      blackPng = createMonochromePngDataUrl(imgFull, "#111316", 1024);
    }

    if (!whitePng) whitePng = createMonochromePngDataUrl(imgFull, "#FFFFFF", 1024);
    if (!blackPng) blackPng = createMonochromePngDataUrl(imgFull, "#111316", 1024);

    return {
      name: file.name,
      mimeType: "image/svg+xml",
      isSvg: true,
      originalDataUrl: fullUrl,
      rawSvg: svgFull,
      width: w,
      height: h,
      variants: {
        full: fullPng || fullUrl,
        white: whitePng,
        black: blackPng,
        svgFull,
        svgWhite,
        svgBlack,
      },
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width || 512;
  const h = img.naturalHeight || img.height || 512;

  const fullPng = rasterizeFullPngDataUrl(img, 1024);
  const whitePng = createMonochromePngDataUrl(img, "#FFFFFF", 1024);
  const blackPng = createMonochromePngDataUrl(img, "#111316", 1024);

  return {
    name: file.name,
    mimeType: file.type || "image/png",
    isSvg: false,
    originalDataUrl: dataUrl,
    width: w,
    height: h,
    variants: {
      full: fullPng || dataUrl,
      white: whitePng,
      black: blackPng,
      svgFull: wrapRasterAsSvg(fullPng || dataUrl, w, h),
      svgWhite: wrapRasterAsSvg(whitePng, w, h),
      svgBlack: wrapRasterAsSvg(blackPng, w, h),
    },
  };
}

export const DEMO_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="demoG1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4B8BF5"/>
      <stop offset="100%" stop-color="#8B5CF6"/>
    </linearGradient>
    <linearGradient id="demoG2" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#06B6D4"/>
      <stop offset="100%" stop-color="#4B8BF5"/>
    </linearGradient>
  </defs>
  <rect x="28" y="28" width="184" height="184" rx="48" fill="url(#demoG1)"/>
  <path d="M84 156V84h42c19 0 32 10 32 25 0 10-6 18-16 21 12 3 20 12 20 24 0 17-14 27-35 27H84zm26-44h16c8 0 13-4 13-10s-5-10-13-10h-16v20zm0 26h19c9 0 14-4 14-11s-5-11-14-11h-19v22z" fill="#FFFFFF"/>
  <circle cx="170" cy="70" r="14" fill="url(#demoG2)"/>
</svg>`;

export async function createDemoLogoAsset(): Promise<LogoAsset> {
  const blob = new Blob([DEMO_LOGO_SVG], { type: "image/svg+xml" });
  const file = new File([blob], "bunjongkid-demo-logo.svg", {
    type: "image/svg+xml",
  });
  return processUploadedLogo(file);
}
