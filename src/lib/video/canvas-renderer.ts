import {
  VIDEO_ASPECT_DIMENSIONS,
  type MotionStyle,
  type VideoAspectRatio,
  type VideoOverlayConfig,
  type VideoScene,
} from "@/types/video";

export interface LoadedMediaCache {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function getResolvedPromptFontFamily(): string {
  if (typeof window === "undefined") {
    return '"Sukhumvit Set", "Sukhumvit", "Anuphan", -apple-system, BlinkMacSystemFont, sans-serif';
  }
  const bodyFont = getComputedStyle(document.body).fontFamily;
  return bodyFont
    ? `${bodyFont}, "Sukhumvit Set", sans-serif`
    : '"Sukhumvit Set", "Sukhumvit", "Anuphan", -apple-system, BlinkMacSystemFont, sans-serif';
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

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
  if (Number.isNaN(num)) return [13, 17, 26];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function segmentTokensThaiAware(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const seg = new Intl.Segmenter("th", { granularity: "word" });
      return Array.from(seg.segment(clean), (s) => s.segment);
    } catch {
      // Fallback below
    }
  }
  return clean.split(/(\s+)/);
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const seg = new Intl.Segmenter("th", { granularity: "grapheme" });
      return Array.from(seg.segment(text), (s) => s.segment);
    } catch {
      // Fallback below
    }
  }
  return Array.from(text);
}

export function wrapTextThaiAware(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const tokens = segmentTokensThaiAware(para);
    if (tokens.length === 0) continue;

    let current = "";
    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current.trim()) {
          lines.push(current.trim());
          current = token.trimStart();
        } else {
          // Single token wider than maxWidth: split by grapheme safely
          const graphemes = splitGraphemes(token);
          let chunk = "";
          for (const g of graphemes) {
            if (ctx.measureText(chunk + g).width <= maxWidth) {
              chunk += g;
            } else {
              if (chunk) lines.push(chunk);
              chunk = g;
            }
          }
          current = chunk;
        }
      }
    }
    if (current.trim()) {
      lines.push(current.trim());
    }
  }

  return lines;
}

function computeKenBurnsTransform(
  style: MotionStyle,
  progress: number
): { scale: number; offsetXNorm: number; offsetYNorm: number } {
  const eased = easeInOutSine(progress);
  switch (style) {
    case "ken-burns-in":
      return {
        scale: 1 + 0.14 * eased,
        offsetXNorm: 0,
        offsetYNorm: -0.015 * eased,
      };
    case "ken-burns-out":
      return {
        scale: 1.14 - 0.14 * eased,
        offsetXNorm: 0,
        offsetYNorm: 0.015 * (1 - eased),
      };
    case "pan-left":
      return {
        scale: 1.12,
        offsetXNorm: 0.045 * (1 - 2 * eased),
        offsetYNorm: 0,
      };
    case "pan-right":
      return {
        scale: 1.12,
        offsetXNorm: -0.045 * (1 - 2 * eased),
        offsetYNorm: 0,
      };
    case "static":
    case "text-card":
    default:
      return { scale: 1, offsetXNorm: 0, offsetYNorm: 0 };
  }
}

