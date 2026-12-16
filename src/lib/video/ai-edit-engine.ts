import {
  VIDEO_VOICE_OPTIONS,
  type AiEditTarget,
  type EditableScenePatch,
  type LightweightScene,
  type VideoAiEditRequest,
  type VideoAiEditResponse,
  type VideoBgmConfig,
  type VideoOverlayConfig,
} from "@/types/video";

type OverlayPatch = NonNullable<VideoAiEditResponse["overlayPatch"]>;
type BgmPatch = NonNullable<VideoAiEditResponse["bgmPatch"]>;

const MOTIONS = [
  "ken-burns-in",
  "ken-burns-out",
  "pan-left",
  "pan-right",
  "static",
  "text-card",
] as const;
const FITS = ["cover", "contain-blur"] as const;
const SECTIONS = ["hook", "body", "cta"] as const;
const SUB_POSITIONS = ["bottom", "center", "top"] as const;
const SUB_SIZES = ["sm", "md", "lg"] as const;
const SUB_STYLES = ["pill", "outline", "caption-box"] as const;
const LOGO_POSITIONS = ["top-left", "top-right", "bottom-right", "none"] as const;
const VOICE_IDS = new Set<string>(VIDEO_VOICE_OPTIONS.map((v) => v.id));
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export const VALID_AI_EDIT_TARGETS: readonly AiEditTarget[] = [
  "visual_motion",
  "headline",
  "subtitle",
  "voiceover",
  "timing",
  "bgm",
  "brand",
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[]
): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

function pickText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, maxLen);
}

function pickNum(
  value: unknown,
  min: number,
  max: number
): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? clamp(n, min, max) : undefined;
}

/** Only fields belonging to the user's selected targets can survive. */
export function sanitizeScenePatch(
  patch: unknown,
  targets: AiEditTarget[]
): EditableScenePatch {
  if (!patch || typeof patch !== "object") return {};
  const p = patch as Record<string, unknown>;
  const has = (t: AiEditTarget) => targets.includes(t);
  const out: EditableScenePatch = {};

  if (has("visual_motion")) {
    const motion = pickEnum(p.motionStyle, MOTIONS);
    if (motion) out.motionStyle = motion;
    const fit = pickEnum(p.mediaFit, FITS);
    if (fit) out.mediaFit = fit;
    if (typeof p.bgColor === "string" && HEX_RE.test(p.bgColor)) {
      out.bgColor = p.bgColor;
    }
    if (typeof p.accentColor === "string" && HEX_RE.test(p.accentColor)) {
      out.accentColor = p.accentColor;
    }
    const vp = pickText(p.visualPrompt, 800);
    if (vp !== undefined) out.visualPrompt = vp;
  }

  if (has("headline")) {
    const h = pickText(p.headline, 140);
    if (h !== undefined) out.headline = h;
    const l = pickText(p.label, 120);
    if (l) out.label = l;
    const s = pickEnum(p.sectionType, SECTIONS);
    if (s) out.sectionType = s;
    if (typeof p.showTextCardOverlay === "boolean") {
      out.showTextCardOverlay = p.showTextCardOverlay;
    }
  }

  if (has("subtitle")) {
    const s = pickText(p.subtitle, 300);
    if (s !== undefined) out.subtitle = s;
  }

  if (has("voiceover")) {
    const t = pickText(p.voiceoverText, 2500);
    if (t !== undefined) out.voiceoverText = t;
    if (typeof p.voiceId === "string" && VOICE_IDS.has(p.voiceId)) {
      out.voiceId = p.voiceId;
    }
    const rate = pickNum(p.voiceRate, -40, 60);
    if (rate !== undefined) out.voiceRate = Math.round(rate);
    const pitch = pickNum(p.voicePitch, -20, 20);
    if (pitch !== undefined) out.voicePitch = Math.round(pitch);
    const vol = pickNum(p.voiceVolume, 0, 1.5);
    if (vol !== undefined) out.voiceVolume = round2(vol);
  }

  if (has("timing")) {
    const d = pickNum(p.durationSec, 0.8, 60);
    if (d !== undefined) out.durationSec = round1(d);
  }

  return out;
}

