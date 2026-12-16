"use client";

import { useRef, useState } from "react";
import {
  Captions,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Loader2,
  Mic,
  Music,
  Scissors,
  Trash2,
  Type,
  Upload,
  Volume2,
} from "lucide-react";
import { toLightweightScenes } from "@/lib/video/ai-edit-engine";
import {
  PAXA_VOICE_OPTIONS,
  VIDEO_VOICE_OPTIONS,
  getAccentTextColor,
  type AiEditScope,
  type AiEditTarget,
  type LogoPosition,
  type MediaFitMode,
  type MotionStyle,
  type SceneSectionType,
  type SubtitlePosition,
  type SubtitleSize,
  type SubtitleStyle,
  type TtsProvider,
  type VideoAiEditRequest,
  type VideoAiEditResponse,
  type VideoAspectRatio,
  type VideoBgmConfig,
  type VideoOverlayConfig,
  type VideoScene,
} from "@/types/video";

interface AiEditTabPanelProps {
  playheadSec: number;
  sceneIndex: number;
  sceneElapsedSec: number;
  scenes: VideoScene[];
  overlay: VideoOverlayConfig;
  bgm: VideoBgmConfig;
  aspectRatio: VideoAspectRatio;
  accentColor: string;
  autoOpenOnPause: boolean;
  ttsProvider: TtsProvider;
  generatingTtsSceneId: string | null;
  onChangeAutoOpen: (next: boolean) => void;
  onUpdateScene: (id: string, patch: Partial<VideoScene>) => void;
  onUploadSceneMedia: (sceneId: string, file: File) => void;
  onGenerateSceneTts: (sceneId: string) => void;
  onSyncSceneToVoice: (sceneId: string) => void;
  onSplitAtPlayhead: () => void;
  onUpdateOverlay: (patch: Partial<VideoOverlayConfig>) => void;
  onUploadLogo: (file: File) => void;
  onUpdateBgm: (patch: Partial<VideoBgmConfig>) => void;
  onUploadBgm: (file: File) => void;
  onApplyResult: (
    result: VideoAiEditResponse,
    opts: { autoRegenTts: boolean; scope: AiEditScope }
  ) => void;
}

const CATEGORIES: Array<{
  id: AiEditTarget;
  label: string;
  icon: typeof Film;
}> = [
  { id: "subtitle", label: "ซับไตเติล", icon: Captions },
  { id: "headline", label: "หัวข้อบนจอ", icon: Type },
  { id: "visual_motion", label: "ภาพ & Motion", icon: Film },
  { id: "voiceover", label: "เสียงพากย์", icon: Mic },
  { id: "timing", label: "ระยะเวลา", icon: Clock },
  { id: "bgm", label: "เพลง BGM", icon: Music },
  { id: "brand", label: "โลโก้ & แบรนด์", icon: ImageIcon },
];

const MOTION_BUTTONS: Array<{ value: MotionStyle; label: string }> = [
  { value: "ken-burns-in", label: "ซูมเข้า" },
  { value: "ken-burns-out", label: "ซูมออก" },
  { value: "pan-left", label: "แพนซ้าย" },
  { value: "pan-right", label: "แพนขวา" },
  { value: "static", label: "ภาพนิ่ง" },
  { value: "text-card", label: "การ์ดสี" },
];