function drawMediaDrawable(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  fitMode: "cover" | "contain-blur",
  motionStyle: MotionStyle,
  sceneProgress: number
) {
  if (srcW <= 0 || srcH <= 0) return;

  const { scale, offsetXNorm, offsetYNorm } = computeKenBurnsTransform(
    motionStyle,
    sceneProgress
  );
  const srcRatio = srcW / srcH;
  const boxRatio = canvasW / canvasH;

  if (fitMode === "contain-blur") {
    // Blurred ambient backdrop
    ctx.save();
    ctx.filter = "blur(28px) brightness(0.55)";
    let bgW = canvasW * 1.1;
    let bgH = canvasH * 1.1;
    if (srcRatio > boxRatio) {
      bgW = bgH * srcRatio;
    } else {
      bgH = bgW / srcRatio;
    }
    ctx.drawImage(
      source,
      (canvasW - bgW) / 2,
      (canvasH - bgH) / 2,
      bgW,
      bgH
    );
    ctx.restore();

    // Foreground sharp contain-fit with subtle motion
    let fgW = canvasW * 0.92;
    let fgH = canvasH * 0.92;
    if (srcRatio > boxRatio) {
      fgH = fgW / srcRatio;
    } else {
      fgW = fgH * srcRatio;
    }
    const scaledW = fgW * scale;
    const scaledH = fgH * scale;
    const dx = (canvasW - scaledW) / 2 + offsetXNorm * canvasW;
    const dy = (canvasH - scaledH) / 2 + offsetYNorm * canvasH;

    ctx.save();
    drawRoundedRect(ctx, dx, dy, scaledW, scaledH, Math.min(canvasW, canvasH) * 0.024);
    ctx.clip();
    ctx.drawImage(source, dx, dy, scaledW, scaledH);
    ctx.restore();
    return;
  }

  // Cover mode with Ken Burns pan/zoom
  let drawW = canvasW * scale;
  let drawH = canvasH * scale;
  if (srcRatio > boxRatio) {
    drawW = drawH * srcRatio;
  } else {
    drawH = drawW / srcRatio;
  }
  const dx = (canvasW - drawW) / 2 + offsetXNorm * canvasW;
  const dy = (canvasH - drawH) / 2 + offsetYNorm * canvasH;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function drawMotionCardBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: VideoScene,
  progress: number
) {
  const bg = scene.bgColor || "#0D111A";
  const accent = scene.accentColor || "#4B8BF5";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle animated ambient glows
  const drift = Math.sin(progress * Math.PI) * 0.06;
  const g1 = ctx.createRadialGradient(
    W * (0.22 + drift),
    H * 0.18,
    0,
    W * (0.22 + drift),
    H * 0.18,
    Math.max(W, H) * 0.65
  );
  g1.addColorStop(0, withAlpha(accent, 0.32));
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(
    W * (0.82 - drift),
    H * 0.84,
    0,
    W * (0.82 - drift),
    H * 0.84,
    Math.max(W, H) * 0.55
  );
  g2.addColorStop(0, withAlpha(accent, 0.18));
  g2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Minimal studio grid lines
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(W, H) * 0.09);
  for (let x = step; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = step; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSceneHeadlineCard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: VideoScene,
  sceneElapsedSec: number,
  fontFamily: string,
  hasVisualMedia: boolean
) {
  const enterP = easeOutCubic(Math.min(1, sceneElapsedSec / 0.35));
  const accent = scene.accentColor || "#4B8BF5";
  const minDim = Math.min(W, H);
  const safePadX = W * 0.09;
  const maxTextW = W - safePadX * 2;

  ctx.save();
  ctx.globalAlpha = 0.85 + 0.15 * enterP;
  const yOffset = (1 - enterP) * minDim * 0.018;

  if (hasVisualMedia) {
    // Upper cinematic gradient scrim so headline pops over footage/photos
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.36);
    topGrad.addColorStop(0, "rgba(6,8,13,0.72)");
    topGrad.addColorStop(1, "rgba(6,8,13,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H * 0.36);
  }

  const badgeText =
    scene.sectionType === "hook"
      ? "HOOK"
      : scene.sectionType === "cta"
      ? "CALL TO ACTION"
      : "STORY";

  const headlineText = scene.headline.trim();
  const titleFontSize = Math.round(
    minDim * (hasVisualMedia ? 0.048 : 0.068)
  );
  ctx.font = `600 ${titleFontSize}px ${fontFamily}`;
  const titleLines = headlineText
    ? wrapTextThaiAware(ctx, headlineText, maxTextW).slice(0, 3)
    : [];

  const lineHeight = titleFontSize * 1.24;
  const centerY = hasVisualMedia ? H * 0.16 : H * 0.44;
  const blockH = titleLines.length * lineHeight;
  const startY =
    (hasVisualMedia ? centerY : centerY - blockH / 2) + yOffset;

  // Section pill badge
  const badgeFontSize = Math.round(minDim * 0.022);
  ctx.font = `600 ${badgeFontSize}px ${fontFamily}`;
  const badgePadX = badgeFontSize * 1.05;
  const badgeW = ctx.measureText(badgeText).width + badgePadX * 2;
  const badgeH = badgeFontSize * 1.9;
  const badgeX = hasVisualMedia ? safePadX : (W - badgeW) / 2;
  const badgeY = startY - badgeH - minDim * 0.026;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = withAlpha(accent, 0.24);
  ctx.fill();
  ctx.strokeStyle = withAlpha(accent, 0.72);
  ctx.lineWidth = Math.max(1.5, minDim * 0.002);
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

  // Headline text
  ctx.font = `600 ${titleFontSize}px ${fontFamily}`;
  ctx.textAlign = hasVisualMedia ? "left" : "center";
  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#FFFFFF";

  titleLines.forEach((line, i) => {
    const tx = hasVisualMedia ? safePadX : W / 2;
    const ty = startY + i * lineHeight;
    ctx.fillText(line, tx, ty);
  });

  // Accent divider bar when standalone motion card
  if (!hasVisualMedia && titleLines.length > 0) {
    const barW = minDim * 0.14;
    const barH = Math.max(4, minDim * 0.006);
    drawRoundedRect(
      ctx,
      (W - barW) / 2,
      startY + titleLines.length * lineHeight + minDim * 0.025,
      barW,
      barH,
      barH / 2
    );
    ctx.fillStyle = accent;
    ctx.shadowBlur = 0;
    ctx.fill();
  }

  ctx.restore();
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  text: string,
  overlay: VideoOverlayConfig,
  accentColor: string,
  sceneElapsedSec: number,
  fontFamily: string
) {
  const clean = text.trim();
  if (!overlay.showSubtitles || !clean) return;

  const minDim = Math.min(W, H);
  const sizeScale =
    overlay.subtitleSize === "sm"
      ? 0.032
      : overlay.subtitleSize === "lg"
      ? 0.048
      : 0.04;
  const fontSize = Math.round(minDim * sizeScale);
  const lineHeight = fontSize * 1.34;
  const maxTextW = W * 0.82;

  ctx.save();
  ctx.globalAlpha = 0.88 + 0.12 * easeOutCubic(Math.min(1, sceneElapsedSec / 0.22));
  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  const lines = wrapTextThaiAware(ctx, clean, maxTextW).slice(0, 3);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const padX = fontSize * 0.85;
  const padY = fontSize * 0.45;
  const boxW = Math.min(W * 0.9, maxLineW + padX * 2);
  const boxH = lines.length * lineHeight + padY * 2;
  const boxX = (W - boxW) / 2;

  let boxY = H * 0.82 - boxH / 2;
  if (overlay.subtitlePosition === "top") {
    boxY = H * 0.14;
  } else if (overlay.subtitlePosition === "center") {
    boxY = (H - boxH) / 2;
  } else {
    // Bottom safe area (slightly higher on 9:16 Reels/TikTok for UI chrome)
    const bottomAnchor = H > W ? 0.78 : 0.84;
    boxY = H * bottomAnchor - boxH / 2;
  }

  if (overlay.subtitleStyle === "pill") {
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.min(boxH / 2, fontSize * 0.6));
    ctx.fillStyle = `rgba(9, 11, 16, ${overlay.subtitleBgOpacity})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (overlay.subtitleStyle === "caption-box") {
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, fontSize * 0.35);
    ctx.fillStyle = `rgba(12, 15, 22, ${Math.min(0.92, overlay.subtitleBgOpacity + 0.1)})`;
    ctx.fill();
    // Accent left strip
    drawRoundedRect(ctx, boxX, boxY, Math.max(6, fontSize * 0.18), boxH, 4);
    ctx.fillStyle = accentColor;
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  lines.forEach((line, idx) => {
    const ty = boxY + padY + lineHeight * (idx + 0.5);
    if (overlay.subtitleStyle === "outline") {
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(4, fontSize * 0.16);
      ctx.strokeStyle = "rgba(0,0,0,0.88)";
      ctx.strokeText(line, W / 2, ty);
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(line, W / 2, ty);
  });

  ctx.restore();
}

function drawBrandLogoOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  overlay: VideoOverlayConfig,
  mediaCache: LoadedMediaCache,
  fontFamily: string
) {
  const minDim = Math.min(W, H);
  const margin = minDim * 0.045;
  const logoImg = overlay.logoDataUrl
    ? mediaCache.images.get(overlay.logoDataUrl)
    : undefined;

  if (overlay.logoPosition !== "none" && logoImg && logoImg.naturalWidth > 0) {
    const maxLogoW = minDim * 0.15 * overlay.logoScale;
    const maxLogoH = minDim * 0.085 * overlay.logoScale;
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    let lw = maxLogoW;
    let lh = lw / ratio;
    if (lh > maxLogoH) {
      lh = maxLogoH;
      lw = lh * ratio;
    }

    let lx = margin;
    let ly = margin;
    if (overlay.logoPosition === "top-right") {
      lx = W - margin - lw;
      ly = margin;
    } else if (overlay.logoPosition === "bottom-right") {
      lx = W - margin - lw;
      ly = H - margin - lh;
    }

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 12;
    ctx.drawImage(logoImg, lx, ly, lw, lh);
    ctx.restore();
  }

  const brandText = overlay.brandText.trim();
  if (brandText) {
    const fontSize = Math.round(minDim * 0.022);
    ctx.save();
    ctx.font = `500 ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.textBaseline = "bottom";
    if (overlay.logoPosition === "bottom-right") {
      ctx.textAlign = "left";
      ctx.fillText(brandText, margin, H - margin * 0.85);
    } else {
      ctx.textAlign = "right";
      ctx.fillText(brandText, W - margin, H - margin * 0.85);
    }
    ctx.restore();
  }
}

