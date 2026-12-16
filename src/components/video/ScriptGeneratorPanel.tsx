"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, KeyRound, Layers, Loader2, X } from "lucide-react";
import type { ProjectItem } from "@/types/dashboard";
import {
  getAccentTextColor,
  type VideoAspectRatio,
  type VideoScriptResponse,
} from "@/types/video";

interface ScriptGeneratorPanelProps {
  projects: ProjectItem[];
  aspectRatio: VideoAspectRatio;
  accentColor: string;
  onApplyStoryboard: (result: VideoScriptResponse) => void;
  onClose: () => void;
}

const QUICK_BRIEFS = [
  {
    label: "โปรโมทสินค้า/บริการ 30 วิ",
    brief:
      "เปิดตัวแคมเปญบริการออกแบบแบรนด์และคอนเทนต์ครบวงจรสำหรับธุรกิจยุคใหม่ เน้นจุดเด่นทำงานไว สวยพรีเมียม และปิดการขายได้จริง",
    duration: 30,
    tone: "energetic" as const,
  },
  {
    label: "เล่าเคสลูกค้า (Case Study)",
    brief:
      "เบื้องหลังการรีแบรนด์และผลิตสื่อโฆษณาให้ลูกค้า เพิ่มการจดจำแบรนด์ 3 เท่า ตั้งแต่การวางกลยุทธ์ ถ่ายทำ จนถึงปล่อยแคมเปญ",
    duration: 45,
    tone: "storytelling" as const,
  },
  {
    label: "คลิปผู้บริหาร / B2B Trust",
    brief:
      "แนะนำมาตรฐานการทำงานของเอเจนซี่และระบบจัดการงานโปร่งใส เพื่อให้ลูกค้ามั่นใจในคุณภาพและส่งมอบตรงเวลา",
    duration: 30,
    tone: "professional" as const,
  },
];

