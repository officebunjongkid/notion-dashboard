import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { mixProjectAudioOffline } from "@/lib/video/audio-tools";
import {
  findSceneAtTime,
  getResolvedPromptFontFamily,
  renderVideoProjectFrame,
  type LoadedMediaCache,
} from "@/lib/video/canvas-renderer";
import {
  VIDEO_ASPECT_DIMENSIONS,
  type VideoAspectRatio,
  type VideoBgmConfig,
  type VideoExportProgress,
  type VideoOverlayConfig,
  type VideoScene,
} from "@/types/video";

export interface ExportVideoResult {
  blob: Blob;
  extension: "mp4" | "webm";
  engine: "webcodecs-mp4" | "mediarecorder-fallback";
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("ยกเลิกการ Export แล้ว", "AbortError");
  }
}

async function createExportVideoElements(
  scenes: VideoScene[]
): Promise<Map<string, HTMLVideoElement>> {
  const urls = Array.from(
    new Set(
      scenes
        .filter((s) => s.mediaType === "video" && Boolean(s.mediaUrl))
        .map((s) => s.mediaUrl!)
    )
  );

  const map = new Map<string, HTMLVideoElement>();
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const v = document.createElement("video");
          v.muted = true;
          v.playsInline = true;
          v.preload = "auto";
          v.crossOrigin = "anonymous";

          const done = () => {
            cleanup();
            map.set(url, v);
            resolve();
          };
          const timer = window.setTimeout(done, 4000);
          const cleanup = () => {
            window.clearTimeout(timer);
            v.removeEventListener("loadeddata", done);
            v.removeEventListener("error", done);
          };
          v.addEventListener("loadeddata", done, { once: true });
          v.addEventListener("error", done, { once: true });
          v.src = url;
          v.load();
        })
    )
  );
  return map;
}

async function seekVideoDeterministic(
  video: HTMLVideoElement,
  targetSec: number
): Promise<void> {
  const maxDur =
    Number.isFinite(video.duration) && video.duration > 0.05
      ? video.duration - 0.03
      : 600;
  const clamped = Math.max(0, Math.min(maxDur, targetSec));
  if (Math.abs(video.currentTime - clamped) <= 0.012 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeEventListener("seeked", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, 350);
    video.addEventListener("seeked", finish, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

async function pickSupportedVideoCodec(
  width: number,
  height: number,
  fps: number
): Promise<string | null> {
  if (typeof VideoEncoder === "undefined") return null;
  const candidates = [
    "avc1.64002a", // High L4.2 (1080p60)
    "avc1.640028", // High L4.0 (1080p30)
    "avc1.4d002a", // Main L4.2
    "avc1.42002a", // Baseline L4.2
    "avc1.42E01E", // Baseline L3.0
  ];
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 6_000_000,
        framerate: fps,
      });
      if (support.supported) return codec;
    } catch {
      // Try next profile
    }
  }
  return null;
}

async function pickSupportedAudioCodec(
  sampleRate: number,
  numberOfChannels: number
): Promise<{ codec: "mp4a.40.2" | "opus"; muxerCodec: "aac" | "opus" } | null> {
  if (typeof AudioEncoder === "undefined") return null;

  const candidates: Array<{
    codec: "mp4a.40.2" | "opus";
    muxerCodec: "aac" | "opus";
    bitrate: number;
  }> = [
    { codec: "mp4a.40.2", muxerCodec: "aac", bitrate: 128_000 },
    { codec: "opus", muxerCodec: "opus", bitrate: 128_000 },
  ];

  for (const c of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported({
        codec: c.codec,
        sampleRate,
        numberOfChannels,
        bitrate: c.bitrate,
      });
      if (support.supported) {
        return { codec: c.codec, muxerCodec: c.muxerCodec };
      }
    } catch {
      // Try next codec
    }
  }
  return null;
}

