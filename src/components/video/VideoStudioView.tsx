"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Clapperboard,
  Download,
  FileText,
  LayoutGrid,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  BatchVoiceoverPanel,
  type BatchVoiceSettings,
} from "@/components/video/BatchVoiceoverPanel";
import {
  SceneInspector,
  type InspectorTab,
} from "@/components/video/SceneInspector";
import { ScriptGeneratorPanel } from "@/components/video/ScriptGeneratorPanel";
import { StoryboardBoard } from "@/components/video/StoryboardBoard";
import { patchTouchesVoice } from "@/lib/video/ai-edit-engine";
import { TimelineEditor } from "@/components/video/TimelineEditor";
import {
  analyzeSilenceInAudioBuffer,
  applyDuckingAutomation,
  base64ToBlobUrl,
  collectSpeechWindows,
  decodeAudioBufferFromUrl,
} from "@/lib/video/audio-tools";
import {
  findSceneAtTime,
  getResolvedPromptFontFamily,
  renderVideoProjectFrame,
  type LoadedMediaCache,
} from "@/lib/video/canvas-renderer";
import { exportVideoProjectInBrowser } from "@/lib/video/mp4-exporter";
import type { ProjectItem } from "@/types/dashboard";
import {
  PAXA_VOICE_OPTIONS,
  VIDEO_ASPECT_DIMENSIONS,
  VIDEO_VOICE_OPTIONS,
  createStarterScenes,
  getAccentTextColor,
  type AiEditScope,
  type SilenceAnalysisResult,
  type TtsProvider,
  type VideoAiEditResponse,
  type VideoAspectRatio,
  type VideoBgmConfig,
  type VideoExportProgress,
  type VideoOverlayConfig,
  type VideoScene,
  type VideoScriptResponse,
} from "@/types/video";

interface VideoStudioViewProps {
  projects: ProjectItem[];
  accentColor: string;
  isActive?: boolean;
}