export function sanitizeOverlayPatch(
  patch: unknown,
  targets: AiEditTarget[]
): OverlayPatch {
  if (!patch || typeof patch !== "object") return {};
  const p = patch as Record<string, unknown>;
  const out: OverlayPatch = {};

  if (targets.includes("subtitle")) {
    if (typeof p.showSubtitles === "boolean") out.showSubtitles = p.showSubtitles;
    const pos = pickEnum(p.subtitlePosition, SUB_POSITIONS);
    if (pos) out.subtitlePosition = pos;
    const size = pickEnum(p.subtitleSize, SUB_SIZES);
    if (size) out.subtitleSize = size;
    const style = pickEnum(p.subtitleStyle, SUB_STYLES);
    if (style) out.subtitleStyle = style;
    const op = pickNum(p.subtitleBgOpacity, 0.3, 0.9);
    if (op !== undefined) out.subtitleBgOpacity = round2(op);
  }

  if (targets.includes("brand")) {
    const bt = pickText(p.brandText, 60);
    if (bt !== undefined) out.brandText = bt;
    const lp = pickEnum(p.logoPosition, LOGO_POSITIONS);
    if (lp) out.logoPosition = lp;
    const ls = pickNum(p.logoScale, 0.6, 1.6);
    if (ls !== undefined) out.logoScale = round2(ls);
  }

  return out;
}

export function sanitizeBgmPatch(
  patch: unknown,
  targets: AiEditTarget[]
): BgmPatch {
  if (!patch || typeof patch !== "object" || !targets.includes("bgm")) {
    return {};
  }
  const p = patch as Record<string, unknown>;
  const out: BgmPatch = {};
  const vol = pickNum(p.volume, 0, 1);
  if (vol !== undefined) out.volume = round2(vol);
  if (typeof p.autoDucking === "boolean") out.autoDucking = p.autoDucking;
  const duck = pickNum(p.duckingLevel, 0.1, 0.6);
  if (duck !== undefined) out.duckingLevel = round2(duck);
  return out;
}

const VOICE_FIELDS: Array<keyof EditableScenePatch> = [
  "voiceoverText",
  "voiceId",
  "voiceRate",
  "voicePitch",
];

export function patchTouchesVoice(patch: EditableScenePatch): boolean {
  return VOICE_FIELDS.some((f) => patch[f] !== undefined);
}

function isEmpty(obj: object): boolean {
  return Object.keys(obj).length === 0;
}

// ---------------------------------------------------------------------------
// Offline (keyword based) edit engine
// ---------------------------------------------------------------------------

function extractQuoted(instruction: string): string | null {
  const m = /["“「『]([^"”」』]{1,300})["”」』]/.exec(instruction);
  return m ? m[1].trim() : null;
}

function concise(text: string, maxChars = 40): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const firstClause = clean.split(/[,.!?;，。]/)[0].trim();
  if (firstClause.length >= 8 && firstClause.length <= maxChars) {
    return firstClause;
  }
  return `${clean.slice(0, maxChars).trim()}…`;
}

