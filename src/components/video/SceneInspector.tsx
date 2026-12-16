"use client";

import { useRef, useState } from "react";
import {
  AudioWaveform,
  Captions,
  Check,
  Copy,
  Film,
  ImagePlus,
  Loader2,
  Mic,
  Music,
  Palette,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AiEditTabPanel } from "@/components/video/AiEditTabPanel";
import {
  PAXA_EMOTION_TAGS,
  PAXA_VOICE_OPTIONS,
  VIDEO_VOICE_OPTIONS,
  getAccentTextColor,
  type AiEditScope,
  type LogoPosition,
  type MediaFitMode,
  type MotionStyle,
  type SceneSectionType,
  type SilenceAnalysisResult,
  type SubtitlePosition,
  type SubtitleSize,
  type SubtitleStyle,
  type TtsProvider,
  type VideoAiEditResponse,
  type VideoAspectRatio,
  type VideoBgmConfig,
  type VideoOverlayConfig,
  type VideoScene,
} from "@/types/video";

export type InspectorTab = "scene" | "voice" | "brand" | "edit";

interface SceneInspectorProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  scene: VideoScene | null;
  scenes: VideoScene[];
  playheadSec: number;
  sceneIndex: number;
  sceneElapsedSec: number;
  aspectRatio: VideoAspectRatio;
  autoOpenOnPause: boolean;
  onChangeAutoOpenOnPause: (next: boolean) => void;
  onApplyAiEdit: (
    result: VideoAiEditResponse,
    opts: { autoRegenTts: boolean; scope: AiEditScope }
  ) => void;
  overlay: VideoOverlayConfig;
  bgm: VideoBgmConfig;
  accentColor: string;
  ttsProvider: TtsProvider;
  onChangeTtsProvider: (provider: TtsProvider) => void;
  paxaApiKey: string;
  onChangePaxaApiKey: (key: string) => void;
  hasPaxaServerKey: boolean;
  customPronunciationRules: string;
  onChangeCustomPronunciationRules: (rules: string) => void;
  generatingTtsSceneId: string | null;
  analyzingSilence: boolean;
  silenceAnalysis: SilenceAnalysisResult | null;
  silenceThresholdDb: number;
  onChangeSilenceThresholdDb: (db: number) => void;
  onUpdateScene: (id: string, patch: Partial<VideoScene>) => void;
  onUploadSceneMedia: (sceneId: string, file: File) => void;
  onUploadSceneVoiceover: (sceneId: string, file: File) => void;
  onGenerateSceneTts: (sceneId: string) => void;
  onSyncSceneToVoice: (sceneId: string) => void;
  onSplitAtPlayhead: () => void;
  onAnalyzeSilence: (sceneId: string) => void;
  onApplySilenceRemoval: (sceneId: string) => void;
  onUpdateOverlay: (patch: Partial<VideoOverlayConfig>) => void;
  onUploadLogo: (file: File) => void;
  onUpdateBgm: (patch: Partial<VideoBgmConfig>) => void;
  onUploadBgm: (file: File) => void;
}

const MOTION_OPTIONS: Array<{ value: MotionStyle; label: string }> = [
  { value: "ken-burns-in", label: "Ken Burns Zoom In" },
  { value: "ken-burns-out", label: "Ken Burns Zoom Out" },
  { value: "pan-left", label: "Pan ซ้าย (Pan Left)" },
  { value: "pan-right", label: "Pan ขวา (Pan Right)" },
  { value: "static", label: "ภาพนิ่ง (Static)" },
  { value: "text-card", label: "Motion Text Card" },
];

