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
  return (
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url) ||
    /\.public\.blob\.vercel-storage\.com\//i.test(url)
  );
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
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [pins, setPins] = useState<RevisionPin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function handleImageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (approval.status !== "pending") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(
      0,
      Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100))
    );
    const yPct = Math.max(
      0,
      Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100))
    );
    setPins((prev) => [
      ...prev,
      {
        id: prev.length > 0 ? prev[prev.length - 1].id + 1 : 1,
        xPct,
        yPct,
        note: "",
      },
    ]);
  }

  async function executeSubmit(decision: "approved" | "changes_requested") {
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
      setError(
        "กรุณาพิมพ์รายละเอียดจุดที่ต้องการให้แก้ไข หรือคลิกปักหมุดบนภาพก่อนกดส่ง"
      );
      return;
    }

    setConfirmApproveOpen(false);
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
          ? "บันทึกการอนุมัติงานเรียบร้อยแล้ว ระบบแจ้งเตือนทีม BUNJONGKID อัตโนมัติแล้ว"
          : "ส่งคอมเมนต์ขอแก้ไขเรียบร้อยแล้ว ทีมผลิตจะรีบดำเนินการปรับแก้ให้"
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
    <main
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FAFAF8] px-4 py-8 text-[#111316] sm:px-6 sm:py-12"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top Agency Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="BUNJONGKID STUDIO"
              className="h-9 w-9 rounded-full object-cover ring-1 ring-black/10"
            />
            <div className="leading-tight">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#111316]">
                BUNJONGKID STUDIO
              </p>
              <p className="text-[11px] text-neutral-500">
                Client Review &amp; Approval
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
              approval.status === "approved"
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                : approval.status === "changes_requested"
                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20"
                : "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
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
        <section className="rounded-2xl border border-black/10 bg-white p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#111316] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                รอบที่ {approval.roundNumber}
              </span>
              {approval.projectTitle && (
                <span className="rounded-full border border-black/10 bg-[#FAFAF8] px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
                  {approval.projectTitle}
                </span>
              )}
              <span className="text-neutral-500">
                สำหรับ: {approval.clientName}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#111316]">
              {approval.title}
            </h1>
            <p className="text-xs text-neutral-500">
              จัดส่งโดย {approval.createdByName || "ทีม BUNJONGKID"}
            </p>
          </div>

          {approval.previewNote && (
            <div className="rounded-xl border border-black/8 bg-[#FAFAF8] p-4 space-y-1">
              <p className="text-xs font-semibold text-neutral-600">
                รายละเอียดจากทีมงาน
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#111316]">
                {approval.previewNote}
              </p>
            </div>
          )}

          {/* Direct Preview if Image + Visual Revision Pins */}
          {approval.deliverableUrl &&
            isDirectImageUrl(approval.deliverableUrl) &&
            !imgFailed && (
              <div className="space-y-3">
                {approval.status === "pending" && (
                  <p className="flex items-center gap-1.5 text-xs text-neutral-600">
                    <MapPin className="h-3.5 w-3.5 text-rose-600" />
                    คลิกบนภาพเพื่อปักหมุดจุดที่ต้องการให้แก้ไขได้โดยตรง (
                    {pins.length} หมุด)
                  </p>
                )}
                <div
                  onClick={handleImageClick}
                  className={`relative overflow-hidden rounded-xl border border-black/10 bg-neutral-100 ${
                    approval.status === "pending" ? "cursor-crosshair" : ""
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={approval.deliverableUrl}
                    alt={approval.title}
                    onError={() => setImgFailed(true)}
                    className="max-h-[440px] w-full select-none object-contain"
                  />
                  {pins.map((pin, idx) => (
                    <span
                      key={pin.id}
                      style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                      className="pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white shadow-md ring-2 ring-white"
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>

                {pins.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-rose-600/20 bg-rose-50/70 p-3">
                    {pins.map((pin, idx) => (
                      <div
                        key={pin.id}
                        className="flex items-center gap-2 text-xs"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={pin.note}
                          onChange={(e) =>
                            setPins((prev) =>
                              prev.map((p) =>
                                p.id === pin.id
                                  ? { ...p, note: e.target.value }
                                  : p
                              )
                            )
                          }
                          placeholder={`ระบุจุดแก้หมุด #${idx + 1} (${pin.xPct}%, ${pin.yPct}%)`}
                          className="min-h-[40px] flex-1 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs text-[#111316]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPins((prev) =>
                              prev.filter((p) => p.id !== pin.id)
                            )
                          }
                          aria-label={`ลบหมุดที่ ${idx + 1}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-100 hover:text-rose-700"
                          title="ลบหมุด"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          {approval.deliverableUrl && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 bg-[#FAFAF8] p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111316]">
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  ลิงก์เปิดดูไฟล์งานฉบับเต็ม
                </p>
                <p className="mt-0.5 truncate text-xs text-neutral-500">
                  {approval.deliverableUrl}
                </p>
              </div>
              <a
                href={approval.deliverableUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#111316] px-5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
              >
                เปิดดูไฟล์งาน
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {/* Latest Client Response Log */}
          {approval.respondedAt && (
            <div
              className={`rounded-xl border p-4 space-y-1 ${
                approval.status === "approved"
                  ? "border-emerald-600/25 bg-emerald-50"
                  : "border-rose-600/25 bg-rose-50"
              }`}
            >
              <p className="text-xs font-semibold text-[#111316]">
                บันทึกล่าสุด:{" "}
                {approval.status === "approved"
                  ? "อนุมัติงานเรียบร้อย"
                  : "ส่งคำขอแก้ไข"}
                {approval.clientReviewerName
                  ? ` · โดย ${approval.clientReviewerName}`
                  : ""}
              </p>
              {approval.clientComment && (
                <p className="text-xs text-neutral-700">
                  &ldquo;{approval.clientComment}&rdquo;
                </p>
              )}
            </div>
          )}
        </section>

        {/* Client Decision Box */}
        <section className="rounded-2xl border border-black/10 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#111316]">
            ตอบรับผลการตรวจงาน
          </h2>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-600/25 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
            >
              {error}
            </p>
          )}
          {successMsg && (
            <p className="rounded-xl border border-emerald-600/25 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {successMsg}
            </p>
          )}

          {approval.status !== "pending" ? (
            <div
              className={`rounded-xl border p-4 text-xs leading-relaxed ${
                approval.status === "approved"
                  ? "border-emerald-600/25 bg-emerald-50 text-emerald-900"
                  : "border-amber-600/25 bg-amber-50 text-amber-900"
              }`}
            >
              {approval.status === "approved"
                ? "ชิ้นงานนี้ได้รับการอนุมัติเรียบร้อยแล้ว ขอบคุณครับ หากต้องการปรับแก้เพิ่มเติมกรุณาแจ้งทีม AE โดยตรง"
                : `ได้รับคำขอแก้ไขรอบที่ ${approval.roundNumber} เรียบร้อยแล้ว ทีมงานกำลังดำเนินการแก้ไขและจะส่งไฟล์รอบถัดไปให้ตรวจอีกครั้ง`}
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="review-reviewer-name"
                    className="block text-xs font-semibold text-[#111316]"
                  >
                    ชื่อผู้ตรวจ / ผู้ตัดสินใจ (ไม่บังคับ)
                  </label>
                  <input
                    id="review-reviewer-name"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="เช่น คุณต้น (Brand Director)"
                    className="min-h-[44px] w-full rounded-xl border border-black/15 bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#111316] transition focus:border-[#111316] focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-semibold text-[#111316]"
                  >
                    คอมเมนต์ / รายละเอียดที่ต้องการให้ปรับแก้ (จำเป็นกรณีขอแก้ไข)
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="ระบุจุดที่ชอบ หรือรายละเอียดที่ต้องการให้ปรับแก้เพิ่มเติม..."
                    className="w-full rounded-xl border border-black/15 bg-[#FAFAF8] px-3.5 py-2.5 text-sm leading-relaxed text-[#111316] transition focus:border-[#111316] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void executeSubmit("changes_requested")}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-600/30 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 sm:w-auto"
                >
                  <MessageSquareWarning className="h-4 w-4" />
                  {submitting === "changes_requested"
                    ? "กำลังส่งคำขอแก้ไข..."
                    : "ขอแก้ไข (Request Changes)"}
                </button>

                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => setConfirmApproveOpen(true)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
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

      {/* In-page Approval Confirmation Modal (replaces native window.confirm) */}
      {confirmApproveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setConfirmApproveOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3
                id="approve-confirm-title"
                className="text-base font-bold text-[#111316]"
              >
                ยืนยันการอนุมัติชิ้นงานนี้?
              </h3>
              <p className="text-xs leading-relaxed text-neutral-600">
                หลังกดยืนยัน ระบบจะบันทึกสถานะอนุมัติงานรอบที่{" "}
                {approval.roundNumber} (&ldquo;{approval.title}&rdquo;)
                และแจ้งทีม BUNJONGKID ทันที
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmApproveOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-black/15 px-4 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => void executeSubmit("approved")}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                ยืนยันอนุมัติงาน
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