function pickMediaRecorderMime(withAudio: boolean): {
  mimeType: string;
  extension: "mp4" | "webm";
} {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", extension: "webm" };
  }
  const candidates: Array<{ mimeType: string; extension: "mp4" | "webm" }> =
    withAudio
      ? [
          {
            mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
            extension: "mp4",
          },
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
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", extension: "webm" };
}

async function exportWithMediaRecorderFallback(params: {
  scenes: VideoScene[];
  overlay: VideoOverlayConfig;
  aspectRatio: VideoAspectRatio;
  fps: number;
  totalDurationSec: number;
  mixedAudio: AudioBuffer | null;
  mediaCache: LoadedMediaCache;
  exportVideos: Map<string, HTMLVideoElement>;
  fontFamily: string;
  signal?: AbortSignal;
  onProgress?: (p: VideoExportProgress) => void;
}): Promise<ExportVideoResult> {
  const {
    scenes,
    overlay,
    aspectRatio,
    fps,
    totalDurationSec,
    mixedAudio,
    mediaCache,
    exportVideos,
    fontFamily,
    signal,
    onProgress,
  } = params;

  if (typeof MediaRecorder === "undefined") {
    throw new Error("เบราว์เซอร์นี้ไม่รองรับการสร้างวิดีโอ (WebCodecs / MediaRecorder)");
  }

  const { width, height } = VIDEO_ASPECT_DIMENSIONS[aspectRatio];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ไม่สามารถเปิด 2D Canvas สำหรับ Export ได้");

  const { mimeType, extension } = pickMediaRecorderMime(Boolean(mixedAudio));
  const stream = canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...stream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  if (mixedAudio) {
    audioCtx = new AudioContext({ sampleRate: mixedAudio.sampleRate });
    const dest = audioCtx.createMediaStreamDestination();
    audioSrc = audioCtx.createBufferSource();
    audioSrc.buffer = mixedAudio;
    audioSrc.connect(dest);
    tracks.push(...dest.stream.getAudioTracks());
  }

  const combined = new MediaStream(tracks);
  const recorder = new MediaRecorder(combined, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 8_000_000,
    ...(mixedAudio ? { audioBitsPerSecond: 128_000 } : {}),
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("MediaRecorder ล้มเหลว"));
    recorder.onstop = () => {
      resolve(
        new Blob(chunks, {
          type: mimeType || (extension === "mp4" ? "video/mp4" : "video/webm"),
        })
      );
    };
  });

  const exportCache: LoadedMediaCache = {
    images: mediaCache.images,
    videos: exportVideos,
  };

  if (audioCtx && audioSrc) {
    await audioCtx.resume();
    audioSrc.start();
  }
  recorder.start(150);

  const startMs = performance.now();
  const durationMs = totalDurationSec * 1000;

  try {
    await new Promise<void>((resolve, reject) => {
      const tick = async (now: number) => {
        if (signal?.aborted) {
          reject(new DOMException("ยกเลิกการ Export แล้ว", "AbortError"));
          return;
        }
        const elapsedSec = Math.min(totalDurationSec, (now - startMs) / 1000);
        const match = findSceneAtTime(scenes, elapsedSec);
        if (match?.scene.mediaType === "video" && match.scene.mediaUrl) {
          const vid = exportVideos.get(match.scene.mediaUrl);
          if (vid) {
            await seekVideoDeterministic(
              vid,
              match.scene.sourceStartSec + match.sceneElapsedSec
            );
          }
        }
        renderVideoProjectFrame({
          ctx,
          aspectRatio,
          scenes,
          timeSec: elapsedSec,
          overlay,
          mediaCache: exportCache,
          fontFamily,
        });
        const pct = Math.min(
          94,
          Math.round(15 + (elapsedSec / totalDurationSec) * 79)
        );
        onProgress?.({
          phase: "encoding",
          percent: pct,
          detail: `Fallback Recorder (${extension.toUpperCase()}) · ${elapsedSec.toFixed(1)}s / ${totalDurationSec.toFixed(1)}s`,
        });

        if (now - startMs < durationMs) {
          requestAnimationFrame((n) => void tick(n));
        } else {
          resolve();
        }
      };
      requestAnimationFrame((n) => void tick(n));
    });
  } finally {
    if (recorder.state !== "inactive") {
      recorder.stop();
    }
    if (audioSrc) {
      try {
        audioSrc.stop();
      } catch {
        // Ignore already stopped
      }
    }
    if (audioCtx) {
      void audioCtx.close();
    }
  }

  checkAborted(signal);
  onProgress?.({
    phase: "finalizing",
    percent: 98,
    detail: "กำลังรวมไฟล์วิดีโอ...",
  });
  const blob = await stopPromise;
  return { blob, extension, engine: "mediarecorder-fallback" };
}