export function SceneInspector({
  activeTab,
  onChangeTab,
  scene,
  scenes,
  playheadSec,
  sceneIndex,
  sceneElapsedSec,
  aspectRatio,
  autoOpenOnPause,
  onChangeAutoOpenOnPause,
  onApplyAiEdit,
  overlay,
  bgm,
  accentColor,
  ttsProvider,
  onChangeTtsProvider,
  paxaApiKey,
  onChangePaxaApiKey,
  hasPaxaServerKey,
  customPronunciationRules,
  onChangeCustomPronunciationRules,
  generatingTtsSceneId,
  analyzingSilence,
  silenceAnalysis,
  silenceThresholdDb,
  onChangeSilenceThresholdDb,
  onUpdateScene,
  onUploadSceneMedia,
  onUploadSceneVoiceover,
  onGenerateSceneTts,
  onSyncSceneToVoice,
  onSplitAtPlayhead,
  onAnalyzeSilence,
  onApplySilenceRemoval,
  onUpdateOverlay,
  onUploadLogo,
  onUpdateBgm,
  onUploadBgm,
}: SceneInspectorProps) {
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bgmInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPronunciation, setShowPronunciation] = useState(false);
  const accentInk = getAccentTextColor(accentColor);

  async function handleCopyPrompt(prompt: string) {
    if (!prompt.trim()) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="flex h-full flex-col rounded-[24px] bento-card p-4">
      {/* Inspector Sub-Tabs */}
      <div className="grid shrink-0 grid-cols-4 gap-1 rounded-2xl bg-slate-900/5 p-1 dark:bg-white/[0.04]">
        {(
          [
            { id: "scene", label: "ซีน", icon: Film },
            { id: "voice", label: "พากย์", icon: Mic },
            { id: "brand", label: "แบรนด์", icon: Music },
            { id: "edit", label: "ปรับแก้", icon: SlidersHorizontal },
          ] as Array<{ id: InspectorTab; label: string; icon: typeof Film }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                active
                  ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 flex-1 overflow-y-auto pr-0.5">

      {/* TAB 1: SCENE & MEDIA */}
      {activeTab === "scene" && scene && (
        <div className="space-y-3">
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-7 space-y-1">
              <label className="text-[10px] text-slate-500">ชื่อซีน</label>
              <input
                type="text"
                value={scene.label}
                onChange={(e) =>
                  onUpdateScene(scene.id, { label: e.target.value })
                }
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="col-span-3 space-y-1">
              <label className="text-[10px] text-slate-500">ช่วง</label>
              <select
                value={scene.sectionType}
                onChange={(e) =>
                  onUpdateScene(scene.id, {
                    sectionType: e.target.value as SceneSectionType,
                  })
                }
                className="w-full rounded-xl bento-input px-2 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                <option value="hook">Hook</option>
                <option value="body">Body</option>
                <option value="cta">CTA</option>
              </select>
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-[10px] text-slate-500">เวลา(วิ)</label>
              <input
                type="number"
                min={1}
                max={120}
                step={0.5}
                value={scene.durationSec}
                onChange={(e) =>
                  onUpdateScene(scene.id, {
                    durationSec: Math.max(
                      0.8,
                      Math.min(120, Number(e.target.value) || 3)
                    ),
                  })
                }
                className="w-full rounded-xl bento-input px-2 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          {/* Media Upload / Type Switcher */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                ฟุตเทจ / ภาพประกอบ (Track 1)
              </span>
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadSceneMedia(scene.id, file);
                  if (mediaInputRef.current) mediaInputRef.current.value = "";
                }}
                className="hidden"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition hover:opacity-90"
                  style={{ backgroundColor: accentColor, color: accentInk }}
                >
                  <ImagePlus className="h-3 w-3" />
                  อัปโหลดภาพ / คลิป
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
                    className="rounded-full bento-subcard px-2 py-1 text-[10px] text-rose-500"
                    title="สลับกลับเป็น Motion Card"
                  >
                    ใช้ Card
                  </button>
                )}
              </div>
            </div>

            {scene.mediaName && (
              <p className="truncate text-[11px] text-emerald-600 dark:text-emerald-300">
                ไฟล์ปัจจุบัน: {scene.mediaName} (
                {scene.mediaType === "video" ? "วิดีโอ" : "รูปภาพ"})
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">
                  เอฟเฟกต์เคลื่อนไหว (Motion)
                </label>
                <select
                  value={scene.motionStyle}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      motionStyle: e.target.value as MotionStyle,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  {MOTION_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">
                  การจัดวางในเฟรม (Fit)
                </label>
                <select
                  value={scene.mediaFit}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      mediaFit: e.target.value as MediaFitMode,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="cover">เต็มเฟรม (Cover)</option>
                  <option value="contain-blur">พอดีเฟรม + หลังเบลอ</option>
                </select>
              </div>
            </div>

            {/* Video-specific trim & AI Silence Removal */}
            {scene.mediaType === "video" && scene.mediaUrl && (
              <div className="space-y-2.5 border-t border-slate-200/60 pt-2.5 dark:border-white/10">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-500">
                      จุดเริ่มในคลิป (Trim In: s)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, (scene.sourceDurationSec ?? 60) - 0.5)}
                      step={0.1}
                      value={scene.sourceStartSec}
                      onChange={(e) =>
                        onUpdateScene(scene.id, {
                          sourceStartSec: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-xl bento-input px-2.5 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>เสียงคลิปต้นฉบับ</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateScene(scene.id, {
                            sourceMuted: !scene.sourceMuted,
                          })
                        }
                        className="text-slate-600 dark:text-[#D1D5DB]"
                      >
                        {scene.sourceMuted ? (
                          <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      disabled={scene.sourceMuted}
                      value={scene.sourceVolume}
                      onChange={(e) =>
                        onUpdateScene(scene.id, {
                          sourceVolume: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>

                {/* AI Silence Removal Box */}
                <div className="rounded-xl bg-blue-500/10 p-2.5 space-y-2 border border-blue-500/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      <AudioWaveform className="h-3.5 w-3.5" />
                      ตัดช่วงเงียบอัตโนมัติ
                    </span>
                    <select
                      value={silenceThresholdDb}
                      onChange={(e) =>
                        onChangeSilenceThresholdDb(Number(e.target.value))
                      }
                      className="rounded-lg bento-input px-2 py-0.5 text-[10px] text-slate-800 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                    >
                      <option value={-28}>เข้มงวด (-28 dB)</option>
                      <option value={-34}>มาตรฐาน (-34 dB)</option>
                      <option value={-42}>ละเอียด (-42 dB)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={analyzingSilence}
                      onClick={() => onAnalyzeSilence(scene.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {analyzingSilence ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Scissors className="h-3 w-3" />
                      )}
                      {analyzingSilence
                        ? "กำลังสแกนเสียง..."
                        : "วิเคราะห์ช่วงเงียบ"}
                    </button>

                    {silenceAnalysis && silenceAnalysis.speechSegments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onApplySilenceRemoval(scene.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3 w-3" />
                        ตัดช่วงเงียบลง Timeline ({silenceAnalysis.speechSegments.length} ช่วง)
                      </button>
                    )}
                  </div>

                  {silenceAnalysis && (
                    <div className="space-y-1.5">
                      <div className="flex h-8 items-end gap-[1px] rounded-lg bg-black/20 p-1">
                        {silenceAnalysis.waveformPeaks.map((pk, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-t-sm bg-blue-400/80"
                            style={{ height: `${Math.max(10, pk * 100)}%` }}
                          />
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-600 dark:text-blue-200/80">
                        ต้นฉบับ {silenceAnalysis.totalDurationSec}s → คงเสียงพูด{" "}
                        {silenceAnalysis.keptDurationSec}s (ตัดช่วงเงียบ{" "}
                        {silenceAnalysis.removedSilenceSec}s)
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Motion Card Text & Colors */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                <Palette className="h-3.5 w-3.5" style={{ color: accentColor }} />
                หัวข้อ & สี Motion Card
              </span>
              {scene.mediaUrl && (
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-[#A1A6B0] cursor-pointer">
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
                  แสดงหัวข้อบนภาพ
                </label>
              )}
            </div>

            <input
              type="text"
              value={scene.headline}
              onChange={(e) =>
                onUpdateScene(scene.id, { headline: e.target.value })
              }
              placeholder="หัวข้อหลักบนซีน..."
              className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />

            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <label className="flex items-center gap-2">
                <span>สีพื้นหลัง</span>
                <input
                  type="color"
                  value={scene.bgColor}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { bgColor: e.target.value })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>สี Accent</span>
                <input
                  type="color"
                  value={scene.accentColor}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { accentColor: e.target.value })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>

          {/* Copy Prompt for External Video Generators */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                Prompt ภาพ / วิดีโอ
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPrompt(scene.visualPrompt)}
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#F5F6F8]"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Prompt
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={2}
              value={scene.visualPrompt}
              onChange={(e) =>
                onUpdateScene(scene.id, { visualPrompt: e.target.value })
              }
              placeholder="English prompt สำหรับนำไปสร้างคลิป/ภาพจาก AI..."
              className="w-full rounded-xl bento-input px-3 py-1.5 text-[11px] text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>
        </div>
      )}

      {/* TAB 2: VOICEOVER & SUBTITLES */}
      {activeTab === "voice" && scene && (
        <div className="space-y-3">
          {/* Voiceover Engine (Paxa Labs / Edge TTS) */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-[#E2E4E9]">
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                พากย์เสียงซีนนี้
              </span>
              <input
                ref={voiceFileInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadSceneVoiceover(scene.id, file);
                  if (voiceFileInputRef.current) {
                    voiceFileInputRef.current.value = "";
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => voiceFileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[10px] text-slate-600 dark:text-[#D1D5DB]"
              >
                <Upload className="h-3 w-3" />
                อัปโหลดเสียงเอง
              </button>
            </div>

            {/* Provider Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/5 p-1 dark:bg-white/[0.04]">
              {(
                [
                  { id: "paxa", label: "Paxa Labs (ไทยธรรมชาติ)" },
                  { id: "edge", label: "Edge TTS (ฟรี)" },
                ] as Array<{ id: TtsProvider; label: string }>
              ).map((p) => {
                const active = ttsProvider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeTtsProvider(p.id)}
                    className={`rounded-lg py-1 text-[10px] font-medium transition ${
                      active
                        ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                        : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Paxa Labs API Key & Emotion Tags */}
            {ttsProvider === "paxa" && (
              <div className="space-y-2 rounded-xl bg-slate-900/[0.03] p-2.5 dark:bg-white/[0.03]">
                {hasPaxaServerKey ? (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-300">
                    เชื่อมต่อ PAXA_API_KEY บนเซิร์ฟเวอร์พร้อมใช้งาน (paxa-tts-flash-v2)
                  </p>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-500 dark:text-[#9CA3AF]">
                        Paxa API Key (ฟรี 100 เครดิต)
                      </span>
                      <a
                        href="https://paxalabs.com/th/app"
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-500 hover:underline"
                      >
                        รับ Key ที่ paxalabs.com
                      </a>
                    </div>
                    <input
                      type="password"
                      value={paxaApiKey}
                      onChange={(e) => onChangePaxaApiKey(e.target.value)}
                      placeholder="วาง Paxa API Key ที่นี่..."
                      className="w-full rounded-lg bento-input px-2.5 py-1 text-[11px] text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-slate-400">ใส่อารมณ์:</span>
                  {PAXA_EMOTION_TAGS.map((em) => (
                    <button
                      key={em.tag}
                      type="button"
                      onClick={() => {
                        const clean = scene.voiceoverText.trim();
                        const nextText = clean.startsWith("[")
                          ? clean.replace(/^\[[^\]]+\]\s*/, `${em.tag} `)
                          : `${em.tag} ${clean}`;
                        onUpdateScene(scene.id, { voiceoverText: nextText });
                      }}
                      className="rounded-full bento-subcard px-2 py-0.5 text-[10px] text-slate-600 hover:text-slate-900 dark:text-[#C4C8D0] dark:hover:text-white"
                      title={`แทรกแท็ก ${em.tag}`}
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              rows={3}
              value={scene.voiceoverText}
              onChange={(e) =>
                onUpdateScene(scene.id, { voiceoverText: e.target.value })
              }
              placeholder={
                ttsProvider === "paxa"
                  ? "พิมพ์บทพากย์ เช่น [warm] รู้หรือไม่ ทำแบรนด์ให้ดูพรีเมียมง่ายกว่าที่คิด..."
                  : "พิมพ์บทพากย์สำหรับซีนนี้..."
              }
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />

            <div className="space-y-1">
              <label className="text-[10px] text-slate-500">
                เลือกเสียงพากย์ ({ttsProvider === "paxa" ? "Paxa Labs" : "Edge TTS"})
              </label>
              {ttsProvider === "paxa" ? (
                <div className="space-y-1.5">
                  <select
                    value={
                      PAXA_VOICE_OPTIONS.some((v) => v.id === scene.voiceId)
                        ? scene.voiceId
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        onUpdateScene(scene.id, { voiceId: e.target.value });
                      }
                    }}
                    className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    {PAXA_VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.description}
                      </option>
                    ))}
                    <option value="__custom__">ระบุรหัสเสียงเอง (voice_...)</option>
                  </select>
                  {!PAXA_VOICE_OPTIONS.some((v) => v.id === scene.voiceId) && (
                    <input
                      type="text"
                      value={scene.voiceId}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { voiceId: e.target.value })
                      }
                      placeholder="เช่น voice_xxx หรือชื่อเสียง Paxa"
                      className="w-full rounded-xl bento-input px-2.5 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  )}
                </div>
              ) : (
                <select
                  value={scene.voiceId}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { voiceId: e.target.value })
                  }
                  className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  {VIDEO_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.description}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              className={`grid gap-2 ${
                ttsProvider === "paxa" ? "grid-cols-2" : "grid-cols-3"
              }`}
            >
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>ความเร็ว</span>
                  <span>
                    {ttsProvider === "paxa"
                      ? `${Math.max(0.5, Math.min(1.5, 1 + scene.voiceRate / 100)).toFixed(2)}x`
                      : scene.voiceRate >= 0
                      ? `+${scene.voiceRate}%`
                      : `${scene.voiceRate}%`}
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
              {ttsProvider === "edge" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>โทน (Pitch)</span>
                    <span>
                      {scene.voicePitch >= 0
                        ? `+${scene.voicePitch}Hz`
                        : `${scene.voicePitch}Hz`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-20}
                    max={20}
                    step={2}
                    value={scene.voicePitch}
                    onChange={(e) =>
                      onUpdateScene(scene.id, {
                        voicePitch: Number(e.target.value),
                      })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
              )}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-500">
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={
                  !scene.voiceoverText.trim() ||
                  generatingTtsSceneId === scene.id
                }
                onClick={() => onGenerateSceneTts(scene.id)}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: accentInk }}
              >
                {generatingTtsSceneId === scene.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {generatingTtsSceneId === scene.id
                  ? "กำลังสร้างเสียง..."
                  : "สร้างเสียงพากย์ & Auto-Sync"}
              </button>

              {scene.voiceAudioUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => onSyncSceneToVoice(scene.id)}
                    className="rounded-full bento-subcard px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                  >
                    Sync เวลา ({scene.voiceDurationSec?.toFixed(1)}s)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, {
                        voiceAudioUrl: undefined,
                        voiceDurationSec: undefined,
                      })
                    }
                    className="rounded-full p-1.5 text-rose-500 hover:bg-rose-500/10"
                    title="ลบเสียงพากย์ซีนนี้"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>

            {scene.voiceAudioUrl && (
              <audio
                controls
                src={scene.voiceAudioUrl}
                className="h-8 w-full"
              />
            )}

            {/* Pronunciation Dictionary (for English brand names / acronyms) */}
            <div className="border-t border-slate-200/60 pt-2 dark:border-white/10">
              <button
                type="button"
                onClick={() => setShowPronunciation((v) => !v)}
                className="flex w-full items-center justify-between text-[10px] text-slate-500 hover:text-slate-900 dark:text-[#9CA3AF] dark:hover:text-white"
              >
                <span>พจนานุกรมคำอ่านชื่อแบรนด์ / คำอังกฤษ (BUNJONGKID → บรรจงคิด)</span>
                <span>{showPronunciation ? "ซ่อน" : "ตั้งค่า"}</span>
              </button>
              {showPronunciation && (
                <div className="mt-2 space-y-1">
                  <p className="text-[10px] text-slate-400">
                    ใส่บรรทัดละ 1 คำ รูปแบบ คำอังกฤษ = คำอ่านไทย (ซับบนจอยังคงแสดงภาษาอังกฤษตามเดิม)
                  </p>
                  <textarea
                    rows={3}
                    value={customPronunciationRules}
                    onChange={(e) =>
                      onChangeCustomPronunciationRules(e.target.value)
                    }
                    placeholder={"BUNJONGKID = บรรจงคิด\nHAKSA = ฮักสะ"}
                    className="w-full rounded-xl bento-input px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Subtitle Controls */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                <Captions className="h-3.5 w-3.5 text-amber-400" />
                ซับไตเติล (Auto-Subtitle)
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-[#A1A6B0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={overlay.showSubtitles}
                  onChange={(e) =>
                    onUpdateOverlay({ showSubtitles: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                เปิดซับไตเติล
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-slate-500">
                  ข้อความซับของซีนนี้
                </label>
                {scene.voiceoverText.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, { subtitle: scene.voiceoverText })
                    }
                    className="text-[10px] font-medium text-blue-500 hover:underline"
                  >
                    คัดลอกจากบทพากย์
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={scene.subtitle}
                onChange={(e) =>
                  onUpdateScene(scene.id, { subtitle: e.target.value })
                }
                placeholder="ซับไตเติลที่จะขึ้นบนวิดีโอ..."
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">ตำแหน่ง</label>
                <select
                  value={overlay.subtitlePosition}
                  onChange={(e) =>
                    onUpdateOverlay({
                      subtitlePosition: e.target.value as SubtitlePosition,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="bottom">ล่าง</option>
                  <option value="center">กลาง</option>
                  <option value="top">บน</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">ขนาด</label>
                <select
                  value={overlay.subtitleSize}
                  onChange={(e) =>
                    onUpdateOverlay({
                      subtitleSize: e.target.value as SubtitleSize,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="sm">เล็ก</option>
                  <option value="md">กลาง</option>
                  <option value="lg">ใหญ่</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">สไตล์</label>
                <select
                  value={overlay.subtitleStyle}
                  onChange={(e) =>
                    onUpdateOverlay({
                      subtitleStyle: e.target.value as SubtitleStyle,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="pill">Pill พื้นดำ</option>
                  <option value="caption-box">แถบสี Accent</option>
                  <option value="outline">ขอบดำโปร่ง</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BRAND LOGO & BGM AUTO-DUCKING */}
      {activeTab === "brand" && (
        <div className="space-y-3">
          {/* Brand Logo & Watermark */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                โลโก้ & ลายน้ำแบรนด์ (Track 2)
              </span>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadLogo(file);
                  if (logoInputRef.current) logoInputRef.current.value = "";
                }}
                className="hidden"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  <ImagePlus className="h-3 w-3" />
                  อัปโหลดโลโก้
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

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500">ตำแหน่งโลโก้</label>
                <select
                  value={overlay.logoPosition}
                  onChange={(e) =>
                    onUpdateOverlay({
                      logoPosition: e.target.value as LogoPosition,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="top-left">มุมบนซ้าย</option>
                  <option value="top-right">มุมบนขวา</option>
                  <option value="bottom-right">มุมล่างขวา</option>
                  <option value="none">ซ่อนโลโก้</option>
                </select>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-500">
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
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-slate-500">
                ข้อความลายน้ำมุมจอ (Watermark)
              </label>
              <input
                type="text"
                value={overlay.brandText}
                onChange={(e) =>
                  onUpdateOverlay({ brandText: e.target.value })
                }
                placeholder="เช่น BUNJONGKID STUDIO"
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          {/* BGM & Auto-Ducking */}
          <div className="rounded-2xl border border-slate-200/70 p-3 space-y-2.5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#E2E4E9]">
                <Music className="h-3.5 w-3.5 text-violet-400" />
                เพลงพื้นหลัง BGM & Auto-Ducking (Track 4)
              </span>
              <input
                ref={bgmInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadBgm(file);
                  if (bgmInputRef.current) bgmInputRef.current.value = "";
                }}
                className="hidden"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => bgmInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition hover:opacity-90"
                  style={{ backgroundColor: accentColor, color: accentInk }}
                >
                  <Upload className="h-3 w-3" />
                  อัปโหลดเพลง
                </button>
                {bgm.url && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBgm({ url: undefined, name: undefined })
                    }
                    className="rounded-full p-1 text-rose-500 hover:bg-rose-500/10"
                    title="ลบ BGM"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {bgm.name ? (
              <p className="truncate text-[11px] text-violet-600 dark:text-violet-300">
                เพลงที่ใช้อยู่: {bgm.name}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">
                รองรับไฟล์ MP3, WAV, M4A · ระบบจะวนลูปให้พอดีความยาววิดีโออัตโนมัติ
              </p>
            )}

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>ระดับเสียงเพลงพื้นหลัง (BGM Volume)</span>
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

            <div className="rounded-xl bg-violet-500/10 p-2.5 space-y-2 border border-violet-500/20">
              <label className="flex items-center justify-between text-[11px] font-medium text-violet-800 dark:text-violet-200 cursor-pointer">
                <span>Auto-Ducking (หรี่เพลงอัตโนมัติตอนมีเสียงพากย์)</span>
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
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-violet-700/80 dark:text-violet-200/75">
                    <span>หรี่เพลงลงเหลือตอนพากย์</span>
                    <span>{Math.round(bgm.duckingLevel * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.6}
                    step={0.05}
                    value={bgm.duckingLevel}
                    onChange={(e) =>
                      onUpdateBgm({ duckingLevel: Number(e.target.value) })
                    }
                    className="w-full accent-violet-500"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: INLINE GUIDED EDIT */}
      {activeTab === "edit" && (
        <AiEditTabPanel
          playheadSec={playheadSec}
          sceneIndex={sceneIndex}
          sceneElapsedSec={sceneElapsedSec}
          scenes={scenes}
          overlay={overlay}
          bgm={bgm}
          aspectRatio={aspectRatio}
          accentColor={accentColor}
          autoOpenOnPause={autoOpenOnPause}
          ttsProvider={ttsProvider}
          generatingTtsSceneId={generatingTtsSceneId}
          onChangeAutoOpen={onChangeAutoOpenOnPause}
          onUpdateScene={onUpdateScene}
          onUploadSceneMedia={onUploadSceneMedia}
          onGenerateSceneTts={onGenerateSceneTts}
          onSyncSceneToVoice={onSyncSceneToVoice}
          onSplitAtPlayhead={onSplitAtPlayhead}
          onUpdateOverlay={onUpdateOverlay}
          onUploadLogo={onUploadLogo}
          onUpdateBgm={onUpdateBgm}
          onUploadBgm={onUploadBgm}
          onApplyResult={onApplyAiEdit}
        />
      )}
      </div>
    </div>
  );
}
