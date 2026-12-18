"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Star, X } from "lucide-react";
import { DEPARTMENT_LABELS, type Department } from "@/types/auth";
import { WORK_SIZE_META, type WorkSize } from "@/types/performance";

export interface QuickRatePreset {
  targetUserId?: string;
  targetName?: string;
  department?: Department;
  projectTitle?: string;
  workTitle: string;
  evidenceUrl?: string;
  revisionRounds?: number;
  reviewDate?: string;
}

interface QuickRateModalProps {
  preset: QuickRatePreset | null;
  accentColor: string;
  onClose: () => void;
  onSaved?: () => void;
}

interface MemberOption {
  id: string;
  fullName: string;
  department: Department;
}

export function QuickRateModal({
  preset,
  accentColor,
  onClose,
  onSaved,
}: QuickRateModalProps) {
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [targetUserId, setTargetUserId] = useState("");
  const [size, setSize] = useState<WorkSize>("M");
  const [qualityScore, setQualityScore] = useState<number>(5);
  const [revisionRounds, setRevisionRounds] = useState<number>(1);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!preset) return;
    setTargetUserId(preset.targetUserId ?? "");
    setSize("M");
    setQualityScore(5);
    setRevisionRounds(preset.revisionRounds ?? 1);
    setComment("");
    setError(null);
    setDone(false);

    // Load member list when target isn't locked (e.g. from Client Approval)
    if (!preset.targetUserId) {
      fetch("/api/performance?mode=month", { cache: "no-store" })
        .then((r) => r.json())
        .then((json: { members?: MemberOption[] }) => {
          const list = json.members ?? [];
          setMembers(list);
          const defaultGraphic = list.find((m) => m.department === "graphic");
          if (defaultGraphic) setTargetUserId(defaultGraphic.id);
          else if (list[0]) setTargetUserId(list[0].id);
        })
        .catch(() => {
          // ignore
        });
    }
  }, [preset]);

  if (!preset) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!preset) return;
    const resolvedId = targetUserId || preset.targetUserId || "";
    if (!resolvedId) {
      setError("กรุณาเลือกพนักงานที่รับผิดชอบงานนี้");
      return;
    }
    const picked = members.find((m) => m.id === resolvedId);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: resolvedId,
          targetName: picked?.fullName ?? preset.targetName ?? "",
          department: picked?.department ?? preset.department ?? "graphic",
          reviewDate: preset.reviewDate,
          projectTitle: preset.projectTitle ?? "",
          workTitle: preset.workTitle,
          size,
          qualityScore,
          revisionRounds,
          evidenceUrl: preset.evidenceUrl ?? "",
          comment: comment.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "บันทึกคะแนนไม่สำเร็จ");
      setDone(true);
      onSaved?.();
      setTimeout(() => onClose(), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกคะแนนไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bento-card w-full max-w-md rounded-3xl border border-white/15 bg-white p-5 shadow-2xl dark:bg-zinc-950">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold">ให้คะแนนตรวจงานด่วน (2 คลิก)</h3>
            <p className="mt-0.5 truncate text-xs opacity-70">
              {preset.workTitle}
              {preset.projectTitle ? ` • ${preset.projectTitle}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-2 py-8 text-emerald-500">
            <CheckCircle2 className="h-9 w-9" />
            <p className="text-sm font-bold">บันทึกเข้าหน้าวัดผลทีมแล้ว</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {preset.targetUserId ? (
              <div className="rounded-xl bg-black/5 px-3 py-2 dark:bg-white/5">
                พนักงาน:{" "}
                <span className="font-semibold">
                  {preset.targetName || preset.targetUserId}
                </span>
              </div>
            ) : (
              <div>
                <label className="mb-1 block font-semibold">
                  ผู้รับผิดชอบงาน (เช่น กราฟฟิก) *
                </label>
                <select
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                >
                  <option value="">-- เลือกพนักงาน --</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({DEPARTMENT_LABELS[m.department].th})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Click 1: Size */}
            <div>
              <label className="mb-1 block font-semibold">1. ไซส์งาน (ความยาก)</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["S", "M", "L", "XL"] as WorkSize[]).map((sz) => {
                  const active = size === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`rounded-xl border px-2 py-2 text-center transition ${
                        active
                          ? "border-transparent text-white shadow-sm"
                          : "border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                      title={WORK_SIZE_META[sz].hint}
                    >
                      <div className="font-bold">{sz}</div>
                      <div className={`text-[10px] ${active ? "text-white/85" : "opacity-60"}`}>
                        {WORK_SIZE_META[sz].points} pt
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Click 2: Quality Stars + Revisions */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">2. คุณภาพ (1–5 ดาว)</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQualityScore(s)}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                        s <= qualityScore
                          ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                          : "border-black/10 opacity-40 dark:border-white/10"
                      }`}
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={s <= qualityScore ? "currentColor" : "none"}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">จำนวนรอบแก้</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={revisionRounds}
                  onChange={(e) =>
                    setRevisionRounds(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-1.5 dark:border-white/15 dark:bg-zinc-900"
                />
              </div>
            </div>

            <div>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="โน้ตสั้นๆ (ไม่บังคับ) เช่น ตรงบรีฟรอบแรก"
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/10 p-2 text-rose-500">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-black/15 px-3.5 py-1.5 font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl px-4 py-1.5 font-semibold text-white shadow-sm disabled:opacity-50"
                style={{ backgroundColor: accentColor }}
              >
                {saving ? "กำลังบันทึก..." : "บันทึกคะแนน"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