export function ScriptGeneratorPanel({
  projects,
  aspectRatio,
  accentColor,
  onApplyStoryboard,
  onClose,
}: ScriptGeneratorPanelProps) {
  const [brief, setBrief] = useState("");
  const [brandName, setBrandName] = useState("BUNJONGKID");
  const [projectTitle, setProjectTitle] = useState("");
  const [durationSec, setDurationSec] = useState<number>(30);
  const [pacing, setPacing] = useState<"fast" | "standard" | "cinematic">(
    "standard"
  );
  const [tone, setTone] = useState<
    "energetic" | "professional" | "luxury" | "storytelling" | "minimal"
  >("energetic");
  const [language, setLanguage] = useState<"th" | "en">("th");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [clientApiKey, setClientApiKey] = useState("");

  const [hasServerKey, setHasServerKey] = useState<boolean | null>(null);
  const [modelName, setModelName] = useState<string>("gemini-2.5-flash");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const projectSuggestions = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.title.trim()).filter(Boolean))
      ).sort(),
    [projects]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/video/script", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { hasServerKey?: boolean; model?: string } | null) => {
        if (!active || !json) return;
        setHasServerKey(Boolean(json.hasServerKey));
        if (json.model) setModelName(json.model);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!brief.trim() || generating) return;
    setGenerating(true);
    setError(null);

    try {
      const res = await fetch("/api/video/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brief: brief.trim(),
          aspectRatio,
          durationSec,
          pacing,
          tone,
          language,
          brandName: brandName.trim(),
          projectTitle: projectTitle.trim(),
          clientApiKey: clientApiKey.trim() || undefined,
        }),
      });
      const json = (await res.json()) as VideoScriptResponse & { error?: string };
      if (!res.ok || !Array.isArray(json.scenes)) {
        throw new Error(json.error || "สร้าง Storyboard ไม่สำเร็จ");
      }
      onApplyStoryboard(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "สร้าง Storyboard ไม่สำเร็จ"
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <form
      onSubmit={handleGenerate}
      className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 space-y-3.5 dark:border-white/15 dark:bg-white/[0.04]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FileText className="h-4 w-4" style={{ color: accentColor }} />
          <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
            สร้างสคริปต์และ Storyboard (Hook / Body / CTA)
          </p>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              hasServerKey || clientApiKey.trim()
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
            }`}
          >
            {hasServerKey || clientApiKey.trim()
              ? `Gemini (${modelName})`
              : "โหมดออฟไลน์"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowKeyInput((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[10px] text-slate-600 dark:text-[#A1A6B0]"
          >
            <KeyRound className="h-3 w-3" />
            Gemini Key (BYOK)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            aria-label="ปิด"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showKeyInput && (
        <div className="space-y-1">
          <label className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            Gemini API Key ส่วนตัว (ไม่บังคับ · ใช้เฉพาะคำขอนี้ ไม่บันทึกถาวร)
          </label>
          <input
            type="password"
            value={clientApiKey}
            onChange={(e) => setClientApiKey(e.target.value)}
            placeholder="AIza..."
            className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
          />
        </div>
      )}

      {/* Quick Prompt Templates */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
          บรีฟด่วน:
        </span>
        {QUICK_BRIEFS.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => {
              setBrief(q.brief);
              setDurationSec(q.duration);
              setTone(q.tone);
            }}
            className="rounded-full bento-subcard px-2.5 py-1 text-[11px] text-slate-700 transition hover:opacity-85 dark:text-[#E2E4E9]"
          >
            + {q.label}
          </button>
        ))}
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
          บรีฟ / หัวข้อ / สิ่งที่อยากเล่าในคลิป *
        </label>
        <textarea
          rows={3}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="เช่น แนะนำบริการ Brand Kit & Motion ของ BUNJONGKID สำหรับเจ้าของแบรนด์ที่อยากเปิดตัวไว ดูแพง จบครบในที่เดียว..."
          className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
        />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">ชื่อแบรนด์</label>
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">โปรเจกต์ (Notion)</label>
          <datalist id="video-project-list">
            {projectSuggestions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <input
            type="text"
            list="video-project-list"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="เลือกหรือพิมพ์..."
            className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">ความยาวเป้าหมาย</label>
          <select
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value={15}>15 วินาที (Fast Hook)</option>
            <option value={30}>30 วินาที (Reels / TikTok)</option>
            <option value={45}>45 วินาที (Explainer)</option>
            <option value={60}>60 วินาที (Full Story)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">จังหวะช็อต</label>
          <select
            value={pacing}
            onChange={(e) =>
              setPacing(
                e.target.value as "fast" | "standard" | "cinematic"
              )
            }
            className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="standard">มาตรฐาน (8–10 ช็อต/30วิ)</option>
            <option value="fast">ตัดไว Reels (11–12 ช็อต/30วิ)</option>
            <option value="cinematic">เล่าเรื่องช้า (6–7 ช็อต/30วิ)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">มู้ด & โทน</label>
          <select
            value={tone}
            onChange={(e) =>
              setTone(
                e.target.value as
                  | "energetic"
                  | "professional"
                  | "luxury"
                  | "storytelling"
                  | "minimal"
              )
            }
            className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="energetic">Energetic / ขายของ</option>
            <option value="storytelling">Storytelling / เล่าเรื่อง</option>
            <option value="professional">Professional / องค์กร</option>
            <option value="luxury">Luxury / พรีเมียม</option>
            <option value="minimal">Minimal / กระชับ</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500">ภาษาพากย์ & ซับ</label>
          <select
            value={language}
            onChange={(e) =>
              setLanguage(e.target.value === "en" ? "en" : "th")
            }
            className="w-full rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="th">ภาษาไทย (TH)</option>
            <option value="en">English (EN)</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bento-subcard px-3.5 py-1.5 text-xs text-slate-600 dark:text-[#A1A6B0]"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={!brief.trim() || generating}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-sm transition hover:opacity-90 disabled:opacity-50"
          style={{
            backgroundColor: accentColor,
            color: getAccentTextColor(accentColor),
          }}
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Layers className="h-3.5 w-3.5" />
          )}
          {generating ? "กำลังแตกซีน..." : `สร้าง Storyboard (${aspectRatio})`}
        </button>
      </div>
    </form>
  );
}
