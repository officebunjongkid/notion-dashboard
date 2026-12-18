"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Star,
} from "lucide-react";
import {
  QuickRateModal,
  type QuickRatePreset,
} from "@/components/performance/QuickRateModal";
import { DEPARTMENT_LABELS, type AppUser, type Department } from "@/types/auth";
import type { DailyReportRecord, DailyReportStatus } from "@/types/phase2";

interface DailyReportsPanelProps {
  currentUser: AppUser;
  mode: "checkin" | "history";
  todayIso: string;
  accentColor: string;
  projectNames: string[];
  refreshSignal: number;
  onCreated?: () => void;
}

const STATUS_META: Record<
  DailyReportStatus,
  { label: string; className: string }
> = {
  submitted: {
    label: "ส่งแล้ว",
    className: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  },
  in_progress: {
    label: "กำลังทำต่อ",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
  blocked: {
    label: "ติดปัญหา / รอตรวจ",
    className: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  },
  approved: {
    label: "เสร็จสิ้น / อนุมัติ",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
};

export function DailyReportsPanel({
  currentUser,
  mode,
  todayIso,
  accentColor,
  projectNames,
  refreshSignal,
  onCreated,
}: DailyReportsPanelProps) {
  const isExec = currentUser.role === "executive";
  const canRate =
    isExec ||
    currentUser.department === "ae" ||
    currentUser.department === "creative";
  const [ratePreset, setRatePreset] = useState<QuickRatePreset | null>(null);
  const [ratedIds, setRatedIds] = useState<Record<string, boolean>>({});

  // Check-in form state
  const [reportDate, setReportDate] = useState(todayIso);
  const [projectTitle, setProjectTitle] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [tomorrowPlan, setTomorrowPlan] = useState("");
  const [status, setStatus] = useState<DailyReportStatus>("submitted");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // History state
  const [reports, setReports] = useState<DailyReportRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState<"all" | Department>("all");

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (isExec && deptFilter !== "all") {
        params.set("department", deptFilter);
      }
      const url = params.toString()
        ? `/api/daily-reports?${params.toString()}`
        : "/api/daily-reports";
      const res = await fetch(url, { cache: "no-store" });
      const json = (await res.json()) as {
        reports?: DailyReportRecord[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "โหลดประวัติส่งงานไม่สำเร็จ");
      }
      setReports(json.reports ?? []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "โหลดประวัติส่งงานไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, [deptFilter, isExec]);

  useEffect(() => {
    if (mode === "history") {
      void fetchReports();
    }
  }, [fetchReports, mode, refreshSignal]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) =>
      [
        r.authorName,
        r.projectTitle ?? "",
        r.taskTitle ?? "",
        r.summary,
        r.tomorrowPlan ?? "",
        r.reportDate,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [reports, searchQuery]);

  async function handleSaveCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!summary.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    setFormSuccess(null);

    try {
      const res = await fetch("/api/daily-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportDate,
          projectTitle: projectTitle.trim() || null,
          taskTitle: taskTitle.trim() || null,
          summary: summary.trim(),
          submissionUrl: submissionUrl.trim() || null,
          tomorrowPlan: tomorrowPlan.trim() || null,
          status,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "บันทึกงานรายวันไม่สำเร็จ");
      }
      setTaskTitle("");
      setSummary("");
      setSubmissionUrl("");
      setTomorrowPlan("");
      setFormSuccess("บันทึกงานรายวันลงฐานข้อมูลเรียบร้อยแล้ว");
      onCreated?.();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "บันทึกงานรายวันไม่สำเร็จ"
      );
    } finally {
      setSaving(false);
    }
  }

  if (mode === "checkin") {
    return (
      <form
        onSubmit={handleSaveCheckin}
        className="rounded-[24px] bento-card p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              <PlusCircle className="h-4 w-4" style={{ color: accentColor }} />
              เช็คอินงานรายวัน (บันทึกตรงลงฐานข้อมูล)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              เหมาะสำหรับงานบัญชี, ประชุมลูกค้า AE, บรีฟครีเอทีฟ หรืองานทั่วไปที่ไม่ได้ผูกการ์ดใน Notion
            </p>
          </div>
          <span className="rounded-full bg-slate-500/10 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
            ผู้ส่ง: {currentUser.fullName}
            {currentUser.fullName.includes("(")
              ? ""
              : ` (${DEPARTMENT_LABELS[currentUser.department].th})`}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              วันที่ส่งงาน
            </label>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[color-scheme:dark]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              โปรเจกต์ (ถ้ามี)
            </label>
            <input
              type="text"
              list="bjk-project-list"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="เลือกหรือพิมพ์ชื่อโปรเจกต์..."
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:text-[#F5F6F8]"
            />
            <datalist id="bjk-project-list">
              {projectNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              สถานะงาน
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DailyReportStatus)}
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="submitted">ส่งแล้ว</option>
              <option value="in_progress">กำลังทำต่อ</option>
              <option value="blocked">ติดปัญหา / รอตรวจ</option>
              <option value="approved">เสร็จสิ้น / อนุมัติ</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
            หัวข้องานวันนี้
          </label>
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="เช่น สรุปเอกสารวางบิลเดือนนี้ / ประชุมบรีฟลูกค้า Mola"
            className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:text-[#F5F6F8]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
            รายละเอียดงานที่ทำวันนี้ *
          </label>
          <textarea
            required
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="สรุปสิ่งที่ทำเสร็จ ความคืบหน้า หรือประเด็นที่ต้องแจ้งทีม..."
            className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:text-[#F5F6F8]"
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              ลิงก์งาน / เอกสาร (ถ้ามี)
            </label>
            <input
              type="url"
              value={submissionUrl}
              onChange={(e) => setSubmissionUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:text-[#F5F6F8]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              แผนงานพรุ่งนี้ (ถ้ามี)
            </label>
            <input
              type="text"
              value={tomorrowPlan}
              onChange={(e) => setTomorrowPlan(e.target.value)}
              placeholder="เช่น ส่งไฟล์รอบ 2 / ติดตามยอดโอน"
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:text-[#F5F6F8]"
            />
          </div>
        </div>

        {formError && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {formError}
          </p>
        )}
        {formSuccess && (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {formSuccess}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !summary.trim()}
            className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="h-3.5 w-3.5" />
            {saving ? "กำลังบันทึก..." : "บันทึกส่งงานรายวัน"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="rounded-[24px] bento-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            <History className="h-4 w-4" style={{ color: accentColor }} />
            ประวัติส่งงานรายวัน ({filteredReports.length} รายการ)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
            {isExec
              ? "สิทธิ์ Executive: ดูประวัติการส่งงานได้ทุกคนในบริษัท"
              : "แสดงประวัติการส่งงานของคุณที่บันทึกไว้ในฐานข้อมูล"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ งาน หรือโปรเจกต์..."
              className="w-60 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>

          {isExec && (
            <select
              value={deptFilter}
              onChange={(e) =>
                setDeptFilter(e.target.value as "all" | Department)
              }
              className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              <option value="all">ทุกแผนก</option>
              <option value="accounting">บัญชี</option>
              <option value="graphic">กราฟิก</option>
              <option value="creative">ครีเอทีฟ</option>
              <option value="ae">AE</option>
              <option value="executive">ผู้บริหาร</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => void fetchReports()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-full bento-input px-3 py-1.5 text-xs text-slate-700 hover:opacity-80 dark:text-[#F5F6F8]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            รีเฟรช
          </button>
        </div>
      </div>

      {loadError && (
        <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {loadError}
        </p>
      )}

      {loading && reports.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          กำลังโหลดประวัติส่งงาน...
        </p>
      ) : filteredReports.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          ยังไม่มีประวัติการส่งงานในเงื่อนไขที่เลือก
        </p>
      ) : (
        <div className="space-y-2.5">
          {filteredReports.map((report) => {
            const meta = STATUS_META[report.status] ?? STATUS_META.submitted;
            return (
              <div
                key={report.id}
                className="rounded-2xl border border-slate-200/70 bg-white/50 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      {report.authorName || "พนักงาน"}
                    </span>
                    <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                      {DEPARTMENT_LABELS[report.department]?.th ?? report.department}
                    </span>
                    {report.projectTitle && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: `${accentColor}20`,
                          color: accentColor,
                        }}
                      >
                        {report.projectTitle}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                    {report.lineSent && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                        LINE ส่งแล้ว
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canRate && (isExec || report.userId !== currentUser.id) && (
                      <button
                        type="button"
                        onClick={() =>
                          setRatePreset({
                            targetUserId: report.userId,
                            targetName: report.authorName,
                            department: report.department,
                            projectTitle: report.projectTitle ?? "",
                            workTitle:
                              report.taskTitle || report.summary.slice(0, 80),
                            evidenceUrl: report.submissionUrl ?? "",
                            revisionRounds: 1,
                            reviewDate: report.reportDate,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                          ratedIds[report.id]
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-amber-500/15 text-amber-600 hover:bg-amber-500/25 dark:text-amber-300"
                        }`}
                        title="ให้คะแนนตรวจงานด่วน (Size + ดาว) เข้าหน้าวัดผลทีม"
                      >
                        <Star className="h-3 w-3" />
                        {ratedIds[report.id] ? "ให้คะแนนแล้ว" : "ให้คะแนน"}
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <Clock className="h-3 w-3" />
                      {report.reportDate}
                    </span>
                  </div>
                </div>

                {report.taskTitle && (
                  <p className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                    {report.taskTitle}
                  </p>
                )}

                <p className="mt-1 whitespace-pre-line text-xs text-slate-600 dark:text-[#C5C9D2]">
                  {report.summary}
                </p>

                {(report.tomorrowPlan || report.submissionUrl) && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2 text-[11px] dark:border-white/5">
                    {report.tomorrowPlan ? (
                      <span className="text-slate-500 dark:text-[#8E929B]">
                        พรุ่งนี้: {report.tomorrowPlan}
                      </span>
                    ) : (
                      <span />
                    )}
                    {report.submissionUrl && /^https?:\/\//i.test(report.submissionUrl.trim()) && (
                      <a
                        href={report.submissionUrl.trim()}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium hover:underline"
                        style={{ color: accentColor }}
                      >
                        เปิดลิงก์งาน
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <QuickRateModal
        preset={ratePreset}
        accentColor={accentColor}
        onClose={() => setRatePreset(null)}
        onSaved={() => {
          const matched = reports.find(
            (r) =>
              r.userId === ratePreset?.targetUserId &&
              r.reportDate === ratePreset?.reviewDate
          );
          if (matched) {
            setRatedIds((prev) => ({ ...prev, [matched.id]: true }));
          }
        }}
      />
    </div>
  );
}
