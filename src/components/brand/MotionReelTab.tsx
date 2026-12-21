"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import { triggerDownload } from "@/lib/brand/export-engine";
import {
  HAKSA_DRIVE_FOLDER_URL,
  HAKSA_MOTION_PRESET,
} from "@/lib/brand/haksa-preset";
import { loadImageElement } from "@/lib/brand/logo-processor";
import {
  ASPECT_DIMENSIONS,
  MOTION_FONT_PRESETS,
  ensureGoogleFontLoaded,
  exportMotionReelVideo,
  loadCustomBrandFont,
  pickSupportedVideoMimeType,
  renderBentoMotionFrame,
  type MotionAspectRatio,
  type MotionLoadedAssets,
  type MotionPresetId,
  type MotionReelConfig,
  type MotionSpecCard,
} from "@/lib/brand/motion-engine";
import { MOTION_PRESETS } from "@/lib/brand/motion-presets";
import { getFontPairingById } from "@/lib/brand/typography";
import type { BrandProject } from "@/lib/brand/types";
import { buildHyperFramesComposition } from "@/lib/motion/hyperframes-templates";
import {
  compileBespokeCompositionHtml,
  type BespokeAiComposition,
} from "@/lib/motion/bespoke-compiler";
import {
  DEFAULT_ADVANCED_FX,
  type AdvancedMotionFx,
  type CuratedBrandAsset,
  type LogoAnimStyle,
  type ShotOverride,
  type StagedCiAsset,
} from "@/lib/motion/types";
import { AdvancedMotionFxPanel } from "@/components/motion/AdvancedMotionFxPanel";

interface MotionReelTabProps {
  project: BrandProject;
  locale: Locale;
  curatedAssets?: CuratedBrandAsset[];
  initialPresetId?: MotionPresetId;
  initialAdvancedFx?: AdvancedMotionFx;
  initialBespokeComposition?: BespokeAiComposition | null;
  initialClientApiKey?: string;
  initialAspectRatio?: MotionAspectRatio;
  initialDurationSec?: number;
  initialFontFamily?: string;
  initialFontLabel?: string;
  initialFontDataUrl?: string | null;
  initialAudioUrl?: string | null;
  initialAudioDataUrl?: string | null;
  initialAudioName?: string | null;
  generationKey?: number;
  onBackToSetup?: () => void;
}

function readLocalFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function formatRenderStageLabel(code: string, locale: Locale): string {
  const th = locale === "th";
  switch (code) {
    case "prepare":
      return th ? "กำลังเตรียมไฟล์โปรเจกต์..." : "Preparing composition...";
    case "compile":
      return th ? "กำลังคอมไพล์ GSAP Timeline..." : "Compiling GSAP timeline...";
    case "extract_video":
    case "process_audio":
      return th ? "กำลังประมวลผลเสียง BGM..." : "Processing audio tracks...";
    case "start_browsers":
      return th ? "กำลังเปิด Chromium Engine..." : "Launching Chromium engine...";
    case "capture":
      return th ? "กำลังเรนเดอร์เฟรม 60fps..." : "Capturing 60fps frames...";
    case "encode":
    case "assemble":
      return th ? "กำลังเข้ารหัส MP4 (FFmpeg)..." : "Encoding MP4 (FFmpeg)...";
    default:
      return th ? "กำลังเรนเดอร์ HyperFrames Pro..." : "Rendering HyperFrames Pro...";
  }
}

function buildInitialConfig(
  project: BrandProject,
  presetId: MotionPresetId = "bento-swiss"
): MotionReelConfig {
  const isHaksa = project.brandName.toUpperCase().includes("HAKSA");
  const pairing = getFontPairingById(project.fontPairingId);

  if (isHaksa) {
    return {
      presetId,
      aspectRatio: "4:5",
      durationSec: 10,
      fps: 30,
      values: [...HAKSA_MOTION_PRESET.values],
      headline: HAKSA_MOTION_PRESET.headline,
      statementLines: [...HAKSA_MOTION_PRESET.statementLines] as [
        string,
        string,
        string,
      ],
      cards: HAKSA_MOTION_PRESET.cards.map((c) => ({ ...c })),
      headingFont: pairing.headingFont,
      bodyFont: pairing.bodyFont,
      showWatermark: true,
    };
  }

  const tags =
    project.analysis?.styleTags && project.analysis.styleTags.length >= 3
      ? project.analysis.styleTags
      : ["Craft", "Bold", "Modern", "Clarity", "Identity"];

  const values = [...tags];
  while (values.length < 5) {
    values.push(["Timeless", "Human", "Focused", "Refined", "Iconic"][values.length] || "Brand");
  }

  const shortName = project.brandName.split(" ")[0] || project.brandName;
  const primaryHex = project.palette[0]?.hex?.toUpperCase() || "#111316";
  const accentHex = project.palette[1]?.hex?.toUpperCase() || "#F97126";

  return {
    presetId,
    aspectRatio: "4:5",
    durationSec: 10,
    fps: 30,
    values: values.slice(0, 5),
    headline:
      project.tagline?.trim() ||
      `Crafted Identity for ${project.brandName}.`,
    statementLines: [
      `This is ${shortName}`,
      "Visual Identity",
      "Built to Stand Out.",
    ],
    cards: [
      {
        title: project.palette[0]?.name || "Primary Tone",
        subtitle: `Brand Palette · ${primaryHex}`,
        badge: "PRIMARY",
      },
      {
        title: project.palette[1]?.name || "Accent Tone",
        subtitle: `Signature Pop · ${accentHex}`,
        badge: "ACCENT",
      },
      {
        title: pairing.label,
        subtitle: "Typography Pairing",
        badge: `${project.analysis?.overallScore || 92}%`,
      },
    ],
    headingFont: pairing.headingFont,
    bodyFont: pairing.bodyFont,
    showWatermark: true,
  };
}

