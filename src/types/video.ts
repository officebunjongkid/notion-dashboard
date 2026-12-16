export type VideoAspectRatio = "9:16" | "16:9" | "1:1";

export const VIDEO_ASPECT_DIMENSIONS: Record<
  VideoAspectRatio,
  { width: number; height: number; label: string; shortLabel: string }
> = {
  "9:16": {
    width: 1080,
    height: 1920,
    label: "9:16 Reels / TikTok / Shorts",
    shortLabel: "9:16",
  },
  "16:9": {
    width: 1920,
    height: 1080,
    label: "16:9 YouTube / Presentation",
    shortLabel: "16:9",
  },
  "1:1": {
    width: 1080,
    height: 1080,
    label: "1:1 Square Social",
    shortLabel: "1:1",
  },
};

export type SceneSectionType = "hook" | "body" | "cta";

export type MotionStyle =
  | "ken-burns-in"
  | "ken-burns-out"
  | "pan-left"
  | "pan-right"
  | "static"
  | "text-card";

export type SceneMediaType = "none" | "image" | "video" | "text-card";

export type MediaFitMode = "cover" | "contain-blur";

export type TtsProvider = "edge" | "paxa";

export interface VideoVoiceOption {
  id: string;
  label: string;
  lang: "th" | "en";
  gender: "female" | "male";
  description: string;
}

export const PAXA_VOICE_OPTIONS: readonly VideoVoiceOption[] = [
  {
    id: "nomyen",
    label: "นมเย็น (หญิง · สดใส คล่องแคล่ว)",
    lang: "th",
    gender: "female",
    description: "โทนสดใส เป็นธรรมชาติ พูดไทยปนอังกฤษเนียน เหมาะกับรีวิว/โฆษณา",
  },
  {
    id: "sanaechan",
    label: "เสน่ห์จันทน์ (หญิง · อบอุ่น นุ่มนวล)",
    lang: "th",
    gender: "female",
    description: "โทนอุ่น ละมุน ฟังสบาย เหมาะกับเล่าเรื่อง/แบรนด์พรีเมียม",
  },
  {
    id: "khanomkrok",
    label: "ขนมครก (ชาย · สุขุม น่าเชื่อถือ)",
    lang: "th",
    gender: "male",
    description: "เสียงชายผู้ใหญ่ ชัดเจน มั่นใจ เหมาะกับองค์กร/พรีเซนต์",
  },
  {
    id: "foithong",
    label: "ฝอยทอง (หญิง · เป็นกันเอง)",
    lang: "th",
    gender: "female",
    description: "โทนคุยเล่นเป็นธรรมชาติ เหมาะกับ TikTok / Reels",
  },
  {
    id: "massaman",
    label: "มัสมั่น (ชาย · ทุ้ม พรีเมียม)",
    lang: "th",
    gender: "male",
    description: "เสียงชายทุ้ม นุ่ม เหมาะกับงานโฆษณาและสารคดี",
  },
] as const;

export const PAXA_EMOTION_TAGS = [
  { tag: "[warm]", label: "อบอุ่น" },
  { tag: "[cheerful]", label: "สดใส" },
  { tag: "[excited:2]", label: "ตื่นเต้น" },
  { tag: "[calm, measured]", label: "สุขุม" },
  { tag: "[whispering]", label: "กระซิบ" },
] as const;

export const VIDEO_VOICE_OPTIONS: readonly VideoVoiceOption[] = [
  {
    id: "th-TH-PremwadeeNeural",
    label: "พรีมวดี (ไทย · หญิง)",
    lang: "th",
    gender: "female",
    description: "เสียงผู้หญิงไทย ใส ชัด เป็นธรรมชาติ เหมาะกับรีวิว/พรีเซนต์",
  },
  {
    id: "th-TH-NiwatNeural",
    label: "นิวัฒน์ (ไทย · ชาย)",
    lang: "th",
    gender: "male",
    description: "เสียงผู้ชายไทย สุภาพ น่าเชื่อถือ เหมาะกับองค์กร/โฆษณา",
  },
  {
    id: "en-US-AriaNeural",
    label: "Aria (EN · Female)",
    lang: "en",
    gender: "female",
    description: "Natural American English female voice",
  },
  {
    id: "en-US-GuyNeural",
    label: "Guy (EN · Male)",
    lang: "en",
    gender: "male",
    description: "Clear narrative American English male voice",
  },
  {
    id: "en-US-JennyNeural",
    label: "Jenny (EN · Warm)",
    lang: "en",
    gender: "female",
    description: "Warm conversational English voice",
  },
] as const;

export interface WordTimingCue {
  text: string;
  offsetSec: number;
  durationSec: number;
}

