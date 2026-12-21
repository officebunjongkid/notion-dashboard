import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessBrandTools, canAccessVideoStudio } from "@/lib/rbac";
import {
  ASPECT_DIMENSIONS,
  MOTION_FONT_PRESETS,
  type MotionAspectRatio,
  type MotionReelConfig,
} from "@/lib/brand/motion-engine";
import type { BrandColor, BrandProject } from "@/lib/brand/types";
import {
  generateHyperFramesHtml,
  type HyperFramesFontFace,
} from "@/lib/motion/hyperframes-templates";
import {
  compileBespokeCompositionHtml,
  type BespokeAiComposition,
} from "@/lib/motion/bespoke-compiler";
import type {
  AdvancedMotionFx,
  CuratedAssetCategory,
  ShotOverride,
  StagedCiAsset,
} from "@/lib/motion/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RENDER_STORE_DIR = path.join(os.tmpdir(), "bunjongkid-hf-renders");
const FONT_CACHE_DIR = path.join(os.tmpdir(), "bunjongkid-hf-font-cache");
const JOB_TTL_MS = 15 * 60 * 1000;

interface RenderRequestBody {
  project: Pick<
    BrandProject,
    "brandName" | "tagline" | "palette" | "logo" | "secondaryLogo" | "customMockupPhotos"
  >;
  config: MotionReelConfig;
  mockupUrls?: string[];
  ciAssets?: Array<{
    name: string;
    dataUrl: string;
    category: CuratedAssetCategory;
  }>;
  customFontDataUrl?: string | null;
  customFontName?: string | null;
  audioDataUrl?: string | null;
  audioName?: string | null;
  audioVolume?: number;
  shotOverrides?: Record<number, ShotOverride>;
  advancedFx?: AdvancedMotionFx;
  bespokeComposition?: BespokeAiComposition;
  stream?: boolean;
}

function resolveHyperFramesBin(): string | null {
  const candidate = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    "node_modules",
    "hyperframes",
    "bin",
    "hyperframes.mjs"
  );
  return fs.existsSync(candidate) ? candidate : null;
}

function resolveGsapVendorPath(): string | null {
  for (const ver of ["gsap@3.15.0", "gsap@3.14.2"]) {
    const p = path.join(
      /*turbopackIgnore: true*/ process.cwd(),
      "node_modules",
      "hyperframes",
      "dist",
      "vendor",
      "npm",
      ver,
      "dist",
      "gsap.min.js"
    );
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function resolveFfmpegPath(): string | null {
  const envBin = process.env.FFMPEG_BIN?.trim();
  if (envBin && fs.existsSync(envBin)) return envBin;
  const candidate = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
  );
  return fs.existsSync(candidate) ? candidate : null;
}

function resolveFfprobePath(): string | null {
  const candidate = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    "node_modules",
    "ffprobe-static",
    "bin",
    process.platform,
    process.arch,
    process.platform === "win32" ? "ffprobe.exe" : "ffprobe"
  );
  return fs.existsSync(candidate) ? candidate : null;
}

function resolveBrowserPath(): string | null {
  const fromEnv = process.env.HYPERFRAMES_BROWSER_PATH?.trim();
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  const candidates: string[] = [];
  if (process.platform === "win32") {
    const localApp = process.env.LOCALAPPDATA || "";
    candidates.push(
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      path.join(localApp, "Google", "Chrome", "Application", "chrome.exe"),
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser"
    );
  }

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

function checkLocalAvailability() {
  const vercel = Boolean(process.env.VERCEL);
  const hyperframesBin = resolveHyperFramesBin();
  const gsapPath = resolveGsapVendorPath();
  const ffmpegPath = resolveFfmpegPath();
  const ffprobePath = resolveFfprobePath();
  const browserPath = resolveBrowserPath();

  const available =
    !vercel &&
    Boolean(hyperframesBin) &&
    Boolean(gsapPath) &&
    Boolean(ffmpegPath) &&
    Boolean(ffprobePath) &&
    Boolean(browserPath);

  let reason: string | undefined;
  if (vercel) {
    reason = "HyperFrames Pro (Chromium + FFmpeg) requires a local Node runtime; using Browser Engine on Vercel.";
  } else if (!hyperframesBin || !gsapPath) {
    reason = "hyperframes package not found in node_modules.";
  } else if (!ffmpegPath || !ffprobePath) {
    reason = "ffmpeg-static / ffprobe-static binary not found.";
  } else if (!browserPath) {
    reason = "Chrome or Edge browser not found on this machine (or set HYPERFRAMES_BROWSER_PATH).";
  }

  return {
    available,
    vercel,
    hasHyperframes: Boolean(hyperframesBin),
    hasFfmpeg: Boolean(ffmpegPath),
    hasFfprobe: Boolean(ffprobePath),
    hasChrome: Boolean(browserPath),
    hyperframesBin,
    gsapPath,
    ffmpegPath,
    ffprobePath,
    browserPath,
    reason,
  };
}

function extFromMime(mime: string, fallback = "png"): string {
  const m = mime.toLowerCase();
  if (m.includes("svg")) return "svg";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  if (m.includes("webp")) return "webp";
  if (m.includes("png")) return "png";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("wav")) return "wav";
  if (m.includes("ogg")) return "ogg";
  if (m.includes("mp4") || m.includes("m4a")) return "m4a";
  if (m.includes("woff2")) return "woff2";
  if (m.includes("woff")) return "woff";
  if (m.includes("otf")) return "otf";
  if (m.includes("ttf")) return "ttf";
  return fallback;
}