function buildOfflineScenePatch(
  scene: LightweightScene,
  text: string,
  targets: AiEditTarget[],
  quoted: string | null
): EditableScenePatch {
  const t = text.toLowerCase();
  const has = (x: AiEditTarget) => targets.includes(x);
  const patch: Record<string, unknown> = {};

  const faster = /เร็วขึ้น|กระชับ|สั้นลง|ไวขึ้น|เร็ว|faster|shorter|snappy/.test(t);
  const slower = /ช้าลง|ยาวขึ้น|ยืด|slower|longer/.test(t);
  const energetic = /มีพลัง|ดึงสายตา|energetic/.test(t);

  if (has("timing")) {
    if (faster) patch.durationSec = Math.max(1, round1(scene.durationSec * 0.8));
    else if (slower) patch.durationSec = Math.min(60, round1(scene.durationSec * 1.25));
  }

  if (has("voiceover")) {
    let rate = scene.voiceRate;
    let pitch = scene.voicePitch;
    let vol = scene.voiceVolume;
    let rateTouched = false;
    if (faster) {
      rate += 10;
      rateTouched = true;
    } else if (slower) {
      rate -= 10;
      rateTouched = true;
    }
    if (energetic) {
      rate += 5;
      pitch += 2;
      rateTouched = true;
    }
    if (/เสียงทุ้ม|ทุ้มขึ้น/.test(t)) pitch -= 4;
    if (/เสียงสูง|เสียงใส/.test(t)) pitch += 4;
    if (/เสียงดังขึ้น|พากย์ดัง/.test(t)) vol += 0.15;
    if (/เสียงเบาลง|พากย์เบา/.test(t)) vol -= 0.15;
    if (rateTouched || pitch !== scene.voicePitch) {
      patch.voiceRate = rate;
      patch.voicePitch = pitch;
    }
    if (vol !== scene.voiceVolume) patch.voiceVolume = vol;

    const isEn = scene.voiceId.startsWith("en-");
    if (/อังกฤษ|english/.test(t)) {
      patch.voiceId = /ผู้ชาย|male/.test(t) ? "en-US-GuyNeural" : "en-US-AriaNeural";
    } else if (/ผู้ชาย|นิวัฒน์|\bmale\b/.test(t)) {
      patch.voiceId = isEn ? "en-US-GuyNeural" : "th-TH-NiwatNeural";
    } else if (/ผู้หญิง|พรีมวดี|female/.test(t)) {
      patch.voiceId = isEn ? "en-US-AriaNeural" : "th-TH-PremwadeeNeural";
    }
    if (quoted) patch.voiceoverText = quoted;
  }

  if (has("visual_motion")) {
    if (/หรู|พรีเมียม|ทอง|luxury|premium/.test(t)) {
      patch.bgColor = "#141210";
      patch.accentColor = "#D4AF37";
    } else if (/สดใส|สว่าง|vibrant|bright/.test(t)) {
      patch.bgColor = "#0F2A4A";
      patch.accentColor = "#FACC15";
    } else if (/มินิมอล|minimal/.test(t)) {
      patch.bgColor = "#111316";
      patch.accentColor = "#A855F7";
    } else if (/ดาร์ก|มืด|dark/.test(t)) {
      patch.bgColor = "#07090D";
    }
    const hex = /#[0-9a-fA-F]{6}/.exec(text);
    if (hex) patch.accentColor = hex[0];

    if (/ซูมเข้า|zoom in/.test(t)) patch.motionStyle = "ken-burns-in";
    else if (/ซูมออก|zoom out/.test(t)) patch.motionStyle = "ken-burns-out";
    else if (/แพนซ้าย|pan left/.test(t)) patch.motionStyle = "pan-left";
    else if (/แพนขวา|pan right/.test(t)) patch.motionStyle = "pan-right";
    else if (/นิ่ง|ไม่ขยับ|static/.test(t)) patch.motionStyle = "static";

    if (/พอดีเฟรม|หลังเบลอ|contain/.test(t)) patch.mediaFit = "contain-blur";
    else if (/เต็มเฟรม|cover/.test(t)) patch.mediaFit = "cover";
  }

  if (has("headline") && quoted && !has("subtitle") && !has("voiceover")) {
    patch.headline = quoted;
  } else if (has("headline") && quoted) {
    patch.headline = quoted;
  }
  if (has("headline")) {
    if (/ซ่อนหัวข้อ|ปิดหัวข้อ/.test(t)) patch.showTextCardOverlay = false;
    else if (/แสดงหัวข้อ|เปิดหัวข้อ/.test(t)) patch.showTextCardOverlay = true;
  }

  if (has("subtitle")) {
    if (quoted) patch.subtitle = quoted;
    else if (/ซับสั้น|สั้น.*อ่านง่าย|อ่านง่าย.*สั้น|กระชับ/.test(t)) {
      const base = scene.subtitle || scene.voiceoverText;
      if (base) patch.subtitle = concise(base);
    }
  }

  return sanitizeScenePatch(patch, targets);
}

function buildOfflineOverlayPatch(
  instruction: string,
  targets: AiEditTarget[],
  overlay: VideoAiEditRequest["overlay"]
): OverlayPatch {
  const t = instruction.toLowerCase();
  const patch: Record<string, unknown> = {};

  if (targets.includes("subtitle")) {
    if (/ปิดซับ/.test(t)) patch.showSubtitles = false;
    else if (/เปิดซับ/.test(t)) patch.showSubtitles = true;
    if (/ซับใหญ่|ตัวใหญ่|ใหญ่ขึ้น/.test(t)) patch.subtitleSize = "lg";
    else if (/ซับเล็ก|ตัวเล็ก|เล็กลง/.test(t)) patch.subtitleSize = "sm";
    if (/กลางจอ|ซับกลาง/.test(t)) patch.subtitlePosition = "center";
    else if (/ด้านบน|ซับบน/.test(t)) patch.subtitlePosition = "top";
    else if (/ด้านล่าง|ซับล่าง/.test(t)) patch.subtitlePosition = "bottom";
    if (/ขอบดำ|outline/.test(t)) patch.subtitleStyle = "outline";
    else if (/แถบสี|caption/.test(t) || /หรู|พรีเมียม/.test(t)) {
      patch.subtitleStyle = "caption-box";
    } else if (/\bpill\b|พื้นดำ/.test(t)) patch.subtitleStyle = "pill";
  }

  if (targets.includes("brand")) {
    if (/โลโก้ซ้ายบน|ซ้ายบน/.test(t)) patch.logoPosition = "top-left";
    else if (/โลโก้ขวาบน|ขวาบน/.test(t)) patch.logoPosition = "top-right";
    else if (/โลโก้ขวาล่าง|ขวาล่าง/.test(t)) patch.logoPosition = "bottom-right";
    else if (/ซ่อนโลโก้/.test(t)) patch.logoPosition = "none";
    if (/โลโก้ใหญ่/.test(t)) patch.logoScale = overlay.logoScale + 0.3;
    else if (/โลโก้เล็ก/.test(t)) patch.logoScale = overlay.logoScale - 0.3;
    const wm = /(?:ลายน้ำ|watermark)\s*[:=]?\s*["“「]([^"”」]+)["”」]/i.exec(
      instruction
    );
    if (wm) patch.brandText = wm[1];
  }

  return sanitizeOverlayPatch(patch, targets);
}