export interface VideoScene {
  id: string;
  sectionType: SceneSectionType;
  label: string;
  durationSec: number;
  mediaType: SceneMediaType;
  mediaUrl?: string;
  mediaName?: string;
  mediaFit: MediaFitMode;
  sourceStartSec: number;
  sourceEndSec?: number;
  sourceDurationSec?: number;
  sourceVolume: number;
  sourceMuted: boolean;
  motionStyle: MotionStyle;
  bgColor: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  showTextCardOverlay: boolean;
  voiceoverText: string;
  voiceId: string;
  voiceRate: number; // -40 to +60 (%)
  voicePitch: number; // -20 to +20 (Hz)
  voiceAudioUrl?: string;
  voiceDurationSec?: number;
  voiceVolume: number; // 0 to 1.5
  visualPrompt: string;
}

export type SubtitlePosition = "bottom" | "center" | "top";
export type SubtitleSize = "sm" | "md" | "lg";
export type SubtitleStyle = "pill" | "outline" | "caption-box";
export type LogoPosition = "top-left" | "top-right" | "bottom-right" | "none";

export interface VideoOverlayConfig {
  showSubtitles: boolean;
  subtitlePosition: SubtitlePosition;
  subtitleSize: SubtitleSize;
  subtitleStyle: SubtitleStyle;
  subtitleBgOpacity: number; // 0.3..0.9
  brandText: string;
  logoDataUrl?: string;
  logoPosition: LogoPosition;
  logoScale: number; // 0.6..1.6
}

export interface VideoBgmConfig {
  url?: string;
  name?: string;
  volume: number; // 0..1
  autoDucking: boolean;
  duckingLevel: number; // 0.1..0.6 (multiplier during voiceover)
}

export interface VideoScriptSceneDraft {
  id: string;
  sectionType: SceneSectionType;
  label: string;
  durationSec: number;
  headline: string;
  voiceover: string;
  subtitle: string;
  visualPrompt: string;
  motionPreset: MotionStyle;
  bgColor: string;
  accentColor: string;
}

export interface VideoScriptResponse {
  title: string;
  aspectRatio: VideoAspectRatio;
  mode: "gemini" | "offline-fallback";
  modelUsed?: string;
  fallbackReason?: string;
  scenes: VideoScriptSceneDraft[];
}

export interface SilenceSegment {
  startSec: number;
  endSec: number;
}

export interface SilenceAnalysisResult {
  totalDurationSec: number;
  keptDurationSec: number;
  removedSilenceSec: number;
  speechSegments: SilenceSegment[];
  waveformPeaks: number[];
}

export interface VideoExportProgress {
  phase: "preparing" | "audio" | "encoding" | "finalizing";
  percent: number;
  detail: string;
}

export function createStarterScenes(accentColor = "#4B8BF5"): VideoScene[] {
  return [
    {
      id: "scene-hook-1",
      sectionType: "hook",
      label: "Hook · เปิดคลิปดึงความสนใจ",
      durationSec: 4,
      mediaType: "text-card",
      mediaFit: "cover",
      sourceStartSec: 0,
      sourceVolume: 1,
      sourceMuted: false,
      motionStyle: "ken-burns-in",
      bgColor: "#0D111A",
      accentColor,
      headline: "ทำวิดีโอโฆษณาให้เสร็จใน 5 นาที",
      subtitle: "ไม่ต้องเปิดโปรแกรมหนัก ทำครบจบในเบราว์เซอร์เดียว",
      showTextCardOverlay: true,
      voiceoverText:
        "ทำวิดีโอโปรโมทให้เสร็จในห้านาที โดยไม่ต้องลงโปรแกรมหนักให้ยุ่งยาก",
      voiceId: "th-TH-PremwadeeNeural",
      voiceRate: 5,
      voicePitch: 0,
      voiceVolume: 1,
      visualPrompt:
        "Dynamic commercial opener, sleek dark creative studio desk with glowing timeline screen, dramatic rim lighting, shallow depth of field, 4k cinematic",
    },
    {
      id: "scene-body-2",
      sectionType: "body",
      label: "Body · จุดเด่น & วิธีแก้",
      durationSec: 5,
      mediaType: "text-card",
      mediaFit: "cover",
      sourceStartSec: 0,
      sourceVolume: 1,
      sourceMuted: false,
      motionStyle: "pan-right",
      bgColor: "#111622",
      accentColor: "#10B981",
      headline: "AI เขียนบท + พากย์เสียง + ตัดช่วงเงียบ",
      subtitle: "อัปโหลดฟุตเทจ ใส่ซับไตเติล พร้อม Auto-Ducking อัตโนมัติ",
      showTextCardOverlay: true,
      voiceoverText:
        "แค่ใส่บรีฟ เอไอจะแตกซีน พากย์เสียงไทยธรรมชาติ พร้อมตัดช่วงเงียบและลดเสียงเพลงให้ทันที",
      voiceId: "th-TH-PremwadeeNeural",
      voiceRate: 5,
      voicePitch: 0,
      voiceVolume: 1,
      visualPrompt:
        "Clean editorial motion graphics, modern creative agency team reviewing brand storyboard and audio waveforms, warm ambient studio light, ultra crisp",
    },
    {
      id: "scene-cta-3",
      sectionType: "cta",
      label: "CTA · ปิดท้ายชวนลงมือ",
      durationSec: 4,
      mediaType: "text-card",
      mediaFit: "cover",
      sourceStartSec: 0,
      sourceVolume: 1,
      sourceMuted: false,
      motionStyle: "ken-burns-out",
      bgColor: "#0B0E16",
      accentColor,
      headline: "Export MP4 ส่งลูกค้าได้ทันที",
      subtitle: "BUNJONGKID OS · Video Studio",
      showTextCardOverlay: true,
      voiceoverText:
        "กด Export MP4 แล้วส่งงานลูกค้าได้เลยวันนี้ที่ บรรจงคิด โอเอส",
      voiceId: "th-TH-PremwadeeNeural",
      voiceRate: 5,
      voicePitch: 0,
      voiceVolume: 1,
      visualPrompt:
        "Minimal luxury brand outro card, bold typography reveal on deep charcoal background with subtle cobalt light sweep, studio grade",
    },
  ];
}