export function MotionReelTab({
  project,
  locale,
  curatedAssets,
  initialPresetId = "bento-swiss",
  initialAdvancedFx,
  initialBespokeComposition = null,
  initialClientApiKey = "",
  initialAspectRatio = "4:5",
  initialDurationSec = 10,
  initialFontFamily,
  initialFontLabel,
  initialFontDataUrl = null,
  initialAudioUrl = null,
  initialAudioDataUrl = null,
  initialAudioName = null,
  generationKey = 0,
  onBackToSetup,
}: MotionReelTabProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const [config, setConfig] = useState<MotionReelConfig>(() => ({
    ...buildInitialConfig(project, initialPresetId),
    aspectRatio: initialAspectRatio,
    durationSec: initialDurationSec,
    ...(initialFontFamily
      ? { headingFont: initialFontFamily, bodyFont: initialFontFamily }
      : {}),
  }));
  const [customFontLabel, setCustomFontLabel] = useState<string | null>(
    initialFontLabel ?? null
  );
  const [customFontDataUrl, setCustomFontDataUrl] = useState<string | null>(
    initialFontDataUrl
  );
  const [audioUrl, setAudioUrl] = useState<string | null>(initialAudioUrl);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(
    initialAudioDataUrl
  );
  const [audioName, setAudioName] = useState<string | null>(initialAudioName);
  const [audioVolume, setAudioVolume] = useState<number>(0.8);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [extraMockupUrls, setExtraMockupUrls] = useState<string[]>([]);
  const [assets, setAssets] = useState<MotionLoadedAssets>({
    logoFull: null,
    logoWhite: null,
    logoBlack: null,
    secondaryLogo: null,
    mockups: [],
  });

  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const [exporting, setExporting] = useState(false);
  const [exportPercent, setExportPercent] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  // HyperFrames Pro Render (HTML/CSS/GSAP + Chromium + FFmpeg -> MP4 60fps)
  const [hfAvailable, setHfAvailable] = useState<boolean | null>(null);
  const [hfUnavailableReason, setHfUnavailableReason] = useState<string | null>(null);
  const [hfRendering, setHfRendering] = useState(false);
  const [hfProgress, setHfProgress] = useState(0);
  const [hfStage, setHfStage] = useState<string>("prepare");
  const [hfVideoUrl, setHfVideoUrl] = useState<string | null>(null);
  const [hfVideoBlob, setHfVideoBlob] = useState<Blob | null>(null);
  const [hfVideoSizeBytes, setHfVideoSizeBytes] = useState<number | null>(null);
  const [previewMode, setPreviewMode] = useState<"gsap" | "mp4" | "canvas">("gsap");

  // Per-Shot Overrides, Advanced AE FX, Bespoke AI Director & Pause-to-Edit Draft State
  const [advancedFx, setAdvancedFx] = useState<AdvancedMotionFx>(
    initialAdvancedFx ?? DEFAULT_ADVANCED_FX
  );
  const [bespokeComposition, setBespokeComposition] =
    useState<BespokeAiComposition | null>(initialBespokeComposition);
  const [chatEditPrompt, setChatEditPrompt] = useState<string>("");
  const [chatEditing, setChatEditing] = useState<boolean>(false);
  const [chatEditError, setChatEditError] = useState<string | null>(null);
  const [shotOverrides, setShotOverrides] = useState<Record<number, ShotOverride>>({});
  const [draftShotOverride, setDraftShotOverride] = useState<ShotOverride>({});
  const [editingShotIndex, setEditingShotIndex] = useState<number | null>(null);

  const allMockupUrls = useMemo(
    () =>
      [
        ...extraMockupUrls,
        ...Object.values(project.customMockupPhotos ?? {}),
        ...(project.generatedMockups ?? []).map((m) => m.imageDataUrl),
      ].filter(Boolean),
    [extraMockupUrls, project.customMockupPhotos, project.generatedMockups]
  );

  const stagedCiAssets = useMemo<StagedCiAsset[]>(() => {
    const fromCurated: StagedCiAsset[] = (curatedAssets ?? [])
      .filter((a) => a.keep && a.dataUrl)
      .map((a) => ({
        name: a.name,
        relPath: a.dataUrl,
        category: a.category,
      }));
    const fromExtra: StagedCiAsset[] = extraMockupUrls.map((url, idx) => ({
      name: `Added Mockup ${idx + 1}`,
      relPath: url,
      category: "mockup",
    }));
    if (fromCurated.length > 0 || fromExtra.length > 0) {
      return [...fromExtra, ...fromCurated].slice(0, 32);
    }
    return allMockupUrls.slice(0, 32).map((url, idx) => ({
      name: `CI Asset ${idx + 1}`,
      relPath: url,
      category: "mockup",
    }));
  }, [curatedAssets, extraMockupUrls, allMockupUrls]);

  // Live Interactive HyperFrames GSAP Composition (100% parity with final 60fps MP4!)
  const liveComposition = useMemo(() => {
    const gsapScriptUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/vendor/gsap.min.js`
        : "/vendor/gsap.min.js";
    if (bespokeComposition) {
      return compileBespokeCompositionHtml(bespokeComposition, {
        brandName: project.brandName,
        tagline: project.tagline || "",
        palette: project.palette,
        aspectRatio: config.aspectRatio,
        durationSec: config.durationSec,
        fps: 60,
        headingFont: config.headingFont,
        bodyFont: config.bodyFont,
        logoFullRelPath: project.logo?.variants?.full,
        logoWhiteRelPath: project.logo?.variants?.white,
        logoBlackRelPath: project.logo?.variants?.black,
        secondaryLogoRelPath: project.secondaryLogo?.variants?.full,
        ciAssets: stagedCiAssets,
        advancedFx,
        gsapScriptSrc: gsapScriptUrl,
        enablePreviewBridge: true,
      });
    }
    return buildHyperFramesComposition({
      brandName: project.brandName,
      tagline: project.tagline || "",
      palette: project.palette,
      presetId: config.presetId,
      aspectRatio: config.aspectRatio,
      durationSec: config.durationSec,
      fps: 60,
      values: config.values,
      headline: config.headline,
      statementLines: config.statementLines,
      cards: config.cards,
      headingFont: config.headingFont,
      bodyFont: config.bodyFont,
      logoFullRelPath: project.logo?.variants?.full,
      logoWhiteRelPath: project.logo?.variants?.white,
      logoBlackRelPath: project.logo?.variants?.black,
      secondaryLogoRelPath: project.secondaryLogo?.variants?.full,
      mockupRelPaths: allMockupUrls.slice(0, 32),
      ciAssets: stagedCiAssets,
      showWatermark: false,
      shotOverrides,
      advancedFx,
      gsapScriptSrc: gsapScriptUrl,
      enablePreviewBridge: true,
    });
  }, [project, config, allMockupUrls, stagedCiAssets, shotOverrides, advancedFx, bespokeComposition]);

  const currentSecNum = progress * config.durationSec;
  const activeShot = useMemo(() => {
    const found = liveComposition.shots.find(
      (s) => currentSecNum >= s.start && currentSecNum < s.start + s.duration
    );
    return found ?? liveComposition.shots[liveComposition.shots.length - 1] ?? null;
  }, [liveComposition.shots, currentSecNum]);

  // Whenever user pauses or scrubs to a different shot while paused, populate the Pause-to-Edit form for that shot!
  useEffect(() => {
    if (!isPlaying && activeShot) {
      setEditingShotIndex(activeShot.index);
      setDraftShotOverride(shotOverrides[activeShot.index] ?? {});
    }
  }, [isPlaying, activeShot, shotOverrides]);

  const seekGsapIframe = useCallback(
    (p: number) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(
        { type: "hf-seek", timeSec: p * config.durationSec },
        "*"
      );
    },
    [config.durationSec]
  );

  const videoFormat = useMemo(
    () => pickSupportedVideoMimeType(Boolean(audioUrl)),
    [audioUrl]
  );

  // Sync preset, aspect ratio, duration, font & audio when user clicks "Generate Motion"
  useEffect(() => {
    setConfig((prev) => ({
      ...buildInitialConfig(project, initialPresetId),
      aspectRatio: initialAspectRatio,
      durationSec: initialDurationSec,
      fps: prev.fps,
      ...(initialFontFamily
        ? { headingFont: initialFontFamily, bodyFont: initialFontFamily }
        : {}),
    }));
    if (initialFontLabel !== undefined) setCustomFontLabel(initialFontLabel ?? null);
    if (initialFontDataUrl !== undefined) setCustomFontDataUrl(initialFontDataUrl ?? null);
    if (initialAudioUrl !== undefined) setAudioUrl(initialAudioUrl ?? null);
    if (initialAudioDataUrl !== undefined) setAudioDataUrl(initialAudioDataUrl ?? null);
    if (initialAudioName !== undefined) setAudioName(initialAudioName ?? null);
    if (initialAdvancedFx !== undefined) setAdvancedFx(initialAdvancedFx);
    setBespokeComposition(initialBespokeComposition ?? null);
    setExtraMockupUrls([]);
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  }, [
    project.brandName,
    project.logo.variants.full,
    initialPresetId,
    initialAspectRatio,
    initialDurationSec,
    initialFontFamily,
    initialFontLabel,
    initialFontDataUrl,
    initialAudioUrl,
    initialAudioDataUrl,
    initialAudioName,
    initialAdvancedFx,
    initialBespokeComposition,
    generationKey,
  ]);

  // Check whether local HyperFrames Pro engine (Chromium + FFmpeg) is available
  useEffect(() => {
    let cancelled = false;
    fetch("/api/motion/hyperframes-render")
      .then((res) => res.json())
      .then((data: { available?: boolean; reason?: string }) => {
        if (cancelled) return;
        setHfAvailable(Boolean(data.available));
        setHfUnavailableReason(data.reason ?? null);
      })
      .catch(() => {
        if (!cancelled) setHfAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke object URLs on unmount / replacement
  useEffect(() => {
    return () => {
      if (hfVideoUrl) URL.revokeObjectURL(hfVideoUrl);
    };
  }, [hfVideoUrl]);

  useEffect(() => {
    return () => {
      if (audioUrl && audioUrl.startsWith("blob:")) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Sync BGM audio playback with preview player
  useEffect(() => {
    const el = audioElRef.current;
    if (!el || !audioUrl) return;
    el.volume = audioMuted ? 0 : audioVolume;
    el.loop = loop;
    if (isPlaying && !exporting) {
      void el.play().catch(() => {
        // Ignore browser autoplay block until user clicks play
      });
    } else {
      el.pause();
    }
  }, [audioUrl, audioVolume, audioMuted, isPlaying, loop, exporting]);

  // Preload logo variants & mockup images for deterministic 60fps canvas rendering
  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      const safeLoad = async (src?: string): Promise<HTMLImageElement | null> => {
        if (!src) return null;
        try {
          return await loadImageElement(src);
        } catch {
          return null;
        }
      };

      const projectMockupUrls: string[] = [
        ...extraMockupUrls,
        ...Object.values(project.customMockupPhotos ?? {}),
        ...(project.generatedMockups ?? []).map((m) => m.imageDataUrl),
      ].filter(Boolean);

      const [logoFull, logoWhite, logoBlack, secondaryLogo, ...mockups] =
        await Promise.all([
          safeLoad(project.logo?.variants?.full),
          safeLoad(project.logo?.variants?.white),
          safeLoad(project.logo?.variants?.black),
          safeLoad(project.secondaryLogo?.variants?.full),
          ...projectMockupUrls.slice(0, 6).map((url) => safeLoad(url)),
        ]);

      if (!cancelled) {
        setAssets({
          logoFull,
          logoWhite,
          logoBlack,
          secondaryLogo,
          mockups: mockups.filter((m): m is HTMLImageElement => Boolean(m)),
        });
      }
    }

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [
    project.logo,
    project.secondaryLogo,
    project.customMockupPhotos,
    project.generatedMockups,
    extraMockupUrls,
  ]);

  // Draw a single frame helper (drives BOTH Live GSAP iframe and Canvas fallback)
  const drawFrame = useCallback(
    (p: number) => {
      seekGsapIframe(p);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio];
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderBentoMotionFrame(ctx, p, project, config, assets);
    },
    [assets, config, project, seekGsapIframe]
  );

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      drawFrame(progressRef.current);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      let next = progressRef.current + dt / config.durationSec;
      if (next >= 1) {
        if (loop) {
          next = next % 1;
        } else {
          next = 1;
          setIsPlaying(false);
        }
      }
      progressRef.current = next;
      setProgress(next);
      drawFrame(next);

      if (loop || next < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, loop, config.durationSec, drawFrame]);

  // Re-render current frame whenever config/assets change while paused
  useEffect(() => {
    if (!isPlaying) {
      drawFrame(progressRef.current);
    }
  }, [drawFrame, isPlaying]);

  function handleScrub(nextVal: number) {
    progressRef.current = nextVal;
    setProgress(nextVal);
    drawFrame(nextVal);
    const el = audioElRef.current;
    if (el && audioUrl && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = (nextVal * config.durationSec) % el.duration;
    }
  }

  function handleRestart() {
    progressRef.current = 0;
    setProgress(0);
    drawFrame(0);
    const el = audioElRef.current;
    if (el && audioUrl) {
      el.currentTime = 0;
    }
    setIsPlaying(true);
  }

  async function handleSelectGoogleFont(family: string) {
    const preset = MOTION_FONT_PRESETS.find((f) => f.family === family);
    if (!preset) return;
    await ensureGoogleFontLoaded(preset);
    setCustomFontLabel(null);
    setCustomFontDataUrl(null);
    setConfig((prev) => ({
      ...prev,
      headingFont: preset.family,
      bodyFont: preset.family,
    }));
  }

  async function handleUploadCustomFont(file: File | undefined) {
    if (!file) return;
    try {
      const [{ family, label }, dataUrl] = await Promise.all([
        loadCustomBrandFont(file),
        readLocalFileAsDataUrl(file),
      ]);
      setCustomFontLabel(label);
      setCustomFontDataUrl(dataUrl);
      setConfig((prev) => ({
        ...prev,
        headingFont: family,
        bodyFont: family,
      }));
    } catch {
      setExportError(
        locale === "th"
          ? "ไม่สามารถโหลดไฟล์ฟอนต์นี้ได้ (รองรับ .ttf, .otf, .woff, .woff2)"
          : "Could not load font file (.ttf, .otf, .woff, .woff2)"
      );
    }
  }

  function handleUploadAudio(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAudioName(file.name);
    void readLocalFileAsDataUrl(file).then(setAudioDataUrl).catch(() => {});
  }

  function handleAddPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setExtraMockupUrls((prev) => [reader.result as string, ...prev]);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  function getVideoFileSlug(): string {
    const slug =
      project.brandName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9ก-๙]+/g, "-")
        .replace(/^-+|-+$/g, "") || "brand-motion";
    const ratioTag = config.aspectRatio.replace(":", "x");
    return `${slug}-${config.presetId}-${ratioTag}`;
  }

  async function handleRenderHyperFrames() {
    setExportError(null);
    setHfRendering(true);
    setHfProgress(2);
    setHfStage("prepare");
    const wasPlaying = isPlaying;
    setIsPlaying(false);

    try {
      const mockupUrls = [
        ...extraMockupUrls,
        ...Object.values(project.customMockupPhotos ?? {}),
        ...(project.generatedMockups ?? []).map((m) => m.imageDataUrl),
      ].filter(Boolean);

      const res = await fetch("/api/motion/hyperframes-render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project: {
            brandName: project.brandName,
            tagline: project.tagline,
            palette: project.palette,
            logo: project.logo,
            secondaryLogo: project.secondaryLogo,
            customMockupPhotos: project.customMockupPhotos,
          },
          config: { ...config, fps: 60 },
          mockupUrls,
          ciAssets: stagedCiAssets.map((a) => ({
            name: a.name,
            dataUrl: a.relPath,
            category: a.category,
          })),
          customFontDataUrl,
          customFontName: customFontLabel ? `${customFontLabel}.ttf` : null,
          audioDataUrl: audioMuted ? null : audioDataUrl,
          audioName,
          audioVolume: audioMuted ? 0 : audioVolume,
          shotOverrides,
          advancedFx,
          bespokeComposition: bespokeComposition ?? undefined,
          stream: true,
        }),
      });

      if (res.status === 503) {
        const errJson = (await res.json()) as { error?: string; fallbackToBrowser?: boolean };
        setHfAvailable(false);
        setHfUnavailableReason(errJson.error ?? null);
        throw new Error(
          errJson.error ||
            (locale === "th"
              ? "โหมด HyperFrames Pro ใช้ได้บนเครื่องโลคอล — กรุณาใช้ปุ่ม Export Browser ด้านข้างแทน"
              : "HyperFrames Pro requires local runtime — use Browser Export fallback")
        );
      }

      if (!res.ok || !res.body) {
        throw new Error(`HyperFrames render request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let downloadUrl: string | null = null;
      let sizeBytes: number | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as {
            type: "progress" | "complete" | "error";
            pct?: number;
            code?: string;
            downloadUrl?: string;
            sizeBytes?: number;
            error?: string;
          };
          if (ev.type === "progress") {
            if (typeof ev.pct === "number") setHfProgress(ev.pct);
            if (ev.code) setHfStage(ev.code);
          } else if (ev.type === "complete" && ev.downloadUrl) {
            downloadUrl = ev.downloadUrl;
            sizeBytes = ev.sizeBytes ?? null;
          } else if (ev.type === "error") {
            throw new Error(ev.error || "HyperFrames render failed");
          }
        }
      }

      if (!downloadUrl) {
        throw new Error("Render completed without MP4 output URL");
      }

      setHfProgress(99);
      const mp4Res = await fetch(downloadUrl);
      if (!mp4Res.ok) {
        throw new Error("Failed to fetch rendered MP4 file");
      }
      const blob = await mp4Res.blob();
      const objectUrl = URL.createObjectURL(blob);
      setHfVideoBlob(blob);
      setHfVideoSizeBytes(sizeBytes ?? blob.size);
      setHfVideoUrl(objectUrl);
      setPreviewMode("mp4");
      setHfProgress(100);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : locale === "th"
          ? "ไม่สามารถเรนเดอร์ด้วย HyperFrames Pro ได้"
          : "HyperFrames Pro render failed"
      );
    } finally {
      setHfRendering(false);
      if (wasPlaying && previewMode === "canvas") setIsPlaying(true);
    }
  }

  function handleDownloadHyperFramesMp4() {
    if (!hfVideoBlob) return;
    triggerDownload(hfVideoBlob, `${getVideoFileSlug()}-hyperframes-60fps.mp4`);
  }

  async function handleExportVideo() {
    setExportError(null);
    setExporting(true);
    setExportPercent(0);
    const wasPlaying = isPlaying;
    setIsPlaying(false);

    try {
      const { blob, extension } = await exportMotionReelVideo({
        project,
        config,
        assets,
        audioUrl: audioMuted ? null : audioUrl,
        audioVolume: audioMuted ? 0 : audioVolume,
        onProgress: (pct) => setExportPercent(pct),
      });
      triggerDownload(blob, `${getVideoFileSlug()}.${extension}`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : locale === "th"
          ? "ไม่สามารถเรนเดอร์วิดีโอได้ในเบราว์เซอร์นี้"
          : "Could not render video in this browser"
      );
    } finally {
      setExporting(false);
      if (wasPlaying) setIsPlaying(true);
    }
  }

  function handleApplyShotOverride() {
    if (editingShotIndex === null) return;
    setShotOverrides((prev) => ({
      ...prev,
      [editingShotIndex]: { ...draftShotOverride },
    }));
  }

  function handleResetShotOverride() {
    if (editingShotIndex === null) return;
    setShotOverrides((prev) => {
      const next = { ...prev };
      delete next[editingShotIndex];
      return next;
    });
    setDraftShotOverride({});
  }

  function updateCard(index: number, patch: Partial<MotionSpecCard>) {
    setConfig((prev) => ({
      ...prev,
      cards: prev.cards.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    }));
  }

  const currentSec = (progress * config.durationSec).toFixed(1);
  const currentAct = progress < 0.34 ? 1 : progress < 0.67 ? 2 : 3;
  const dims = ASPECT_DIMENSIONS[config.aspectRatio];
  const activePreset =
    MOTION_PRESETS.find((p) => p.id === config.presetId) ?? MOTION_PRESETS[0];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Hidden synced BGM Audio Player */}
      {audioUrl && <audio ref={audioElRef} src={audioUrl} className="hidden" />}

      {/* Hidden Font & Audio Upload Inputs */}
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={(e) => {
          void handleUploadCustomFont(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => {
          handleUploadAudio(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* LEFT: Live Motion Preview Stage & Timeline */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl bento-card p-4 sm:p-5 space-y-4">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111316] text-white dark:bg-white dark:text-[#111316]">
                <Film className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  {locale === "th"
                    ? "Brand CI Motion Showcase"
                    : "Brand CI Motion Showcase"}
                </h2>
                <p className="font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                  {dims.width}×{dims.height} · {config.fps}fps · {config.durationSec}s Loop
                </p>
              </div>
            </div>

            {/* Aspect Ratio Switcher */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-900/[0.04] p-1 dark:bg-white/[0.05]">
              {(["4:5", "9:16", "16:9"] as MotionAspectRatio[]).map((ratio) => {
                const active = config.aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, aspectRatio: ratio }))
                    }
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                      active
                        ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                        : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                    }`}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preview Mode Switcher: Live GSAP (100% Parity) / Rendered MP4 / Quick Canvas */}
          <div className="flex items-center justify-between gap-1.5 rounded-xl bg-slate-900/[0.04] p-1 dark:bg-white/[0.05]">
            <button
              type="button"
              onClick={() => setPreviewMode("gsap")}
              className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                previewMode === "gsap"
                  ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                  : "text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
              }`}
            >
              {locale === "th"
                ? "Live GSAP (ตรงปก MP4)"
                : "Live GSAP Preview"}
            </button>
            {hfVideoUrl && (
              <button
                type="button"
                onClick={() => setPreviewMode("mp4")}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                  previewMode === "mp4"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                }`}
              >
                {locale === "th" ? "ไฟล์ MP4 60fps" : "Rendered MP4"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewMode("canvas")}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                previewMode === "canvas"
                  ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
              }`}
            >
              {locale === "th" ? "Canvas" : "Canvas"}
            </button>
          </div>

          {/* Live GSAP / MP4 / Canvas Viewport */}
          <div className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-[#0E1013] p-3 sm:p-5 dark:border-white/[0.08]">
            {previewMode === "mp4" && hfVideoUrl ? (
              <video
                key={hfVideoUrl}
                src={hfVideoUrl}
                controls
                autoPlay
                loop
                playsInline
                className="rounded-xl shadow-2xl ring-1 ring-white/10"
                style={{
                  maxHeight: config.aspectRatio === "9:16" ? "540px" : "480px",
                  maxWidth: "100%",
                  width: "auto",
                  height: "auto",
                  aspectRatio: `${dims.width} / ${dims.height}`,
                }}
              />
            ) : previewMode === "gsap" ? (
              <iframe
                ref={iframeRef}
                title="HyperFrames Live GSAP Preview"
                sandbox="allow-scripts"
                srcDoc={liveComposition.html}
                onLoad={() => seekGsapIframe(progressRef.current)}
                className="rounded-xl border-0 bg-[#0E1013] shadow-2xl ring-1 ring-white/10"
                style={{
                  height: config.aspectRatio === "9:16" ? "520px" : "470px",
                  maxWidth: "100%",
                  width: "auto",
                  aspectRatio: `${dims.width} / ${dims.height}`,
                }}
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                className="rounded-xl shadow-2xl ring-1 ring-white/10 transition-all"
                style={{
                  maxHeight: config.aspectRatio === "9:16" ? "540px" : "480px",
                  maxWidth: "100%",
                  width: "auto",
                  height: "auto",
                  aspectRatio: `${dims.width} / ${dims.height}`,
                }}
              />
            )}

            {(exporting || hfRendering) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 backdrop-blur-xs text-white px-6 text-center">
                <Loader2 className="h-7 w-7 animate-spin" />
                <p className="text-sm font-medium">
                  {hfRendering
                    ? `${formatRenderStageLabel(hfStage, locale)} ${hfProgress}%`
                    : locale === "th"
                    ? `กำลังเรนเดอร์วิดีโอ HD... ${exportPercent}%`
                    : `Rendering HD Motion Video... ${exportPercent}%`}
                </p>
                <div className="h-1.5 w-52 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full bg-white transition-all duration-150"
                    style={{ width: `${hfRendering ? hfProgress : exportPercent}%` }}
                  />
                </div>
                {hfRendering && (
                  <p className="font-mono text-[10px] text-white/60">
                    GSAP 3.15 + Headless Chromium + FFmpeg · 60fps MP4
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Timeline Scrubber & Playback Controls */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111316] text-white transition hover:opacity-90 dark:bg-white dark:text-[#111316]"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                title={locale === "th" ? "เล่นใหม่ตั้งแต่ต้น" : "Restart"}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-900/10 text-slate-600 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setLoop((l) => !l)}
                title={locale === "th" ? "วนลูปอัตโนมัติ" : "Loop"}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                  loop
                    ? "border-slate-900/20 bg-slate-900/[0.06] text-slate-900 dark:border-white/25 dark:bg-white/10 dark:text-white"
                    : "border-slate-900/10 text-slate-400 dark:border-white/10 dark:text-[#787D87]"
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
              </button>

              <div className="flex-1 space-y-1">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={progress}
                  onChange={(e) => {
                    setIsPlaying(false);
                    handleScrub(Number(e.target.value));
                  }}
                  aria-label="Timeline scrubber"
                  className="w-full accent-[#111316] dark:accent-white cursor-pointer"
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                  <span>
                    {currentSec}s / {config.durationSec}.0s
                  </span>
                  <span>
                    {activeShot
                      ? locale === "th"
                        ? activeShot.labelTh
                        : activeShot.label
                      : `ACT 0${currentAct}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Shot Jump Strip (Click any shot to pause & edit!) */}
            <div className="flex flex-wrap gap-1.5">
              {liveComposition.shots.map((shot) => {
                const isActive = activeShot?.index === shot.index;
                const hasEdit = Boolean(shotOverrides[shot.index]);
                const jumpP = Math.min(
                  0.99,
                  (shot.start + shot.duration * 0.45) / config.durationSec
                );
                return (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      handleScrub(jumpP);
                    }}
                    className={`rounded-lg px-2 py-1 text-[10px] font-medium transition ${
                      isActive
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                    } ${hasEdit ? "ring-1 ring-orange-500/70" : ""}`}
                  >
                    {locale === "th" ? shot.labelTh : shot.label}
                  </button>
                );
              })}
            </div>

            {/* PAUSE-TO-EDIT SHOT INSPECTOR PANEL (Opens automatically when paused!) */}
            {!isPlaying && activeShot && editingShotIndex !== null && (
              <div className="rounded-2xl border border-orange-500/30 bg-orange-500/[0.06] p-3.5 space-y-3 dark:border-orange-400/25 dark:bg-orange-400/[0.05]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                      {locale === "th"
                        ? `⏸ หยุดอยู่ที่ช็อต · ${activeShot.labelTh} (${activeShot.start.toFixed(1)}s – ${(activeShot.start + activeShot.duration).toFixed(1)}s)`
                        : `⏸ PAUSED ON SHOT · ${activeShot.label} (${activeShot.start.toFixed(1)}s – ${(activeShot.start + activeShot.duration).toFixed(1)}s)`}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-[#A3A8B3]">
                      {locale === "th"
                        ? "แก้ข้อความ สี ภาพ หรือท่าโลโก้เฉพาะช็อตนี้ แล้วกดอัปเดตพรีวิวได้เลย"
                        : "Edit copy, colors, mockup, or logo animation for this shot and apply immediately"}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-[#E2E4E9]">
                    <input
                      type="checkbox"
                      checked={draftShotOverride.enabled !== false}
                      onChange={(e) =>
                        setDraftShotOverride((prev) => ({
                          ...prev,
                          enabled: e.target.checked,
                        }))
                      }
                      className="accent-orange-600"
                    />
                    <span>
                      {draftShotOverride.enabled === false
                        ? locale === "th"
                          ? "แทนที่ด้วย Mockup"
                          : "Replaced with Mockup"
                        : locale === "th"
                        ? "ใช้ช็อตนี้"
                        : "Keep Shot"}
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-mono uppercase text-slate-500 dark:text-[#9DA2AE]">
                      {locale === "th" ? "ข้อความพาดหัวเพิ่ม/แก้เฉพาะช็อต" : "Shot Headline Overlay"}
                    </label>
                    <input
                      type="text"
                      value={draftShotOverride.headline ?? ""}
                      onChange={(e) =>
                        setDraftShotOverride((prev) => ({
                          ...prev,
                          headline: e.target.value,
                        }))
                      }
                      placeholder={
                        locale === "th" ? "เว้นว่างเพื่อใช้ค่าเดิม..." : "Leave blank for default..."
                      }
                      className="w-full rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-[#111316] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-mono uppercase text-slate-500 dark:text-[#9DA2AE]">
                      {locale === "th" ? "คำบรรยายรองเฉพาะช็อต" : "Shot Subtitle"}
                    </label>
                    <input
                      type="text"
                      value={draftShotOverride.subtext ?? ""}
                      onChange={(e) =>
                        setDraftShotOverride((prev) => ({
                          ...prev,
                          subtext: e.target.value,
                        }))
                      }
                      placeholder={locale === "th" ? "รายละเอียดเสริม..." : "Supporting detail..."}
                      className="w-full rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-[#111316] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-[#E2E4E9]">
                    <span>{locale === "th" ? "สีพื้น:" : "BG:"}</span>
                    <input
                      type="color"
                      value={draftShotOverride.bgColor || project.palette[0]?.hex || "#111316"}
                      onChange={(e) =>
                        setDraftShotOverride((prev) => ({
                          ...prev,
                          bgColor: e.target.value,
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-[#E2E4E9]">
                    <span>{locale === "th" ? "สี Accent:" : "Accent:"}</span>
                    <input
                      type="color"
                      value={draftShotOverride.accentColor || project.palette[1]?.hex || "#F97126"}
                      onChange={(e) =>
                        setDraftShotOverride((prev) => ({
                          ...prev,
                          accentColor: e.target.value,
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                  <select
                    value={draftShotOverride.logoStyle ?? ""}
                    onChange={(e) =>
                      setDraftShotOverride((prev) => ({
                        ...prev,
                        logoStyle: (e.target.value || undefined) as LogoAnimStyle | undefined,
                      }))
                    }
                    className="rounded-lg border border-slate-900/10 bg-white/80 px-2 py-1 text-[11px] text-slate-900 outline-none dark:border-white/10 dark:bg-[#111316] dark:text-white"
                  >
                    <option value="">
                      {locale === "th" ? "ท่าโลโก้: ค่าเริ่มต้นของช็อต" : "Logo FX: Default"}
                    </option>
                    <option value="slit-scan">Slit-Scan Slices</option>
                    <option value="chrome">3D Iridescent Chrome</option>
                  </select>
                </div>

                {allMockupUrls.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#9DA2AE]">
                      {locale === "th"
                        ? "เลือกภาพ Mockup / CI สำหรับช็อตนี้"
                        : "PICK MOCKUP / CI IMAGE FOR THIS SHOT"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {allMockupUrls.slice(0, 10).map((url, idx) => {
                        const selected = draftShotOverride.mockupIndex === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setDraftShotOverride((prev) => ({
                                ...prev,
                                mockupIndex: selected ? undefined : idx,
                              }))
                            }
                            className={`h-10 w-10 overflow-hidden rounded-lg border-2 transition ${
                              selected
                                ? "border-orange-500 scale-105"
                                : "border-transparent opacity-75 hover:opacity-100"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" className="h-full w-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResetShotOverride}
                    className="rounded-lg border border-slate-900/10 px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2]"
                  >
                    {locale === "th" ? "รีเซ็ตช็อตนี้" : "Reset Shot"}
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyShotOverride}
                    className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-orange-500"
                  >
                    {locale === "th" ? "✓ อัปเดตพรีวิวช็อตนี้" : "✓ Apply to Preview"}
                  </button>
                </div>
              </div>
            )}

            {/* Bespoke AI Brand DNA & Thai Chat-to-Edit Bar */}
            {bespokeComposition && (
              <div className="space-y-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-3.5 dark:border-emerald-400/25 dark:bg-emerald-400/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {bespokeComposition.brandDna.archetype}
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                      {bespokeComposition.mode === "gemini-vision"
                        ? "GEMINI VISION BESPOKE"
                        : "SMART BRAND DNA"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBespokeComposition(null)}
                    className="text-[10px] font-medium text-slate-500 underline hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                  >
                    {locale === "th" ? "สลับเป็นโหมด Preset" : "Switch to Preset Mode"}
                  </button>
                </div>

                <p className="text-[11px] leading-snug text-slate-600 dark:text-[#B4B8C2]">
                  {locale === "th"
                    ? `${bespokeComposition.brandDna.moodTh} — ${bespokeComposition.brandDna.visualDirectionTh}`
                    : `${bespokeComposition.brandDna.moodEn} — ${bespokeComposition.brandDna.visualDirectionEn}`}
                </p>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!chatEditPrompt.trim() || chatEditing) return;
                    setChatEditing(true);
                    setChatEditError(null);
                    try {
                      const rawLogoSvg = project.logo?.isSvg
                        ? project.logo.rawSvg || project.logo.variants?.svgFull
                        : undefined;
                      const safeLogoSvg =
                        rawLogoSvg && rawLogoSvg.length <= 120_000
                          ? rawLogoSvg
                          : undefined;
                      const safeLogoData =
                        project.logo?.variants?.full &&
                        project.logo.variants.full.length <= 600_000
                          ? project.logo.variants.full
                          : undefined;
                      const res = await fetch("/api/motion/bespoke-director", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          brandName: project.brandName,
                          tagline: project.tagline,
                          palette: project.palette,
                          values: config.values,
                          aspectRatio: config.aspectRatio,
                          durationSec: config.durationSec,
                          headingFont: config.headingFont,
                          logoDataUrl: safeLogoData,
                          logoSvgMarkup: safeLogoSvg,
                          ciAssets: stagedCiAssets.slice(0, 8).map((a) => ({
                            name: a.name,
                            dataUrl: a.relPath.length <= 280_000 ? a.relPath : "",
                            category: a.category,
                          })),
                          editInstruction: chatEditPrompt.trim(),
                          previousComposition: bespokeComposition,
                          clientApiKey: initialClientApiKey.trim() || undefined,
                        }),
                      });
                      const rawText = await res.text();
                      let json: {
                        composition?: BespokeAiComposition;
                        error?: string;
                      } = {};
                      try {
                        json = JSON.parse(rawText) as typeof json;
                      } catch {
                        if (res.status === 413) {
                          throw new Error("ขนาดไฟล์ภาพรวมใหญ่เกินไป ลองลดจำนวนรูป CI แล้วลองใหม่");
                        }
                        throw new Error(`เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`);
                      }
                      if (!res.ok || !json.composition) {
                        throw new Error(json.error || "ไม่สามารถปรับแก้ช็อตได้");
                      }
                      setBespokeComposition(json.composition);
                      setChatEditPrompt("");
                    } catch (err) {
                      setChatEditError(
                        err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างสั่งแก้"
                      );
                    } finally {
                      setChatEditing(false);
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={chatEditPrompt}
                    onChange={(e) => setChatEditPrompt(e.target.value)}
                    placeholder={
                      locale === "th"
                        ? "สั่ง AI แก้เป็นภาษาไทย เช่น 'ช็อต 2 ขอฟีลอบอุ่นขึ้นและซูม Mockup ช้าลง'..."
                        : "Ask AI to refine any shot..."
                    }
                    className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-white/80 px-3 py-1.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={chatEditing || !chatEditPrompt.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-45"
                  >
                    {chatEditing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>{locale === "th" ? "สั่งแก้" : "Apply"}</span>
                  </button>
                </form>
                {chatEditError && (
                  <p className="text-[10px] text-rose-500">{chatEditError}</p>
                )}
              </div>
            )}

            {/* Live Advanced After Effects FX Customizer */}
            <AdvancedMotionFxPanel
              value={advancedFx}
              onChange={setAdvancedFx}
              locale={locale}
              compact
            />

            {/* Hybrid Export Video CTA: HyperFrames Pro MP4 (Local) + Browser Fallback (Vercel/Any) */}
            <div className="space-y-2.5 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-700 dark:text-[#E2E4E9]">
                    {hfAvailable === false
                      ? locale === "th"
                        ? "Cloud Mode · ใช้ Browser Engine สำหรับ Export วิดีโอ"
                        : "Cloud Mode · Browser Engine Export Active"
                      : locale === "th"
                      ? "HyperFrames Pro (GSAP + Chromium + FFmpeg · MP4 60fps แท้)"
                      : "HyperFrames Pro (GSAP + Chromium + FFmpeg · True 60fps MP4)"}
                  </p>
                  {hfUnavailableReason && hfAvailable === false && (
                    <p className="text-[10px] text-slate-400 dark:text-[#787D87] truncate">
                      {hfUnavailableReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hfAvailable !== false && (
                    <button
                      type="button"
                      onClick={handleRenderHyperFrames}
                      disabled={hfRendering || exporting}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#111316] to-[#272A30] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50 dark:from-white dark:to-[#E2E4E9] dark:text-[#111316]"
                    >
                      {hfRendering ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {hfRendering
                          ? `${hfProgress}%`
                          : locale === "th"
                          ? "Render MP4 (HyperFrames Pro)"
                          : "Render MP4 (HyperFrames Pro)"}
                      </span>
                    </button>
                  )}

                  {hfVideoBlob && (
                    <button
                      type="button"
                      onClick={handleDownloadHyperFramesMp4}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {locale === "th" ? "ดาวน์โหลด MP4" : "Download MP4"}
                        {hfVideoSizeBytes
                          ? ` (${(hfVideoSizeBytes / (1024 * 1024)).toFixed(1)} MB)`
                          : ""}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleExportVideo}
                    disabled={exporting || hfRendering}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition disabled:opacity-50 ${
                      hfAvailable === false
                        ? "bg-[#111316] text-white shadow-sm hover:opacity-90 dark:bg-white dark:text-[#111316]"
                        : "border border-slate-900/15 text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/15 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    {exporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {locale === "th"
                        ? `Browser (.${videoFormat.extension.toUpperCase()})`
                        : `Browser (.${videoFormat.extension.toUpperCase()})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {exportError && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {exportError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Brand CI Source & Motion Content Controls */}
      <div className="lg:col-span-5 space-y-4">
        {/* Motion Style Presets Selector */}
        <div className="rounded-2xl bento-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-[#787D87]">
              {locale === "th" ? "เลือกสไตล์ Motion (Presets)" : "MOTION STYLE PRESETS"}
            </p>
            <span className="font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
              {bespokeComposition ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  BESPOKE AI ACTIVE
                </span>
              ) : (
                `${MOTION_PRESETS.length} styles`
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {MOTION_PRESETS.map((preset) => {
              const active = !bespokeComposition && config.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setBespokeComposition(null);
                    setConfig((prev) => ({ ...prev, presetId: preset.id }));
                    progressRef.current = 0;
                    setProgress(0);
                    setIsPlaying(true);
                  }}
                  className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-[#111316] bg-[#111316] text-white shadow-xs dark:border-white dark:bg-white dark:text-[#111316]"
                      : "border-slate-900/[0.08] bg-transparent text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/[0.08] dark:text-[#E2E4E9] dark:hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold">
                        {locale === "th" ? preset.nameTh : preset.name}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] ${
                          active
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-[#111316]"
                            : "bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.08] dark:text-[#9DA2AE]"
                        }`}
                      >
                        {preset.reference}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-[10px] leading-snug ${
                        active
                          ? "text-white/75 dark:text-[#111316]/70"
                          : "text-slate-500 dark:text-[#8E929B]"
                      }`}
                    >
                      {locale === "th" ? preset.descTh : preset.descEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Card (Google Drive HAKSA Preset + Extra Mockups) */}
        <div className="rounded-2xl bento-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-[#787D87]">
              {locale === "th" ? "แหล่งข้อมูล Brand CI" : "BRAND CI SOURCE"}
            </p>
            {project.brandName.toUpperCase().includes("HAKSA") && (
              <a
                href={HAKSA_DRIVE_FOLDER_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
              >
                <span>Drive Folder</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
            >
              <span>
                {locale === "th"
                  ? "← เปลี่ยนไฟล์ Brand CI / ลิงก์ Google Drive"
                  : "← Change Brand CI Files / Drive Link"}
              </span>
            </button>
          )}

          {/* Active Palette Swatches Preview */}
          <div className="flex items-center gap-1.5">
            {project.palette.map((c) => (
              <div
                key={c.id}
                title={`${c.name} (${c.hex})`}
                className="h-6 flex-1 rounded-lg ring-1 ring-black/10 dark:ring-white/15"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          {/* Upload Mockup Photos for Carousel Tile */}
          <div className="space-y-2 pt-1">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleAddPhotos(e.target.files);
                e.target.value = "";
              }}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                {locale === "th"
                  ? `ภาพ Mockup ในวิดีโอ (${assets.mockups.length})`
                  : `Mockup Photos (${assets.mockups.length})`}
              </span>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{locale === "th" ? "เพิ่มภาพ" : "Add Photos"}</span>
              </button>
            </div>

            {extraMockupUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {extraMockupUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="group relative h-12 w-12 overflow-hidden rounded-lg border border-slate-900/10 dark:border-white/10"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="Mockup"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExtraMockupUrls((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="absolute inset-0 flex items-center justify-center bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Typography & BGM Audio Controls */}
        <div className="rounded-2xl bento-card p-4 space-y-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-[#787D87]">
            {locale === "th"
              ? "ฟอนต์แบรนด์ & เพลงประกอบ (BGM)"
              : "BRAND FONT & AUDIO (BGM)"}
          </p>

          {/* Font Picker + Custom .ttf/.otf Upload */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                <Type className="h-3.5 w-3.5" />
                <span>{locale === "th" ? "ฟอนต์ในวิดีโอ" : "Brand Font"}</span>
              </span>
              <button
                type="button"
                onClick={() => fontInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2 py-1 text-[10px] font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
              >
                <Upload className="h-3 w-3" />
                <span>.TTF / .OTF</span>
              </button>
            </div>
            <select
              value={
                customFontLabel
                  ? "__custom__"
                  : MOTION_FONT_PRESETS.some((f) => f.family === config.headingFont)
                  ? config.headingFont
                  : MOTION_FONT_PRESETS[0].family
              }
              onChange={(e) => {
                if (e.target.value !== "__custom__") {
                  void handleSelectGoogleFont(e.target.value);
                }
              }}
              className="w-full rounded-xl border border-slate-900/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:text-white dark:[&>option]:bg-[#16181C]"
            >
              {customFontLabel && (
                <option value="__custom__">
                  {locale === "th"
                    ? `ฟอนต์ที่อัปโหลด: ${customFontLabel}`
                    : `Custom Font: ${customFontLabel}`}
                </option>
              )}
              {MOTION_FONT_PRESETS.map((font) => (
                <option key={font.family} value={font.family}>
                  {font.label}
                </option>
              ))}
            </select>
          </div>

          {/* BGM Audio Upload + Volume */}
          <div className="space-y-2 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                <Music className="h-3.5 w-3.5" />
                <span>{locale === "th" ? "เพลงประกอบวิดีโอ" : "Background Music"}</span>
              </span>
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2 py-1 text-[10px] font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
              >
                <Upload className="h-3 w-3" />
                <span>.MP3 / .WAV</span>
              </button>
            </div>

            {audioUrl ? (
              <div className="flex items-center gap-2 rounded-xl bento-subcard px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => setAudioMuted((m) => !m)}
                  className="text-slate-600 hover:text-slate-900 dark:text-[#B4B8C2] dark:hover:text-white"
                  aria-label="Toggle mute"
                >
                  {audioMuted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-slate-800 dark:text-[#F5F6F8]">
                    {audioName || "BGM Track"}
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioMuted ? 0 : audioVolume}
                    onChange={(e) => {
                      setAudioMuted(false);
                      setAudioVolume(Number(e.target.value));
                    }}
                    className="w-full accent-[#111316] dark:accent-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAudioUrl(null);
                    setAudioDataUrl(null);
                    setAudioName(null);
                  }}
                  className="text-slate-400 hover:text-rose-500"
                  title="Remove audio"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 dark:text-[#787D87]">
                {locale === "th"
                  ? "ยังไม่ได้ใส่เพลง — อัปโหลดไฟล์ .mp3 / .wav เพื่อให้เสียงติดไปกับวิดีโอตอน Export"
                  : "Optional — upload .mp3 / .wav to mux audio directly into the exported video"}
              </p>
            )}
          </div>
        </div>

        {/* Motion Content & Timing Controls */}
        <div className="rounded-2xl bento-card p-4 space-y-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-[#787D87]">
            {locale === "th" ? "ปรับแต่งเนื้อหาในวิดีโอ" : "MOTION CONTENT"}
          </p>

          {/* Duration & FPS */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? "ความยาวลูป (วินาที)" : "Loop Duration"}
              </label>
              <select
                value={config.durationSec}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    durationSec: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-slate-900/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:text-white"
              >
                {[6, 8, 10, 12, 15, 20, 30].map((sec) => (
                  <option key={sec} value={sec} className="bg-white dark:bg-[#16181C]">
                    {sec}s
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? "เฟรมเรต Export" : "Export FPS"}
              </label>
              <select
                value={config.fps}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    fps: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-slate-900/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:text-white"
              >
                <option value={30} className="bg-white dark:bg-[#16181C]">
                  30 fps
                </option>
                <option value={60} className="bg-white dark:bg-[#16181C]">
                  60 fps
                </option>
              </select>
            </div>
          </div>

          {/* Brand Values Roller (5 keywords) */}
          <div>
            <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "คำคุณลักษณะแบรนด์ (คั่นด้วย ,)"
                : "Brand Values Roller (comma-separated)"}
            </label>
            <input
              type="text"
              value={config.values.join(", ")}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  values: e.target.value.split(",").map((s) => s.trim()),
                }))
              }
              className="w-full rounded-xl border border-slate-900/10 bg-transparent px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:text-white dark:focus:border-white/30"
            />
          </div>

          {/* Kinetic Headline */}
          <div>
            <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "ข้อความพาดหัว Kinetic (Act 03)"
                : "Kinetic Headline (Act 03)"}
            </label>
            <input
              type="text"
              value={config.headline}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, headline: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-900/10 bg-transparent px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:text-white dark:focus:border-white/30"
            />
          </div>

          {/* Closing Statement Lines */}
          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "ข้อความปิดท้าย 3 จังหวะ"
                : "Closing Statement (3 Beats)"}
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {[0, 1, 2].map((idx) => (
                <input
                  key={idx}
                  type="text"
                  value={config.statementLines[idx]}
                  onChange={(e) => {
                    const next: [string, string, string] = [
                      ...config.statementLines,
                    ] as [string, string, string];
                    next[idx] = e.target.value;
                    setConfig((prev) => ({ ...prev, statementLines: next }));
                  }}
                  className="w-full rounded-xl border border-slate-900/10 bg-transparent px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:text-white dark:focus:border-white/30"
                />
              ))}
            </div>
          </div>

          {/* Floating Notification / Spec Cards */}
          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "การ์ดไฮไลต์แบรนด์ (Act 03)"
                : "Floating Highlight Cards (Act 03)"}
            </label>
            <div className="space-y-1.5">
              {config.cards.slice(0, 3).map((card, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => updateCard(idx, { title: e.target.value })}
                    placeholder="Title"
                    className="col-span-5 rounded-lg border border-slate-900/10 bg-transparent px-2 py-1 text-[11px] text-slate-900 outline-none dark:border-white/10 dark:text-white"
                  />
                  <input
                    type="text"
                    value={card.subtitle}
                    onChange={(e) =>
                      updateCard(idx, { subtitle: e.target.value })
                    }
                    placeholder="Subtitle"
                    className="col-span-5 rounded-lg border border-slate-900/10 bg-transparent px-2 py-1 text-[11px] text-slate-900 outline-none dark:border-white/10 dark:text-white"
                  />
                  <input
                    type="text"
                    value={card.badge}
                    onChange={(e) => updateCard(idx, { badge: e.target.value })}
                    placeholder="Tag"
                    className="col-span-2 rounded-lg border border-slate-900/10 bg-transparent px-2 py-1 text-center font-mono text-[11px] text-slate-900 outline-none dark:border-white/10 dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