function buildOfflineBgmPatch(
  instruction: string,
  targets: AiEditTarget[],
  bgm: VideoAiEditRequest["bgm"]
): BgmPatch {
  if (!targets.includes("bgm")) return {};
  const t = instruction.toLowerCase();
  const patch: Record<string, unknown> = {};

  if (/หรี่เพลง|เพลงเบา|ลดเพลง|bgm.{0,4}ลง|เสียงพูดชัด/.test(t)) {
    patch.volume = bgm.volume - 0.1;
    patch.duckingLevel = 0.2;
    patch.autoDucking = true;
  }
  if (/เพลงดัง|เพิ่มเพลง|bgm.{0,4}ดัง/.test(t)) {
    patch.volume = bgm.volume + 0.15;
  }
  if (/ปิด\s*ducking/.test(t)) patch.autoDucking = false;
  if (/เปิด\s*ducking/.test(t)) patch.autoDucking = true;

  return sanitizeBgmPatch(patch, targets);
}

function describeChanges(
  scenePatches: VideoAiEditResponse["scenePatches"],
  split: VideoAiEditResponse["insertSceneAfter"],
  overlayPatch: OverlayPatch,
  bgmPatch: BgmPatch,
  scenes: LightweightScene[]
): string[] {
  const names: Record<string, string> = {
    motionStyle: "Motion",
    mediaFit: "การจัดวางภาพ",
    bgColor: "สีพื้นหลัง",
    accentColor: "สี Accent",
    visualPrompt: "AI Prompt",
    headline: "หัวข้อ",
    label: "ชื่อซีน",
    sectionType: "ช่วง Hook/Body/CTA",
    showTextCardOverlay: "Text Overlay",
    subtitle: "ซับไตเติล",
    voiceoverText: "บทพากย์",
    voiceId: "เสียงพากย์",
    voiceRate: "ความเร็วพากย์",
    voicePitch: "Pitch",
    voiceVolume: "ความดังพากย์",
    durationSec: "ความยาวซีน",
  };
  const list: string[] = [];
  for (const sp of scenePatches) {
    const idx = scenes.findIndex((s) => s.id === sp.sceneId);
    const keys = Object.keys(sp.patch).map((k) => names[k] ?? k);
    if (keys.length) list.push(`ซีน ${idx + 1}: ${keys.join(", ")}`);
  }
  if (split) {
    const keys = Object.keys(split.newScene).map((k) => names[k] ?? k);
    list.push(
      `แบ่งซีนที่ ${split.splitOffsetSec.toFixed(1)}s${
        keys.length ? ` แล้วปรับครึ่งหลัง: ${keys.join(", ")}` : ""
      }`
    );
  }
  if (!isEmpty(overlayPatch)) {
    list.push(`ซับ/แบรนด์: ${Object.keys(overlayPatch).join(", ")}`);
  }
  if (!isEmpty(bgmPatch)) {
    list.push(`BGM: ${Object.keys(bgmPatch).join(", ")}`);
  }
  return list;
}

function resolveTargetScenes(req: VideoAiEditRequest): LightweightScene[] {
  if (req.scope === "all_scenes") return req.scenes;
  const s = req.scenes[req.sceneIndex];
  return s ? [s] : [];
}

