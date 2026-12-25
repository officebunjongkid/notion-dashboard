"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderKanban,
  LayoutList,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Star,
  Table2,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEPARTMENT_LABELS, type AppUser, type Department } from "@/types/auth";
import {
  WORK_SIZE_META,
  type EmployeePerformanceSummary,
  type EvidenceKind,
  type PerformanceGrade,
  type PerformanceOverviewResponse,
  type PerformancePeriodMode,
  type WorkSize,
} from "@/types/performance";

interface StaffPerformanceViewProps {
  currentUser: AppUser;
  todayIso: string;
  accentColor: string;
  isDark: boolean;
}

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const GRADE_STYLE: Record<
  PerformanceGrade,
  { badge: string; bar: string; ring: string }
> = {
  S: {
    badge: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    bar: "#10b981",
    ring: "border-emerald-500/40",
  },
  A: {
    badge: "bg-sky-500/15 text-sky-500 border-sky-500/30",
    bar: "#0ea5e9",
    ring: "border-sky-500/40",
  },
  B: {
    badge: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    bar: "#f59e0b",
    ring: "border-amber-500/40",
  },
  C: {
    badge: "bg-rose-500/15 text-rose-500 border-rose-500/30",
    bar: "#f43f5e",
    ring: "border-rose-500/40",
  },
};

const EVIDENCE_KIND_META: Record<
  EvidenceKind,
  { label: string; badgeClass: string }
