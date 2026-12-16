"use client";

import { useMemo, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  Copy,
  Film,
  Image as ImageIcon,
  Mic,
  Music,
  Plus,
  Scissors,
  Trash2,
  Type,
} from "lucide-react";
import {
  getAccentTextColor,
  type VideoBgmConfig,
  type VideoOverlayConfig,
  type VideoScene,
} from "@/types/video";

interface TimelineEditorProps {
  scenes: VideoScene[];
  selectedSceneId: string | null;
  playheadSec: number;
  totalDurationSec: number;
  overlay: VideoOverlayConfig;
  bgm: VideoBgmConfig;
  accentColor: string;
  onSelectScene: (id: string) => void;
  onSeek: (timeSec: number) => void;
  onAddScene: () => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onMoveScene: (id: string, dir: -1 | 1) => void;
  onSplitAtPlayhead: () => void;
  onTrimSceneDuration: (id: string, nextDurationSec: number) => void;
  onSyncSceneToVoice: (id: string) => void;
  onOpenOverlayTab: () => void;
  onOpenVoiceTab: () => void;
  onOpenBgmTab: () => void;
}

function formatTimeShort(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function TimelineEditor({
  scenes,
  selectedSceneId,
  playheadSec,
  totalDurationSec,
  overlay,
  bgm,
  accentColor,
  onSelectScene,
  onSeek,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onSplitAtPlayhead,
  onTrimSceneDuration,
  onSyncSceneToVoice,
  onOpenOverlayTab,
  onOpenVoiceTab,
  onOpenBgmTab,
}: TimelineEditorProps) {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);

  const sceneLayouts = useMemo(() => {
    let cursor = 0;
    return scenes.map((scene, idx) => {
      const start = cursor;
      const end = cursor + scene.durationSec;
      cursor = end;
      return { scene, idx, start, end };
    });
  }, [scenes]);

  const selectedLayout = useMemo(
    () =>
      sceneLayouts.find((l) => l.scene.id === selectedSceneId) ??
      sceneLayouts[0] ??
      null,
    [sceneLayouts, selectedSceneId]
  );

  const canSplitHere = useMemo(() => {
    if (!selectedLayout) return false;
    const offset = playheadSec - selectedLayout.start;
    return offset >= 0.4 && selectedLayout.scene.durationSec - offset >= 0.4;
  }, [playheadSec, selectedLayout]);

  function handlePointerSeek(clientX: number) {
    const el = trackAreaRef.current;
    if (!el || totalDurationSec <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Math.round(ratio * totalDurationSec * 100) / 100);
  }

  const playheadPct =
    totalDurationSec > 0
      ? Math.max(0, Math.min(100, (playheadSec / totalDurationSec) * 100))
      : 0;

  const tickMarks = useMemo(() => {
    if (totalDurationSec <= 0) return [0];
    const step = totalDurationSec <= 15 ? 2 : totalDurationSec <= 40 ? 5 : 10;
    const ticks: number[] = [];
    for (let t = 0; t <= totalDurationSec; t += step) {
      ticks.push(t);
    }
    return ticks;
  }, [totalDurationSec]);

  return (
    <div className="rounded-[24px] bento-card p-4 space-y-3">
      {/* Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
            4-Track Timeline
          </span>
          <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-[#D1D5DB]">
            {formatTimeShort(playheadSec)} / {formatTimeShort(totalDurationSec)}
          </span>
          <span className="text-[11px] text-slate-400">
            ({scenes.length} ซีน)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedLayout && (
            <>
              <button
                type="button"
                onClick={() => onMoveScene(selectedLayout.scene.id, -1)}
                disabled={selectedLayout.idx === 0}
                title="เลื่อนซีนไปทางซ้าย"
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] text-slate-700 disabled:opacity-35 dark:text-[#E2E4E9]"
              >
                <ArrowLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveScene(selectedLayout.scene.id, 1)}
                disabled={selectedLayout.idx === scenes.length - 1}
                title="เลื่อนซีนไปทางขวา"
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] text-slate-700 disabled:opacity-35 dark:text-[#E2E4E9]"
              >
                <ArrowRight className="h-3 w-3" />
              </button>

              <div className="inline-flex items-center rounded-full bento-subcard px-1 py-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onTrimSceneDuration(
                      selectedLayout.scene.id,
                      Math.max(1, selectedLayout.scene.durationSec - 0.5)
                    )
                  }
                  className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  title="ลดเวลาซีน -0.5s"
                >
                  -0.5s
                </button>
                <span className="px-1 font-mono text-[10px] text-slate-400">
                  Trim
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onTrimSceneDuration(
                      selectedLayout.scene.id,
                      Math.min(60, selectedLayout.scene.durationSec + 0.5)
                    )
                  }
                  className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  title="เพิ่มเวลาซีน +0.5s"
                >
                  +0.5s
                </button>
              </div>

              <button
                type="button"
                onClick={onSplitAtPlayhead}
                disabled={!canSplitHere}
                title={
                  canSplitHere
                    ? "ตัดแบ่งซีนตรงตำแหน่ง Playhead"
                    : "เลื่อน Playhead ไปกลางซีนที่เลือกเพื่อ Split"
                }
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] font-medium text-slate-700 disabled:opacity-40 dark:text-[#F5F6F8]"
              >
                <Scissors className="h-3 w-3" />
                Split
              </button>

              <button
                type="button"
                onClick={() => onDuplicateScene(selectedLayout.scene.id)}
                title="ทำสำเนาซีน"
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] text-slate-700 dark:text-[#F5F6F8]"
              >
                <Copy className="h-3 w-3" />
              </button>

              <button
                type="button"
                onClick={() => onDeleteScene(selectedLayout.scene.id)}
                disabled={scenes.length <= 1}
                title="ลบซีนที่เลือก"
                className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] text-rose-500 disabled:opacity-35"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold shadow-sm transition hover:opacity-90"
            style={{
              backgroundColor: accentColor,
              color: getAccentTextColor(accentColor),
            }}
          >
            <Plus className="h-3 w-3" />
            เพิ่มซีน
          </button>
        </div>
      </div>

      {/* 4 Tracks Grid */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {/* Track Labels Column */}
        <div className="w-[126px] shrink-0 space-y-1.5 pt-6">
          <div className="flex h-14 items-center gap-1.5 rounded-xl bento-subcard px-2.5 text-[11px] font-medium text-slate-700 dark:text-[#E2E4E9]">
            <Film className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
            <span className="truncate">Video / Image</span>
          </div>
          <button
            type="button"
            onClick={onOpenOverlayTab}
            className="flex h-10 w-full items-center gap-1.5 rounded-xl bento-subcard px-2.5 text-left text-[11px] font-medium text-slate-700 hover:opacity-90 dark:text-[#E2E4E9]"
          >
            <Captions className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">Sub / Logo</span>
          </button>
          <button
            type="button"
            onClick={onOpenVoiceTab}
            className="flex h-10 w-full items-center gap-1.5 rounded-xl bento-subcard px-2.5 text-left text-[11px] font-medium text-slate-700 hover:opacity-90 dark:text-[#E2E4E9]"
          >
            <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">Voiceover</span>
          </button>
          <button
            type="button"
            onClick={onOpenBgmTab}
            className="flex h-10 w-full items-center gap-1.5 rounded-xl bento-subcard px-2.5 text-left text-[11px] font-medium text-slate-700 hover:opacity-90 dark:text-[#E2E4E9]"
          >
            <Music className="h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span className="truncate">BGM / Duck</span>
          </button>
        </div>

        {/* Interactive Tracks Area */}
        <div className="relative min-w-[540px] flex-1 space-y-1.5">
          {/* Time Ruler */}
          <div
            ref={trackAreaRef}
            onMouseDown={(e) => handlePointerSeek(e.clientX)}
            className="relative h-6 cursor-pointer select-none rounded-lg bg-slate-900/5 dark:bg-white/[0.04]"
            title="คลิกเพื่อเลื่อน Playhead"
          >
            {tickMarks.map((tick) => {
              const leftPct =
                totalDurationSec > 0 ? (tick / totalDurationSec) * 100 : 0;
              return (
                <div
                  key={tick}
                  className="absolute top-0 flex h-full items-center border-l border-slate-300/60 pl-1 font-mono text-[9px] text-slate-500 dark:border-white/15 dark:text-[#8E929B]"
                  style={{ left: `${leftPct}%` }}
                >
                  {tick}s
                </div>
              );
            })}
          </div>

          {/* TRACK 1: Video / Image / Card */}
          <div className="relative flex h-14 overflow-hidden rounded-xl border border-slate-200/70 bg-slate-900/5 dark:border-white/10 dark:bg-white/[0.03]">
            {sceneLayouts.map(({ scene, idx, start }) => {
              const widthPct =
                totalDurationSec > 0
                  ? (scene.durationSec / totalDurationSec) * 100
                  : 100 / scenes.length;
              const isSelected = scene.id === selectedSceneId;
              const badgeClass =
                scene.sectionType === "hook"
                  ? "bg-amber-500/20 text-amber-300"
                  : scene.sectionType === "cta"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-blue-500/20 text-blue-300";

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    onSelectScene(scene.id);
                    onSeek(start + 0.05);
                  }}
                  style={{ width: `${widthPct}%` }}
                  className={`group relative flex h-full flex-col justify-between overflow-hidden border-r border-slate-200/70 px-2 py-1.5 text-left transition last:border-r-0 dark:border-white/10 ${
                    isSelected
                      ? "bg-blue-500/15 ring-2 ring-inset ring-blue-500"
                      : "hover:bg-white/40 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${badgeClass}`}
                    >
                      {scene.mediaType === "video" ? (
                        <Film className="h-2.5 w-2.5" />
                      ) : scene.mediaType === "image" ? (
                        <ImageIcon className="h-2.5 w-2.5" />
                      ) : (
                        <Type className="h-2.5 w-2.5" />
                      )}
                      {idx + 1}·{scene.sectionType}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-[#A1A6B0]">
                      {scene.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-medium text-slate-800 dark:text-[#F5F6F8]">
                    {scene.headline || scene.label}
                  </p>
                </button>
              );
            })}
          </div>

          {/* TRACK 2: Subtitle / Text / Logo */}
          <div className="relative flex h-10 overflow-hidden rounded-xl border border-slate-200/70 bg-slate-900/5 dark:border-white/10 dark:bg-white/[0.03]">
            {sceneLayouts.map(({ scene, start }) => {
              const widthPct =
                totalDurationSec > 0
                  ? (scene.durationSec / totalDurationSec) * 100
                  : 100 / scenes.length;
              const hasSub = overlay.showSubtitles && Boolean(scene.subtitle.trim());
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    onSelectScene(scene.id);
                    onSeek(start + 0.05);
                    onOpenOverlayTab();
                  }}
                  style={{ width: `${widthPct}%` }}
                  className="flex h-full items-center gap-1 overflow-hidden border-r border-slate-200/60 px-2 text-left transition last:border-r-0 hover:bg-amber-500/10 dark:border-white/10"
                >
                  {hasSub ? (
                    <span className="truncate rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                      {scene.subtitle}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">
                      {overlay.logoDataUrl ? "Logo Overlay" : "—"}
                    </span>
                  )}
                </button>
              );
            })}
            {(overlay.logoDataUrl || overlay.brandText.trim()) && (
              <span className="pointer-events-none absolute top-1 right-1.5 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[9px] text-white">
                {overlay.logoDataUrl ? "Logo" : overlay.brandText}
              </span>
            )}
          </div>

          {/* TRACK 3: Voiceover */}
          <div className="relative flex h-10 overflow-hidden rounded-xl border border-slate-200/70 bg-slate-900/5 dark:border-white/10 dark:bg-white/[0.03]">
            {sceneLayouts.map(({ scene, start }) => {
              const widthPct =
                totalDurationSec > 0
                  ? (scene.durationSec / totalDurationSec) * 100
                  : 100 / scenes.length;
              const hasAudio = Boolean(scene.voiceAudioUrl);
              const needsSync =
                hasAudio &&
                scene.voiceDurationSec !== undefined &&
                Math.abs(scene.voiceDurationSec - scene.durationSec) > 0.35;

              return (
                <div
                  key={scene.id}
                  onClick={() => {
                    onSelectScene(scene.id);
                    onSeek(start + 0.05);
                    onOpenVoiceTab();
                  }}
                  style={{ width: `${widthPct}%` }}
                  className="flex h-full cursor-pointer items-center justify-between gap-1 overflow-hidden border-r border-slate-200/60 px-2 transition last:border-r-0 hover:bg-emerald-500/10 dark:border-white/10"
                >
                  {hasAudio ? (
                    <>
                      <span className="inline-flex items-center gap-1 truncate rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                        <Mic className="h-2.5 w-2.5 shrink-0" />
                        {scene.voiceDurationSec?.toFixed(1) ?? "?"}s
                      </span>
                      {needsSync && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSyncSceneToVoice(scene.id);
                          }}
                          className="shrink-0 rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-semibold text-black hover:bg-amber-400"
                          title="ปรับความยาวซีนให้พอดีกับเสียงพากย์"
                        >
                          Sync
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="truncate text-[10px] text-slate-400">
                      {scene.voiceoverText ? "ยังไม่พากย์" : "ไม่มีเสียงพากย์"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* TRACK 4: BGM + Auto-Ducking envelope */}
          <div
            onClick={onOpenBgmTab}
            className="relative flex h-10 cursor-pointer items-center overflow-hidden rounded-xl border border-slate-200/70 bg-slate-900/5 dark:border-white/10 dark:bg-white/[0.03]"
          >
            {bgm.url ? (
              <div className="relative flex h-full w-full items-center bg-violet-500/15 px-3">
                {/* Visual Auto-Ducking overlay */}
                {bgm.autoDucking &&
                  sceneLayouts.map(({ scene, start }) => {
                    if (!scene.voiceAudioUrl || totalDurationSec <= 0) {
                      return null;
                    }
                    const leftPct = (start / totalDurationSec) * 100;
                    const voDur = Math.min(
                      scene.durationSec,
                      scene.voiceDurationSec ?? scene.durationSec
                    );
                    const widthPct = (voDur / totalDurationSec) * 100;
                    return (
                      <div
                        key={`duck-${scene.id}`}
                        className="pointer-events-none absolute bottom-0 top-3 rounded-sm bg-violet-950/35 border-t border-violet-300/40 dark:bg-black/45"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={`Auto-Ducking เหลือ ${Math.round(bgm.duckingLevel * 100)}%`}
                      />
                    );
                  })}
                <div className="relative z-10 flex w-full items-center justify-between text-[11px] text-violet-800 dark:text-violet-200">
                  <span className="inline-flex items-center gap-1.5 truncate font-medium">
                    <Music className="h-3 w-3 shrink-0" />
                    {bgm.name || "BGM Track"} · {Math.round(bgm.volume * 100)}%
                  </span>
                  <span className="shrink-0 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px]">
                    {bgm.autoDucking
                      ? `Auto-Duck (${Math.round(bgm.duckingLevel * 100)}%)`
                      : "Ducking Off"}
                  </span>
                </div>
              </div>
            ) : (
              <span className="px-3 text-[11px] text-slate-400">
                + คลิกเพื่ออัปโหลดเพลงพื้นหลัง (BGM) และตั้งค่า Auto-Ducking
              </span>
            )}
          </div>

          {/* Global Playhead Needle */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
            style={{ left: `${playheadPct}%` }}
          >
            <div className=" -ml-[5px] h-2.5 w-3 rounded-b-sm bg-rose-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