/** Final gate: re-sanitize, enforce scope, compute TTS regeneration ids. */
export function finalizeAiEditResponse(
  raw: {
    summaryTh?: unknown;
    changesList?: unknown;
    scenePatches?: unknown;
    insertSceneAfter?: unknown;
    overlayPatch?: unknown;
    bgmPatch?: unknown;
  },
  req: VideoAiEditRequest,
  meta: Pick<VideoAiEditResponse, "mode" | "modelUsed" | "fallbackReason">
): VideoAiEditResponse {
  const allowedIds = new Set(resolveTargetScenes(req).map((s) => s.id));
  const scenePatches: VideoAiEditResponse["scenePatches"] = [];

  if (req.scope !== "split_here" && Array.isArray(raw.scenePatches)) {
    for (const item of raw.scenePatches) {
      if (!item || typeof item !== "object") continue;
      const { sceneId, patch } = item as { sceneId?: unknown; patch?: unknown };
      if (typeof sceneId !== "string" || !allowedIds.has(sceneId)) continue;
      const clean = sanitizeScenePatch(patch, req.targets);
      if (!isEmpty(clean)) scenePatches.push({ sceneId, patch: clean });
    }
  }

  let insertSceneAfter: VideoAiEditResponse["insertSceneAfter"];
  if (req.scope === "split_here") {
    const src = req.scenes[req.sceneIndex];
    if (src) {
      const offset = round2(
        clamp(req.sceneElapsedSec, 0.4, Math.max(0.4, src.durationSec - 0.4))
      );
      const rawSplit = (raw.insertSceneAfter ?? {}) as { newScene?: unknown };
      insertSceneAfter = {
        afterSceneId: src.id,
        splitOffsetSec: offset,
        newScene: sanitizeScenePatch(rawSplit.newScene, req.targets),
      };
    }
  }

  const overlayPatch = sanitizeOverlayPatch(raw.overlayPatch, req.targets);
  const bgmPatch = sanitizeBgmPatch(raw.bgmPatch, req.targets);

  const shouldRegenerateTtsSceneIds = scenePatches
    .filter((sp) => patchTouchesVoice(sp.patch))
    .map((sp) => sp.sceneId);

  const changesList = describeChanges(
    scenePatches,
    insertSceneAfter,
    overlayPatch,
    bgmPatch,
    req.scenes
  );

  const summaryTh =
    typeof raw.summaryTh === "string" && raw.summaryTh.trim()
      ? raw.summaryTh.trim().slice(0, 400)
      : changesList.length
      ? `ปรับแก้แล้ว ${changesList.length} รายการ`
      : "ไม่พบส่วนที่ต้องเปลี่ยนตามคำสั่งนี้ ลองระบุรายละเอียดเพิ่มหรือเลือกหัวข้อที่เกี่ยวข้อง";

  return {
    ...meta,
    summaryTh,
    changesList,
    scenePatches,
    insertSceneAfter,
    overlayPatch: isEmpty(overlayPatch) ? undefined : overlayPatch,
    bgmPatch: isEmpty(bgmPatch) ? undefined : bgmPatch,
    shouldRegenerateTtsSceneIds,
  };
}

export function applyOfflineAiEdit(
  req: VideoAiEditRequest,
  fallbackReason?: string
): VideoAiEditResponse {
  const quoted = extractQuoted(req.instruction);
  const targetScenes = resolveTargetScenes(req);

  let scenePatches: Array<{ sceneId: string; patch: EditableScenePatch }> = [];
  let insertSceneAfter: { newScene: EditableScenePatch } | undefined;

  if (req.scope === "split_here") {
    const src = req.scenes[req.sceneIndex];
    if (src) {
      const offset = clamp(
        req.sceneElapsedSec,
        0.4,
        Math.max(0.4, src.durationSec - 0.4)
      );
      const secondHalf: LightweightScene = {
        ...src,
        durationSec: round2(src.durationSec - offset),
      };
      insertSceneAfter = {
        newScene: buildOfflineScenePatch(
          secondHalf,
          req.instruction,
          req.targets,
          quoted
        ),
      };
    }
  } else {
    scenePatches = targetScenes
      .map((s) => ({
        sceneId: s.id,
        patch: buildOfflineScenePatch(s, req.instruction, req.targets, quoted),
      }))
      .filter((sp) => !isEmpty(sp.patch));
  }

  return finalizeAiEditResponse(
    {
      scenePatches,
      insertSceneAfter,
      overlayPatch: buildOfflineOverlayPatch(
        req.instruction,
        req.targets,
        req.overlay
      ),
      bgmPatch: buildOfflineBgmPatch(req.instruction, req.targets, req.bgm),
    },
    req,
    { mode: "offline-fallback", fallbackReason }
  );
}