> = {
  rating: {
    label: "คะแนนตรวจงาน",
    badgeClass: "bg-amber-500/15 text-amber-500",
  },
  notion_task: {
    label: "Notion Task",
    badgeClass: "bg-indigo-500/15 text-indigo-400",
  },
  client_approval: {
    label: "Client Review",
    badgeClass: "bg-emerald-500/15 text-emerald-500",
  },
  daily_report: {
    label: "Daily Report",
    badgeClass: "bg-sky-500/15 text-sky-500",
  },
  crm_deal: {
    label: "CRM Deal",
    badgeClass: "bg-violet-500/15 text-violet-400",
  },
  project_margin: {
    label: "Margin / Scope",
    badgeClass: "bg-teal-500/15 text-teal-400",
  },
  accounting_doc: {
    label: "เอกสารบัญชี",
    badgeClass: "bg-cyan-500/15 text-cyan-500",
  },
  attendance: {
    label: "เข้างาน Office/WFH",
    badgeClass: "bg-blue-500/15 text-blue-500",
  },
  flowaccount: {
    label: "FlowAccount",
    badgeClass: "bg-lime-500/15 text-lime-500",
  },
  leave: {
    label: "วันลา (ไม่หักคะแนน)",
    badgeClass: "bg-zinc-500/15 text-zinc-400",
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatThaiDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function StaffPerformanceView({
  currentUser,
  todayIso,
  accentColor,
  isDark,
}: StaffPerformanceViewProps) {
  const defaultYear = Number(todayIso.slice(0, 4)) || 2026;
  const defaultMonth = Number(todayIso.slice(5, 7)) || 1;

  const [mode, setMode] = useState<PerformancePeriodMode>("month");
  const [year, setYear] = useState<number>(defaultYear);
  const [month, setMonth] = useState<number>(defaultMonth);
  const [department, setDepartment] = useState<"all" | Department>("all");

  const [data, setData] = useState<PerformanceOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<"overview" | "evidence">("overview");
  const [evidenceFilter, setEvidenceFilter] = useState<"all" | EvidenceKind>("all");
  const [evidenceView, setEvidenceView] = useState<"grouped" | "table" | "cards">("grouped");
  const [evidenceQuery, setEvidenceQuery] = useState("");
  const [evidenceLimit, setEvidenceLimit] = useState<number>(10);
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});

  // Rating modal state
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [formTargetUserId, setFormTargetUserId] = useState("");
  const [formProjectTitle, setFormProjectTitle] = useState("");
  const [formWorkTitle, setFormWorkTitle] = useState("");
  const [formSize, setFormSize] = useState<WorkSize>("M");
  const [formQualityScore, setFormQualityScore] = useState<number>(5);
  const [formRevisionRounds, setFormRevisionRounds] = useState<number>(1);
  const [formReviewDate, setFormReviewDate] = useState<string>(todayIso);
  const [formEvidenceUrl, setFormEvidenceUrl] = useState("");
  const [formComment, setFormComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Executive-only HR private note state
  const [hrBonus, setHrBonus] = useState("");
  const [hrRaise, setHrRaise] = useState("");
  const [hrGoal, setHrGoal] = useState("");
  const [hrPrivateNote, setHrPrivateNote] = useState("");
  const [savingHrNote, setSavingHrNote] = useState(false);
  const [hrSavedMsg, setHrSavedMsg] = useState<string | null>(null);
  const [microReviewBusyId, setMicroReviewBusyId] = useState<string | null>(null);
  const [microReviewedIds, setMicroReviewedIds] = useState<Record<string, string>>({});

  const fetchPerformance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        mode,
        year: String(year),
        month: String(month),
        department,
      });
      const res = await fetch(`/api/performance?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as PerformanceOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "ไม่สามารถโหลดข้อมูลวัดผลได้");
      }
      setData(json);
      if (!json.canCompareAll && json.employees[0]) {
        setSelectedUserId(json.employees[0].userId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [mode, year, month, department]);

  useEffect(() => {
    void fetchPerformance();
  }, [fetchPerformance]);

  const selectedEmployee: EmployeePerformanceSummary | null = useMemo(() => {
    if (!data) return null;
    if (!data.canCompareAll) return data.employees[0] ?? null;
    if (!selectedUserId) return null;
    return data.employees.find((e) => e.userId === selectedUserId) ?? null;
  }, [data, selectedUserId]);

  const filteredEvidence = useMemo(() => {
    if (!selectedEmployee) return [];
    const q = evidenceQuery.trim().toLowerCase();
    return selectedEmployee.evidence.filter((e) => {
      if (evidenceFilter !== "all" && e.kind !== evidenceFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.projectTitle.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        e.actorName.toLowerCase().includes(q) ||
        e.metricBadge.toLowerCase().includes(q)
      );
    });
  }, [selectedEmployee, evidenceFilter, evidenceQuery]);

  const groupedEvidence = useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        latestDate: string;
        items: typeof filteredEvidence;
        ratingsCount: number;
        tasksCount: number;
      }
    >();
    for (const ev of filteredEvidence) {
      const key =
        ev.projectTitle && ev.projectTitle !== "-"
          ? ev.projectTitle
          : "ทั่วไป / ไม่ระบุโปรเจกต์";
      const existing = map.get(key);
      if (existing) {
        existing.items.push(ev);
        if (ev.date > existing.latestDate) existing.latestDate = ev.date;
        if (ev.kind === "rating") existing.ratingsCount += 1;
        if (ev.kind === "notion_task") existing.tasksCount += 1;
      } else {
        map.set(key, {
          project: key,
          latestDate: ev.date,
          items: [ev],
          ratingsCount: ev.kind === "rating" ? 1 : 0,
          tasksCount: ev.kind === "notion_task" ? 1 : 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.latestDate.localeCompare(a.latestDate)
    );
  }, [filteredEvidence]);

  useEffect(() => {
    // Reset pagination & expand first 2 project groups when switching employee or filter
    setEvidenceLimit(10);
    const initial: Record<string, boolean> = {};
    groupedEvidence.slice(0, 2).forEach((g) => {
      initial[g.project] = true;
    });
    setExpandedProjects(initial);
  }, [selectedUserId, evidenceFilter, evidenceQuery, groupedEvidence]);

  useEffect(() => {
    if (!selectedEmployee) return;
    setHrBonus(selectedEmployee.hrNote?.bonusDecision ?? "");
    setHrRaise(selectedEmployee.hrNote?.raiseDecision ?? "");
    setHrGoal(selectedEmployee.hrNote?.nextYearGoal ?? "");
    setHrPrivateNote(selectedEmployee.hrNote?.privateNote ?? "");
    setHrSavedMsg(null);
  }, [selectedEmployee]);

  async function handleSaveHrNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEmployee || !data?.canCompareAll) return;
    setSavingHrNote(true);
    setHrSavedMsg(null);
    try {
      const res = await fetch("/api/performance/hr-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: selectedEmployee.userId,
          targetName: selectedEmployee.fullName,
          year: data.year,
          bonusDecision: hrBonus,
          raiseDecision: hrRaise,
          nextYearGoal: hrGoal,
          privateNote: hrPrivateNote,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "บันทึกไม่สำเร็จ");
      setHrSavedMsg("บันทึกโน้ต HR แล้ว");
      await fetchPerformance();
    } catch (err) {
      setHrSavedMsg(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSavingHrNote(false);
    }
  }

  function openRatingModal(presetUserId?: string) {
    const defaultTarget =
      presetUserId ||
      selectedEmployee?.userId ||
      data?.members.find((m) => m.department === "graphic")?.id ||
      data?.members[0]?.id ||
      "";
    setFormTargetUserId(defaultTarget);
    setFormProjectTitle("");
    setFormWorkTitle("");
    setFormSize("M");
    setFormQualityScore(5);
    setFormRevisionRounds(1);
    setFormReviewDate(todayIso);
    setFormEvidenceUrl("");
    setFormComment("");
    setFormError(null);
    setRatingModalOpen(true);
  }

  async function handleSaveRating(e: React.FormEvent) {
    e.preventDefault();
    if (!formTargetUserId || !formWorkTitle.trim()) {
      setFormError("กรุณาเลือกพนักงานและระบุชื่องาน");
      return;
    }
    const targetMember = data?.members.find((m) => m.id === formTargetUserId);
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: formTargetUserId,
          targetName: targetMember?.fullName ?? "",
          department: targetMember?.department ?? "graphic",
          reviewDate: formReviewDate,
          projectTitle: formProjectTitle.trim(),
          workTitle: formWorkTitle.trim(),
          size: formSize,
          qualityScore: formQualityScore,
          revisionRounds: formRevisionRounds,
          evidenceUrl: formEvidenceUrl.trim(),
          comment: formComment.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "บันทึกไม่สำเร็จ");
      setRatingModalOpen(false);
      await fetchPerformance();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMicroReview(
    ev: EmployeePerformanceSummary["evidence"][number],
    preset: "pass" | "minor" | "major"
  ) {
    if (!selectedEmployee || !data?.canReview || microReviewBusyId) return;
    const cfg =
      preset === "pass"
        ? { qualityScore: 5, revisionRounds: 1, comment: "ผ่านรอบแรก (Quick Micro-Review)", tag: "ผ่านรอบแรก ★5" }
        : preset === "minor"
        ? { qualityScore: 4, revisionRounds: 2, comment: "แก้เล็กน้อย (Quick Micro-Review)", tag: "แก้เล็กน้อย ★4" }
        : { qualityScore: 2, revisionRounds: 4, comment: "แก้หนัก (Quick Micro-Review)", tag: "แก้หนัก ★2" };

    setMicroReviewBusyId(ev.id);
    try {
      const res = await fetch("/api/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: selectedEmployee.userId,
          targetName: selectedEmployee.fullName,
          department: selectedEmployee.department,
          reviewDate: ev.date,
          projectTitle: ev.projectTitle === "-" ? "" : ev.projectTitle,
          workTitle: ev.title,
          size: "M" as WorkSize,
          qualityScore: cfg.qualityScore,
          revisionRounds: cfg.revisionRounds,
          evidenceUrl: ev.url && ev.url.startsWith("http") ? ev.url : "",
          comment: cfg.comment,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "บันทึกคะแนนไม่สำเร็จ");
      setMicroReviewedIds((prev) => ({ ...prev, [ev.id]: cfg.tag }));
      await fetchPerformance();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกคะแนนไม่สำเร็จ");
    } finally {
      setMicroReviewBusyId(null);
    }
  }

  async function handleDeleteRating(evidenceId: string) {
    if (!evidenceId.startsWith("rating-")) return;
    const rawId = evidenceId.slice("rating-".length);
    if (!window.confirm("ต้องการลบรายการคะแนนตรวจงานนี้ใช่หรือไม่?")) return;
    try {
      const res = await fetch(`/api/performance/${encodeURIComponent(rawId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error || "ลบไม่สำเร็จ");
      }
      await fetchPerformance();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    }
  }

  function handleExportEmployeePdf(emp: EmployeePerformanceSummary) {
    if (!data) return;
    const win = window.open("", "_blank", "width=960,height=780");
    if (!win) {
      window.alert("กรุณาอนุญาต Pop-up เพื่อพิมพ์/บันทึกเป็น PDF");
      return;
    }

    const trendRows = emp.monthlyTrend
      .filter((t) => t.hasData)
      .map(
        (t) => `
          <tr>
            <td>${escapeHtml(t.label)} ${data.year}</td>
            <td style="text-align:center;font-weight:700">${t.totalScore}</td>
            <td style="text-align:center">${t.qualityScore}</td>
            <td style="text-align:center">${t.outputScore}</td>
            <td style="text-align:center">${t.onTimeScore}</td>
            <td style="text-align:center">${t.disciplineScore}</td>
            <td style="text-align:center">${t.weightedPoints} pt</td>
          </tr>`
      )
      .join("");

    const evidenceRows = emp.evidence
      .slice(0, 60)
      .map(
        (ev) => `
          <tr>
            <td>${escapeHtml(formatThaiDate(ev.date))}</td>
            <td>${escapeHtml(EVIDENCE_KIND_META[ev.kind].label)}</td>
            <td><strong>${escapeHtml(ev.title)}</strong><br/><span style="color:#64748b;font-size:11px">${escapeHtml(ev.projectTitle)}</span></td>
            <td>${escapeHtml(ev.metricBadge)}</td>
            <td>${escapeHtml(ev.detail)}<br/><span style="color:#64748b;font-size:11px">โดย: ${escapeHtml(ev.actorName)}</span></td>
          </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>ใบสรุปผลการทำงาน - ${escapeHtml(emp.fullName)} (${escapeHtml(data.periodLabel)})</title>
  <style>
    body { font-family: "Sarabun", "Noto Sans Thai", system-ui, sans-serif; color: #0f172a; padding: 28px; max-width: 900px; margin: 0 auto; font-size: 13px; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    h2 { margin: 22px 0 8px; font-size: 15px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { color: #475569; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 16px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; }
    .card .label { font-size: 11px; color: #64748b; }
    .card .val { font-size: 20px; font-weight: 700; margin-top: 2px; }
    .rec { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 600; }
    .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 36px; }
    .sign-box { border-top: 1px solid #94a3b8; padding-top: 8px; text-align: center; color: #475569; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>ใบสรุปผลการทำงานและหลักฐานประกอบการประเมิน (Performance Scorecard)</h1>
  <div class="meta">
    พนักงาน: <strong>${escapeHtml(emp.fullName)}</strong> • แผนก: <strong>${escapeHtml(DEPARTMENT_LABELS[emp.department].th)}</strong> • ช่วงเวลา: <strong>${escapeHtml(data.periodLabel)}</strong> • พิมพ์เมื่อ: ${escapeHtml(formatThaiDate(todayIso))}
  </div>

  <div class="grid">
    <div class="card"><div class="label">คะแนนรวม / เกรด</div><div class="val">${emp.totalScore} (${emp.grade})</div></div>
    <div class="card"><div class="label">Quality (30%)</div><div class="val">${emp.qualityScore}</div></div>
    <div class="card"><div class="label">Output (25%)</div><div class="val">${emp.outputScore} (${emp.weightedPoints}pt)</div></div>
    <div class="card"><div class="label">On-Time (25%)</div><div class="val">${emp.onTimeScore}</div></div>
    <div class="card"><div class="label">Discipline (20%)</div><div class="val">${emp.disciplineScore}</div></div>
  </div>

  <div class="rec">
    <strong>ข้อเสนอแนะสำหรับ HR / ผู้บริหาร:</strong> ${escapeHtml(emp.hrRecommendation)}<br/>
    <span style="color:#475569;font-size:12px">
      วันทำงานจริง: ${emp.workingDays} วัน (หักวันลา ${emp.leaveDays} วัน) • งานเสร็จ: ${emp.tasksDone} • เลยกำหนด: ${emp.tasksOverdue} • Daily Reports: ${emp.dailyReportsCount} • คะแนนเฉลี่ยคุณภาพ: ${emp.avgQualityStars ?? "-"} / 5 ★ • เฉลี่ยรอบแก้: ${emp.avgRevisionRounds ?? "-"} รอบ
    </span>
  </div>

  <h2>สรุปพัฒนาการรายเดือน ปี ${data.year}</h2>
  <table>
    <thead><tr><th>เดือน</th><th style="text-align:center">รวม</th><th style="text-align:center">Quality</th><th style="text-align:center">Output</th><th style="text-align:center">On-Time</th><th style="text-align:center">Discipline</th><th style="text-align:center">Weighted Pts</th></tr></thead>
    <tbody>${trendRows || '<tr><td colspan="7" style="text-align:center;color:#94a3b8">ไม่มีข้อมูลรายเดือนในปีนี้</td></tr>'}</tbody>
  </table>

  <h2>หลักฐานการทำงาน (Evidence Log — ${emp.evidence.length} รายการ)</h2>
  <table>
    <thead><tr><th style="width:76px">วันที่</th><th style="width:96px">ประเภท</th><th>งาน / โปรเจกต์</th><th style="width:155px">ตัวชี้วัด</th><th>รายละเอียด / ผู้ตรวจ</th></tr></thead>
    <tbody>${evidenceRows || '<tr><td colspan="5" style="text-align:center;color:#94a3b8">ไม่มีรายการหลักฐานในช่วงเวลานี้</td></tr>'}</tbody>
  </table>

  <div class="sign">
    <div class="sign-box">ลงชื่อพนักงานรับทราบ (${escapeHtml(emp.fullName)})</div>
    <div class="sign-box">ลงชื่อผู้ประเมิน / ผู้บริหาร (${escapeHtml(currentUser.fullName)})</div>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  const axisColor = isDark ? "#94a3b8" : "#64748b";
  const gridColor = isDark ? "rgba(148,163,184,0.14)" : "rgba(15,23,42,0.08)";

  const comparisonChartData = useMemo(() => {
    if (!data) return [];
    return data.employees.map((e) => ({
      name: e.fullName.split("(")[0].trim().slice(0, 14),
      fullName: e.fullName,
      userId: e.userId,
      total: e.totalScore,
      quality: e.qualityScore,
      output: e.outputScore,
      onTime: e.onTimeScore,
      discipline: e.disciplineScore,
      grade: e.grade,
    }));
  }, [data]);

  return (
    <div className="space-y-5">
      {/* Header & Period Controls */}
      <div className="bento-card rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            {selectedEmployee && data?.canCompareAll && (
              <button
                type="button"
                onClick={() => {
                  setSelectedUserId(null);
                  setEvidenceFilter("all");
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 bg-black/5 hover:bg-black/10 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
                title="กลับหน้าเปรียบเทียบทีม"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5" style={{ color: accentColor }} />
                <h2 className="text-lg font-bold tracking-tight">
                  {selectedEmployee
                    ? `ผลงาน & หลักฐาน: ${selectedEmployee.fullName}`
                    : "วัดผลการทำงานทีม (Staff Performance & Evidence)"}
                </h2>
              </div>
              <p className="mt-0.5 text-xs opacity-70">
                ปรับน้ำหนัก KPI ตามตำแหน่งอัตโนมัติ (Graphic • Creative • AE • Accounting) — หักวันลาอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switch: Month / Year */}
            <div className="inline-flex rounded-xl border border-black/10 p-0.5 dark:border-white/10">
              <button
                type="button"
                onClick={() => setMode("month")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "month"
                    ? "text-white shadow-sm"
                    : "opacity-70 hover:opacity-100"
                }`}
                style={mode === "month" ? { backgroundColor: accentColor } : undefined}
              >
                รายเดือน
              </button>
              <button
                type="button"
                onClick={() => setMode("year")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "year"
                    ? "text-white shadow-sm"
                    : "opacity-70 hover:opacity-100"
                }`}
                style={mode === "year" ? { backgroundColor: accentColor } : undefined}
              >
                รายปี
              </button>
            </div>

            {/* Month Selector */}
            {mode === "month" && (
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-xl border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-medium dark:border-white/10 dark:bg-zinc-900/70"
              >
                {THAI_MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
            )}

            {/* Year Selector */}
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-xl border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-medium dark:border-white/10 dark:bg-zinc-900/70"
            >
              {(data?.availableYears ?? [defaultYear - 1, defaultYear, defaultYear + 1]).map(
                (y) => (
                  <option key={y} value={y}>
                    ปี {y}
                  </option>
                )
              )}
            </select>

            {/* Department Filter (Executive only & Overview mode) */}
            {data?.canCompareAll && !selectedEmployee && (
              <select
                value={department}
                onChange={(e) =>
                  setDepartment(e.target.value as "all" | Department)
                }
                className="rounded-xl border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-medium dark:border-white/10 dark:bg-zinc-900/70"
              >
                <option value="all">ทุกแผนก</option>
                <option value="graphic">Graphic</option>
                <option value="creative">Creative</option>
                <option value="ae">AE</option>
                <option value="accounting">Accounting</option>
                <option value="executive">Executive</option>
              </select>
            )}

            {/* Quick Rate Button */}
            {data?.canReview && (
              <button
                type="button"
                onClick={() => openRatingModal(selectedEmployee?.userId)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <Plus className="h-3.5 w-3.5" />
                บันทึกคะแนนตรวจงาน
              </button>
            )}

            {/* Export PDF (when viewing employee) */}
            {selectedEmployee && (
              <button
                type="button"
                onClick={() => handleExportEmployeePdf(selectedEmployee)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
              >
                <Printer className="h-3.5 w-3.5" />
                Export PDF
              </button>
            )}

            <button
              type="button"
              onClick={() => void fetchPerformance()}
              disabled={loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-black/10 hover:bg-black/5 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/10"
              title="รีเฟรช"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="bento-card rounded-3xl p-10 text-center text-sm opacity-70">
          กำลังคำนวณคะแนนและรวบรวมหลักฐาน...
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW 1: TEAM COMPARISON OVERVIEW (Executive)                         */}
      {/* ==================================================================== */}
      {data && !selectedEmployee && (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="bento-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs opacity-70">
                <span>คะแนนเฉลี่ยทีม ({data.periodLabel})</span>
                <BarChart3 className="h-4 w-4" style={{ color: accentColor }} />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.teamSummary.avgScore}
                <span className="ml-1 text-xs font-normal opacity-60">/ 100</span>
              </div>
              <div className="mt-1 text-[11px] opacity-65">
                จากพนักงาน {data.employees.length} คน
              </div>
            </div>

            <div className="bento-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs opacity-70">
                <span>Top Performer</span>
                <Award className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 truncate text-lg font-bold text-emerald-500">
                {data.teamSummary.topPerformerName ?? "-"}
              </div>
              <div className="mt-1 text-[11px] opacity-65">
                คะแนนสูงสุด: {data.teamSummary.topPerformerScore} / 100
              </div>
            </div>

            <div className="bento-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs opacity-70">
                <span>Weighted Output รวม</span>
                <CheckCircle2 className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.teamSummary.totalWeightedPoints}
                <span className="ml-1 text-xs font-normal opacity-60">pts</span>
              </div>
              <div className="mt-1 text-[11px] opacity-65">
                บันทึกตรวจงาน {data.teamSummary.totalRatingsCount} ชิ้น
              </div>
            </div>

            <div className="bento-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs opacity-70">
                <span>ต้อง Coaching (&lt; 70)</span>
                <Users className="h-4 w-4 text-rose-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.teamSummary.needsCoachingCount}
                <span className="ml-1 text-xs font-normal opacity-60">คน</span>
              </div>
              <div className="mt-1 text-[11px] opacity-65">
                เกณฑ์: S ≥ 90 • A ≥ 80 • B ≥ 70
              </div>
            </div>
          </div>

          {/* Comparison Bar Chart */}
          {comparisonChartData.length > 0 && (
            <div className="bento-card rounded-3xl p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">
                    เปรียบเทียบคะแนนรวมรายบุคคล — {data.periodLabel}
                  </h3>
                  <p className="text-xs opacity-65">
                    คลิกชื่อพนักงานในตารางด้านล่างเพื่อดูกราฟ 12 เดือนและหลักฐานรายชิ้น
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonChartData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#18181b" : "#ffffff",
                        border: "1px solid rgba(148,163,184,0.25)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="total" name="คะแนนรวม (0-100)" radius={[8, 8, 0, 0]}>
                      {comparisonChartData.map((entry) => (
                        <Cell
                          key={entry.userId}
                          fill={GRADE_STYLE[entry.grade].bar}
                          cursor="pointer"
                          onClick={() => setSelectedUserId(entry.userId)}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Team Comparison Table */}
          <div className="bento-card overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.03]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">#</th>
                    <th className="px-4 py-3 font-semibold">พนักงาน / แผนก</th>
                    <th className="px-3 py-3 text-center font-semibold">เกรด</th>
                    <th className="px-3 py-3 text-center font-semibold">คะแนนรวม</th>
                    <th className="px-3 py-3 text-center font-semibold">Quality (30%)</th>
                    <th className="px-3 py-3 text-center font-semibold">Output (25%)</th>
                    <th className="px-3 py-3 text-center font-semibold">On-Time (25%)</th>
                    <th className="px-3 py-3 text-center font-semibold">Discipline (20%)</th>
                    <th className="px-3 py-3 text-center font-semibold">Pts / ลา</th>
                    <th className="px-4 py-3 text-right font-semibold">หลักฐาน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {data.employees.map((emp, idx) => (
                    <tr
                      key={emp.userId}
                      onClick={() => setSelectedUserId(emp.userId)}
                      className="cursor-pointer transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                    >
                      <td className="px-4 py-3 font-semibold opacity-60">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                          <span>{emp.fullName}</span>
                          {emp.lowDataWarning && (
                            <span
                              className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500"
                              title="หลักฐานน้อยกว่า 3 ชิ้นในช่วงเวลานี้"
                            >
                              ข้อมูลน้อย
                            </span>
                          )}
                          <span
                            className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-medium opacity-70 dark:bg-white/10"
                            title="สัดส่วนเสาคะแนนที่มีข้อมูลจริงในช่วงเวลานี้"
                          >
                            ข้อมูล {emp.dataCoveragePct}%
                          </span>
                        </div>
                        <div className="text-[11px] opacity-60">
                          {DEPARTMENT_LABELS[emp.department].th}
                          {emp.avgQualityStars !== null && (
                            <span className="ml-2 text-amber-500">
                              ★ {emp.avgQualityStars}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold ${
                            GRADE_STYLE[emp.grade].badge
                          }`}
                        >
                          {emp.grade}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="text-sm font-bold">{emp.totalScore}</div>
                        {emp.prevPeriodDelta !== null && (
                          <div
                            className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${
                              emp.prevPeriodDelta >= 0
                                ? "text-emerald-500"
                                : "text-rose-500"
                            }`}
                          >
                            {emp.prevPeriodDelta >= 0 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                            {emp.prevPeriodDelta >= 0 ? "+" : ""}
                            {emp.prevPeriodDelta}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center font-medium">
                        {emp.qualityScore}
                      </td>
                      <td className="px-3 py-3 text-center font-medium">
                        {emp.outputScore}
                      </td>
                      <td className="px-3 py-3 text-center font-medium">
                        {emp.onTimeScore}
                        {emp.tasksOverdue > 0 && (
                          <div className="text-[10px] text-rose-500">
                            เลย {emp.tasksOverdue}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center font-medium">
                        {emp.disciplineScore}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="font-semibold">{emp.weightedPoints} pt</div>
                        <div className="text-[10px] opacity-60">
                          ลา {emp.leaveDays} วัน
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${accentColor}1f`,
                            color: accentColor,
                          }}
                        >
                          ดูละเอียด ({emp.evidence.length})
                        </span>
                      </td>
                    </tr>
                  ))}
                  {data.employees.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center opacity-60">
                        ไม่พบพนักงานในตัวกรองที่เลือก
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* VIEW 2: EMPLOYEE DEEP-DIVE + 12-MONTH TREND + EVIDENCE LOG           */}
      {/* ==================================================================== */}
      {data && selectedEmployee && (
        <>
          {/* Employee Score Banner */}
          <div
            className={`bento-card rounded-3xl border p-5 ${
              GRADE_STYLE[selectedEmployee.grade].ring
            }`}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border ${
                    GRADE_STYLE[selectedEmployee.grade].badge
                  }`}
                >
                  <span className="text-2xl font-black leading-none">
                    {selectedEmployee.grade}
                  </span>
                  <span className="mt-1 text-[11px] font-semibold">
                    {selectedEmployee.totalScore}/100
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold">
                      {selectedEmployee.fullName}
                    </h3>
                    <span className="rounded-lg bg-black/5 px-2 py-0.5 text-[11px] font-semibold dark:bg-white/10">
                      {DEPARTMENT_LABELS[selectedEmployee.department].th}
                    </span>
                    <span className="rounded-lg bg-black/5 px-2 py-0.5 text-[11px] opacity-75 dark:bg-white/10">
                      {data.periodLabel}
                    </span>
                    {selectedEmployee.lowDataWarning && (
                      <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-500">
                        ข้อมูลน้อย (&lt; 3 ชิ้น)
                      </span>
                    )}
                    <span
                      className="rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-500"
                      title="คำนวณคะแนนจากเฉพาะเสาที่มีข้อมูลจริง (Dynamic Normalization)"
                    >
                      Data Coverage {selectedEmployee.dataCoveragePct}%
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium">
                    {selectedEmployee.hrRecommendation}
                  </p>
                  <p className="mt-0.5 text-xs opacity-65">
                    วันทำงานจริง {selectedEmployee.workingDays} วัน (หักวันลา{" "}
                    {selectedEmployee.leaveDays} วัน) • เข้างาน{" "}
                    {selectedEmployee.attendanceDays} วัน (
                    {selectedEmployee.attendanceHours} ชม.) • หลักฐานทั้งหมด{" "}
                    {selectedEmployee.evidence.length} รายการ
                  </p>
                </div>
              </div>

              {selectedEmployee.prevPeriodDelta !== null && (
                <div className="rounded-2xl border border-black/10 px-4 py-2.5 text-right dark:border-white/10">
                  <div className="text-[11px] opacity-65">เทียบช่วงก่อนหน้า</div>
                  <div
                    className={`mt-0.5 flex items-center justify-end gap-1 text-lg font-bold ${
                      selectedEmployee.prevPeriodDelta >= 0
                        ? "text-emerald-500"
                        : "text-rose-500"
                    }`}
                  >
                    {selectedEmployee.prevPeriodDelta >= 0 ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
                    )}
                    {selectedEmployee.prevPeriodDelta >= 0 ? "+" : ""}
                    {selectedEmployee.prevPeriodDelta} คะแนน
                  </div>
                </div>
              )}
            </div>

            {/* 4 Pillars Breakdown (Role-Based Weights) */}
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="text-[11px] opacity-70">
                  {selectedEmployee.pillarConfig.qualityLabel} (
                  {selectedEmployee.pillarConfig.qualityWeight}%)
                </div>
                <div className="mt-1 text-xl font-bold">
                  {selectedEmployee.qualityScore}
                </div>
                <div className="mt-1 text-[11px] opacity-65">
                  {selectedEmployee.qualityDetailText}
                </div>
              </div>

              <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="text-[11px] opacity-70">
                  {selectedEmployee.pillarConfig.outputLabel} (
                  {selectedEmployee.pillarConfig.outputWeight}%)
                </div>
                <div className="mt-1 text-xl font-bold">
                  {selectedEmployee.outputScore}
                </div>
                <div className="mt-1 text-[11px] opacity-65">
                  {selectedEmployee.outputDetailText}
                </div>
              </div>

              <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="text-[11px] opacity-70">
                  {selectedEmployee.pillarConfig.onTimeLabel} (
                  {selectedEmployee.pillarConfig.onTimeWeight}%)
                </div>
                <div className="mt-1 text-xl font-bold">
                  {selectedEmployee.onTimeScore}
                </div>
                <div className="mt-1 text-[11px] opacity-65">
                  {selectedEmployee.onTimeDetailText}
                </div>
              </div>

              <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="text-[11px] opacity-70">
                  {selectedEmployee.pillarConfig.disciplineLabel} (
                  {selectedEmployee.pillarConfig.disciplineWeight}%)
                </div>
                <div className="mt-1 text-xl font-bold">
                  {selectedEmployee.disciplineScore}
                </div>
                <div className="mt-1 text-[11px] opacity-65">
                  {selectedEmployee.disciplineDetailText}
                </div>
              </div>
            </div>

            {/* Deep-Dive Sub-Tabs */}
            <div className="mt-4 flex items-center gap-2 border-t border-black/10 pt-3.5 dark:border-white/10">
              <button
                type="button"
                onClick={() => setDetailTab("overview")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  detailTab === "overview"
                    ? "text-white shadow-sm"
                    : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                }`}
                style={
                  detailTab === "overview"
                    ? { backgroundColor: accentColor }
                    : undefined
                }
              >
                <Calendar className="h-3.5 w-3.5" />
                ภาพรวม & เทรนด์ 12 เดือน
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("evidence")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  detailTab === "evidence"
                    ? "text-white shadow-sm"
                    : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                }`}
                style={
                  detailTab === "evidence"
                    ? { backgroundColor: accentColor }
                    : undefined
                }
              >
                <ClipboardList className="h-3.5 w-3.5" />
                คลังหลักฐาน ({selectedEmployee.evidence.length})
              </button>
            </div>
          </div>

          {/* TAB 1: 12-Month Trend Chart + Executive Private HR Note */}
          {detailTab === "overview" && (
            <div className="space-y-4">
              <div className="bento-card rounded-3xl p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" style={{ color: accentColor }} />
                    <h3 className="text-sm font-bold">
                      พัฒนาการรายเดือนทั้งปี {data.year}
                    </h3>
                  </div>
                  <span className="text-[11px] opacity-65">
                    ใช้ดูความสม่ำเสมอตลอดปีประกอบการปรับเงินเดือน/โบนัส
                  </span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={selectedEmployee.monthlyTrend}
                      margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 12 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#18181b" : "#ffffff",
                          border: "1px solid rgba(148,163,184,0.25)",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Line
                        type="monotone"
                        dataKey="totalScore"
                        name="คะแนนรวม"
                        stroke={accentColor}
                        strokeWidth={3}
                        dot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="qualityScore"
                        name={selectedEmployee.pillarConfig.qualityLabel}
                        stroke="#10b981"
                        strokeWidth={1.75}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="outputScore"
                        name={selectedEmployee.pillarConfig.outputLabel}
                        stroke="#0ea5e9"
                        strokeWidth={1.75}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Executive-Only Private HR Decision Note */}
              {data.canCompareAll && (
                <form
                  onSubmit={handleSaveHrNote}
                  className="bento-card rounded-3xl border border-amber-500/25 p-4 sm:p-5"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-amber-500" />
                      <h3 className="text-sm font-bold">
                        บันทึกตัดสินใจ HR ประจำปี {data.year} (Executive Private)
                      </h3>
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                        เฉพาะผู้บริหารเห็น — พนักงานไม่เห็น
                      </span>
                    </div>
                    {selectedEmployee.hrNote?.updatedAt && (
                      <span className="text-[11px] opacity-60">
                        อัปเดตล่าสุด {formatThaiDate(selectedEmployee.hrNote.updatedAt)} โดย{" "}
                        {selectedEmployee.hrNote.updatedByName}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold">การตัดสินใจโบนัส</label>
                      <input
                        type="text"
                        value={hrBonus}
                        onChange={(e) => setHrBonus(e.target.value)}
                        placeholder="เช่น โบนัส 1.5 เดือน"
                        className="w-full rounded-xl border border-black/15 bg-white/70 px-3 py-2 dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">ปรับเงินเดือน / ตำแหน่ง</label>
                      <input
                        type="text"
                        value={hrRaise}
                        onChange={(e) => setHrRaise(e.target.value)}
                        placeholder="เช่น ปรับฐาน +8% / เลื่อนเป็น Senior"
                        className="w-full rounded-xl border border-black/15 bg-white/70 px-3 py-2 dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">เป้าหมายปีหน้า</label>
                      <input
                        type="text"
                        value={hrGoal}
                        onChange={(e) => setHrGoal(e.target.value)}
                        placeholder="เช่น คุมรอบแก้เฉลี่ย <= 1.5 รอบ"
                        className="w-full rounded-xl border border-black/15 bg-white/70 px-3 py-2 dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                  </div>

                  <div className="mt-3 text-xs">
                    <label className="mb-1 block font-semibold">โน้ตส่วนตัวผู้บริหาร / เหตุผลประกอบ</label>
                    <textarea
                      rows={2}
                      value={hrPrivateNote}
                      onChange={(e) => setHrPrivateNote(e.target.value)}
                      placeholder="บันทึกเหตุผลประกอบการตัดสินใจ HR เก็บเป็นประวัติ..."
                      className="w-full rounded-xl border border-black/15 bg-white/70 px-3 py-2 dark:border-white/15 dark:bg-zinc-900/70"
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-3">
                    {hrSavedMsg && (
                      <span className="text-xs font-medium text-emerald-500">
                        {hrSavedMsg}
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={savingHrNote}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingHrNote ? "กำลังบันทึก..." : "บันทึก HR Note"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: Evidence Log (Grouped / Table / Cards + Search + Pagination) */}
          {detailTab === "evidence" && (
            <div className="bento-card rounded-3xl p-4 sm:p-5">
              {/* Toolbar: Search + View Switcher */}
              <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      value={evidenceQuery}
                      onChange={(e) => setEvidenceQuery(e.target.value)}
                      placeholder="ค้นหาโปรเจกต์, ชื่องาน, ผู้ตรวจ..."
                      className="w-full rounded-xl border border-black/10 bg-white/70 py-1.5 pl-8 pr-3 text-xs dark:border-white/10 dark:bg-zinc-900/70"
                    />
                  </div>
                  <span className="text-xs opacity-65">
                    พบ {filteredEvidence.length} รายการ ({groupedEvidence.length} โปรเจกต์)
                  </span>
                </div>

                {/* 3 View Modes */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-black/10 p-0.5 dark:border-white/10">
                    {(
                      [
                        ["grouped", "กรุ๊ปโปรเจกต์", FolderKanban],
                        ["table", "ตาราง", Table2],
                        ["cards", "การ์ด", LayoutList],
                      ] as const
                    ).map(([v, label, Icon]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setEvidenceView(v)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          evidenceView === v
                            ? "text-white shadow-sm"
                            : "opacity-70 hover:opacity-100"
                        }`}
                        style={
                          evidenceView === v
                            ? { backgroundColor: accentColor }
                            : undefined
                        }
                      >
                        <Icon className="h-3 w-3" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {evidenceView === "grouped" && groupedEvidence.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allOpen = groupedEvidence.every(
                          (g) => expandedProjects[g.project]
                        );
                        if (allOpen) {
                          setExpandedProjects({});
                        } else {
                          const next: Record<string, boolean> = {};
                          groupedEvidence.forEach((g) => {
                            next[g.project] = true;
                          });
                          setExpandedProjects(next);
                        }
                      }}
                      className="rounded-xl border border-black/10 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                    >
                      {groupedEvidence.every((g) => expandedProjects[g.project])
                        ? "พับทั้งหมด"
                        : "กางทั้งหมด"}
                    </button>
                  )}
                </div>
              </div>

              {/* Kind Filter Pills */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "ทั้งหมด"],
                    ["rating", "คะแนนตรวจงาน"],
                    ["notion_task", "Notion Tasks"],
                    ["client_approval", "Client Reviews"],
                    ["crm_deal", "CRM Deals"],
                    ["project_margin", "Margins"],
                    ["accounting_doc", "เอกสารบัญชี"],
                    ["daily_report", "Daily Reports"],
                    ["leave", "วันลา"],
                  ] as Array<["all" | EvidenceKind, string]>
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEvidenceFilter(k)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      evidenceFilter === k
                        ? "text-white"
                        : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/10"
                    }`}
                    style={
                      evidenceFilter === k
                        ? { backgroundColor: accentColor }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredEvidence.length === 0 && (
                <div className="rounded-2xl border border-dashed border-black/15 p-8 text-center text-xs opacity-65 dark:border-white/15">
                  ยังไม่มีหลักฐานที่ตรงกับตัวกรอง — กด &ldquo;บันทึกคะแนนตรวจงาน&rdquo; เพื่อเพิ่มหลักฐานชิ้นงาน
                </div>
              )}

              {/* VIEW A: GROUPED BY PROJECT (Accordion) */}
              {filteredEvidence.length > 0 && evidenceView === "grouped" && (
                <div className="space-y-2.5">
                  {groupedEvidence.slice(0, evidenceLimit).map((group) => {
                    const isOpen = Boolean(expandedProjects[group.project]);
                    return (
                      <div
                        key={group.project}
                        className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProjects((prev) => ({
                              ...prev,
                              [group.project]: !prev[group.project],
                            }))
                          }
                          className="flex w-full items-center justify-between gap-2 bg-black/[0.02] px-3.5 py-2.5 text-left transition hover:bg-black/[0.04] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 shrink-0 opacity-65" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 opacity-65" />
                            )}
                            <span className="truncate text-sm font-bold">
                              {group.project}
                            </span>
                            <span className="shrink-0 rounded-md bg-black/10 px-2 py-0.5 text-[10px] font-semibold dark:bg-white/10">
                              {group.items.length} รายการ
                            </span>
                            {group.ratingsCount > 0 && (
                              <span className="hidden shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-500 sm:inline">
                                ตรวจงาน {group.ratingsCount}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-mono text-[11px] opacity-60">
                            ล่าสุด {formatThaiDate(group.latestDate)}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="divide-y divide-black/5 px-3.5 dark:divide-white/5">
                            {group.items.map((ev) => (
                              <div
                                key={ev.id}
                                className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[11px] opacity-60">
                                      {formatThaiDate(ev.date)}
                                    </span>
                                    <span
                                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                        EVIDENCE_KIND_META[ev.kind].badgeClass
                                      }`}
                                    >
                                      {EVIDENCE_KIND_META[ev.kind].label}
                                    </span>
                                    <span className="text-xs font-semibold">
                                      {ev.title}
                                    </span>
                                    <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-medium dark:bg-white/10">
                                      {ev.metricBadge}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] opacity-70">
                                    {ev.detail}{" "}
                                    <span className="opacity-60">
                                      — โดย {ev.actorName}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                  {data.canReview &&
                                    (ev.kind === "daily_report" ||
                                      ev.kind === "notion_task") &&
                                    (microReviewedIds[ev.id] ? (
                                      <span className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-500">
                                        ✓ {microReviewedIds[ev.id]}
                                      </span>
                                    ) : (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={microReviewBusyId === ev.id}
                                          onClick={() =>
                                            void handleMicroReview(ev, "pass")
                                          }
                                          className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-600 transition hover:bg-emerald-500/25 disabled:opacity-40 dark:text-emerald-300"
                                          title="ให้คะแนน 5/5 ดาว • แก้ 1 รอบ"
                                        >
                                          👍 ผ่าน
                                        </button>
                                        <button
                                          type="button"
                                          disabled={microReviewBusyId === ev.id}
                                          onClick={() =>
                                            void handleMicroReview(ev, "minor")
                                          }
                                          className="rounded-lg bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-600 transition hover:bg-amber-500/25 disabled:opacity-40 dark:text-amber-300"
                                          title="ให้คะแนน 4/5 ดาว • แก้ 2 รอบ"
                                        >
                                          ✏️ แก้น้อย
                                        </button>
                                        <button
                                          type="button"
                                          disabled={microReviewBusyId === ev.id}
                                          onClick={() =>
                                            void handleMicroReview(ev, "major")
                                          }
                                          className="rounded-lg bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-500/25 disabled:opacity-40 dark:text-rose-300"
                                          title="ให้คะแนน 2/5 ดาว • แก้ 4 รอบ"
                                        >
                                          ⚠️ แก้หนัก
                                        </button>
                                      </div>
                                    ))}
                                  {ev.url && (
                                    <a
                                      href={ev.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-[11px] font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                                    >
                                      เปิด
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                  {ev.kind === "rating" && data.canReview && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteRating(ev.id)}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                                      title="ลบรายการคะแนนนี้"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {groupedEvidence.length > evidenceLimit && (
                    <div className="flex justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEvidenceLimit((n) => n + 10)}
                        className="rounded-xl border border-black/10 px-4 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                      >
                        ดูเพิ่มอีก ({groupedEvidence.length - evidenceLimit} โปรเจกต์)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW B: COMPACT TABLE */}
              {filteredEvidence.length > 0 && evidenceView === "table" && (
                <div className="space-y-2.5">
                  <div className="max-h-[460px] overflow-auto rounded-2xl border border-black/10 dark:border-white/10">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead className="sticky top-0 z-10 border-b border-black/10 bg-zinc-100/95 backdrop-blur dark:border-white/10 dark:bg-zinc-900/95">
                        <tr>
                          <th className="px-3 py-2 font-semibold">วันที่</th>
                          <th className="px-3 py-2 font-semibold">ประเภท</th>
                          <th className="px-3 py-2 font-semibold">งาน / โปรเจกต์</th>
                          <th className="px-3 py-2 font-semibold">ตัวชี้วัด</th>
                          <th className="px-3 py-2 font-semibold">โดย</th>
                          <th className="px-3 py-2 text-right font-semibold">ลิงก์</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/5 dark:divide-white/5">
                        {filteredEvidence.slice(0, evidenceLimit).map((ev) => (
                          <tr
                            key={ev.id}
                            className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                          >
                            <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] opacity-70">
                              {formatThaiDate(ev.date)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  EVIDENCE_KIND_META[ev.kind].badgeClass
                                }`}
                              >
                                {EVIDENCE_KIND_META[ev.kind].label}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold">{ev.title}</div>
                              <div className="truncate text-[11px] opacity-60">
                                {ev.projectTitle}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-[11px]">
                              {ev.metricBadge}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-[11px] opacity-75">
                              {ev.actorName}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                {ev.url && (
                                  <a
                                    href={ev.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-[11px] font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                                  >
                                    เปิด
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                {ev.kind === "rating" && data.canReview && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteRating(ev.id)}
                                    className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                                    title="ลบ"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {filteredEvidence.length > evidenceLimit && (
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEvidenceLimit((n) => n + 20)}
                        className="rounded-xl border border-black/10 px-4 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                      >
                        โหลดเพิ่มอีก 20 (เหลือ {filteredEvidence.length - evidenceLimit})
                      </button>
                      <button
                        type="button"
                        onClick={() => setEvidenceLimit(filteredEvidence.length)}
                        className="rounded-xl border border-black/10 px-4 py-1.5 text-xs font-semibold opacity-75 hover:opacity-100 dark:border-white/10"
                      >
                        แสดงทั้งหมด
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW C: DETAILED CARDS */}
              {filteredEvidence.length > 0 && evidenceView === "cards" && (
                <div className="space-y-2">
                  {filteredEvidence.slice(0, evidenceLimit).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col gap-2 rounded-2xl border border-black/10 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] opacity-60">
                            {formatThaiDate(ev.date)}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              EVIDENCE_KIND_META[ev.kind].badgeClass
                            }`}
                          >
                            {EVIDENCE_KIND_META[ev.kind].label}
                          </span>
                          <span className="rounded-md bg-black/5 px-2 py-0.5 text-[11px] font-medium dark:bg-white/10">
                            {ev.metricBadge}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold">
                          {ev.title}
                          {ev.projectTitle && ev.projectTitle !== "-" && (
                            <span className="ml-2 text-xs font-normal opacity-65">
                              • {ev.projectTitle}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs opacity-75">
                          {ev.detail}{" "}
                          <span className="opacity-60">— โดย {ev.actorName}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {ev.url && (
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-black/10 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                          >
                            <FileText className="h-3 w-3" />
                            เปิดหลักฐาน
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {ev.kind === "rating" && data.canReview && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteRating(ev.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                            title="ลบรายการคะแนนนี้"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {filteredEvidence.length > evidenceLimit && (
                    <div className="flex justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEvidenceLimit((n) => n + 20)}
                        className="rounded-xl border border-black/10 px-4 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                      >
                        โหลดเพิ่มอีก 20 (เหลือ {filteredEvidence.length - evidenceLimit})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ==================================================================== */}
      {/* 2-CLICK WORK QUALITY & COMPLEXITY RATING MODAL                       */}
      {/* ==================================================================== */}
      {ratingModalOpen && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bento-card w-full max-w-lg rounded-3xl border border-white/15 bg-white p-5 shadow-2xl dark:bg-zinc-950">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  บันทึกคะแนนตรวจงาน (Size + Quality)
                </h3>
                <p className="text-xs opacity-65">
                  เก็บเป็นหลักฐานประเมินผลพร้อมชื่อผู้ตรวจและวันที่อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRatingModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRating} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">พนักงาน *</label>
                  <select
                    value={formTargetUserId}
                    onChange={(e) => setFormTargetUserId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                  >
                    <option value="">-- เลือกพนักงาน --</option>
                    {data.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({DEPARTMENT_LABELS[m.department].th})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">วันที่ตรวจงาน</label>
                  <input
                    type="date"
                    value={formReviewDate}
                    onChange={(e) => setFormReviewDate(e.target.value)}
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">ชื่องานที่ตรวจ *</label>
                  <input
                    type="text"
                    value={formWorkTitle}
                    onChange={(e) => setFormWorkTitle(e.target.value)}
                    placeholder="เช่น Key Visual Packaging V2"
                    required
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">โปรเจกต์</label>
                  <input
                    type="text"
                    value={formProjectTitle}
                    onChange={(e) => setFormProjectTitle(e.target.value)}
                    placeholder="เช่น Haksa Coffee Rebrand"
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                  />
                </div>
              </div>

              {/* Work Size (Complexity Weight) */}
              <div>
                <label className="mb-1.5 block font-semibold">
                  ระดับความยาก / ไซส์งาน (Weighted Output)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(["S", "M", "L", "XL"] as WorkSize[]).map((sz) => {
                    const active = formSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFormSize(sz)}
                        className={`rounded-xl border p-2 text-left transition ${
                          active
                            ? "border-transparent text-white shadow-sm"
                            : "border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
                        }`}
                        style={
                          active ? { backgroundColor: accentColor } : undefined
                        }
                      >
                        <div className="font-bold">{WORK_SIZE_META[sz].label}</div>
                        <div
                          className={`mt-0.5 text-[10px] leading-tight ${
                            active ? "text-white/85" : "opacity-65"
                          }`}
                        >
                          {WORK_SIZE_META[sz].hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quality Stars & Revision Rounds */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold">
                    คะแนนคุณภาพ (1–5 ดาว)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFormQualityScore(star)}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                          star <= formQualityScore
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                            : "border-black/10 opacity-45 dark:border-white/10"
                        }`}
                      >
                        <Star
                          className="h-4 w-4"
                          fill={star <= formQualityScore ? "currentColor" : "none"}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold">
                    จำนวนรอบแก้ก่อนจบ
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={formRevisionRounds}
                    onChange={(e) =>
                      setFormRevisionRounds(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">
                  ลิงก์หลักฐานงาน (Drive / Figma / Review)
                </label>
                <input
                  type="url"
                  value={formEvidenceUrl}
                  onChange={(e) => setFormEvidenceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">
                  คอมเมนต์ / เหตุผลประกอบ (เก็บเป็นหลักฐาน HR)
                </label>
                <textarea
                  rows={2}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder="เช่น ตรงบรีฟรอบแรก แยกไฟล์สะอาด ส่งก่อนกำหนด"
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 dark:border-white/15 dark:bg-zinc-900"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-rose-500/10 p-2.5 text-rose-500">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRatingModalOpen(false)}
                  className="rounded-xl border border-black/15 px-4 py-2 font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl px-4 py-2 font-semibold text-white shadow-sm disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  {submitting ? "กำลังบันทึก..." : "บันทึกคะแนน"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