function fontFormatFromExt(ext: string): string | undefined {
  if (ext === "woff2") return "woff2";
  if (ext === "woff") return "woff";
  if (ext === "otf") return "opentype";
  if (ext === "ttf") return "truetype";
  return undefined;
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } | null {
  const match = dataUrl.match(/^data:([^;,]+)?(?:;(base64))?,([\s\S]*)$/i);
  if (!match) return null;
  const mime = (match[1] || "application/octet-stream").trim();
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || "";
  const buffer = isBase64
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf8");
  return { mime, buffer };
}

async function writeAssetFromSource(
  source: string | undefined | null,
  assetsDir: string,
  baseName: string,
  fallbackExt: string
): Promise<string | undefined> {
  if (!source || !source.trim()) return undefined;
  const trimmed = source.trim();

  if (trimmed.startsWith("data:")) {
    const parsed = parseDataUrl(trimmed);
    if (!parsed || parsed.buffer.byteLength === 0) return undefined;
    const ext = extFromMime(parsed.mime, fallbackExt);
    const fileName = `${baseName}.${ext}`;
    await fsp.writeFile(path.join(/*turbopackIgnore: true*/ assetsDir, fileName), parsed.buffer);
    return `assets/${fileName}`;
  }

  // Local public asset path (e.g. /samples/haksa/cover-bar.jpg)
  if (trimmed.startsWith("/")) {
    const publicRoot = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public");
    const candidate = path.resolve(/*turbopackIgnore: true*/ publicRoot, trimmed.replace(/^\/+/, ""));
    if (!candidate.startsWith(publicRoot + path.sep)) return undefined;
    if (!fs.existsSync(candidate)) return undefined;
    const ext = path.extname(candidate).replace(".", "").toLowerCase() || fallbackExt;
    const fileName = `${baseName}.${ext}`;
    await fsp.copyFile(candidate, path.join(/*turbopackIgnore: true*/ assetsDir, fileName));
    return `assets/${fileName}`;
  }

  return undefined;
}

