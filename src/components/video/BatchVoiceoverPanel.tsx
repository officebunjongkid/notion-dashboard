"use client";

import { useEffect, useState } from "react";
import { Loader2, Mic, Play, Volume2, X } from "lucide-react";
import { base64ToBlobUrl } from "@/lib/video/audio-tools";
import {
  PAXA_EMOTION_TAGS,
  PAXA_VOICE_OPTIONS,
  VIDEO_VOICE_OPTIONS,
  getAccentTextColor,
  type TtsProvider,
  type VideoScene,
} from "@/types/video";

export interface BatchVoiceSettings {
  provider: TtsProvider;
  voiceId: string;
  voiceRate: number;
  voicePitch: number;
  emotionTag: string;
  mode: "pending_only" | "all";
}

interface BatchVoiceoverPanelProps {
  scenes: VideoScene[];
  accentColor: string;
  ttsProvider: TtsProvider;
  onChangeTtsProvider: (provider: TtsProvider) => void;
  paxaApiKey: string;
  onChangePaxaApiKey: (key: string) => void;
  hasPaxaServerKey: boolean;
  customPronunciationRules: string;
  running: boolean;
  onStartBatch: (settings: BatchVoiceSettings) => void;
  onClose: () => void;
}

export function BatchVoiceoverPanel({
  scenes,
  accentColor,
  ttsProvider,
  onChangeTtsProvider,
  paxaApiKey,
  onChangePaxaApiKey,
  hasPaxaServerKey,
  customPronunciationRules,
  running,
  onStartBatch,
  onClose,
}: BatchVoiceoverPanelProps) {
  const withScript = scenes.filter((s) => s.voiceoverText.trim().length > 0);
  const pendingCount = withScript.filter((s) => !s.voiceAudioUrl).length;

  const [voiceId, setVoiceId] = useState<string>(() =>
    ttsProvider === "paxa" ? "nomyen" : "th-TH-PremwadeeNeural"
  );
  const [customVoiceId, setCustomVoiceId] = useState("");
  const [voiceRate, setVoiceRate] = useState<number>(5);
  const [voicePitch, setVoicePitch] = useState<number>(0);
  const [emotionTag, setEmotionTag] = useState<string>("");
  const [mode, setMode] = useState<"pending_only" | "all">(
    pendingCount > 0 && pendingCount < withScript.length
      ? "pending_only"
      : "all"
  );

  const [testingVoice, setTestingVoice] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (ttsProvider === "paxa") {
      if (!PAXA_VOICE_OPTIONS.some((v) => v.id === voiceId)) {
        setVoiceId("nomyen");
      }
    } else if (!VIDEO_VOICE_OPTIONS.some((v) => v.id === voiceId)) {
      setVoiceId("th-TH-PremwadeeNeural");
    }
  }, [ttsProvider, voiceId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const effectiveVoiceId =
    ttsProvider === "paxa" && voiceId === "__custom__"
      ? customVoiceId.trim() || "nomyen"
      : voiceId;

  const targetCount = mode === "pending_only" ? pendingCount : withScript.length;
  const accentInk = getAccentTextColor(accentColor);

  async function handleTestVoice() {
    if (testingVoice) return;
    setTestingVoice(true);
    setPreviewError(null);

    try {
      const firstLine =
        withScript[0]?.voiceoverText.trim().slice(0, 120) ||
        "สวัสดี ยินดีต้อนรับสู่ BUNJONGKID Video Studio";
      const sampleText =
        ttsProvider === "paxa" && emotionTag
          ? `${emotionTag} ${firstLine.replace(/^\[[^\]]+\]\s*/, "")}`
          : firstLine;

      const res = await fetch("/api/video/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sampleText,
          voice: effectiveVoiceId,
          ratePercent: voiceRate,
          pitchHz: voicePitch,
          provider: ttsProvider,
          clientPaxaApiKey:
            ttsProvider === "paxa" ? paxaApiKey.trim() || undefined : undefined,
          customPronunciationRules,
        }),
      });
      const json = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !json.audioBase64) {
        throw new Error(json.error || "ทดสอบเสียงไม่สำเร็จ");
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = base64ToBlobUrl(
        json.audioBase64,
        json.mimeType || "audio/mpeg"
      );
      setPreviewUrl(url);
      const audio = new Audio(url);
      void audio.play().catch(() => {});
    } catch (err) {
      setPreviewError(
        err instanceof Error ? err.message : "ทดสอบเสียงไม่สำเร็จ"
      );
    } finally {
      setTestingVoice(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (running || targetCount === 0) return;
    onStartBatch({
      provider: ttsProvider,
      voiceId: effectiveVoiceId,
      voiceRate,
      voicePitch,
      emotionTag: ttsProvider === "paxa" ? emotionTag : "",
      mode,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 space-y-3.5 dark:border-white/15 dark:bg-white/[0.04]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic className="h-4 w-4 text-emerald-500" />
          <p className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
            ตั้งค่าเสียงพากย์ก่อนสร้างทุกซีน ({withScript.length} ซีนที่มีบท)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
          aria-label="ปิด"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Row 1: Provider + Voice + Paxa Key */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="space-y-1 md:col-span-4">
          <label className="text-[10px] text-slate-500">ผู้ให้บริการเสียง</label>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/5 p-1 dark:bg-white/[0.04]">
            {(
              [
                { id: "paxa", label: "Paxa Labs" },
                { id: "edge", label: "Edge TTS (ฟรี)" },
              ] as Array<{ id: TtsProvider; label: string }>
            ).map((p) => {
              const active = ttsProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeTtsProvider(p.id)}
                  className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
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
        </div>

        <div className="space-y-1 md:col-span-5">
          <label className="text-[10px] text-slate-500">เลือกเสียงพากย์</label>
          {ttsProvider === "paxa" ? (
            <div className="space-y-1.5">
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                {PAXA_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
                <option value="__custom__">ระบุรหัสเสียงเอง (voice_...)</option>
              </select>
              {voiceId === "__custom__" && (
                <input
                  type="text"
                  value={customVoiceId}
                  onChange={(e) => setCustomVoiceId(e.target.value)}
                  placeholder="เช่น voice_xxx หรือชื่อเสียง Paxa"
                  className="w-full rounded-xl bento-input px-3 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              )}
            </div>
          ) : (
            <select
              value={voiceId}
              onChange={(e) => setVoiceId(e.target.value)}
              className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              {VIDEO_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1 md:col-span-3">
          <label className="text-[10px] text-slate-500">ขอบเขต</label>
          <select
            value={mode}
            onChange={(e) =>
              setMode(
                e.target.value === "pending_only" ? "pending_only" : "all"
              )
            }
            className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="all">พากย์ใหม่ทั้งหมด ({withScript.length} ซีน)</option>
            <option value="pending_only" disabled={pendingCount === 0}>
              เฉพาะที่ยังไม่มีเสียง ({pendingCount} ซีน)
            </option>
          </select>
        </div>
      </div>

      {/* Paxa Key input when needed */}
      {ttsProvider === "paxa" && !hasPaxaServerKey && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-900/[0.03] px-3 py-2 dark:bg-white/[0.03]">
          <span className="text-[11px] text-slate-500 dark:text-[#9CA3AF]">
            Paxa API Key:
          </span>
          <input
            type="password"
            value={paxaApiKey}
            onChange={(e) => onChangePaxaApiKey(e.target.value)}
            placeholder="วาง Paxa API Key (รับฟรี 100 เครดิตที่ paxalabs.com/th/app)"
            className="min-w-[240px] flex-1 rounded-lg bento-input px-2.5 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
          />
          <a
            href="https://paxalabs.com/th/app"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-blue-500 hover:underline"
          >
            รับ Key
          </a>
        </div>
      )}

      {/* Row 2: Speed + Pitch or Emotion */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500">
            <span>ความเร็วการพูด</span>
            <span>
              {ttsProvider === "paxa"
                ? `${Math.max(0.5, Math.min(1.5, 1 + voiceRate / 100)).toFixed(2)}x`
                : voiceRate >= 0
                ? `+${voiceRate}%`
                : `${voiceRate}%`}
            </span>
          </div>
          <input
            type="range"
            min={-40}
            max={50}
            step={5}
            value={voiceRate}
            onChange={(e) => setVoiceRate(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </div>

        {ttsProvider === "paxa" ? (
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500">
              โทนอารมณ์เริ่มต้น (Paxa)
            </label>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setEmotionTag("")}
                className={`rounded-full px-2.5 py-0.5 text-[10px] transition ${
                  emotionTag === ""
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "bento-subcard text-slate-600 dark:text-[#C4C8D0]"
                }`}
              >
                ปกติ
              </button>
              {PAXA_EMOTION_TAGS.map((em) => (
                <button
                  key={em.tag}
                  type="button"
                  onClick={() => setEmotionTag(em.tag)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] transition ${
                    emotionTag === em.tag
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "bento-subcard text-slate-600 dark:text-[#C4C8D0]"
                  }`}
                >
                  {em.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>โทนเสียง (Pitch)</span>
              <span>
                {voicePitch >= 0 ? `+${voicePitch}Hz` : `${voicePitch}Hz`}
              </span>
            </div>
            <input
              type="range"
              min={-20}
              max={20}
              step={2}
              value={voicePitch}
              onChange={(e) => setVoicePitch(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
        )}
      </div>

      {previewError && (
        <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {previewError}
        </div>
      )}

      {previewUrl && (
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-emerald-600 dark:text-emerald-300">
            ตัวอย่างเสียง:
          </span>
          <audio controls src={previewUrl} className="h-8 flex-1" />
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
        <button
          type="button"
          disabled={testingVoice || running}
          onClick={() => void handleTestVoice()}
          className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50 dark:text-[#E2E4E9]"
        >
          {testingVoice ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {testingVoice ? "กำลังทดสอบ..." : "ลองฟังตัวอย่างก่อน"}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bento-subcard px-3.5 py-1.5 text-xs text-slate-600 dark:text-[#A1A6B0]"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={running || targetCount === 0}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium shadow-sm transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accentColor, color: accentInk }}
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            {running
              ? "กำลังพากย์..."
              : `เริ่มพากย์ทุกซีน (${targetCount} ซีน)`}
          </button>
        </div>
      </div>
    </form>
  );
}