// ---------------------------------------------------------------------------
// Gemini prompt
// ---------------------------------------------------------------------------

export function buildGeminiEditPrompt(req: VideoAiEditRequest): string {
  const target = req.scenes[req.sceneIndex];
  const scenesBrief = req.scenes.map((s, i) => ({
    index: i + 1,
    id: s.id,
    sectionType: s.sectionType,
    label: s.label,
    durationSec: s.durationSec,
    headline: s.headline,
    subtitle: s.subtitle,
    voiceoverText: s.voiceoverText,
    voiceId: s.voiceId,
    voiceRate: s.voiceRate,
    voicePitch: s.voicePitch,
    voiceVolume: s.voiceVolume,
    motionStyle: s.motionStyle,
    mediaFit: s.mediaFit,
    bgColor: s.bgColor,
    accentColor: s.accentColor,
    visualPrompt: s.visualPrompt,
    showTextCardOverlay: s.showTextCardOverlay,
  }));

  const scopeText =
    req.scope === "scene"
      ? `Edit ONLY scene id "${target?.id}".`
      : req.scope === "all_scenes"
      ? "You may edit any scene."
      : `Split scene id "${target?.id}" at ${req.sceneElapsedSec.toFixed(
          2
        )}s. Return ONLY "insertSceneAfter.newScene" (edits for the SECOND half). Do not return scenePatches.`;

  return `You are a senior video editor assistant for a Thai creative agency. The user paused the preview at ${req.playheadSec.toFixed(
    2
  )}s (scene #${req.sceneIndex + 1}, ${req.sceneElapsedSec.toFixed(2)}s into the scene) and wants a precise edit.

USER INSTRUCTION: "${req.instruction}"

SCOPE: ${scopeText}
ALLOWED TARGETS (you may ONLY change fields that belong to these): ${req.targets.join(", ")}

Field ownership:
- visual_motion: motionStyle(ken-burns-in|ken-burns-out|pan-left|pan-right|static|text-card), mediaFit(cover|contain-blur), bgColor(#RRGGBB), accentColor(#RRGGBB), visualPrompt
- headline: headline, label, sectionType(hook|body|cta), showTextCardOverlay
- subtitle: scene.subtitle ; overlayPatch.{showSubtitles, subtitlePosition(bottom|center|top), subtitleSize(sm|md|lg), subtitleStyle(pill|outline|caption-box), subtitleBgOpacity 0.3-0.9}
- voiceover: voiceoverText, voiceId(${Array.from(VOICE_IDS).join("|")}), voiceRate(-40..60), voicePitch(-20..20), voiceVolume(0..1.5)
- timing: durationSec (seconds)
- bgm: bgmPatch.{volume 0..1, autoDucking boolean, duckingLevel 0.1..0.6}
- brand: overlayPatch.{brandText, logoPosition(top-left|top-right|bottom-right|none), logoScale 0.6..1.6}

CURRENT BGM: volume=${req.bgm.volume}, autoDucking=${req.bgm.autoDucking}, duckingLevel=${req.bgm.duckingLevel}, hasBgm=${req.bgm.hasBgm}
CURRENT OVERLAY: ${JSON.stringify({ ...req.overlay })}
ASPECT RATIO: ${req.aspectRatio}
SCENES: ${JSON.stringify(scenesBrief)}

Return ONLY valid JSON (no markdown):
{
  "summaryTh": "สรุปสั้นๆ ภาษาไทยว่าแก้อะไรไป",
  "scenePatches": [{ "sceneId": "...", "patch": { ...only changed fields } }],
  "insertSceneAfter": { "newScene": { ...only changed fields for 2nd half } },
  "overlayPatch": { ... },
  "bgmPatch": { ... }
}
Omit keys you do not change. Keep Thai text natural and concise. If a request is outside the allowed targets, ignore that part.`;
}

export function toLightweightScenes(
  scenes: Array<{ mediaUrl?: string; voiceAudioUrl?: string } & Record<string, unknown>>
): LightweightScene[] {
  return scenes.map((s) => {
    const { mediaUrl, voiceAudioUrl, ...rest } = s;
    return {
      ...(rest as unknown as Omit<LightweightScene, "hasMedia" | "hasVoiceAudio">),
      hasMedia: Boolean(mediaUrl),
      hasVoiceAudio: Boolean(voiceAudioUrl),
    };
  });
}

export type { VideoOverlayConfig, VideoBgmConfig };