export async function exportVideoProjectInBrowser(params: {
  scenes: VideoScene[];
  overlay: VideoOverlayConfig;
  bgm: VideoBgmConfig;
  aspectRatio: VideoAspectRatio;
  fps?: number;
  mediaCache: LoadedMediaCache;
  audioBufferCache: Map<string, AudioBuffer>;
  signal?: AbortSignal;
  onProgress?: (p: VideoExportProgress) => void;
}): Promise<ExportVideoResult> {
  const {
    scenes,
    overlay,
    bgm,
    aspectRatio,
    fps = 30,
    mediaCache,
    audioBufferCache,
    signal,
    onProgress,
  } = params;

  if (scenes.length === 0) {
    throw new Error("ยังไม่มีซีนใน Timeline สำหรับ Export");
  }

  const totalDurationSec = scenes.reduce((sum, s) => sum + s.durationSec, 0);
  if (totalDurationSec <= 0.1) {
    throw new Error("ความยาววิดีโอรวมสั้นเกินไป");
  }

  onProgress?.({
    phase: "preparing",
    percent: 4,
    detail: "กำลังเตรียมฟอนต์และฟุตเทจ...",
  });
  try {
    await document.fonts.ready;
  } catch {
    // Proceed cleanly
  }
  checkAborted(signal);

  const fontFamily = getResolvedPromptFontFamily();
  const exportVideos = await createExportVideoElements(scenes);
  checkAborted(signal);

  onProgress?.({
    phase: "audio",
    percent: 10,
    detail: "กำลังมิกซ์เสียงพากย์ + BGM Auto-Ducking...",
  });
  const mixedAudio = await mixProjectAudioOffline({
    scenes,
    bgm,
    totalDurationSec,
    audioBufferCache,
  });
  checkAborted(signal);

  const { width, height } = VIDEO_ASPECT_DIMENSIONS[aspectRatio];
  const videoCodec = await pickSupportedVideoCodec(width, height, fps);
  const audioCodecPick = mixedAudio
    ? await pickSupportedAudioCodec(
        mixedAudio.sampleRate,
        mixedAudio.numberOfChannels
      )
    : null;

  const canUseWebCodecs =
    Boolean(videoCodec) && (!mixedAudio || Boolean(audioCodecPick));

  if (!canUseWebCodecs || !videoCodec) {
    return await exportWithMediaRecorderFallback({
      scenes,
      overlay,
      aspectRatio,
      fps,
      totalDurationSec,
      mixedAudio,
      mediaCache,
      exportVideos,
      fontFamily,
      signal,
      onProgress,
    });
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ไม่สามารถเปิด 2D Canvas สำหรับ Export ได้");

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: "avc",
      width,
      height,
      frameRate: fps,
    },
    ...(mixedAudio && audioCodecPick
      ? {
          audio: {
            codec: audioCodecPick.muxerCodec,
            numberOfChannels: mixedAudio.numberOfChannels,
            sampleRate: mixedAudio.sampleRate,
          },
        }
      : {}),
    firstTimestampBehavior: "offset",
    fastStart: "in-memory",
  });

  let encoderError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate: 6_000_000,
    framerate: fps,
  });

  let audioEncoder: AudioEncoder | null = null;
  if (mixedAudio && audioCodecPick) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: audioCodecPick.codec,
      sampleRate: mixedAudio.sampleRate,
      numberOfChannels: mixedAudio.numberOfChannels,
      bitrate: 128_000,
    });
  }

  const exportCache: LoadedMediaCache = {
    images: mediaCache.images,
    videos: exportVideos,
  };

  try {
    const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i++) {
      checkAborted(signal);
      if (encoderError) throw encoderError;

      const t = i / fps;
      const match = findSceneAtTime(scenes, t);
      if (match?.scene.mediaType === "video" && match.scene.mediaUrl) {
        const vid = exportVideos.get(match.scene.mediaUrl);
        if (vid) {
          await seekVideoDeterministic(
            vid,
            match.scene.sourceStartSec + match.sceneElapsedSec
          );
        }
      }

      renderVideoProjectFrame({
        ctx,
        aspectRatio,
        scenes,
        timeSec: t,
        overlay,
        mediaCache: exportCache,
        fontFamily,
      });

      while (videoEncoder.encodeQueueSize > 8) {
        checkAborted(signal);
        await yieldToBrowser();
      }

      const timestamp = i * frameDurationUs;
      const frame = new VideoFrame(canvas, {
        timestamp,
        duration: frameDurationUs,
      });
      try {
        videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      } finally {
        frame.close();
      }

      if (i % 3 === 0 || i === totalFrames - 1) {
        onProgress?.({
          phase: "encoding",
          percent: Math.round(14 + ((i + 1) / totalFrames) * 68),
          detail: `กำลังเข้ารหัสเฟรม ${i + 1} / ${totalFrames} (WebCodecs MP4)`,
        });
        await yieldToBrowser();
      }
    }

    // Encode mixed audio track in 1024-frame planar Float32 chunks
    if (mixedAudio && audioEncoder) {
      onProgress?.({
        phase: "audio",
        percent: 85,
        detail: "กำลังเข้ารหัสแทร็กเสียง AAC...",
      });
      const sampleRate = mixedAudio.sampleRate;
      const numChannels = mixedAudio.numberOfChannels;
      const totalSamples = mixedAudio.length;
      const chunkFrames = 1024;
      const channels = Array.from({ length: numChannels }, (_, c) =>
        mixedAudio.getChannelData(c)
      );

      for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
        checkAborted(signal);
        if (encoderError) throw encoderError;

        const framesInChunk = Math.min(chunkFrames, totalSamples - offset);
        const planar = new Float32Array(framesInChunk * numChannels);
        for (let c = 0; c < numChannels; c++) {
          planar.set(
            channels[c].subarray(offset, offset + framesInChunk),
            c * framesInChunk
          );
        }

        const audioData = new AudioData({
          format: "f32-planar",
          sampleRate,
          numberOfChannels: numChannels,
          numberOfFrames: framesInChunk,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        try {
          audioEncoder.encode(audioData);
        } finally {
          audioData.close();
        }
      }
    }

    checkAborted(signal);
    onProgress?.({
      phase: "finalizing",
      percent: 94,
      detail: "กำลังแพ็กไฟล์ .mp4 (Muxing)...",
    });

    await videoEncoder.flush();
    if (audioEncoder) {
      await audioEncoder.flush();
    }
    if (encoderError) throw encoderError;

    muxer.finalize();
    const { buffer } = muxer.target;
    onProgress?.({
      phase: "finalizing",
      percent: 100,
      detail: "Export MP4 สำเร็จ!",
    });

    return {
      blob: new Blob([buffer], { type: "video/mp4" }),
      extension: "mp4",
      engine: "webcodecs-mp4",
    };
  } finally {
    try {
      if (videoEncoder.state !== "closed") videoEncoder.close();
    } catch {
      // Ignore close errors
    }
    try {
      if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
    } catch {
      // Ignore close errors
    }
    for (const vid of exportVideos.values()) {
      vid.src = "";
    }
  }
}
