"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  MapPin,
  MessageSquareWarning,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { PublicClientApprovalView } from "@/types/phase5";

interface RevisionPin {
  id: number;
  xPct: number;
  yPct: number;
  note: string;
}

interface PublicReviewPortalProps {
  initialApproval: PublicClientApprovalView;
}

function isDirectImageUrl(url: string): boolean {
  return /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url);
}

export function PublicReviewPortal({
  initialApproval,
}: PublicReviewPortalProps) {
  const [approval, setApproval] =
    useState<PublicClientApprovalView>(initialApproval);
  const [reviewerName, setReviewerName] = useState(
    initialApproval.clientReviewerName || ""
  );
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState<
    "approved" | "changes_requested" | null
  >(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [pins, setPins] = useState<RevisionPin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function handleImageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (approval.status !== "pending") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setPins((prev) => [
      ...prev,
      { id: prev.length > 0 ? prev[prev.length - 1].id + 1 : 1, xPct, yPct, note: "" },
    ]);
  }

  async function handleSubmit(decision: "approved" | "changes_requested") {
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);

    const pinSummary = pins
      .map(
        (p, idx) =>
          `[Pin #${idx + 1} (${p.xPct}%, ${p.yPct}%)]: ${p.note.trim() || "จุดที่ระบุบนภาพ"}`
      )
      .join("\n");
    const combinedComment = [comment.trim(), pinSummary]
      .filter(Boolean)
      .join("\n\n");

    if (decision === "changes_requested" && !combinedComment) {
      setError("กรุณาพิมพ์รายละเอียดจุดที่ต้องการให้แก้ไข หรือคลิกปักหมุดบนภาพก่อนกดส่ง");
      return;
    }

    if (decision === "approved") {
      if (!window.confirm("ยืนยันการอนุมัติชิ้นงานนี้? (หลังอนุมัติแล้วจะล็อกผลไว้)")) {
        return;
      }
    }
    setSubmitting(decision);
    try {
      const res = await fetch(`/api/public/review/${approval.token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          comment: combinedComment,
          reviewerName: reviewerName.trim(),
        }),
      });
      const json = (await res.json()) as {
        approval?: PublicClientApprovalView;
        error?: string;
      };
      if (!res.ok || !json.approval) {
        throw new Error(json.error || "ไม่สามารถบันทึกผลการตรวจงานได้");
      }
      setApproval(json.approval);
      setSuccessMsg(
        decision === "approved"
          ? "บันทึกการอนุมัติงานเรียบร้อยแล้ว! ระบบแจ้งเตือนทีม BUNJONGKID อัตโนมัติแล้ว"
          : "ส่งคอมเมนต์ขอแก้ไขเรียบร้อยแล้ว! ทีมผลิตจะรีบดำเนินการปรับแก้ให้"
      );
      setComment("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกผลการตรวจงานได้"
      );
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-5">
        {/* Top Agency Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card px-5 py-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="BUNJONGKID"
              className="h-10 w-10 rounded-full object-cover shadow-sm"
            />
            <div>
              <p className="text-xs font-semibold tracking-wider text-slate-900 dark:text-[#F5F6F8]">
                BUNJONGKID STUDIO
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                Client Review & Approval Portal
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
              approval.status === "approved"
                ? "bg-emerald-500/15 text-emerald-500"
                : approval.status === "changes_requested"
                ? "bg-rose-500/15 text-rose-500"
                : "bg-amber-500/15 text-amber-500"
            }`}
          >
            {approval.status === "approved" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                อนุมัติงานแล้ว
              </>
            ) : approval.status === "changes_requested" ? (
              <>
                <MessageSquareWarning className="h-3.5 w-3.5" />
                ส่งคำขอแก้ไขแล้ว
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" />
                รอตรวจรับงาน
              </>
            )}
          </span>
        </header>

        {/* Deliverable Showcase Card */}
        <section className="rounded-[24px] bento-card p-6 space-y-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 font-semibold text-blue-500">
                รอบที่ {approval.roundNumber}
              </span>
              {approval.projectTitle && (
                <span className="rounded-full bento-subcard px-2.5 py-0.5 text-slate-600 dark:text-[#A1A6B0]">
                  {approval.projectTitle}
                </span>
              )}
              <span className="text-slate-400">
                สำหรับ: {approval.clientName}
              </span>
            </div>

            <h1 className="text-xl font-semibold text-slate-900 dark:text-[#F5F6F8] sm:text-2xl">
              {approval.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              จัดส่งโดย {approval.createdByName || "ทีม BUNJONGKID"}
            </p>
          </div>

          {approval.previewNote && (
            <div className="rounded-2xl bento-subcard p-4 space-y-1">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-[#8E929B]">
                <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                รายละเอียดจากทีมงาน
              </p>
              <p className="whitespace-pre-line text-sm text-slate-800 dark:text-[#E2E4E9]">
                {approval.previewNote}
              </p>
            </div>
          )}

          {/* Direct Preview if Image + Visual Revision Pins */}
          {approval.deliverableUrl && isDirectImageUrl(approval.deliverableUrl) && !imgFailed && (
            <div className="space-y-2.5">
              {approval.status === "pending" && (
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                  <MapPin className="h-3.5 w-3.5 text-rose-500" />
                  คลิกบนภาพเพื่อปักหมุดจุดที่ต้องการให้แก้ไขได้โดยตรง ({pins.length} หมุด)
                </p>
              )}
              <div
                onClick={handleImageClick}
                className={`relative overflow-hidden rounded-2xl border border-slate-200/70 bg-black/20 dark:border-white/10 ${
                  approval.status === "pending" ? "cursor-crosshair" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={approval.deliverableUrl}
                  alt={approval.title}
                  onError={() => setImgFailed(true)}
                  className="max-h-[420px] w-full object-contain select-none"
                />
                {pins.map((pin, idx) => (
                  <span
                    key={pin.id}
                    style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-[11px] font-bold text-white shadow-md ring-2 ring-white"
                  >
                    {idx + 1}
                  </span>
                ))}
              </div>

              {pins.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3">
                  {pins.map((pin, idx) => (
                    <div key={pin.id} className="flex items-center gap-2 text-xs">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={pin.note}
                        onChange={(e) =>
                          setPins((prev) =>
                            prev.map((p) =>
                              p.id === pin.id ? { ...p, note: e.target.value } : p
                            )
                          )
                        }
                        placeholder={`ระบุจุดแก้หมุด #${idx + 1} (${pin.xPct}%, ${pin.yPct}%)`}
                        className="flex-1 rounded-lg bento-input px-2.5 py-1 text-xs text-slate-900 dark:text-[#F5F6F8]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPins((prev) => prev.filter((p) => p.id !== pin.id))
                        }
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                        title="ลบหมุด"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {approval.deliverableUrl && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-300">
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  ลิงก์เปิดดูไฟล์งานฉบับเต็ม
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#A1A6B0]">
                  {approval.deliverableUrl}
                </p>
              </div>
              <a
                href={approval.deliverableUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-500 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600"
              >
                เปิดดูไฟล์งาน
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {/* Latest Client Response Log */}
          {approval.respondedAt && (
            <div
              className={`rounded-2xl border p-4 space-y-1 ${
                approval.status === "approved"
                  ? "border-emerald-500/35 bg-emerald-500/10"
                  : "border-rose-500/35 bg-rose-500/10"
              }`}
            >
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                บันทึกล่าสุด:{" "}
                {approval.status === "approved"
                  ? "อนุมัติงานเรียบร้อย"
                  : "ส่งคำขอแก้ไข"}
                {approval.clientReviewerName
                  ? ` · โดย ${approval.clientReviewerName}`
                  : ""}
              </p>
              {approval.clientComment && (
                <p className="text-xs text-slate-700 dark:text-[#E2E4E9]">
                  &ldquo;{approval.clientComment}&rdquo;
                </p>
              )}
            </div>
          )}
        </section>

        {/* Client Decision Box */}
        <section className="rounded-[24px] bento-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            ตอบรับผลการตรวจงาน
          </h2>

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
              {error}
            </p>
          )}
          {successMsg && (
            <p className="rounded-xl bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-500">
              {successMsg}
            </p>
          )}

          {approval.status !== "pending" ? (
            <div
              className={`rounded-2xl border p-4 text-xs ${
                approval.status === "approved"
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {approval.status === "approved"
                ? "ชิ้นงานนี้ได้รับการอนุมัติเรียบร้อยแล้ว ขอบคุณครับ หากต้องการปรับแก้เพิ่มเติมกรุณาแจ้งทีม AE โดยตรง"
                : `ได้รับคำขอแก้ไขรอบที่ ${approval.roundNumber} เรียบร้อยแล้ว ทีมงานกำลังดำเนินการแก้ไขและจะส่งไฟล์รอบถัดไปให้ตรวจอีกครั้ง`}
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    ชื่อผู้ตรวจ / ผู้ตัดสินใจ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="เช่น คุณต้น (Brand Director)"
                    className="w-full rounded-xl bento-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    คอมเมนต์ / รายละเอียดที่ต้องการให้ปรับแก้ (จำเป็นกรณีขอแก้ไข)
                  </label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="ระบุจุดที่ชอบ หรือรายละเอียดที่ต้องการให้ปรับแก้เพิ่มเติม..."
                    className="w-full rounded-xl bento-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleSubmit("changes_requested")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <MessageSquareWarning className="h-4 w-4" />
                  {submitting === "changes_requested"
                    ? "กำลังส่งคำขอแก้ไข..."
                    : "ขอแก้ไข (Request Changes)"}
                </button>

                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleSubmit("approved")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting === "approved"
                    ? "กำลังบันทึก..."
                    : "อนุมัติงาน (Approve)"}
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