async function tryCacheGoogleFont(
  family: string,
  fontsDir: string
): Promise<HyperFramesFontFace[]> {
  const preset = MOTION_FONT_PRESETS.find((f) => f.family === family);
  if (!preset?.googleQuery) return [];

  const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const cachedDir = path.join(FONT_CACHE_DIR, slug);
  const faces: HyperFramesFontFace[] = [];

  try {
    await fsp.mkdir(cachedDir, { recursive: true });
    const cachedFiles = await fsp.readdir(cachedDir);
    if (cachedFiles.length > 0) {
      for (const file of cachedFiles) {
        if (!file.endsWith(".woff2")) continue;
        const weight = file.replace(".woff2", "");
        await fsp.copyFile(
          path.join(cachedDir, file),
          path.join(fontsDir, `${slug}-${weight}.woff2`)
        );
        faces.push({
          family,
          relPath: `assets/fonts/${slug}-${weight}.woff2`,
          weight,
          format: "woff2",
        });
      }
      if (faces.length > 0) return faces;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=${preset.googleQuery}&display=swap`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!cssRes.ok) return [];
    const css = await cssRes.text();

    // Extract weight + woff2 URLs from Google Fonts CSS
    const blockRe = /@font-face\s*\{([^}]+)\}/g;
    let blockMatch: RegExpExecArray | null;
    const seenWeights = new Set<string>();
    let idx = 0;

    while ((blockMatch = blockRe.exec(css)) !== null && idx < 8) {
      const block = blockMatch[1];
      const weightMatch = block.match(/font-weight:\s*(\d+)/);
      const urlMatch = block.match(/url\((https:\/\/[^)]+\.woff2)\)/);
      if (!urlMatch) continue;
      const weight = weightMatch?.[1] || "400";
      const fileTag = `${weight}-${idx++}`;
      if (seenWeights.has(fileTag)) continue;
      seenWeights.add(fileTag);

      const fontRes = await fetch(urlMatch[1], {
        signal: AbortSignal.timeout(3000),
      });
      if (!fontRes.ok) continue;
      const buf = Buffer.from(await fontRes.arrayBuffer());
      await fsp.writeFile(path.join(cachedDir, `${fileTag}.woff2`), buf);
      await fsp.writeFile(path.join(fontsDir, `${slug}-${fileTag}.woff2`), buf);
      faces.push({
        family,
        relPath: `assets/fonts/${slug}-${fileTag}.woff2`,
        weight,
        format: "woff2",
      });
    }
  } catch {
    // Non-fatal: falls back to system fonts when offline
  }

  return faces;
}

async function cleanupExpiredRenders() {
  try {
    if (!fs.existsSync(RENDER_STORE_DIR)) return;
    const now = Date.now();
    const entries = await fsp.readdir(RENDER_STORE_DIR);
    await Promise.all(
      entries.map(async (name) => {
        const full = path.join(RENDER_STORE_DIR, name);
        try {
          const stat = await fsp.stat(full);
          if (now - stat.mtimeMs > JOB_TTL_MS) {
            await fsp.rm(full, { force: true });
          }
        } catch {
          // Ignore individual stat/rm failures
        }
      })
    );
  } catch {
    // Ignore cleanup errors
  }
}

export async function GET(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessVideoStudio(user) && !canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const jobId = req.nextUrl.searchParams.get("jobId");

  if (jobId) {
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(jobId)) {
      return NextResponse.json({ error: "Invalid jobId" }, { status: 400 });
    }
    const filePath = path.join(RENDER_STORE_DIR, `${jobId}.mp4`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "Rendered MP4 expired or not found" }, { status: 404 });
    }
    const rawName = req.nextUrl.searchParams.get("filename") || `brand-motion-${jobId}.mp4`;
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const buffer = await fsp.readFile(filePath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const status = checkLocalAvailability();
  return NextResponse.json({
    available: status.available,
    engine: "hyperframes-pro",
    vercel: status.vercel,
    hasHyperframes: status.hasHyperframes,
    hasFfmpeg: status.hasFfmpeg,
    hasFfprobe: status.hasFfprobe,
    hasChrome: status.hasChrome,
    reason: status.reason,
  });
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessVideoStudio(user) && !canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const env = checkLocalAvailability();
  if (!env.available || !env.hyperframesBin || !env.gsapPath || !env.ffmpegPath || !env.ffprobePath || !env.browserPath) {
    return NextResponse.json(
      {
        error: env.reason || "HyperFrames Pro render environment is unavailable.",
        fallbackToBrowser: true,
      },
      { status: 503 }
    );
  }

  let body: RenderRequestBody;
  try {
    body = (await req.json()) as RenderRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body?.project?.brandName || !body?.config) {
    return NextResponse.json(
      { error: "Missing project or config" },
      { status: 400 }
    );
  }

  const aspectRatio: MotionAspectRatio =
    body.config.aspectRatio in ASPECT_DIMENSIONS
      ? body.config.aspectRatio
      : "4:5";
  const durationSec = Math.max(3, Math.min(45, Number(body.config.durationSec) || 10));
  const fps = body.config.fps === 30 ? 30 : 60;
  const dims = ASPECT_DIMENSIONS[aspectRatio];

  void cleanupExpiredRenders();
  await fsp.mkdir(RENDER_STORE_DIR, { recursive: true });

  const jobId = randomUUID();
  const jobDir = await fsp.mkdtemp(path.join(os.tmpdir(), "hf-comp-"));
  const assetsDir = path.join(jobDir, "assets");
  const fontsDir = path.join(assetsDir, "fonts");
  const outMp4 = path.join(RENDER_STORE_DIR, `${jobId}.mp4`);

  await fsp.mkdir(fontsDir, { recursive: true });
  await fsp.copyFile(env.gsapPath, path.join(assetsDir, "gsap.min.js"));

  // Stage brand logos & mockups into local assets/
  const logoFullRelPath = await writeAssetFromSource(
    body.project.logo?.variants?.full,
    assetsDir,
    "logo-full",
    "png"
  );
  const logoWhiteRelPath = await writeAssetFromSource(
    body.project.logo?.variants?.white,
    assetsDir,
    "logo-white",
    "png"
  );
  const logoBlackRelPath = await writeAssetFromSource(
    body.project.logo?.variants?.black,
    assetsDir,
    "logo-black",
    "png"
  );
  const secondaryLogoRelPath = await writeAssetFromSource(
    body.project.secondaryLogo?.variants?.full,
    assetsDir,
    "logo-secondary",
    "png"
  );

  const rawMockups = [
    ...(body.mockupUrls ?? []),
    ...Object.values(body.project.customMockupPhotos ?? {}),
  ].filter(Boolean);
  const uniqueMockups = Array.from(new Set(rawMockups)).slice(0, 32);
  const mockupRelPaths: string[] = [];
  for (let i = 0; i < uniqueMockups.length; i++) {
    const rel = await writeAssetFromSource(
      uniqueMockups[i],
      assetsDir,
      `mockup-${i}`,
      "jpg"
    );
    if (rel) mockupRelPaths.push(rel);
  }

  // Stage categorized CI assets (Brand Book, Graphic Elements, Submarks, Mockups)
  const stagedCiAssets: StagedCiAsset[] = [];
  if (Array.isArray(body.ciAssets) && body.ciAssets.length > 0) {
    const capped = body.ciAssets.slice(0, 32);
    for (let i = 0; i < capped.length; i++) {
      const item = capped[i];
      if (!item?.dataUrl) continue;
      const rel = await writeAssetFromSource(
        item.dataUrl,
        assetsDir,
        `ci-${i}`,
        "jpg"
      );
      if (rel) {
        stagedCiAssets.push({
          name: item.name || `CI Page ${i + 1}`,
          relPath: rel,
          category: item.category || "mockup",
        });
      }
    }
  }

  // Stage audio (BGM) if provided
  let audioRelPath: string | undefined;
  if (body.audioDataUrl) {
    const nameExt = body.audioName?.split(".").pop()?.toLowerCase();
    audioRelPath = await writeAssetFromSource(
      body.audioDataUrl,
      assetsDir,
      "bgm",
      nameExt && /^(mp3|wav|m4a|ogg)$/.test(nameExt) ? nameExt : "mp3"
    );
  }

  // Stage custom uploaded font OR cache Google font locally
  const fontFaces: HyperFramesFontFace[] = [];
  let headingFont = body.config.headingFont || "Kanit";
  let bodyFont = body.config.bodyFont || headingFont;

  if (body.customFontDataUrl) {
    const nameExt = body.customFontName?.split(".").pop()?.toLowerCase();
    const customRel = await writeAssetFromSource(
      body.customFontDataUrl,
      fontsDir,
      "brand-custom",
      nameExt && /^(ttf|otf|woff2?)$/.test(nameExt) ? nameExt : "ttf"
    );
    if (customRel) {
      const actualExt = customRel.split(".").pop() || "ttf";
      const customFamily = "BrandCustomFont";
      fontFaces.push({
        family: customFamily,
        relPath: `assets/fonts/${path.basename(customRel)}`,
        format: fontFormatFromExt(actualExt),
      });
      headingFont = customFamily;
      bodyFont = customFamily;
    }
  } else {
    const cachedFaces = await tryCacheGoogleFont(headingFont, fontsDir);
    fontFaces.push(...cachedFaces);
  }

  const palette: BrandColor[] = Array.isArray(body.project.palette)
    ? body.project.palette
    : [];

  const html = body.bespokeComposition
    ? compileBespokeCompositionHtml(body.bespokeComposition, {
        brandName: body.project.brandName,
        tagline: body.project.tagline || "",
        palette,
        aspectRatio,
        durationSec,
        fps,
        headingFont,
        bodyFont,
        fontFaces,
        logoFullRelPath,
        logoWhiteRelPath,
        logoBlackRelPath,
        secondaryLogoRelPath,
        ciAssets:
          stagedCiAssets.length > 0
            ? stagedCiAssets
            : mockupRelPaths.map((relPath, i) => ({
                name: `Asset ${i + 1}`,
                relPath,
                category: "mockup",
              })),
        audioRelPath,
        audioVolume: body.audioVolume ?? 0.8,
        advancedFx: body.advancedFx,
      }).html
    : generateHyperFramesHtml({
        brandName: body.project.brandName,
        tagline: body.project.tagline || "",
        palette,
        presetId: body.config.presetId,
        aspectRatio,
        durationSec,
        fps,
        values: body.config.values ?? [],
        headline: body.config.headline || body.project.tagline || body.project.brandName,
        statementLines:
          body.config.statementLines?.length === 3
            ? body.config.statementLines
            : ["This is", body.project.brandName, "Crafted Identity."],
        cards: body.config.cards ?? [],
        headingFont,
        bodyFont,
        fontFaces,
        logoFullRelPath,
        logoWhiteRelPath,
        logoBlackRelPath,
        secondaryLogoRelPath,
        mockupRelPaths,
        ciAssets: stagedCiAssets.length > 0 ? stagedCiAssets : undefined,
        audioRelPath,
        audioVolume: body.audioVolume ?? 0.8,
        showWatermark: false,
        shotOverrides: body.shotOverrides,
        advancedFx: body.advancedFx,
      });

  await fsp.writeFile(path.join(jobDir, "index.html"), html, "utf8");

  const spawnArgs = [
    env.hyperframesBin,
    "render",
    jobDir,
    "-o",
    outMp4,
    "--fps",
    String(fps),
    "--quality",
    "looks",
  ];
  const spawnEnv = {
    ...process.env,
    HYPERFRAMES_FFMPEG_PATH: env.ffmpegPath,
    HYPERFRAMES_FFPROBE_PATH: env.ffprobePath,
    HYPERFRAMES_BROWSER_PATH: env.browserPath,
    HYPERFRAMES_TELEMETRY: "0",
  };

  if (body.stream) {
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      start(controller) {
        let closed = false;
        const pushEvent = (payload: Record<string, unknown>) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          } catch {
            // Stream closed by client
          }
        };

        pushEvent({ type: "progress", pct: 2, code: "prepare" });

        const child = spawn(process.execPath, spawnArgs, { env: spawnEnv });
        let stdoutBuf = "";
        let stderrTail = "";

        child.stdout.on("data", (chunk: Buffer) => {
          stdoutBuf += chunk.toString("utf8");
          const lines = stdoutBuf.split(/\r?\n/);
          stdoutBuf = lines.pop() ?? "";
          for (const line of lines) {
            if (line.startsWith("@hf-progress ")) {
              try {
                const parsed = JSON.parse(line.slice("@hf-progress ".length)) as {
                  pct?: number;
                  code?: string;
                  done?: number;
                  total?: number;
                };
                pushEvent({
                  type: "progress",
                  pct: parsed.pct ?? 0,
                  code: parsed.code ?? "render",
                  done: parsed.done,
                  total: parsed.total,
                });
              } catch {
                // Ignore malformed progress line
              }
            }
          }
        });

        child.stderr.on("data", (chunk: Buffer) => {
          stderrTail = (stderrTail + chunk.toString("utf8")).slice(-2000);
        });

        child.on("error", async (err) => {
          await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});
          pushEvent({ type: "error", error: err.message });
          if (!closed) {
            closed = true;
            controller.close();
          }
        });

        child.on("close", async (code) => {
          await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});
          if (code === 0 && fs.existsSync(outMp4)) {
            const stat = await fsp.stat(outMp4);
            pushEvent({
              type: "complete",
              jobId,
              downloadUrl: `/api/motion/hyperframes-render?jobId=${encodeURIComponent(jobId)}`,
              sizeBytes: stat.size,
              durationSec,
              width: dims.width,
              height: dims.height,
              fps,
            });
          } else {
            pushEvent({
              type: "error",
              error: stderrTail.trim() || `HyperFrames exited with code ${code ?? "unknown"}`,
            });
          }
          if (!closed) {
            closed = true;
            controller.close();
          }
        });
      },
    });

    return new NextResponse(readable, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  // Non-streaming direct MP4 binary response
  try {
    const result = await new Promise<{ code: number | null; stderr: string }>(
      (resolve, reject) => {
        const child = spawn(process.execPath, spawnArgs, { env: spawnEnv });
        let stderr = "";
        child.stderr.on("data", (d: Buffer) => {
          stderr = (stderr + d.toString("utf8")).slice(-2500);
        });
        child.on("error", reject);
        child.on("close", (code) => resolve({ code, stderr }));
      }
    );

    if (result.code !== 0 || !fs.existsSync(outMp4)) {
      return NextResponse.json(
        {
          error: result.stderr || `HyperFrames render failed (exit ${result.code})`,
        },
        { status: 500 }
      );
    }

    const mp4Buffer = await fsp.readFile(outMp4);
    await fsp.rm(outMp4, { force: true }).catch(() => {});
    const safePresetId = String(body.config.presetId || "motion")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 48) || "motion";
    return new NextResponse(mp4Buffer, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(mp4Buffer.byteLength),
        "Content-Disposition": `attachment; filename="brand-motion-${safePresetId}.mp4"`,
        "Cache-Control": "no-store",
      },
    });
  } finally {
    await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}