function makeSceneId(): string {
  return `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function VideoStudioView({
  projects,
  accentColor,
  isActive = true,
}: VideoStudioViewProps) {
  const [title, setTitle] = useState("BUNJONGKID Video Campaign");
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [scenes, setScenes] = useState<VideoScene[]>(() =>
    createStarterScenes(accentColor)
  );
  const [selectedSceneId, setSelectedSceneId] =
    useState<string>("scene-hook-1");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("scene");
  const [showScriptPanel, setShowScriptPanel] = useState(false);
  const [showBatchVoicePanel, setShowBatchVoicePanel] = useState(false);
  const [showStoryboardBoard, setShowStoryboardBoard] = useState(false);

  const [overlay, setOverlay] = useState<VideoOverlayConfig>({
    showSubtitles: true,
    subtitlePosition: "bottom",
    subtitleSize: "md",
    subtitleStyle: "pill",
    subtitleBgOpacity: 0.72,
    brandText: "BUNJONGKID",
    logoPosition: "top-right",
    logoScale: 1,
  });

  const [bgm, setBgm] = useState<VideoBgmConfig>({
    volume: 0.32,
    autoDucking: true,
    duckingLevel: 0.25,
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const playheadRef = useRef(0);

  const [generatingTtsSceneId, setGeneratingTtsSceneId] = useState<
    string | null
  >(null);
  const [ttsProvider, setTtsProvider] = useState<TtsProvider>("edge");
  const [paxaApiKey, setPaxaApiKey] = useState("");
  const [hasPaxaServerKey, setHasPaxaServerKey] = useState(false);
  const [customPronunciationRules, setCustomPronunciationRules] = useState(
    "BUNJONGKID = บรรจงคิด"
  );
  const [batchTtsRunning, setBatchTtsRunning] = useState(false);
  const [analyzingSilence, setAnalyzingSilence] = useState(false);
  const [silenceThresholdDb, setSilenceThresholdDb] = useState(-34);
  const [silenceAnalysisMap, setSilenceAnalysisMap] = useState<
    Record<string, SilenceAnalysisResult>
  >({});

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] =
    useState<VideoExportProgress | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Pause-to-Edit inline tab settings & undo snapshot (off by default so pausing doesn't jump tabs)
  const [autoOpenAiOnPause, setAutoOpenAiOnPause] = useState(false);

  // Warn before closing/refreshing tab when user has media or voiceovers in memory
  useEffect(() => {
    const hasUnsavedWork = scenes.some(
      (s) => Boolean(s.mediaUrl) || Boolean(s.voiceAudioUrl)
    );
    if (!hasUnsavedWork) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [scenes]);
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<{
    scenes: VideoScene[];
    overlay: VideoOverlayConfig;
    bgm: VideoBgmConfig;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaCacheRef = useRef<LoadedMediaCache>({
    images: new Map(),
    videos: new Map(),
  });
  const audioBufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewAudioNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const [mediaVersion, setMediaVersion] = useState(0);

  const totalDurationSec = useMemo(
    () =>
      Math.max(
        0.5,
        Math.round(scenes.reduce((sum, s) => sum + s.durationSec, 0) * 100) /
          100
      ),
    [scenes]
  );

  const selectedScene = useMemo(
    () => scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null,
    [scenes, selectedSceneId]
  );

  // Pause preview playback automatically when switching away from Video Studio tab
  useEffect(() => {
    if (!isActive && isPlaying) {
      setIsPlaying(false);
    }
  }, [isActive, isPlaying]);

  // Load persisted custom pronunciation rules
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("bjk_video_pronunciations_v1");
      if (saved !== null) setCustomPronunciationRules(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  function handleChangeCustomPronunciationRules(next: string) {
    setCustomPronunciationRules(next);
    try {
      window.localStorage.setItem("bjk_video_pronunciations_v1", next);
    } catch {
      // Ignore storage errors
    }
  }

  // Detect server-side PAXA_API_KEY availability on mount
  useEffect(() => {
    let active = true;
    fetch("/api/video/tts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { hasPaxaServerKey?: boolean } | null) => {
        if (!active || !json) return;
        if (json.hasPaxaServerKey) {
          setHasPaxaServerKey(true);
          setTtsProvider("paxa");
          setScenes((prev) =>
            prev.map((s) =>
              VIDEO_VOICE_OPTIONS.some((v) => v.id === s.voiceId)
                ? { ...s, voiceId: "nomyen" }
                : s
            )
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function handleChangeTtsProvider(nextProvider: TtsProvider) {
    setTtsProvider(nextProvider);
    setScenes((prev) =>
      prev.map((s) => {
        if (nextProvider === "paxa") {
          const isEdge = VIDEO_VOICE_OPTIONS.some((v) => v.id === s.voiceId);
          return isEdge ? { ...s, voiceId: "nomyen" } : s;
        }
        const isPaxa = PAXA_VOICE_OPTIONS.some((v) => v.id === s.voiceId);
        return isPaxa || !VIDEO_VOICE_OPTIONS.some((v) => v.id === s.voiceId)
          ? { ...s, voiceId: "th-TH-PremwadeeNeural" }
          : s;
      })
    );
  }

  // Register created blob URLs for clean unmount disposal
  function trackObjectUrl(url: string): string {
    if (url.startsWith("blob:")) {
      objectUrlsRef.current.add(url);
    }
    return url;
  }

  useEffect(() => {
    const urls = objectUrlsRef.current;
    const videos = mediaCacheRef.current.videos;
    return () => {
      for (const vid of videos.values()) {
        vid.pause();
        vid.src = "";
      }
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
      if (previewAudioCtxRef.current) {
        void previewAudioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Preload image & video assets referenced by scenes and logo overlay
  useEffect(() => {
    const imageUrls = new Set<string>();
    const videoUrls = new Set<string>();
    if (overlay.logoDataUrl) imageUrls.add(overlay.logoDataUrl);
    for (const s of scenes) {
      if (s.mediaType === "image" && s.mediaUrl) imageUrls.add(s.mediaUrl);
      if (s.mediaType === "video" && s.mediaUrl) videoUrls.add(s.mediaUrl);
    }

    for (const url of imageUrls) {
      if (mediaCacheRef.current.images.has(url)) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        mediaCacheRef.current.images.set(url, img);
        setMediaVersion((v) => v + 1);
      };
      img.src = url;
      mediaCacheRef.current.images.set(url, img);
    }

    for (const url of videoUrls) {
      if (mediaCacheRef.current.videos.has(url)) continue;
      const vid = document.createElement("video");
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = "auto";
      vid.crossOrigin = "anonymous";
      vid.onloadeddata = () => {
        setMediaVersion((v) => v + 1);
      };
      vid.src = url;
      vid.load();
      mediaCacheRef.current.videos.set(url, vid);
    }
  }, [overlay.logoDataUrl, scenes]);

  const stopPreviewAudio = useCallback(() => {
    for (const node of previewAudioNodesRef.current) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped nodes
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    previewAudioNodesRef.current = [];
  }, []);

  const startPreviewAudio = useCallback(
    async (fromTimeSec: number) => {
      stopPreviewAudio();
      if (previewMuted) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!previewAudioCtxRef.current) {
        previewAudioCtxRef.current = new AudioCtx();
      }
      const ctx = previewAudioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime + 0.02;
      const spawned: AudioBufferSourceNode[] = [];
      let cursor = 0;

      for (const scene of scenes) {
        const sStart = cursor;
        const sEnd = cursor + scene.durationSec;
        cursor = sEnd;

        if (sEnd <= fromTimeSec) continue;
        const whenDelay = Math.max(0, sStart - fromTimeSec);
        const skipInScene = Math.max(0, fromTimeSec - sStart);

        if (
          scene.mediaType === "video" &&
          scene.mediaUrl &&
          !scene.sourceMuted &&
          scene.sourceVolume > 0
        ) {
          const clipBuf = audioBufferCacheRef.current.get(scene.mediaUrl);
          if (clipBuf) {
            const offset = Math.max(0, scene.sourceStartSec + skipInScene);
            const dur = Math.min(
              scene.durationSec - skipInScene,
              Math.max(0, clipBuf.duration - offset)
            );
            if (dur > 0.02) {
              const src = ctx.createBufferSource();
              src.buffer = clipBuf;
              const gain = ctx.createGain();
              gain.gain.value = scene.sourceVolume;
              src.connect(gain);
              gain.connect(ctx.destination);
              src.start(now + whenDelay, offset, dur);
              spawned.push(src);
            }
          }
        }

        if (scene.voiceAudioUrl && scene.voiceVolume > 0) {
          const voBuf = audioBufferCacheRef.current.get(scene.voiceAudioUrl);
          if (voBuf && skipInScene < voBuf.duration) {
            const dur = Math.min(
              scene.durationSec - skipInScene,
              voBuf.duration - skipInScene
            );
            if (dur > 0.02) {
              const src = ctx.createBufferSource();
              src.buffer = voBuf;
              const gain = ctx.createGain();
              gain.gain.value = scene.voiceVolume;
              src.connect(gain);
              gain.connect(ctx.destination);
              src.start(now + whenDelay, skipInScene, dur);
              spawned.push(src);
            }
          }
        }
      }

      if (bgm.url && bgm.volume > 0) {
        const bgmBuf = audioBufferCacheRef.current.get(bgm.url);
        const remaining = totalDurationSec - fromTimeSec;
        if (bgmBuf && remaining > 0.05) {
          const src = ctx.createBufferSource();
          src.buffer = bgmBuf;
          src.loop = true;

          const gain = ctx.createGain();
          const speechWindows = bgm.autoDucking
            ? collectSpeechWindows(scenes, audioBufferCacheRef.current)
            : [];
          applyDuckingAutomation(
            gain.gain,
            bgm.volume,
            bgm.duckingLevel,
            speechWindows,
            now,
            totalDurationSec,
            fromTimeSec
          );
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(now, fromTimeSec % bgmBuf.duration, remaining);
          spawned.push(src);
        }
      }

      previewAudioNodesRef.current = spawned;
    },
    [bgm, previewMuted, scenes, stopPreviewAudio, totalDurationSec]
  );

  // Sync HTMLVideoElement visual position with current playhead
  const syncPreviewVideos = useCallback(
    (timeSec: number, playing: boolean) => {
      const match = findSceneAtTime(scenes, timeSec);
      const activeVideoUrl =
        match?.scene.mediaType === "video" ? match.scene.mediaUrl : undefined;

      for (const [url, videoEl] of mediaCacheRef.current.videos.entries()) {
        if (url === activeVideoUrl && match) {
          const target = Math.max(
            0,
            Math.min(
              Number.isFinite(videoEl.duration) && videoEl.duration > 0.05
                ? videoEl.duration - 0.03
                : 600,
              match.scene.sourceStartSec + match.sceneElapsedSec
            )
          );
          if (playing) {
            if (videoEl.paused) {
              videoEl.currentTime = target;
              void videoEl.play().catch(() => {});
            } else if (Math.abs(videoEl.currentTime - target) > 0.28) {
              videoEl.currentTime = target;
            }
          } else {
            if (!videoEl.paused) videoEl.pause();
            if (Math.abs(videoEl.currentTime - target) > 0.04) {
              videoEl.currentTime = target;
            }
          }
        } else if (!videoEl.paused) {
          videoEl.pause();
        }
      }
    },
    [scenes]
  );

  const drawCanvasAt = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = VIDEO_ASPECT_DIMENSIONS[aspectRatio];
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      renderVideoProjectFrame({
        ctx,
        aspectRatio,
        scenes,
        timeSec,
        overlay,
        mediaCache: mediaCacheRef.current,
        fontFamily: getResolvedPromptFontFamily(),
      });
    },
    [aspectRatio, overlay, scenes]
  );

  // Redraw when paused or assets update
  useEffect(() => {
    if (!isPlaying) {
      syncPreviewVideos(playheadRef.current, false);
      drawCanvasAt(playheadRef.current);
    }
  }, [drawCanvasAt, isPlaying, mediaVersion, syncPreviewVideos]);

  // Playback RAF Loop
  useEffect(() => {
    if (!isPlaying) {
      stopPreviewAudio();
      syncPreviewVideos(playheadRef.current, false);
      return;
    }

    void startPreviewAudio(playheadRef.current);
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastNow) / 1000;
      lastNow = now;

      let next = playheadRef.current + dt;
      if (next >= totalDurationSec) {
        next = 0;
        playheadRef.current = 0;
        setPlayheadSec(0);
        setIsPlaying(false);
        syncPreviewVideos(0, false);
        drawCanvasAt(0);
        return;
      }

      playheadRef.current = next;
      setPlayheadSec(next);
      syncPreviewVideos(next, true);
      drawCanvasAt(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      stopPreviewAudio();
    };
  }, [
    drawCanvasAt,
    isPlaying,
    startPreviewAudio,
    stopPreviewAudio,
    syncPreviewVideos,
    totalDurationSec,
  ]);

  function handleSeek(nextSec: number) {
    const clamped = Math.max(0, Math.min(totalDurationSec, nextSec));
    playheadRef.current = clamped;
    setPlayheadSec(clamped);
    syncPreviewVideos(clamped, isPlaying);
    drawCanvasAt(clamped);
    if (isPlaying) {
      void startPreviewAudio(clamped);
    }
  }

  function openEditTabAtPlayhead() {
    const match = findSceneAtTime(scenes, playheadRef.current);
    if (match) setSelectedSceneId(match.scene.id);
    setInspectorTab("edit");
  }

  function handleTogglePlay() {
    if (exporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      const match = findSceneAtTime(scenes, playheadRef.current);
      if (match) setSelectedSceneId(match.scene.id);
      if (autoOpenAiOnPause) {
        setInspectorTab("edit");
      }
      return;
    }
    if (playheadRef.current >= totalDurationSec - 0.05) {
      playheadRef.current = 0;
      setPlayheadSec(0);
    }
    setIsPlaying(true);
  }

  function handleOpenEditButton() {
    if (exporting) return;
    if (isPlaying) setIsPlaying(false);
    openEditTabAtPlayhead();
  }

  async function handleApplyAiEdit(
    result: VideoAiEditResponse,
    opts: { autoRegenTts: boolean; scope: AiEditScope }
  ) {
    setError(null);
    setAiUndoSnapshot({
      scenes: structuredClone(scenes),
      overlay: structuredClone(overlay),
      bgm: structuredClone(bgm),
    });

    let next: VideoScene[] = scenes.map((s) => ({ ...s }));
    let newSceneId: string | null = null;

    if (result.insertSceneAfter) {
      const { afterSceneId, splitOffsetSec, newScene } = result.insertSceneAfter;
      const idx = next.findIndex((s) => s.id === afterSceneId);
      if (idx >= 0) {
        const src = next[idx];
        const isVideo = src.mediaType === "video";
        const left: VideoScene = {
          ...src,
          durationSec: splitOffsetSec,
          sourceEndSec: isVideo
            ? src.sourceStartSec + splitOffsetSec
            : src.sourceEndSec,
        };
        const right: VideoScene = {
          ...structuredClone(src),
          id: makeSceneId(),
          label: `${src.label} (ส่วนที่ 2)`,
          durationSec:
            Math.round((src.durationSec - splitOffsetSec) * 100) / 100,
          sourceStartSec: isVideo ? src.sourceStartSec + splitOffsetSec : 0,
          voiceoverText: "",
          voiceAudioUrl: undefined,
          voiceDurationSec: undefined,
          ...newScene,
        };
        next.splice(idx, 1, left, right);
        newSceneId = right.id;
      }
    }

    const voiceTouchedIds = new Set<string>();
    for (const sp of result.scenePatches) {
      next = next.map((s) => {
        if (s.id !== sp.sceneId) return s;
        if (patchTouchesVoice(sp.patch)) voiceTouchedIds.add(s.id);
        return { ...s, ...sp.patch };
      });
    }
    if (
      newSceneId &&
      result.insertSceneAfter &&
      patchTouchesVoice(result.insertSceneAfter.newScene)
    ) {
      voiceTouchedIds.add(newSceneId);
    }

    // Stale voiceover audio must not keep playing after its script/voice changed
    next = next.map((s) =>
      voiceTouchedIds.has(s.id) && s.voiceAudioUrl
        ? { ...s, voiceAudioUrl: undefined, voiceDurationSec: undefined }
        : s
    );

    setScenes(next);
    if (newSceneId) setSelectedSceneId(newSceneId);
    if (result.overlayPatch) {
      setOverlay((prev) => ({ ...prev, ...result.overlayPatch }));
    }
    if (result.bgmPatch) {
      setBgm((prev) => ({ ...prev, ...result.bgmPatch }));
    }

    const detail =
      result.changesList.length > 0 ? ` — ${result.changesList.join(" | ")}` : "";
    setNotice(`${result.summaryTh}${detail}`);

    const regenIds = Array.from(voiceTouchedIds).filter((id) => {
      const s = next.find((x) => x.id === id);
      return Boolean(s && s.voiceoverText.trim());
    });
    if (!opts.autoRegenTts || regenIds.length === 0) return;

    try {
      for (const id of regenIds) {
        const target = next.find((s) => s.id === id);
        if (!target) continue;
        setGeneratingTtsSceneId(id);
        const { url, durationSec } = await synthesizeSceneVoiceover(target);
        const explicitDuration = result.scenePatches.find((sp) => sp.sceneId === id)
          ?.patch.durationSec;
        const syncedDur =
          explicitDuration ??
          Math.max(1.5, Math.round((durationSec + 0.35) * 10) / 10);
        updateScene(id, {
          voiceAudioUrl: url,
          voiceDurationSec: durationSec,
          durationSec: syncedDur,
        });
      }
      setNotice(
        `${result.summaryTh}${detail} · สร้างเสียงพากย์ใหม่ ${regenIds.length} ซีนแล้ว`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `ปรับแก้แล้ว แต่สร้างเสียงพากย์ใหม่ไม่สำเร็จ: ${err.message}`
          : "ปรับแก้แล้ว แต่สร้างเสียงพากย์ใหม่ไม่สำเร็จ"
      );
    } finally {
      setGeneratingTtsSceneId(null);
    }
  }

  function handleUndoAiEdit() {
    if (!aiUndoSnapshot) return;
    setScenes(aiUndoSnapshot.scenes);
    setOverlay(aiUndoSnapshot.overlay);
    setBgm(aiUndoSnapshot.bgm);
    setAiUndoSnapshot(null);
    setNotice("ย้อนกลับการแก้ไขล่าสุดแล้ว");
  }

  function handleRestart() {
    playheadRef.current = 0;
    setPlayheadSec(0);
    syncPreviewVideos(0, true);
    drawCanvasAt(0);
    if (isPlaying) {
      void startPreviewAudio(0);
    } else {
      setIsPlaying(true);
    }
  }

  function updateScene(id: string, patch: Partial<VideoScene>) {
    setScenes((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  }

  function handleAddScene() {
    const newScene: VideoScene = {
      id: makeSceneId(),
      sectionType: "body",
      label: `Body · ซีนใหม่ ${scenes.length + 1}`,
      durationSec: 4,
      mediaType: "text-card",
      mediaFit: "cover",
      sourceStartSec: 0,
      sourceVolume: 1,
      sourceMuted: false,
      motionStyle: "ken-burns-in",
      bgColor: "#111622",
      accentColor,
      headline: "ข้อความเด่นของซีน",
      subtitle: "",
      showTextCardOverlay: true,
      voiceoverText: "",
      voiceId: "th-TH-PremwadeeNeural",
      voiceRate: 5,
      voicePitch: 0,
      voiceVolume: 1,
      visualPrompt: "",
    };
    const idx = scenes.findIndex((s) => s.id === selectedSceneId);
    const insertAt = idx >= 0 ? idx + 1 : scenes.length;
    const next = [...scenes];
    next.splice(insertAt, 0, newScene);
    setScenes(next);
    setSelectedSceneId(newScene.id);
    setInspectorTab("scene");
  }

  function handleDuplicateScene(id: string) {
    const idx = scenes.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const src = scenes[idx];
    const copy: VideoScene = {
      ...structuredClone(src),
      id: makeSceneId(),
      label: `${src.label} (สำเนา)`,
    };
    const next = [...scenes];
    next.splice(idx + 1, 0, copy);
    setScenes(next);
    setSelectedSceneId(copy.id);
  }

  function handleDeleteScene(id: string) {
    if (scenes.length <= 1) return;
    const idx = scenes.findIndex((s) => s.id === id);
    const next = scenes.filter((s) => s.id !== id);
    setScenes(next);
    if (selectedSceneId === id) {
      setSelectedSceneId(next[Math.max(0, idx - 1)]?.id ?? next[0].id);
    }
  }

  function handleMoveScene(id: string, dir: -1 | 1) {
    const idx = scenes.findIndex((s) => s.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= scenes.length) return;
    const next = [...scenes];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setScenes(next);
  }

  function handleSplitAtPlayhead() {
    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const end = cursor + s.durationSec;
      if (playheadSec >= cursor && playheadSec <= end) {
        const offset = Math.round((playheadSec - cursor) * 100) / 100;
        if (offset < 0.4 || s.durationSec - offset < 0.4) return;
        const left: VideoScene = {
          ...s,
          durationSec: offset,
          sourceEndSec:
            s.mediaType === "video" ? s.sourceStartSec + offset : s.sourceEndSec,
        };
        const right: VideoScene = {
          ...structuredClone(s),
          id: makeSceneId(),
          label: `${s.label} (ส่วนที่ 2)`,
          durationSec: Math.round((s.durationSec - offset) * 100) / 100,
          sourceStartSec:
            s.mediaType === "video" ? s.sourceStartSec + offset : 0,
          voiceAudioUrl: undefined,
          voiceDurationSec: undefined,
        };
        const next = [...scenes];
        next.splice(i, 1, left, right);
        setScenes(next);
        setSelectedSceneId(right.id);
        setNotice(`แบ่งซีน "${s.label}" ออกเป็น 2 ส่วนแล้ว`);
        return;
      }
      cursor = end;
    }
  }

  async function handleUploadSceneMedia(sceneId: string, file: File) {
    setError(null);
    const url = trackObjectUrl(URL.createObjectURL(file));
    if (file.type.startsWith("video/")) {
      // Probe video duration & decode audio track for Preview + Silence Removal
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.muted = true;
      vid.src = url;
      const probedDur = await new Promise<number>((resolve) => {
        const timer = window.setTimeout(() => resolve(6), 3000);
        vid.onloadedmetadata = () => {
          window.clearTimeout(timer);
          resolve(Number.isFinite(vid.duration) ? vid.duration : 6);
        };
        vid.onerror = () => {
          window.clearTimeout(timer);
          resolve(6);
        };
      });

      const roundedDur = Math.max(1, Math.round(probedDur * 10) / 10);
      updateScene(sceneId, {
        mediaType: "video",
        mediaUrl: url,
        mediaName: file.name,
        sourceStartSec: 0,
        sourceEndSec: roundedDur,
        sourceDurationSec: roundedDur,
        durationSec: Math.min(30, roundedDur),
        motionStyle: "static",
      });

      // Decode clip audio in background for Web Audio preview & Silence Removal
      void decodeAudioBufferFromUrl(url)
        .then((buf) => {
          audioBufferCacheRef.current.set(url, buf);
        })
        .catch(() => {
          // Video may have no audio track; safe to ignore
        });
    } else if (file.type.startsWith("image/")) {
      updateScene(sceneId, {
        mediaType: "image",
        mediaUrl: url,
        mediaName: file.name,
        sourceStartSec: 0,
        motionStyle: "ken-burns-in",
      });
    } else {
      setError("กรุณาเลือกไฟล์รูปภาพ (JPG/PNG/WebP) หรือวิดีโอ (MP4/WebM/MOV)");
    }
  }

  async function handleUploadSceneVoiceover(sceneId: string, file: File) {
    setError(null);
    const url = trackObjectUrl(URL.createObjectURL(file));
    try {
      const buf = await decodeAudioBufferFromUrl(url);
      audioBufferCacheRef.current.set(url, buf);
      const dur = Math.round(buf.duration * 100) / 100;
      updateScene(sceneId, {
        voiceAudioUrl: url,
        voiceDurationSec: dur,
        durationSec: Math.max(1.5, Math.round((dur + 0.3) * 10) / 10),
      });
      setNotice(`อัปโหลดเสียงพากย์ (${dur}s) และ Sync ความยาวซีนแล้ว`);
    } catch {
      setError("ไม่สามารถถอดรหัสไฟล์เสียงนี้ได้");
    }
  }

  async function synthesizeSceneVoiceover(
    scene: VideoScene,
    override?: {
      provider?: TtsProvider;
      voiceId?: string;
      voiceRate?: number;
      voicePitch?: number;
      text?: string;
    }
  ): Promise<{ url: string; durationSec: number }> {
    const activeProvider = override?.provider ?? ttsProvider;
    const res = await fetch("/api/video/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: override?.text ?? scene.voiceoverText,
        voice: override?.voiceId ?? scene.voiceId,
        ratePercent: override?.voiceRate ?? scene.voiceRate,
        pitchHz: override?.voicePitch ?? scene.voicePitch,
        provider: activeProvider,
        clientPaxaApiKey:
          activeProvider === "paxa"
            ? paxaApiKey.trim() || undefined
            : undefined,
        customPronunciationRules,
      }),
    });
    const json = (await res.json()) as {
      audioBase64?: string;
      mimeType?: string;
      durationSec?: number;
      error?: string;
    };
    if (!res.ok || !json.audioBase64) {
      throw new Error(json.error || "สร้างเสียงพากย์ไม่สำเร็จ");
    }
    const url = trackObjectUrl(
      base64ToBlobUrl(json.audioBase64, json.mimeType || "audio/mpeg")
    );
    let exactDur = json.durationSec ?? 3;
    try {
      const buf = await decodeAudioBufferFromUrl(url);
      audioBufferCacheRef.current.set(url, buf);
      exactDur = Math.round(buf.duration * 100) / 100;
    } catch {
      // Fallback to server estimated duration
    }
    return { url, durationSec: exactDur };
  }

  async function handleGenerateSceneTts(sceneId: string) {
    const target = scenes.find((s) => s.id === sceneId);
    if (!target || !target.voiceoverText.trim() || generatingTtsSceneId) return;
    setGeneratingTtsSceneId(sceneId);
    setError(null);
    setNotice(null);

    try {
      const { url, durationSec } = await synthesizeSceneVoiceover(target);
      const syncedDur = Math.max(
        1.5,
        Math.round((durationSec + 0.35) * 10) / 10
      );
      updateScene(sceneId, {
        voiceAudioUrl: url,
        voiceDurationSec: durationSec,
        durationSec: syncedDur,
      });
      setNotice(
        `พากย์เสียง "${target.label}" สำเร็จ (${durationSec.toFixed(1)}s) · Auto-Sync ซีนเป็น ${syncedDur.toFixed(1)}s`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "สร้างเสียงพากย์ไม่สำเร็จ"
      );
    } finally {
      setGeneratingTtsSceneId(null);
    }
  }

  async function handleBatchGenerateAllTts(settings: BatchVoiceSettings) {
    if (batchTtsRunning) return;
    const withScript = scenes.filter((s) => s.voiceoverText.trim().length > 0);
    if (withScript.length === 0) {
      setError("ยังไม่มีบทพากย์ในซีนใดเลย กรุณากรอกบทพากย์หรือสร้างสคริปต์ก่อน");
      return;
    }
    const targets =
      settings.mode === "pending_only"
        ? withScript.filter((s) => !s.voiceAudioUrl)
        : withScript;

    if (targets.length === 0) {
      setNotice("ทุกซีนมีเสียงพากย์ครบแล้ว");
      setShowBatchVoicePanel(false);
      return;
    }

    setShowBatchVoicePanel(false);
    setBatchTtsRunning(true);
    setError(null);
    setNotice(`กำลังสร้างเสียงพากย์ทั้งหมด ${targets.length} ซีน...`);

    let doneCount = 0;

    try {
      for (let i = 0; i < targets.length; i++) {
        const s = targets[i];
        setGeneratingTtsSceneId(s.id);

        const nextText =
          settings.provider === "paxa" && settings.emotionTag
            ? `${settings.emotionTag} ${s.voiceoverText
                .trim()
                .replace(/^\[[^\]]+\]\s*/, "")}`
            : s.voiceoverText;

        const { url, durationSec } = await synthesizeSceneVoiceover(s, {
          provider: settings.provider,
          voiceId: settings.voiceId,
          voiceRate: settings.voiceRate,
          voicePitch: settings.voicePitch,
          text: nextText,
        });
        const syncedDur = Math.max(
          1.5,
          Math.round((durationSec + 0.35) * 10) / 10
        );
        updateScene(s.id, {
          voiceId: settings.voiceId,
          voiceRate: settings.voiceRate,
          voicePitch: settings.voicePitch,
          voiceoverText: nextText,
          voiceAudioUrl: url,
          voiceDurationSec: durationSec,
          durationSec: syncedDur,
        });
        doneCount += 1;
        setNotice(`พากย์เสียงแล้ว ${doneCount}/${targets.length} ซีน...`);

        // Polite spacing between requests to avoid 429 rate-limiting
        if (i < targets.length - 1) {
          await new Promise((resolve) =>
            setTimeout(resolve, settings.provider === "paxa" ? 350 : 750)
          );
        }
      }

      setNotice(
        `พากย์เสียงครบทั้ง ${doneCount} ซีน และ Auto-Sync ความยาว Timeline เรียบร้อย`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}${doneCount > 0 ? ` (บันทึกไว้แล้ว ${doneCount} ซีน กด "พากย์ทุกซีน" เพื่อทำต่อได้)` : ""}`
          : "สร้างเสียงพากย์บางซีนไม่สำเร็จ"
      );
    } finally {
      setGeneratingTtsSceneId(null);
      setBatchTtsRunning(false);
    }
  }

  function handleSyncSceneToVoice(sceneId: string) {
    const s = scenes.find((x) => x.id === sceneId);
    if (!s || !s.voiceDurationSec) return;
    const nextDur = Math.max(
      1.5,
      Math.round((s.voiceDurationSec + 0.35) * 10) / 10
    );
    updateScene(sceneId, { durationSec: nextDur });
    setNotice(`ปรับความยาว "${s.label}" เป็น ${nextDur}s ตามเสียงพากย์แล้ว`);
  }

  async function handleAnalyzeSilence(sceneId: string) {
    const target = scenes.find((s) => s.id === sceneId);
    if (!target?.mediaUrl) return;
    setAnalyzingSilence(true);
    setError(null);

    try {
      let buf = audioBufferCacheRef.current.get(target.mediaUrl);
      if (!buf) {
        buf = await decodeAudioBufferFromUrl(target.mediaUrl);
        audioBufferCacheRef.current.set(target.mediaUrl, buf);
      }
      const analysis = analyzeSilenceInAudioBuffer(buf, {
        thresholdDb: silenceThresholdDb,
        minSilenceSec: 0.35,
        paddingSec: 0.09,
      });
      setSilenceAnalysisMap((prev) => ({ ...prev, [sceneId]: analysis }));
      if (analysis.speechSegments.length === 0) {
        setNotice(
          "ไม่พบช่วงเสียงพูดเหนือเกณฑ์ที่ตั้งไว้ ลองลดระดับ dB เป็น -42 dB"
        );
      } else {
        setNotice(
          `วิเคราะห์เสร็จสิ้น: พบ ${analysis.speechSegments.length} ช่วงพูด (ตัดช่วงเงียบได้ ${analysis.removedSilenceSec}s)`
        );
      }
    } catch {
      setError(
        "ไม่สามารถอ่านแทร็กเสียงจากคลิปนี้ได้ (คลิปอาจไม่มีเสียงหรือฟอร์แมตไม่รองรับ)"
      );
    } finally {
      setAnalyzingSilence(false);
    }
  }

  function handleApplySilenceRemoval(sceneId: string) {
    const analysis = silenceAnalysisMap[sceneId];
    const idx = scenes.findIndex((s) => s.id === sceneId);
    if (!analysis || analysis.speechSegments.length === 0 || idx < 0) return;

    const src = scenes[idx];
    const replacements: VideoScene[] = analysis.speechSegments.map((seg, i) => ({
      ...structuredClone(src),
      id: i === 0 ? src.id : makeSceneId(),
      label:
        analysis.speechSegments.length > 1
          ? `${src.label.replace(/\s*\(#\d+\)$/, "")} (#${i + 1})`
          : src.label,
      sourceStartSec: seg.startSec,
      sourceEndSec: seg.endSec,
      durationSec: Math.max(
        0.4,
        Math.round((seg.endSec - seg.startSec) * 100) / 100
      ),
      ...(i > 0 ? { voiceAudioUrl: undefined, voiceDurationSec: undefined } : {}),
    }));

    const next = [...scenes];
    next.splice(idx, 1, ...replacements);
    setScenes(next);
    setSelectedSceneId(replacements[0].id);
    setSilenceAnalysisMap((prev) => {
      const copy = { ...prev };
      delete copy[sceneId];
      return copy;
    });
    setNotice(
      `ตัดช่วงเงียบออก ${analysis.removedSilenceSec}s เหลือ ${replacements.length} ช่วงพูดบน Timeline แล้ว`
    );
  }

  function handleApplyStoryboard(res: VideoScriptResponse) {
    setIsPlaying(false);
    playheadRef.current = 0;
    setPlayheadSec(0);
    setTitle(res.title);
    setAspectRatio(res.aspectRatio);

    const mapped: VideoScene[] = res.scenes.map((s) => ({
      id: makeSceneId(),
      sectionType: s.sectionType,
      label: s.label,
      durationSec: s.durationSec,
      mediaType: "text-card",
      mediaFit: "cover",
      sourceStartSec: 0,
      sourceVolume: 1,
      sourceMuted: false,
      motionStyle: s.motionPreset,
      bgColor: s.bgColor,
      accentColor: s.accentColor,
      headline: s.headline,
      subtitle: s.subtitle,
      showTextCardOverlay: true,
      voiceoverText: s.voiceover,
      voiceId: ttsProvider === "paxa" ? "nomyen" : "th-TH-PremwadeeNeural",
      voiceRate: 5,
      voicePitch: 0,
      voiceVolume: 1,
      visualPrompt: s.visualPrompt,
    }));

    setScenes(mapped);
    setSelectedSceneId(mapped[0]?.id ?? "");
    setShowScriptPanel(false);
    setShowStoryboardBoard(true);
    setNotice(
      `สร้าง Storyboard ${mapped.length} ช็อตสำเร็จ — กด "พากย์ทุกซีน" เพื่อสร้างเสียงทันที`
    );
  }

  function handleUploadLogo(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setOverlay((prev) => ({
          ...prev,
          logoDataUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleUploadBgm(file: File) {
    setError(null);
    const url = trackObjectUrl(URL.createObjectURL(file));
    try {
      const buf = await decodeAudioBufferFromUrl(url);
      audioBufferCacheRef.current.set(url, buf);
      setBgm((prev) => ({ ...prev, url, name: file.name }));
      setNotice(`โหลดเพลงพื้นหลัง "${file.name}" แล้ว`);
    } catch {
      setError("ไม่สามารถอ่านไฟล์เพลงนี้ได้");
    }
  }

  async function handleExportMp4() {
    if (exporting) return;
    setIsPlaying(false);
    stopPreviewAudio();
    setError(null);
    setNotice(null);
    setExporting(true);
    setExportProgress({
      phase: "preparing",
      percent: 2,
      detail: "กำลังเตรียมการ Export...",
    });

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportVideoProjectInBrowser({
        scenes,
        overlay,
        bgm,
        aspectRatio,
        fps: 30,
        mediaCache: mediaCacheRef.current,
        audioBufferCache: audioBufferCacheRef.current,
        signal: controller.signal,
        onProgress: setExportProgress,
      });

      const downloadUrl = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      const slug =
        title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9ก-๙]+/g, "-")
          .replace(/^-+|-+$/g, "") || "bunjongkid-video";
      const ratioTag = aspectRatio.replace(":", "x");
      a.download = `${slug}-${ratioTag}.${result.extension}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

      setNotice(
        result.engine === "webcodecs-mp4"
          ? `Export .mp4 สำเร็จ! (WebCodecs ในเบราว์เซอร์ 100% · ${(
              result.blob.size /
              1024 /
              1024
            ).toFixed(2)} MB)`
          : `Export .${result.extension} สำเร็จ! (โหมด Fallback · ${(
              result.blob.size /
              1024 /
              1024
            ).toFixed(2)} MB)`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setNotice("ยกเลิกการ Export แล้ว");
      } else {
        setError(
          err instanceof Error ? err.message : "Export วิดีโอไม่สำเร็จ"
        );
      }
    } finally {
      exportAbortRef.current = null;
      setExporting(false);
      setExportProgress(null);
    }
  }

  const accentInk = getAccentTextColor(accentColor);
  const activePlayheadMatch = useMemo(
    () => findSceneAtTime(scenes, playheadSec),
    [playheadSec, scenes]
  );

  const stageAspectStyle =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-h-[460px] w-auto mx-auto"
      : aspectRatio === "1:1"
      ? "aspect-square max-h-[440px] w-auto mx-auto"
      : "aspect-video w-full max-h-[460px]";

  return (
    <section className="space-y-4">
      {/* Top Studio Bar */}
      <div className="rounded-[24px] bento-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <Clapperboard className="h-4 w-4" style={{ color: accentColor }} />
              Video Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              4-Track Timeline · พากย์เสียง Paxa / Edge TTS · ตัดช่วงเงียบ · Auto-Ducking · Export MP4 บนเบราว์เซอร์
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Aspect Ratio Switcher */}
            <div className="inline-flex rounded-full bg-slate-900/5 p-1 text-xs dark:bg-white/[0.06]">
              {(["9:16", "16:9", "1:1"] as VideoAspectRatio[]).map((ratio) => {
                const active = aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded-full px-3 py-1 font-medium transition ${
                      active
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                    }`}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowBatchVoicePanel(false);
                setShowScriptPanel((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-white"
            >
              <FileText className="h-3.5 w-3.5" style={{ color: accentColor }} />
              สร้างสคริปต์
            </button>

            <button
              type="button"
              onClick={() => setShowStoryboardBoard((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                showStoryboardBoard
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "bento-subcard text-slate-800 dark:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Storyboard ({scenes.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setShowScriptPanel(false);
                setShowBatchVoicePanel((v) => !v);
              }}
              disabled={batchTtsRunning || exporting}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                showBatchVoicePanel
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "bento-subcard text-slate-800 dark:text-white"
              }`}
            >
              {batchTtsRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-emerald-500" />
              )}
              {batchTtsRunning ? "กำลังพากย์..." : "พากย์ทุกซีน"}
            </button>

            <button
              type="button"
              onClick={() => void handleExportMp4()}
              disabled={exporting || scenes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-sm transition hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: accentColor, color: accentInk }}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exporting ? "กำลัง Export..." : "Export MP4"}
            </button>
          </div>
        </div>

        {/* Project Title Strip */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200/70 pt-3 dark:border-white/10">
          <div className="flex-1 min-w-[220px]">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ชื่อโปรเจกต์วิดีโอ..."
              className="w-full rounded-xl bento-input px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            ความละเอียด:{" "}
            <strong className="text-slate-700 dark:text-[#E2E4E9]">
              {VIDEO_ASPECT_DIMENSIONS[aspectRatio].width}×
              {VIDEO_ASPECT_DIMENSIONS[aspectRatio].height}px
            </strong>{" "}
            · ยาวรวม{" "}
            <strong className="text-slate-700 dark:text-[#E2E4E9]">
              {totalDurationSec.toFixed(1)}s
            </strong>
          </span>
        </div>

        {/* Export Progress Bar */}
        {exporting && exportProgress && (
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-blue-700 dark:text-blue-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {exportProgress.detail}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-200">
                  {exportProgress.percent}%
                </span>
                <button
                  type="button"
                  onClick={() => exportAbortRef.current?.abort()}
                  className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-medium text-rose-500 hover:bg-rose-500/30"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${exportProgress.percent}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Collapsible Script & Storyboard Generator */}
        {showScriptPanel && (
          <ScriptGeneratorPanel
            projects={projects}
            aspectRatio={aspectRatio}
            accentColor={accentColor}
            onApplyStoryboard={handleApplyStoryboard}
            onClose={() => setShowScriptPanel(false)}
          />
        )}

        {/* Collapsible Batch Voiceover Setup Panel */}
        {showBatchVoicePanel && (
          <BatchVoiceoverPanel
            scenes={scenes}
            accentColor={accentColor}
            ttsProvider={ttsProvider}
            onChangeTtsProvider={handleChangeTtsProvider}
            paxaApiKey={paxaApiKey}
            onChangePaxaApiKey={setPaxaApiKey}
            hasPaxaServerKey={hasPaxaServerKey}
            customPronunciationRules={customPronunciationRules}
            running={batchTtsRunning}
            onStartBatch={(settings) => void handleBatchGenerateAllTts(settings)}
            onClose={() => setShowBatchVoicePanel(false)}
          />
        )}
      </div>

      {/* Collapsible Inline-Editable Storyboard Shot Grid */}
      {showStoryboardBoard && (
        <StoryboardBoard
          scenes={scenes}
          selectedSceneId={selectedScene?.id ?? null}
          totalDurationSec={totalDurationSec}
          accentColor={accentColor}
          generatingTtsSceneId={generatingTtsSceneId}
          onSelectAndSeek={(sceneId, startSec) => {
            setSelectedSceneId(sceneId);
            handleSeek(startSec + 0.05);
          }}
          onUpdateScene={updateScene}
          onAddScene={handleAddScene}
          onMoveScene={handleMoveScene}
          onDuplicateScene={handleDuplicateScene}
          onDeleteScene={handleDeleteScene}
          onUploadSceneMedia={(id, file) => void handleUploadSceneMedia(id, file)}
          onGenerateSceneTts={(id) => void handleGenerateSceneTts(id)}
          onClose={() => setShowStoryboardBoard(false)}
        />
      )}

      {error && (
        <div className="flex items-center justify-between rounded-2xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <span>{notice}</span>
          <div className="flex shrink-0 items-center gap-2">
            {aiUndoSnapshot && (
              <button
                type="button"
                onClick={handleUndoAiEdit}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                <RotateCcw className="h-3 w-3" />
                ย้อนกลับ
              </button>
            )}
            <button type="button" onClick={() => setNotice(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Studio Stage + Inspector */}
      <div className="grid items-stretch gap-4 xl:grid-cols-12">
        {/* LEFT/CENTER: LIVE CANVAS PREVIEW */}
        <div className="flex flex-col justify-between space-y-3 rounded-[24px] bento-card p-4 xl:col-span-7 xl:h-[595px]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-[#A1A6B0]">
              Live Preview · {VIDEO_ASPECT_DIMENSIONS[aspectRatio].label}
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E929B]">
              {formatTimecode(playheadSec)} / {formatTimecode(totalDurationSec)}
            </span>
          </div>

          <div className="flex flex-1 min-h-0 items-center justify-center rounded-2xl bg-[#07090D] p-3">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-2xl ${stageAspectStyle}`}
            />
          </div>

          {/* Playback Transport Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={exporting}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-sm transition hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: accentColor, color: accentInk }}
              aria-label={isPlaying ? "หยุด" : "เล่น"}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              disabled={exporting}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bento-subcard text-slate-700 dark:text-[#E2E4E9]"
              title="เล่นใหม่ตั้งแต่ต้น"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <input
              type="range"
              min={0}
              max={totalDurationSec}
              step={0.05}
              value={playheadSec}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="min-w-[140px] flex-1 accent-blue-500"
            />

            <button
              type="button"
              onClick={handleOpenEditButton}
              disabled={exporting}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bento-subcard px-3.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 disabled:opacity-50 dark:text-[#E2E4E9] dark:hover:text-white"
              title="หยุดและเปิดแท็บปรับแก้ ณ เวลานี้"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              ปรับแก้จุดนี้
            </button>

            <button
              type="button"
              onClick={() => setPreviewMuted((m) => !m)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bento-subcard text-slate-700 dark:text-[#E2E4E9]"
              title={previewMuted ? "เปิดเสียงพรีวิว" : "ปิดเสียงพรีวิว"}
            >
              {previewMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* RIGHT: SCENE / VOICE / BRAND / EDIT INSPECTOR */}
        <div className="flex flex-col xl:col-span-5 xl:h-[595px]">
          <SceneInspector
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            scene={selectedScene}
            scenes={scenes}
            playheadSec={playheadSec}
            sceneIndex={activePlayheadMatch?.sceneIndex ?? 0}
            sceneElapsedSec={activePlayheadMatch?.sceneElapsedSec ?? 0}
            aspectRatio={aspectRatio}
            autoOpenOnPause={autoOpenAiOnPause}
            onChangeAutoOpenOnPause={setAutoOpenAiOnPause}
            onApplyAiEdit={(res, opts) => void handleApplyAiEdit(res, opts)}
            overlay={overlay}
            bgm={bgm}
            accentColor={accentColor}
            ttsProvider={ttsProvider}
            onChangeTtsProvider={handleChangeTtsProvider}
            paxaApiKey={paxaApiKey}
            onChangePaxaApiKey={setPaxaApiKey}
            hasPaxaServerKey={hasPaxaServerKey}
            customPronunciationRules={customPronunciationRules}
            onChangeCustomPronunciationRules={
              handleChangeCustomPronunciationRules
            }
            generatingTtsSceneId={generatingTtsSceneId}
            analyzingSilence={analyzingSilence}
            silenceAnalysis={
              selectedScene ? silenceAnalysisMap[selectedScene.id] ?? null : null
            }
            silenceThresholdDb={silenceThresholdDb}
            onChangeSilenceThresholdDb={setSilenceThresholdDb}
            onUpdateScene={updateScene}
            onUploadSceneMedia={(id, file) => void handleUploadSceneMedia(id, file)}
            onUploadSceneVoiceover={(id, file) =>
              void handleUploadSceneVoiceover(id, file)
            }
            onGenerateSceneTts={(id) => void handleGenerateSceneTts(id)}
            onSyncSceneToVoice={handleSyncSceneToVoice}
            onSplitAtPlayhead={handleSplitAtPlayhead}
            onAnalyzeSilence={(id) => void handleAnalyzeSilence(id)}
            onApplySilenceRemoval={handleApplySilenceRemoval}
            onUpdateOverlay={(patch) =>
              setOverlay((prev) => ({ ...prev, ...patch }))
            }
            onUploadLogo={handleUploadLogo}
            onUpdateBgm={(patch) => setBgm((prev) => ({ ...prev, ...patch }))}
            onUploadBgm={(file) => void handleUploadBgm(file)}
          />
        </div>
      </div>

      {/* BOTTOM: 4-TRACK TIMELINE */}
      <TimelineEditor
        scenes={scenes}
        selectedSceneId={selectedScene?.id ?? null}
        playheadSec={playheadSec}
        totalDurationSec={totalDurationSec}
        overlay={overlay}
        bgm={bgm}
        accentColor={accentColor}
        onSelectScene={(id) => setSelectedSceneId(id)}
        onSeek={handleSeek}
        onAddScene={handleAddScene}
        onDuplicateScene={handleDuplicateScene}
        onDeleteScene={handleDeleteScene}
        onMoveScene={handleMoveScene}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onTrimSceneDuration={(id, nextDurationSec) =>
          updateScene(id, { durationSec: nextDurationSec })
        }
        onSyncSceneToVoice={handleSyncSceneToVoice}
        onOpenOverlayTab={() => setInspectorTab("brand")}
        onOpenVoiceTab={() => setInspectorTab("voice")}
        onOpenBgmTab={() => setInspectorTab("brand")}
      />
    </section>
  );
}
