"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  QuickRateModal,
  type QuickRatePreset,
} from "@/components/performance/QuickRateModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getPublicAppOrigin } from "@/lib/public-url";
import type { ProjectItem } from "@/types/dashboard";
import type {
  ClientApprovalRecord,
  ClientApprovalStatus,
} from "@/types/phase5";

interface ClientApprovalsPanelProps {
  projects: ProjectItem[];
  accentColor: string;
}

const APPROVAL_STATUS_META: Record<
  ClientApprovalStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "รอลูกค้าตรวจงาน",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
  approved: {
    label: "ลูกค้าอนุมัติแล้ว",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
  changes_requested: {
    label: "ลูกค้าขอแก้ไข",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  },
};

export function ClientApprovalsPanel({
  projects,
  accentColor,
}: ClientApprovalsPanelProps) {
  const [approvals, setApprovals] = useState<ClientApprovalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientApprovalRecord | null>(null);
  const [nextRoundItem, setNextRoundItem] = useState<ClientApprovalRecord | null>(null);
  const [nextRoundUrl, setNextRoundUrl] = useState("");
  const [nextRoundNote, setNextRoundNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ratePreset, setRatePreset] = useState<QuickRatePreset | null>(null);
  const [ratedApprovalIds, setRatedApprovalIds] = useState<Record<string, boolean>>({});
  const [ratingApprovalId, setRatingApprovalId] = useState<string | null>(null);

  // Create form state
  const [showForm, setShowForm] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [title, setTitle] = useState("");
  const [roundNumber, setRoundNumber] = useState("1");
  const [deliverableUrl, setDeliverableUrl] = useState("");
  const [previewNote, setPreviewNote] = useState("");
  const [saving, setSaving] = useState(false);

  const projectSuggestions = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.title.trim()).filter(Boolean))
      ).sort(),
    [projects]
  );

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/approvals", { cache: "no-store" });
      const json = (await res.json()) as {
        approvals?: ClientApprovalRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลดรายการตรวจงานไม่สำเร็จ");
      setApprovals(json.approvals ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลดรายการตรวจงานไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApprovals();
  }, [loadApprovals]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !clientName.trim() || !deliverableUrl.trim() || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectTitle: projectTitle.trim(),
          clientName: clientName.trim(),
          title: title.trim(),
          roundNumber: Number(roundNumber) || 1,
          deliverableUrl: deliverableUrl.trim(),
          previewNote: previewNote.trim(),
        }),
      });
      const json = (await res.json()) as {
        approval?: ClientApprovalRecord;
        error?: string;
      };
      if (!res.ok || !json.approval) {
        throw new Error(json.error || "สร้างลิงก์ตรวจงานไม่สำเร็จ");
      }
      setApprovals((prev) => [json.approval!, ...prev]);
      setTitle("");
      setDeliverableUrl("");
      setPreviewNote("");
      setShowForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "สร้างลิงก์ตรวจงานไม่สำเร็จ"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyUrl(key: string, path: string) {
    const origin = getPublicAppOrigin();
    const url = `${origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === key ? null : cur));
      }, 1800);
    } catch {
      window.prompt("คัดลอกลิงก์:", url);
    }
  }

  async function handleCopyLink(item: ClientApprovalRecord) {
    await handleCopyUrl(item.id, `/review/${item.token}`);
  }

  function openNextRoundForm(item: ClientApprovalRecord) {
    setNextRoundItem(item);
    setNextRoundUrl(item.deliverableUrl || "");
    setNextRoundNote(item.previewNote || "");
    setError(null);
  }

  async function handleConfirmNextRound(item: ClientApprovalRecord) {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_pending",
          nextRound: item.roundNumber + 1,
          deliverableUrl: nextRoundUrl.trim(),
          previewNote: nextRoundNote.trim(),
        }),
      });
      const json = (await res.json()) as { approval?: ClientApprovalRecord; error?: string };
      if (!res.ok || !json.approval) {
        throw new Error(json.error || "เปิดรอบตรวจงานถัดไปไม่สำเร็จ");
      }
      setApprovals((prev) =>
        prev.map((a) => (a.id === json.approval!.id ? json.approval! : a))
      );
      setNextRoundItem(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เปิดรอบตรวจงานถัดไปไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  async function executeDelete(item: ClientApprovalRecord) {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || "ลบลิงก์ตรวจงานไม่สำเร็จ");
      }
      setApprovals((prev) => prev.filter((a) => a.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบลิงก์ตรวจงานไม่สำเร็จ");
    } finally {
      setBusyId(null);
      setPendingDelete(null);
    }
  }

  const pendingCount = approvals.filter((a) => a.status === "pending").length;
  const approvedCount = approvals.filter((a) => a.status === "approved").length;
  const changesCount = approvals.filter(
    (a) => a.status === "changes_requested"
  ).length;

  return (
    <div className="space-y-4">
      {/* Header + Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            <Link2 className="h-4 w-4" style={{ color: accentColor }} />
            ลิงก์อนุมัติงานลูกค้า (Client Approval Link — Public)
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            สร้างลิงก์ให้ลูกค้าเปิดดูไฟล์งานและกด &ldquo;อนุมัติงาน&rdquo; หรือ &ldquo;ขอแก้ไข&rdquo; ได้ทันทีโดยไม่ต้อง Login · รอตรวจ {pendingCount} | อนุมัติ {approvedCount} | ขอแก้ {changesCount}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadApprovals()}
            disabled={loading}
            className="rounded-full bento-subcard p-2 text-slate-600 dark:text-[#A1A6B0]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <Plus className="h-3.5 w-3.5" />
            สร้างลิงก์ส่งลูกค้า
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          {error}
        </div>
      )}

      {/* Create Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-[24px] bento-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              สร้าง Public Client Review Link
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <datalist id="approval-project-list">
            {projectSuggestions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ชื่อลูกค้า *</label>
              <input
                required
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="เช่น Haksa Coffee Co., Ltd."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">โปรเจกต์</label>
              <input
                type="text"
                list="approval-project-list"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="ชื่อโปรเจกต์ (เชื่อม Scope Guard)"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">รอบที่</label>
              <input
                type="number"
                min={1}
                value={roundNumber}
                onChange={(e) => setRoundNumber(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ชื่อชิ้นงานที่ส่งตรวจ *</label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น Packaging ซองกาแฟดริป รอบ 2"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">
                ลิงก์ไฟล์งาน (Drive / Figma / Frame.io) *
              </label>
              <input
                required
                type="url"
                value={deliverableUrl}
                onChange={(e) => setDeliverableUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-500">โน้ตถึงลูกค้า (สิ่งที่แก้ไข/จุดให้ตรวจ)</label>
            <textarea
              rows={2}
              value={previewNote}
              onChange={(e) => setPreviewNote(e.target.value)}
              placeholder="สรุปสิ่งที่ปรับแก้หรือคำแนะนำให้ลูกค้าตรวจ..."
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full bento-subcard px-4 py-2 text-xs text-slate-600 dark:text-[#A1A6B0]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
              style={{ backgroundColor: accentColor }}
            >
              {saving ? "กำลังสร้างลิงก์..." : "สร้างลิงก์อนุมัติ"}
            </button>
          </div>
        </form>
      )}

      {/* Approvals List */}
      {loading && approvals.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-[22px] bento-card p-5 space-y-3"
            >
              <div className="h-4 w-28 rounded-full bg-slate-500/15" />
              <div className="h-5 w-3/4 rounded-lg bg-slate-500/15" />
              <div className="h-3 w-1/2 rounded-lg bg-slate-500/10" />
            </div>
          ))}
        </div>
      ) : (
      <div className="grid gap-3 md:grid-cols-2">
        {approvals.map((item) => {
          const meta = APPROVAL_STATUS_META[item.status];
          const reviewPath = `/review/${item.token}`;
          return (
            <div
              key={item.id}
              className={`rounded-[22px] bento-card p-4 space-y-3 ${
                item.status === "changes_requested"
                  ? "border border-rose-500/45"
                  : item.status === "approved"
                  ? "border border-emerald-500/35"
                  : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {item.status === "approved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : item.status === "changes_requested" ? (
                        <MessageSquareWarning className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {meta.label}
                    </span>
                    <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                      รอบที่ {item.roundNumber}
                    </span>
                    {item.projectTitle && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: `${accentColor}20`,
                          color: accentColor,
                        }}
                      >
                        {item.projectTitle}
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                    ลูกค้า: {item.clientName}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPendingDelete(item)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                  title="ลบลิงก์"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {item.previewNote && (
                <p className="text-xs text-slate-600 dark:text-[#C5C9D2]">
                  {item.previewNote}
                </p>
              )}

              {item.clientComment && (
                <div className="rounded-xl border border-slate-200/70 bg-slate-500/5 p-2.5 text-xs dark:border-white/10">
                  <p className="text-[10px] font-semibold text-slate-500 dark:text-[#8E929B]">
                    ฟีดแบ็กลูกค้า{" "}
                    {item.clientReviewerName
                      ? `(${item.clientReviewerName})`
                      : ""}
                    :
                  </p>
                  <p className="mt-0.5 text-slate-800 dark:text-[#F5F6F8]">
                    {item.clientComment}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 dark:border-white/5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(item)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
                    style={{ backgroundColor: accentColor }}
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3 w-3" />
                        คัดลอกลิงก์แล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        คัดลอกลิงก์ลูกค้า
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyUrl(`portal-${item.id}`, `/portal/${item.token}`)
                    }
                    className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                    title="คัดลอกลิงก์ Client Portal รวมทุกรอบของโปรเจกต์นี้"
                  >
                    {copiedId === `portal-${item.id}` ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        คัดลอก Portal แล้ว
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" />
                        ลิงก์ Portal
                      </>
                    )}
                  </button>

                  <a
                    href={`/portal/${item.token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                  >
                    เปิดหน้า Portal
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setRatingApprovalId(item.id);
                      const fullUrl =
                        getPublicAppOrigin()
                          ? `${getPublicAppOrigin()}${reviewPath}`
                          : item.deliverableUrl;
                      setRatePreset({
                        projectTitle: item.projectTitle || item.clientName,
                        workTitle: item.title,
                        evidenceUrl: fullUrl,
                        revisionRounds: item.roundNumber,
                      });
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      ratedApprovalIds[item.id]
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-amber-500/15 text-amber-600 hover:bg-amber-500/25 dark:text-amber-300"
                    }`}
                    title="ให้คะแนนทีมงาน (Size + ดาว) จากงานชิ้นนี้เข้าหน้าวัดผลทีม"
                  >
                    <Star className="h-3 w-3" />
                    {ratedApprovalIds[item.id] ? "ให้คะแนนแล้ว" : "ให้คะแนนงาน"}
                  </button>
                </div>

                {item.status === "changes_requested" && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => openNextRoundForm(item)}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-medium text-amber-600 hover:bg-amber-500/25 disabled:opacity-50 dark:text-amber-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    ส่งไฟล์รอบที่ {item.roundNumber + 1}
                  </button>
                )}
              </div>

              {nextRoundItem?.id === item.id && (
                <div className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    อัปเดตลิงก์ไฟล์สำหรับรอบที่ {item.roundNumber + 1}
                  </p>
                  <input
                    type="url"
                    value={nextRoundUrl}
                    onChange={(e) => setNextRoundUrl(e.target.value)}
                    placeholder="วางลิงก์ไฟล์ใหม่ (Google Drive / Figma / Frame.io)..."
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                  <input
                    type="text"
                    value={nextRoundNote}
                    onChange={(e) => setNextRoundNote(e.target.value)}
                    placeholder="โน้ตสรุปจุดที่แก้แล้วให้ลูกค้าดู (ไม่บังคับ)"
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNextRoundItem(null)}
                      className="rounded-full bento-subcard px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleConfirmNextRound(item)}
                      className="rounded-full bg-amber-500 px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                    >
                      {busyId === item.id ? "กำลังเปิดรอบ..." : `ยืนยันเปิดรอบที่ ${item.roundNumber + 1}`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="ลบลิงก์ตรวจงานนี้?"
        description={
          pendingDelete
            ? `ต้องการลบลิงก์ตรวจงาน "${pendingDelete.title}" หรือไม่? ลิงก์เดิมที่ส่งให้ลูกค้าจะใช้งานไม่ได้อีก`
            : undefined
        }
        confirmLabel="ลบลิงก์"
        danger
        loading={pendingDelete !== null && busyId === pendingDelete.id}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void executeDelete(pendingDelete);
        }}
      />

      <QuickRateModal
        preset={ratePreset}
        accentColor={accentColor}
        onClose={() => {
          setRatePreset(null);
          setRatingApprovalId(null);
        }}
        onSaved={() => {
          if (ratingApprovalId) {
            setRatedApprovalIds((prev) => ({
              ...prev,
              [ratingApprovalId]: true,
            }));
          }
        }}
      />
    </div>
  );
}