const COLOR_PRESETS = [
  { label: "เข้มสุขุม", bg: "#0D111A", accent: "#4B8BF5" },
  { label: "หรูสีทอง", bg: "#141210", accent: "#D4AF37" },
  { label: "เขียวมินิมอล", bg: "#0E1614", accent: "#10B981" },
  { label: "ม่วงโมเดิร์น", bg: "#14101C", accent: "#A855F7" },
];

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function AiEditTabPanel({
  playheadSec,
  sceneIndex,
  sceneElapsedSec,
  scenes,
  overlay,
  bgm,
  aspectRatio,
  accentColor,
  autoOpenOnPause,
  ttsProvider,
  generatingTtsSceneId,
  onChangeAutoOpen,
  onUpdateScene,
  onUploadSceneMedia,
  onGenerateSceneTts,
  onSyncSceneToVoice,
  onSplitAtPlayhead,
  onUpdateOverlay,
  onUploadLogo,
  onUpdateBgm,
  onUploadBgm,
  onApplyResult,
}: AiEditTabPanelProps) {
  const scene = scenes[sceneIndex] ?? scenes[0] ?? null;
  const canSplit =
    Boolean(scene) &&
    sceneElapsedSec >= 0.4 &&
    scene.durationSec - sceneElapsedSec >= 0.4;

  const [activeCategory, setActiveCategory] = useState<AiEditTarget>("subtitle");
  const [showPromptBox, setShowPromptBox] = useState(false);
  const [scope, setScope] = useState<AiEditScope>("scene");
  const [instruction, setInstruction] = useState("");
  const [autoRegenTts, setAutoRegenTts] = useState(true);
  const [showKey, setShowKey] = useState(false);
  const [clientApiKey, setClientApiKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bgmInputRef = useRef<HTMLInputElement | null>(null);

  if (!scene) return null;

  const accentInk = getAccentTextColor(accentColor);
  const voiceList =
    ttsProvider === "paxa" ? PAXA_VOICE_OPTIONS : VIDEO_VOICE_OPTIONS;

  async function handlePromptSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!instruction.trim() || submitting || !scene) return;
    setSubmitting(true);
    setError(null);

    try {
      const effectiveScope: AiEditScope =
        scope === "split_here" && !canSplit ? "scene" : scope;
      const payload: VideoAiEditRequest = {
        instruction: instruction.trim(),
        playheadSec,
        sceneIndex,
        sceneElapsedSec,
        scope: effectiveScope,
        targets: [activeCategory],
        aspectRatio,
        scenes: toLightweightScenes(
          scenes as unknown as Array<
            { mediaUrl?: string; voiceAudioUrl?: string } & Record<
              string,
              unknown
            >
          >
        ),
        overlay: (() => {
          const { logoDataUrl, ...rest } = overlay;
          return { ...rest, hasLogo: Boolean(logoDataUrl) };
        })(),
        bgm: (() => {
          const { url, ...rest } = bgm;
          return { ...rest, hasBgm: Boolean(url) };
        })(),
        clientApiKey: clientApiKey.trim() || undefined,
      };

      const res = await fetch("/api/video/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as VideoAiEditResponse & {
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.scenePatches)) {
        throw new Error(json.error || "ปรับแก้ไม่สำเร็จ");
      }
      onApplyResult(json, { autoRegenTts, scope: effectiveScope });
      setInstruction("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ปรับแก้ไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Hidden File Pickers */}
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadSceneMedia(scene.id, f);
          if (mediaInputRef.current) mediaInputRef.current.value = "";
        }}
        className="hidden"
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadLogo(f);
          if (logoInputRef.current) logoInputRef.current.value = "";
        }}
        className="hidden"
      />
      <input
        ref={bgmInputRef}
        type="file"
        accept="audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadBgm(f);
          if (bgmInputRef.current) bgmInputRef.current.value = "";
        }}
        className="hidden"
      />

      {/* Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex items-center gap-2 text-[11px]">
          <span className="font-mono font-medium text-rose-500">
            {formatTimecode(playheadSec)}
          </span>
          <span className="text-slate-600 dark:text-[#D1D5DB]">
            ซีน {sceneIndex + 1}/{scenes.length}
          </span>
          <span className="rounded bg-slate-900/5 px-1.5 py-0.5 text-[10px] uppercase text-slate-500 dark:bg-white/10 dark:text-[#A1A6B0]">
            {scene.sectionType}
          </span>
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-500 dark:text-[#8E929B]">
          <input
            type="checkbox"
            checked={autoOpenOnPause}
            onChange={(e) => onChangeAutoOpen(e.target.checked)}
            className="accent-blue-500"
          />
          เปิดหน้านี้ตอน Pause
        </label>
      </div>

      {/* Category Selector Pills */}
      <div className="space-y-1.5">
        <p className="text-[11px] text-slate-500 dark:text-[#9CA3AF]">
          เลือกส่วนที่อยากแก้:
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                  active
                    ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                    : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#D1D5DB] dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dedicated Beginner-Friendly Control Card for Active Category */}
      <div className="rounded-2xl border border-slate-200/70 bg-white/50 p-3.5 space-y-3 dark:border-white/10 dark:bg-white/[0.02]">
        {/* 1. SUBTITLE */}
        {activeCategory === "subtitle" && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                ปรับแต่งซับไตเติล
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-[#D1D5DB]">
                <input
                  type="checkbox"
                  checked={overlay.showSubtitles}
                  onChange={(e) =>
                    onUpdateOverlay({ showSubtitles: e.target.checked })
                  }
                  className="accent-blue-500"
                />
                แสดงซับบนจอ
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>ข้อความซับของซีนนี้</span>
                {scene.voiceoverText.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { subtitle: scene.voiceoverText })
                    }
                    className="text-blue-500 hover:underline"
                  >
                    ดึงจากบทพากย์
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={scene.subtitle}
                onChange={(e) =>
                  onUpdateScene(scene.id, { subtitle: e.target.value })
                }
                placeholder="พิมพ์ข้อความซับที่อยากให้ขึ้นบนจอ..."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">ตำแหน่งซับ</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: "bottom", label: "ด้านล่าง" },
                    { value: "center", label: "กลางจอ" },
                    { value: "top", label: "ด้านบน" },
                  ] as Array<{ value: SubtitlePosition; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateOverlay({ subtitlePosition: opt.value })
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      overlay.subtitlePosition === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">ขนาดตัวอักษร</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: "sm", label: "เล็ก" },
                    { value: "md", label: "กลาง" },
                    { value: "lg", label: "ใหญ่" },
                  ] as Array<{ value: SubtitleSize; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateOverlay({ subtitleSize: opt.value })}
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      overlay.subtitleSize === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">รูปแบบกล่องซับ</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: "pill", label: "พื้นดำมน" },
                    { value: "caption-box", label: "แถบสีแบรนด์" },
                    { value: "outline", label: "ขอบดำโปร่ง" },
                  ] as Array<{ value: SubtitleStyle; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateOverlay({ subtitleStyle: opt.value })
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      overlay.subtitleStyle === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* 2. HEADLINE */}
        {activeCategory === "headline" && (
          <>
            <span className="block text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
              ปรับแต่งหัวข้อบนจอ
            </span>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ข้อความหัวข้อหลัก</label>
              <input
                type="text"
                value={scene.headline}
                onChange={(e) =>
                  onUpdateScene(scene.id, { headline: e.target.value })
                }
                placeholder="พิมพ์หัวข้อที่อยากให้ขึ้นกลางจอ..."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">ป้ายช่วงของคลิป</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: "hook", label: "เปิดคลิป (Hook)" },
                    { value: "body", label: "เนื้อหา (Body)" },
                    { value: "cta", label: "ปิดท้าย (CTA)" },
                  ] as Array<{ value: SceneSectionType; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { sectionType: opt.value })
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      scene.sectionType === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {scene.mediaUrl && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-[#D1D5DB]">
                <input
                  type="checkbox"
                  checked={scene.showTextCardOverlay}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      showTextCardOverlay: e.target.checked,
                    })
                  }
                  className="accent-blue-500"
                />
                แสดงหัวข้อทับบนภาพหรือคลิปของซีนนี้
              </label>
            )}
          </>
        )}

        {/* 3. VISUAL & MOTION */}
        {activeCategory === "visual_motion" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                ภาพ & การเคลื่อนไหว (Motion)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition hover:opacity-90"
                  style={{ backgroundColor: accentColor, color: accentInk }}
                >
                  <ImagePlus className="h-3 w-3" />
                  {scene.mediaUrl ? "เปลี่ยนรูป/คลิป" : "ใส่รูป/คลิป"}
                </button>
                {scene.mediaUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, {
                        mediaType: "text-card",
                        mediaUrl: undefined,
                        mediaName: undefined,
                      })
                    }
                    className="rounded-full bento-subcard px-2.5 py-1 text-[10px] text-rose-500"
                  >
                    ใช้การ์ดสี
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">การเคลื่อนไหวของภาพ</span>
              <div className="grid grid-cols-3 gap-1.5">
                {MOTION_BUTTONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { motionStyle: m.value })
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      scene.motionStyle === m.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">การจัดวางภาพในกรอบ</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { value: "cover", label: "เต็มกรอบ (Cover)" },
                    { value: "contain-blur", label: "พอดีกรอบ + หลังเบลอ" },
                  ] as Array<{ value: MediaFitMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { mediaFit: opt.value })
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      scene.mediaFit === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">ชุดสีสำเร็จรูป</span>
              <div className="grid grid-cols-2 gap-1.5">
                {COLOR_PRESETS.map((cp) => (
                  <button
                    key={cp.label}
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, {
                        bgColor: cp.bg,
                        accentColor: cp.accent,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl bento-subcard px-2.5 py-1.5 text-[11px] text-slate-700 hover:opacity-90 dark:text-[#E2E4E9]"
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                      style={{
                        background: `linear-gradient(135deg, ${cp.bg}, ${cp.accent})`,
                      }}
                    />
                    <span>{cp.label}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500">
                <label className="flex items-center gap-1.5">
                  <span>พื้นหลัง</span>
                  <input
                    type="color"
                    value={scene.bgColor}
                    onChange={(e) =>
                      onUpdateScene(scene.id, { bgColor: e.target.value })
                    }
                    className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>สีเด่น</span>
                  <input
                    type="color"
                    value={scene.accentColor}
                    onChange={(e) =>
                      onUpdateScene(scene.id, { accentColor: e.target.value })
                    }
                    className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>
          </>
        )}

        {/* 4. VOICEOVER */}
        {activeCategory === "voiceover" && (
          <>
            <span className="block text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
              ปรับแก้เสียงพากย์ของซีนนี้
            </span>

            <textarea
              rows={3}
              value={scene.voiceoverText}
              onChange={(e) =>
                onUpdateScene(scene.id, { voiceoverText: e.target.value })
              }
              placeholder="พิมพ์บทพูดที่อยากให้พากย์..."
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />

            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">เลือกเสียงคนพากย์</label>
              <select
                value={scene.voiceId}
                onChange={(e) =>
                  onUpdateScene(scene.id, { voiceId: e.target.value })
                }
                className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                {voiceList.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>ความเร็ว</span>
                  <span>
                    {ttsProvider === "paxa"
                      ? `${Math.max(0.5, Math.min(1.5, 1 + scene.voiceRate / 100)).toFixed(2)}x`
                      : `${scene.voiceRate >= 0 ? "+" : ""}${scene.voiceRate}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={50}
                  step={5}
                  value={scene.voiceRate}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      voiceRate: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>ความดัง</span>
                  <span>{Math.round(scene.voiceVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={scene.voiceVolume}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      voiceVolume: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={
                !scene.voiceoverText.trim() || generatingTtsSceneId === scene.id
              }
              onClick={() => onGenerateSceneTts(scene.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium shadow-sm transition hover:opacity-90 disabled:opacity-45"
              style={{ backgroundColor: accentColor, color: accentInk }}
            >
              {generatingTtsSceneId === scene.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              {generatingTtsSceneId === scene.id
                ? "กำลังสร้างเสียงใหม่..."
                : "สร้างเสียงพากย์ใหม่ & ปรับเวลาอัตโนมัติ"}
            </button>
          </>
        )}

        {/* 5. TIMING */}
        {activeCategory === "timing" && (
          <>
            <span className="block text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
              ปรับความยาวและจังหวะของซีนนี้
            </span>

            <div className="flex items-center justify-between gap-2">
              {[-1, -0.5].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() =>
                    onUpdateScene(scene.id, {
                      durationSec: Math.max(
                        1,
                        Math.round((scene.durationSec + delta) * 10) / 10
                      ),
                    })
                  }
                  className="rounded-xl bento-subcard px-3 py-1.5 text-xs text-slate-700 dark:text-[#E2E4E9]"
                >
                  {delta} วิ
                </button>
              ))}
              <span className="font-mono text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {scene.durationSec.toFixed(1)} วิ
              </span>
              {[0.5, 1].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() =>
                    onUpdateScene(scene.id, {
                      durationSec: Math.min(
                        60,
                        Math.round((scene.durationSec + delta) * 10) / 10
                      ),
                    })
                  }
                  className="rounded-xl bento-subcard px-3 py-1.5 text-xs text-slate-700 dark:text-[#E2E4E9]"
                >
                  +{delta} วิ
                </button>
              ))}
            </div>

            <input
              type="range"
              min={1}
              max={20}
              step={0.5}
              value={Math.min(20, scene.durationSec)}
              onChange={(e) =>
                onUpdateScene(scene.id, { durationSec: Number(e.target.value) })
              }
              className="w-full accent-blue-500"
            />

            <div className="flex flex-wrap gap-2 pt-1">
              {scene.voiceDurationSec && (
                <button
                  type="button"
                  onClick={() => onSyncSceneToVoice(scene.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bento-subcard px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#E2E4E9]"
                >
                  ปรับให้พอดีเสียงพูด ({scene.voiceDurationSec.toFixed(1)}s)
                </button>
              )}
              <button
                type="button"
                disabled={!canSplit}
                onClick={onSplitAtPlayhead}
                title={
                  canSplit
                    ? "แบ่งซีนนี้เป็น 2 ซีนที่จุดที่หยุด"
                    : "หยุดห่างจากต้น/ท้ายซีนอย่างน้อย 0.4 วิเพื่อแบ่งซีน"
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bento-subcard px-3 py-2 text-xs font-medium text-slate-700 disabled:opacity-40 dark:text-[#E2E4E9]"
              >
                <Scissors className="h-3.5 w-3.5" />
                แบ่งซีนที่ {formatTimecode(playheadSec)}
              </button>
            </div>
          </>
        )}

        {/* 6. BGM */}
        {activeCategory === "bgm" && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                เพลงพื้นหลัง (BGM)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => bgmInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition hover:opacity-90"
                  style={{ backgroundColor: accentColor, color: accentInk }}
                >
                  <Upload className="h-3 w-3" />
                  {bgm.url ? "เปลี่ยนเพลง" : "ใส่เพลง MP3"}
                </button>
                {bgm.url && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBgm({ url: undefined, name: undefined })
                    }
                    className="rounded-full p-1 text-rose-500 hover:bg-rose-500/10"
                    title="ลบเพลง"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {bgm.name && (
              <p className="truncate text-[11px] text-violet-500 dark:text-violet-300">
                เพลงปัจจุบัน: {bgm.name}
              </p>
            )}

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>ความดังเพลง</span>
                <span>{Math.round(bgm.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgm.volume}
                onChange={(e) =>
                  onUpdateBgm({ volume: Number(e.target.value) })
                }
                className="w-full accent-violet-500"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700 dark:text-[#E2E4E9]">
              <span>ลดเสียงเพลงอัตโนมัติตอนมีเสียงพูด</span>
              <input
                type="checkbox"
                checked={bgm.autoDucking}
                onChange={(e) =>
                  onUpdateBgm({ autoDucking: e.target.checked })
                }
                className="accent-violet-500"
              />
            </label>

            {bgm.autoDucking && (
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { level: 0.15, label: "เบามาก (15%)" },
                  { level: 0.25, label: "พอดี (25%)" },
                  { level: 0.4, label: "เบาเล็กน้อย (40%)" },
                ].map((opt) => (
                  <button
                    key={opt.level}
                    type="button"
                    onClick={() => onUpdateBgm({ duckingLevel: opt.level })}
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      Math.abs(bgm.duckingLevel - opt.level) < 0.04
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* 7. BRAND & LOGO */}
        {activeCategory === "brand" && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                โลโก้ & ลายน้ำแบรนด์
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition hover:opacity-90"
                  style={{ backgroundColor: accentColor, color: accentInk }}
                >
                  <ImagePlus className="h-3 w-3" />
                  {overlay.logoDataUrl ? "เปลี่ยนโลโก้" : "ใส่โลโก้"}
                </button>
                {overlay.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateOverlay({ logoDataUrl: undefined })}
                    className="rounded-full p-1 text-rose-500 hover:bg-rose-500/10"
                    title="ลบโลโก้"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-500">ตำแหน่งโลโก้</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { value: "top-left", label: "บนซ้าย" },
                    { value: "top-right", label: "บนขวา" },
                    { value: "bottom-right", label: "ล่างขวา" },
                    { value: "none", label: "ซ่อน" },
                  ] as Array<{ value: LogoPosition; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateOverlay({ logoPosition: opt.value })}
                    className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                      overlay.logoPosition === opt.value
                        ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                        : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>ขนาดโลโก้</span>
                <span>{Math.round(overlay.logoScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={overlay.logoScale}
                onChange={(e) =>
                  onUpdateOverlay({ logoScale: Number(e.target.value) })
                }
                className="w-full accent-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ข้อความลายน้ำมุมจอ</label>
              <input
                type="text"
                value={overlay.brandText}
                onChange={(e) =>
                  onUpdateOverlay({ brandText: e.target.value })
                }
                placeholder="เช่น BUNJONGKID"
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </>
        )}
      </div>

      {/* Collapsible Free-Text Command Helper (Optional) */}
      <div className="rounded-xl border border-slate-200/70 px-3 py-2 dark:border-white/10">
        <button
          type="button"
          onClick={() => setShowPromptBox((v) => !v)}
          className="flex w-full items-center justify-between text-[11px] text-slate-500 hover:text-slate-900 dark:text-[#9CA3AF] dark:hover:text-white"
        >
          <span>หรือพิมพ์คำสั่งปรับแก้หลายซีนพร้อมกัน</span>
          {showPromptBox ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showPromptBox && (
          <form onSubmit={handlePromptSubmit} className="mt-2.5 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "scene", label: "เฉพาะซีนนี้" },
                  { id: "all_scenes", label: "ทั้งโปรเจกต์" },
                ] as Array<{ id: AiEditScope; label: string }>
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setScope(o.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition ${
                    scope === o.id
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-subcard text-slate-600 dark:text-[#D1D5DB]"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder='พิมพ์คำสั่ง เช่น "ปรับโทนหรู" หรือ "ซับตัวใหญ่ขึ้นทุกซีน"'
              className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={autoRegenTts}
                  onChange={(e) => setAutoRegenTts(e.target.checked)}
                  className="accent-emerald-500"
                />
                สร้างเสียงใหม่ถ้าบทเปลี่ยน
              </label>
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2 py-0.5 text-[10px]"
              >
                <KeyRound className="h-3 w-3" />
                API Key
              </button>
            </div>

            {showKey && (
              <input
                type="password"
                value={clientApiKey}
                onChange={(e) => setClientApiKey(e.target.value)}
                placeholder="Gemini API Key (ไม่บังคับ)"
                className="w-full rounded-xl bento-input px-2.5 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            )}

            {error && (
              <div className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-500">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!instruction.trim() || submitting}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-medium shadow-sm transition hover:opacity-90 disabled:opacity-45"
              style={{ backgroundColor: accentColor, color: accentInk }}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {submitting ? "กำลังปรับแก้..." : "นำคำสั่งไปใช้"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
