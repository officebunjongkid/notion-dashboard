"use client";

import { useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Mic,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  getAccentTextColor,
  type MotionStyle,
  type SceneSectionType,
  type VideoScene,
} from "@/types/video";

interface StoryboardBoardProps {
  scenes: VideoScene[];
  selectedSceneId: string | null;
  totalDurationSec: number;
  accentColor: string;
  generatingTtsSceneId: string | null;
  onSelectAndSeek: (sceneId: string, startSec: number) => void;
  onUpdateScene: (id: string, patch: Partial<VideoScene>) => void;
  onAddScene: () => void;
  onMoveScene: (id: string, dir: -1 | 1) => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onUploadSceneMedia: (sceneId: string, file: File) => void;
  onGenerateSceneTts: (sceneId: string) => void;
  onClose: () => void;
}

const SECTION_CYCLE: Record<SceneSectionType, SceneSectionType> = {
  hook: "body",
  body: "cta",
  cta: "hook",
};

const MOTION_SHORT_OPTIONS: Array<{ value: MotionStyle; label: string }> = [
  { value: "ken-burns-in", label: "Zoom In" },
  { value: "ken-burns-out", label: "Zoom Out" },
  { value: "pan-left", label: "Pan ซ้าย" },
  { value: "pan-right", label: "Pan ขวา" },
  { value: "static", label: "ภาพนิ่ง" },
  { value: "text-card", label: "Text Card" },
];

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function StoryboardBoard({
  scenes,
  selectedSceneId,
  totalDurationSec,
  accentColor,
  generatingTtsSceneId,
  onSelectAndSeek,
  onUpdateScene,
  onAddScene,
  onMoveScene,
  onDuplicateScene,
  onDeleteScene,
  onUploadSceneMedia,
  onGenerateSceneTts,
  onClose,
}: StoryboardBoardProps) {
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<string | null>(null);
  const accentInk = getAccentTextColor(accentColor);

  let cursor = 0;
  const rows = scenes.map((scene, idx) => {
    const startSec = cursor;
    cursor += scene.durationSec;
    return { scene, idx, startSec };
  });

  return (
    <div className="rounded-[24px] bento-card p-4 space-y-3">
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const targetId = uploadTargetIdRef.current;
          if (file && targetId) {
            onUploadSceneMedia(targetId, file);
          }
          if (mediaInputRef.current) mediaInputRef.current.value = "";
        }}
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <LayoutGrid className="h-4 w-4" style={{ color: accentColor }} />
          <span className="font-medium text-slate-900 dark:text-[#F5F6F8]">
            Storyboard ({scenes.length} ช็อต · รวม {totalDurationSec.toFixed(1)}s)
          </span>
          <span className="text-[11px] text-slate-400">
            พิมพ์แก้หัวข้อ บทพากย์ ซับ และเวลาได้ตรงการ์ดทันที
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor, color: accentInk }}
          >
            <Plus className="h-3 w-3" />
            เพิ่มช็อต
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            aria-label="ปิด Storyboard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline-Editable Cards Grid */}
      <div className="grid max-h-[480px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ scene: s, idx, startSec }) => {
          const isSelected = s.id === selectedSceneId;
          const isGenerating = generatingTtsSceneId === s.id;
          const badgeClass =
            s.sectionType === "hook"
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
              : s.sectionType === "cta"
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
              : "bg-blue-500/15 text-blue-600 dark:text-blue-300";

          return (
            <div
              key={s.id}
              onClick={() => onSelectAndSeek(s.id, startSec)}
              className={`flex flex-col gap-2 rounded-2xl border p-3 transition ${
                isSelected
                  ? "border-blue-500 bg-blue-500/[0.08]"
                  : "border-slate-200/70 bg-white/40 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-white/20"
              }`}
            >
              {/* Row 1: Shot # + Section + Duration + Quick Actions */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateScene(s.id, {
                        sectionType: SECTION_CYCLE[s.sectionType],
                      });
                    }}
                    title="คลิกเพื่อสลับ Hook / Body / CTA"
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase transition hover:opacity-80 ${badgeClass}`}
                  >
                    #{idx + 1} · {s.sectionType}
                  </button>
                  <span className="font-mono text-[10px] text-slate-400">
                    {formatTimecode(startSec)}
                  </span>
                </div>

                <div
                  className="flex items-center gap-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step={0.5}
                    value={s.durationSec}
                    onFocus={() => onSelectAndSeek(s.id, startSec)}
                    onChange={(e) =>
                      onUpdateScene(s.id, {
                        durationSec: Math.max(
                          0.8,
                          Math.min(60, Number(e.target.value) || 2)
                        ),
                      })
                    }
                    aria-label="ความยาวช็อต (วินาที)"
                    className="w-11 rounded-md border border-transparent bg-slate-900/5 px-1.5 py-0.5 text-right font-mono text-[10px] text-slate-700 focus:border-blue-500 focus:outline-none dark:bg-white/[0.06] dark:text-[#E2E4E9]"
                  />
                  <span className="mr-1 font-mono text-[10px] text-slate-400">
                    s
                  </span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveScene(s.id, -1)}
                    title="ย้ายไปซ้าย"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-30 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === scenes.length - 1}
                    onClick={() => onMoveScene(s.id, 1)}
                    title="ย้ายไปขวา"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-30 dark:hover:text-white"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateScene(s.id)}
                    title="ทำสำเนาช็อต"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={scenes.length <= 1}
                    onClick={() => onDeleteScene(s.id)}
                    title="ลบช็อต"
                    className="rounded p-0.5 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Color Accent Bar */}
              <div
                className="h-1 w-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${s.bgColor}, ${s.accentColor})`,
                }}
              />

              {/* Inline Editable Headline */}
              <input
                type="text"
                value={s.headline}
                onFocus={() => onSelectAndSeek(s.id, startSec)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateScene(s.id, { headline: e.target.value })
                }
                placeholder="หัวข้อบนจอ..."
                className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 placeholder:text-slate-400 hover:bg-slate-900/[0.04] focus:border-blue-500/60 focus:bg-white/60 focus:outline-none dark:text-[#F5F6F8] dark:hover:bg-white/[0.04] dark:focus:bg-white/[0.06]"
              />

              {/* Inline Editable Voiceover Script */}
              <textarea
                rows={2}
                value={s.voiceoverText}
                onFocus={() => onSelectAndSeek(s.id, startSec)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateScene(s.id, { voiceoverText: e.target.value })
                }
                placeholder="พิมพ์บทพากย์ของช็อตนี้..."
                className="w-full resize-none rounded-lg border border-slate-200/60 bg-slate-900/[0.03] px-2 py-1.5 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500/60 focus:outline-none dark:border-white/10 dark:bg-white/[0.03] dark:text-[#D1D5DB]"
              />

              {/* Inline Editable Subtitle */}
              <input
                type="text"
                value={s.subtitle}
                onFocus={() => onSelectAndSeek(s.id, startSec)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateScene(s.id, { subtitle: e.target.value })
                }
                placeholder="ซับไตเติลบนจอ..."
                className="w-full rounded-lg border border-transparent bg-slate-900/[0.02] px-2 py-1 text-[10px] text-slate-500 placeholder:text-slate-400 hover:bg-slate-900/[0.05] focus:border-blue-500/60 focus:text-slate-900 focus:outline-none dark:bg-white/[0.02] dark:text-[#9CA3AF] dark:hover:bg-white/[0.05] dark:focus:text-white"
              />

              {/* Bottom Controls: Motion + Upload Media + Per-shot TTS */}
              <div
                className="mt-auto flex items-center justify-between gap-1.5 border-t border-slate-200/60 pt-2 dark:border-white/10"
                onClick={(e) => e.stopPropagation()}
              >
                <select
                  value={s.motionStyle}
                  onFocus={() => onSelectAndSeek(s.id, startSec)}
                  onChange={(e) =>
                    onUpdateScene(s.id, {
                      motionStyle: e.target.value as MotionStyle,
                    })
                  }
                  className="min-w-0 flex-1 rounded-lg bg-slate-900/5 px-1.5 py-1 text-[10px] text-slate-600 focus:outline-none dark:bg-white/[0.05] dark:text-[#C4C8D0] dark:[&>option]:bg-[#16181C]"
                >
                  {MOTION_SHORT_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    uploadTargetIdRef.current = s.id;
                    mediaInputRef.current?.click();
                  }}
                  title={
                    s.mediaName
                      ? `ไฟล์: ${s.mediaName} (คลิกเพื่อเปลี่ยน)`
                      : "อัปโหลดภาพหรือคลิปให้ช็อตนี้"
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] transition ${
                    s.mediaUrl
                      ? "bg-blue-500/15 text-blue-600 dark:text-blue-300"
                      : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  }`}
                >
                  <ImagePlus className="h-3 w-3" />
                  <span>{s.mediaUrl ? "มีภาพ" : "ภาพ"}</span>
                </button>

                <button
                  type="button"
                  disabled={!s.voiceoverText.trim() || isGenerating}
                  onClick={() => onGenerateSceneTts(s.id)}
                  title="สร้างเสียงพากย์เฉพาะช็อตนี้"
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] transition disabled:opacity-40 ${
                    s.voiceAudioUrl
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  }`}
                >
                  {isGenerating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Mic className="h-3 w-3" />
                  )}
                  <span>{s.voiceAudioUrl ? "มีเสียง" : "พากย์"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