// ---------------------------------------------------------------------------
// Pause-to-Edit AI Assistant
// ---------------------------------------------------------------------------

export type AiEditTarget =
  | "visual_motion"
  | "headline"
  | "subtitle"
  | "voiceover"
  | "timing"
  | "bgm"
  | "brand";

export type AiEditScope = "scene" | "split_here" | "all_scenes";

export const AI_EDIT_TARGET_OPTIONS: ReadonlyArray<{
  id: AiEditTarget;
  label: string;
  description: string;
}> = [
  {
    id: "visual_motion",
    label: "ภาพ & Motion",
    description: "Ken Burns/Pan, Fit, สีพื้นหลัง/Accent, Prompt",
  },
  {
    id: "headline",
    label: "หัวข้อบนจอ",
    description: "ข้อความหัวข้อ, ป้าย Hook/Body/CTA, Text Overlay",
  },
  {
    id: "subtitle",
    label: "ซับไตเติล",
    description: "ข้อความซับไตเติล, ตำแหน่ง, ขนาด, สไตล์กล่องซับ",
  },
  {
    id: "voiceover",
    label: "บทพากย์ & เสียง",
    description: "บทพูด, เสียงพากย์ไทย/EN, ความเร็ว, Pitch, ความดัง",
  },
  {
    id: "timing",
    label: "ระยะเวลา",
    description: "ความยาวซีน (วินาที) หรือแบ่งซีนตรงจุดที่ Pause",
  },
  {
    id: "bgm",
    label: "เพลง BGM & Ducking",
    description: "ความดัง BGM, เปิด/ปิด และระดับการหรี่เพลงตอนพูด",
  },
  {
    id: "brand",
    label: "โลโก้ & ลายน้ำ",
    description: "ข้อความลายน้ำ, ตำแหน่งและขนาดโลโก้",
  },
];

export type EditableScenePatch = Partial<
  Pick<
    VideoScene,
    | "label"
    | "sectionType"
    | "durationSec"
    | "mediaFit"
    | "motionStyle"
    | "bgColor"
    | "accentColor"
    | "headline"
    | "subtitle"
    | "showTextCardOverlay"
    | "voiceoverText"
    | "voiceId"
    | "voiceRate"
    | "voicePitch"
    | "voiceVolume"
    | "visualPrompt"
  >
>;

export type LightweightScene = Omit<
  VideoScene,
  "mediaUrl" | "voiceAudioUrl"
> & { hasMedia: boolean; hasVoiceAudio: boolean };

export interface VideoAiEditRequest {
  instruction: string;
  playheadSec: number;
  sceneIndex: number;
  sceneElapsedSec: number;
  scope: AiEditScope;
  targets: AiEditTarget[];
  aspectRatio: VideoAspectRatio;
  scenes: LightweightScene[];
  overlay: Omit<VideoOverlayConfig, "logoDataUrl"> & { hasLogo: boolean };
  bgm: Omit<VideoBgmConfig, "url"> & { hasBgm: boolean };
  clientApiKey?: string;
}

export interface VideoAiEditResponse {
  mode: "gemini" | "offline-fallback";
  modelUsed?: string;
  fallbackReason?: string;
  summaryTh: string;
  changesList: string[];
  scenePatches: Array<{ sceneId: string; patch: EditableScenePatch }>;
  insertSceneAfter?: {
    afterSceneId: string;
    splitOffsetSec: number;
    newScene: EditableScenePatch;
  };
  overlayPatch?: Partial<Omit<VideoOverlayConfig, "logoDataUrl">>;
  bgmPatch?: Partial<Omit<VideoBgmConfig, "url" | "name">>;
  shouldRegenerateTtsSceneIds: string[];
}

/** Readable text color (dark or white) for a given accent background. */
export function getAccentTextColor(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return "#FFFFFF";
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.55 ? "#111316" : "#FFFFFF";
}
