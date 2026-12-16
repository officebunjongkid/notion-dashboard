import type {
  SilenceAnalysisResult,
  SilenceSegment,
  VideoBgmConfig,
  VideoScene,
} from "@/types/video";

export function base64ToBlobUrl(
  base64: string,
  mimeType = "audio/mpeg"
): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function decodeAudioBufferFromUrl(
  url: string
): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`โหลดไฟล์เสียงไม่สำเร็จ (${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function extractWaveformPeaks(
  buffer: AudioBuffer,
  barCount = 96
): number[] {
  const channelData = buffer.getChannelData(0);
  const totalSamples = channelData.length;
  if (totalSamples === 0) return new Array(barCount).fill(0);

  const blockSize = Math.max(1, Math.floor(totalSamples / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.0001;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(totalSamples, start + blockSize);
    let peak = 0;
    const step = Math.max(1, Math.floor((end - start) / 64));
    for (let j = start; j < end; j += step) {
      const abs = Math.abs(channelData[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return peaks.map((p) => Math.min(1, p / maxPeak));
}

export function analyzeSilenceInAudioBuffer(
  buffer: AudioBuffer,
  options?: {
    thresholdDb?: number;
    minSilenceSec?: number;
    paddingSec?: number;
  }
): SilenceAnalysisResult {
  const thresholdDb = options?.thresholdDb ?? -34;
  const minSilenceSec = options?.minSilenceSec ?? 0.35;
  const paddingSec = options?.paddingSec ?? 0.09;

  const thresholdLinear = Math.pow(10, thresholdDb / 20);
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const totalSamples = buffer.length;
  const totalDurationSec = buffer.duration;

  // 20ms RMS analysis windows
  const windowSamples = Math.max(1, Math.floor(sampleRate * 0.02));
  const windowDurationSec = windowSamples / sampleRate;
  const windowCount = Math.ceil(totalSamples / windowSamples);
  const channels = Array.from({ length: numChannels }, (_, c) =>
    buffer.getChannelData(c)
  );

  const isSpeechWindow: boolean[] = new Array(windowCount).fill(false);

  for (let w = 0; w < windowCount; w++) {
    const start = w * windowSamples;
    const end = Math.min(totalSamples, start + windowSamples);
    let sumSq = 0;
    let count = 0;
    for (let c = 0; c < numChannels; c++) {
      const data = channels[c];
      for (let i = start; i < end; i++) {
        const s = data[i];
        sumSq += s * s;
        count++;
      }
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    isSpeechWindow[w] = rms >= thresholdLinear;
  }

  // Fill short silent gaps (< minSilenceSec) so speech doesn't stutter
  const minSilentWindows = Math.max(
    1,
    Math.round(minSilenceSec / windowDurationSec)
  );
  let silentRunStart = -1;
  for (let w = 0; w <= windowCount; w++) {
    const active = w < windowCount ? isSpeechWindow[w] : true;
    if (!active && silentRunStart === -1) {
      silentRunStart = w;
    } else if (active && silentRunStart !== -1) {
      const runLen = w - silentRunStart;
      // Only bridge silence if strictly inside speech (not leading/trailing)
      if (silentRunStart > 0 && w < windowCount && runLen < minSilentWindows) {
        for (let k = silentRunStart; k < w; k++) {
          isSpeechWindow[k] = true;
        }
      }
      silentRunStart = -1;
    }
  }

  // Convert active windows to speech segments with padding
  const rawSegments: SilenceSegment[] = [];
  let segStart = -1;
  for (let w = 0; w <= windowCount; w++) {
    const active = w < windowCount ? isSpeechWindow[w] : false;
    if (active && segStart === -1) {
      segStart = w;
    } else if (!active && segStart !== -1) {
      const startSec = Math.max(0, segStart * windowDurationSec - paddingSec);
      const endSec = Math.min(
        totalDurationSec,
        w * windowDurationSec + paddingSec
      );
      if (endSec - startSec >= 0.2) {
        rawSegments.push({
          startSec: Math.round(startSec * 100) / 100,
          endSec: Math.round(endSec * 100) / 100,
        });
      }
      segStart = -1;
    }
  }

  // Merge segments that overlap after padding
  const speechSegments: SilenceSegment[] = [];
  for (const seg of rawSegments) {
    const prev = speechSegments[speechSegments.length - 1];
    if (prev && seg.startSec <= prev.endSec + 0.05) {
      prev.endSec = Math.max(prev.endSec, seg.endSec);
    } else {
      speechSegments.push({ ...seg });
    }
  }

  const keptDurationSec =
    Math.round(
      speechSegments.reduce((sum, s) => sum + (s.endSec - s.startSec), 0) * 100
    ) / 100;
  const removedSilenceSec = Math.max(
    0,
    Math.round((totalDurationSec - keptDurationSec) * 100) / 100
  );

  return {
    totalDurationSec: Math.round(totalDurationSec * 100) / 100,
    keptDurationSec,
    removedSilenceSec,
    speechSegments,
    waveformPeaks: extractWaveformPeaks(buffer, 96),
  };
}

export interface SpeechWindow {
  startSec: number;
  endSec: number;
}

export function collectSpeechWindows(
  scenes: VideoScene[],
  audioBufferCache: Map<string, AudioBuffer>
): SpeechWindow[] {
  const raw: SpeechWindow[] = [];
  let cursor = 0;

  for (const scene of scenes) {
    if (scene.voiceAudioUrl && scene.voiceVolume > 0) {
      const buf = audioBufferCache.get(scene.voiceAudioUrl);
      const voDur = buf ? buf.duration : scene.voiceDurationSec ?? scene.durationSec;
      const activeDur = Math.min(scene.durationSec, Math.max(0.2, voDur));
      raw.push({
        startSec: cursor,
        endSec: cursor + activeDur,
      });
    }
    cursor += scene.durationSec;
  }

  // Merge speech windows closer than 0.35s to avoid pumping BGM volume
  const merged: SpeechWindow[] = [];
  for (const win of raw) {
    const prev = merged[merged.length - 1];
    if (prev && win.startSec <= prev.endSec + 0.35) {
      prev.endSec = Math.max(prev.endSec, win.endSec);
    } else {
      merged.push({ ...win });
    }
  }
  return merged;
}

export function applyDuckingAutomation(
  gainParam: AudioParam,
  baseVolume: number,
  duckingLevel: number,
  speechWindows: SpeechWindow[],
  baseTimeOffset = 0,
  totalDurationSec = 3600,
  playbackStartOffset = 0
): void {
  const safeBase = Math.max(0, Math.min(1, baseVolume));
  const ducked = safeBase * Math.max(0.08, Math.min(0.8, duckingLevel));

  const currentlyInsideSpeech = speechWindows.some(
    (w) => w.startSec <= playbackStartOffset && w.endSec > playbackStartOffset
  );

  gainParam.cancelScheduledValues(baseTimeOffset);
  gainParam.setValueAtTime(
    currentlyInsideSpeech ? ducked : safeBase,
    baseTimeOffset
  );

  if (speechWindows.length === 0) return;

  for (const win of speechWindows) {
    if (win.endSec <= playbackStartOffset) continue;

    const relStart = win.startSec - playbackStartOffset;
    const relEnd = win.endSec - playbackStartOffset;
    const remainingTotal = Math.max(0, totalDurationSec - playbackStartOffset);

    if (relStart > 0) {
      const attackStart = Math.max(0, relStart - 0.12);
      const attackEnd = Math.min(remainingTotal, relStart + 0.04);
      gainParam.setValueAtTime(safeBase, baseTimeOffset + attackStart);
      gainParam.linearRampToValueAtTime(ducked, baseTimeOffset + attackEnd);
    }

    const releaseStart = Math.max(0, Math.min(remainingTotal, relEnd));
    const releaseEnd = Math.min(remainingTotal, releaseStart + 0.28);
    gainParam.setValueAtTime(ducked, baseTimeOffset + releaseStart);
    gainParam.linearRampToValueAtTime(safeBase, baseTimeOffset + releaseEnd);
  }
}

export async function mixProjectAudioOffline(params: {
  scenes: VideoScene[];
  bgm: VideoBgmConfig;
  totalDurationSec: number;
  audioBufferCache: Map<string, AudioBuffer>;
}): Promise<AudioBuffer | null> {
  const { scenes, bgm, totalDurationSec, audioBufferCache } = params;
  if (totalDurationSec <= 0) return null;

  const sampleRate = 48_000;
  const frameCount = Math.max(1, Math.ceil(totalDurationSec * sampleRate));

  const hasVideoAudio = scenes.some(
    (s) =>
      s.mediaType === "video" &&
      Boolean(s.mediaUrl) &&
      !s.sourceMuted &&
      s.sourceVolume > 0 &&
      audioBufferCache.has(s.mediaUrl!)
  );
  const hasVoiceover = scenes.some(
    (s) =>
      Boolean(s.voiceAudioUrl) &&
      s.voiceVolume > 0 &&
      audioBufferCache.has(s.voiceAudioUrl!)
  );
  const hasBgm =
    Boolean(bgm.url) && bgm.volume > 0 && audioBufferCache.has(bgm.url!);

  if (!hasVideoAudio && !hasVoiceover && !hasBgm) {
    return null;
  }

  const offline = new OfflineAudioContext(2, frameCount, sampleRate);
  let cursor = 0;

  // 1. Schedule Track 1 (Video clip source audio) & Track 3 (Voiceover)
  for (const scene of scenes) {
    if (
      scene.mediaType === "video" &&
      scene.mediaUrl &&
      !scene.sourceMuted &&
      scene.sourceVolume > 0
    ) {
      const clipBuf = audioBufferCache.get(scene.mediaUrl);
      if (clipBuf) {
        const src = offline.createBufferSource();
        src.buffer = clipBuf;
        const gain = offline.createGain();
        gain.gain.value = Math.max(0, Math.min(1.5, scene.sourceVolume));
        src.connect(gain);
        gain.connect(offline.destination);

        const offset = Math.max(0, Math.min(clipBuf.duration, scene.sourceStartSec));
        const maxPlay = Math.max(0, clipBuf.duration - offset);
        const dur = Math.min(scene.durationSec, maxPlay);
        if (dur > 0.02) {
          src.start(cursor, offset, dur);
        }
      }
    }

    if (scene.voiceAudioUrl && scene.voiceVolume > 0) {
      const voBuf = audioBufferCache.get(scene.voiceAudioUrl);
      if (voBuf) {
        const src = offline.createBufferSource();
        src.buffer = voBuf;
        const gain = offline.createGain();
        gain.gain.value = Math.max(0, Math.min(1.5, scene.voiceVolume));
        src.connect(gain);
        gain.connect(offline.destination);
        const dur = Math.min(scene.durationSec, voBuf.duration);
        if (dur > 0.02) {
          src.start(cursor, 0, dur);
        }
      }
    }

    cursor += scene.durationSec;
  }

  // 2. Schedule Track 4 (BGM with Auto-Ducking)
  if (bgm.url && bgm.volume > 0) {
    const bgmBuf = audioBufferCache.get(bgm.url);
    if (bgmBuf) {
      const src = offline.createBufferSource();
      src.buffer = bgmBuf;
      src.loop = true;

      const gain = offline.createGain();
      const speechWindows = bgm.autoDucking
        ? collectSpeechWindows(scenes, audioBufferCache)
        : [];
      applyDuckingAutomation(
        gain.gain,
        bgm.volume,
        bgm.duckingLevel,
        speechWindows,
        0,
        totalDurationSec
      );

      src.connect(gain);
      gain.connect(offline.destination);
      src.start(0, 0, totalDurationSec);
    }
  }

  return await offline.startRendering();
}