export function findSceneAtTime(
  scenes: VideoScene[],
  timeSec: number
): {
  scene: VideoScene;
  sceneIndex: number;
  sceneStartSec: number;
  sceneElapsedSec: number;
  sceneProgress: number;
} | null {
  if (scenes.length === 0) return null;
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const end = cursor + scene.durationSec;
    if (timeSec < end || i === scenes.length - 1) {
      const elapsed = Math.max(0, Math.min(scene.durationSec, timeSec - cursor));
      const progress =
        scene.durationSec > 0 ? clamp01(elapsed / scene.durationSec) : 0;
      return {
        scene,
        sceneIndex: i,
        sceneStartSec: cursor,
        sceneElapsedSec: elapsed,
        sceneProgress: progress,
      };
    }
    cursor = end;
  }
  return null;
}

export function renderVideoProjectFrame(params: {
  ctx: CanvasRenderingContext2D;
  aspectRatio: VideoAspectRatio;
  scenes: VideoScene[];
  timeSec: number;
  overlay: VideoOverlayConfig;
  mediaCache: LoadedMediaCache;
  fontFamily?: string;
}): void {
  const {
    ctx,
    aspectRatio,
    scenes,
    timeSec,
    overlay,
    mediaCache,
    fontFamily = getResolvedPromptFontFamily(),
  } = params;

  const { width: W, height: H } = VIDEO_ASPECT_DIMENSIONS[aspectRatio];
  ctx.clearRect(0, 0, W, H);

  const match = findSceneAtTime(scenes, timeSec);
  if (!match) {
    ctx.fillStyle = "#0B0C0E";
    ctx.fillRect(0, 0, W, H);
    return;
  }

  const { scene, sceneElapsedSec, sceneProgress } = match;
  let hasVisualMedia = false;

  // 1. Background / Track 1 Media
  if (scene.mediaType === "video" && scene.mediaUrl) {
    const videoEl = mediaCache.videos.get(scene.mediaUrl);
    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      hasVisualMedia = true;
      ctx.fillStyle = "#07090D";
      ctx.fillRect(0, 0, W, H);
      drawMediaDrawable(
        ctx,
        videoEl,
        videoEl.videoWidth,
        videoEl.videoHeight,
        W,
        H,
        scene.mediaFit,
        scene.motionStyle,
        sceneProgress
      );
    }
  } else if (scene.mediaType === "image" && scene.mediaUrl) {
    const imgEl = mediaCache.images.get(scene.mediaUrl);
    if (imgEl && imgEl.naturalWidth > 0) {
      hasVisualMedia = true;
      ctx.fillStyle = "#07090D";
      ctx.fillRect(0, 0, W, H);
      drawMediaDrawable(
        ctx,
        imgEl,
        imgEl.naturalWidth,
        imgEl.naturalHeight,
        W,
        H,
        scene.mediaFit,
        scene.motionStyle,
        sceneProgress
      );
    }
  }

  if (!hasVisualMedia) {
    drawMotionCardBackdrop(ctx, W, H, scene, sceneProgress);
  }

  // 2. Headline / Motion Graphics Overlay
  if (!hasVisualMedia || scene.showTextCardOverlay) {
    drawSceneHeadlineCard(
      ctx,
      W,
      H,
      scene,
      sceneElapsedSec,
      fontFamily,
      hasVisualMedia
    );
  }

  // 3. Track 2 Subtitles (Prompt font)
  drawSubtitles(
    ctx,
    W,
    H,
    scene.subtitle,
    overlay,
    scene.accentColor || "#4B8BF5",
    sceneElapsedSec,
    fontFamily
  );

  // 4. Track 2 Brand Logo & Watermark
  drawBrandLogoOverlay(ctx, W, H, overlay, mediaCache, fontFamily);
}
