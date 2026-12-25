import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { toBangkokDateIso } from "@/lib/date";
import { recordAuditEvent } from "@/lib/audit-log";
import { canViewExecutiveStats } from "@/lib/rbac";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { WorkSessionRecord } from "@/types/attendance";
import type { AppUser, Department } from "@/types/auth";
import type { TaskItem } from "@/types/dashboard";
import type { FlowAccountDataset } from "@/types/executive";
import type { DailyReportRecord, DepartmentItemRecord } from "@/types/phase2";
import type { LeaveRequestRecord, TeamProfileRecord } from "@/types/phase4";
import type {
  ClientApprovalRecord,
  ProjectMarginRecord,
  SalesDealRecord,
} from "@/types/phase5";
import {
  WORK_SIZE_POINTS,
  type CreatePerformanceRatingInput,
  type EmployeePerformanceSummary,
  type ExecutiveHrNoteRecord,
  type MonthlyTrendPoint,
  type PerformanceEvidenceItem,
  type PerformanceGrade,
  type PerformancePeriodMode,
  type PerformanceRatingRecord,
  type RolePillarConfig,
  type WorkSize,
} from "@/types/performance";

const STORE_DEPARTMENT = "accounting";
const STORE_MODULE = "performance_review";
const HR_NOTE_MODULE = "performance_hr_note";

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "performance.local.json")
  : path.join(process.cwd(), "data", "performance.local.json");

const LOCAL_HR_NOTES_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "performance-hr-notes.local.json")
  : path.join(process.cwd(), "data", "performance-hr-notes.local.json");

export const ROLE_PILLAR_CONFIG: Record<Department, RolePillarConfig> = {
  graphic: {
    qualityLabel: "Quality & รอบแก้",
    qualityWeight: 35,
    outputLabel: "Weighted Output (S/M/L/XL)",
    outputWeight: 25,
    onTimeLabel: "On-Time Delivery",
    onTimeWeight: 25,
    disciplineLabel: "Discipline & Handoff",
    disciplineWeight: 15,
  },
  creative: {
    qualityLabel: "Quality ไอเดีย & รอบแก้",
    qualityWeight: 35,
    outputLabel: "Output (Concept / Deck)",
    outputWeight: 25,
    onTimeLabel: "On-Time Delivery",
    onTimeWeight: 20,
    disciplineLabel: "Discipline & Handoff",
    disciplineWeight: 20,
  },
  ae: {
    qualityLabel: "Sales & Win Rate (CRM)",
    qualityWeight: 35,
    outputLabel: "Margin & คุม Scope",
    outputWeight: 25,
    onTimeLabel: "Approval & ตรงเวลา",
    onTimeWeight: 20,
    disciplineLabel: "Discipline & Report",
    disciplineWeight: 20,
  },
  accounting: {
    qualityLabel: "ความครบถ้วนเอกสารบัญชี",
    qualityWeight: 40,
    outputLabel: "ปริมาณงานเอกสาร & ปิดงบ",
    outputWeight: 10,
    onTimeLabel: "ตรงงวดวางบิล & กำหนดส่ง",
    onTimeWeight: 35,
    disciplineLabel: "Discipline & Report",
    disciplineWeight: 15,
  },
  executive: {
    qualityLabel: "Quality & Leadership",
    qualityWeight: 30,
    outputLabel: "Strategic Output",
    outputWeight: 25,
    onTimeLabel: "On-Time Delivery",
    onTimeWeight: 25,
    disciplineLabel: "Discipline & Cadence",
    disciplineWeight: 20,
  },
};

const THAI_MONTH_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const VALID_SIZES = new Set<WorkSize>(["S", "M", "L", "XL"]);

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

async function getSupabaseClient() {
  return isSupabaseAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
}

export function canReviewPerformance(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  return (
    canViewExecutiveStats(user) ||
    user.department === "ae" ||
    user.department === "creative"
  );
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeWorkSize(value: unknown): WorkSize {
  if (typeof value === "string" && VALID_SIZES.has(value as WorkSize)) {
    return value as WorkSize;
  }
  return "M";
}

function sanitizeHttpUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URLs
  }
  return "";
}

function buildSeedRatings(todayIso: string): PerformanceRatingRecord[] {
  const year = todayIso.slice(0, 4);
  const month = todayIso.slice(5, 7);
  const prevMonthNum = Number(month) > 1 ? Number(month) - 1 : 12;
  const prevYear = Number(month) > 1 ? year : String(Number(year) - 1);
  const prevMonth = String(prevMonthNum).padStart(2, "0");
  const nowIso = new Date().toISOString();

  return [
    {
      id: "seed-perf-1",
      targetUserId: "demo-graphic-1",
      targetName: "หมีพูห์ (Graphic)",
      department: "graphic",
      reviewDate: `${year}-${month}-08`,
      projectTitle: "Haksa Coffee Rebrand",
      workTitle: "Key Visual & Packaging Mockup V2",
      size: "L",
      qualityScore: 5,
      revisionRounds: 1,
      evidenceUrl: "https://drive.google.com",
      comment: "ตรงบรีฟตั้งแต่รอบแรก ไฟล์แยกเลเยอร์เรียบร้อย พร้อมส่งโรงพิมพ์",
      reviewerId: "demo-exec-1",
      reviewerName: "ผู้บริหาร (Executive)",
      createdAt: nowIso,
    },
    {
      id: "seed-perf-2",
      targetUserId: "demo-graphic-1",
      targetName: "หมีพูห์ (Graphic)",
      department: "graphic",
      reviewDate: `${year}-${month}-14`,
      projectTitle: "Mola Skincare Q4",
      workTitle: "Social Launch Set (10 Artworks)",
      size: "M",
      qualityScore: 4,
      revisionRounds: 2,
      evidenceUrl: "https://drive.google.com",
      comment: "โทนสีสวย สม่ำเสมอ ปรับฟอนต์หัวข้อตามฟีดแบ็กไว",
      reviewerId: "demo-ae-1",
      reviewerName: "พี่เทพ (AE)",
      createdAt: nowIso,
    },
    {
      id: "seed-perf-3",
      targetUserId: "demo-graphic-1",
      targetName: "หมีพูห์ (Graphic)",
      department: "graphic",
      reviewDate: `${prevYear}-${prevMonth}-19`,
      projectTitle: "BUNJONGKID CI Refresh",
      workTitle: "Brand Identity System & Guidelines",
      size: "XL",
      qualityScore: 5,
      revisionRounds: 1,
      evidenceUrl: "https://drive.google.com",
      comment: "งานระบบ CI แข็งแรงมาก ลูกค้าอนุมัติรอบเดียว",
      reviewerId: "demo-exec-1",
      reviewerName: "ผู้บริหาร (Executive)",
      createdAt: nowIso,
    },
    {
      id: "seed-perf-4",
      targetUserId: "demo-creative-1",
      targetName: "พี่เต้ (Creative)",
      department: "creative",
      reviewDate: `${year}-${month}-11`,
      projectTitle: "BUNJONGKID Launch Campaign",
      workTitle: "Campaign Concept & 3 Reel Scripts",
      size: "L",
      qualityScore: 5,
      revisionRounds: 1,
      evidenceUrl: "https://www.notion.so",
      comment: "Hook แข็งแรง แตกไอเดียให้ทีมกราฟิกต่อยอดได้ทันที",
      reviewerId: "demo-exec-1",
      reviewerName: "ผู้บริหาร (Executive)",
      createdAt: nowIso,
    },
    {
      id: "seed-perf-5",
      targetUserId: "demo-ae-1",
      targetName: "พี่เทพ (AE)",
      department: "ae",
      reviewDate: `${year}-${month}-10`,
      projectTitle: "Mola Skincare Q4",
      workTitle: "Client Brief Alignment & Scope Control",
      size: "M",
      qualityScore: 4,
      revisionRounds: 1,
      evidenceUrl: "",
      comment: "สรุปบรีฟชัดเจน คุมรอบแก้ลูกค้าไม่ให้บานปลาย",
      reviewerId: "demo-exec-1",
      reviewerName: "ผู้บริหาร (Executive)",
      createdAt: nowIso,
    },
  ];
}

async function readLocalRatings(): Promise<PerformanceRatingRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed as PerformanceRatingRecord[];
  } catch {
    // initialize seed below
  }
  const seed = buildSeedRatings(toBangkokDateIso(new Date().toISOString()));
  await writeLocalRatings(seed);
  return seed;
}

async function writeLocalRatings(items: PerformanceRatingRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(items, null, 2), "utf8");
}

function rowToRating(row: Record<string, unknown>): PerformanceRatingRecord {
  const payload =
    row.payload && typeof row.payload === "object"
      ? (row.payload as Record<string, unknown>)
      : {};
  return {
    id: String(row.id),
    targetUserId: String(payload.targetUserId ?? ""),
    targetName: String(payload.targetName ?? ""),
    department: (payload.department as Department) || "graphic",
    reviewDate:
      typeof row.due_date === "string" && row.due_date
        ? row.due_date.slice(0, 10)
        : String(payload.reviewDate ?? toBangkokDateIso(new Date().toISOString())),
    projectTitle: String(row.project_title ?? ""),
    workTitle: String(row.title ?? ""),
    size: normalizeWorkSize(payload.size),
    qualityScore: clamp(Number(payload.qualityScore ?? 4) || 4, 1, 5),
    revisionRounds: clamp(Number(payload.revisionRounds ?? 1) || 0, 0, 20),
    evidenceUrl: String(payload.evidenceUrl ?? ""),
    comment: String(payload.comment ?? ""),
    reviewerId: row.created_by ? String(row.created_by) : null,
    reviewerName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function listPerformanceRatings(
  user: AppUser
): Promise<PerformanceRatingRecord[]> {
  const canSeeAll = canViewExecutiveStats(user);

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("department_items")
      .select(
        "id, project_title, title, due_date, payload, created_by, created_by_name, created_at"
      )
      .eq("department", STORE_DEPARTMENT)
      .eq("module", STORE_MODULE)
      .order("due_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    const list = (data ?? []).map((row) =>
      rowToRating(row as Record<string, unknown>)
    );
    return canSeeAll ? list : list.filter((r) => r.targetUserId === user.id);
  }

  const local = await readLocalRatings();
  const sorted = [...local].sort((a, b) =>
    b.reviewDate.localeCompare(a.reviewDate) ||
    b.createdAt.localeCompare(a.createdAt)
  );
  return canSeeAll ? sorted : sorted.filter((r) => r.targetUserId === user.id);
}

export async function createPerformanceRating(
  user: AppUser,
  input: CreatePerformanceRatingInput
): Promise<PerformanceRatingRecord> {
  if (!canReviewPerformance(user)) {
    throw new Error("ไม่มีสิทธิ์บันทึกคะแนนประเมินผลงาน");
  }

  const workTitle = input.workTitle.trim();
  if (!workTitle) {
    throw new Error("กรุณาระบุชื่องานที่ประเมิน");
  }
  if (!input.targetUserId.trim()) {
    throw new Error("กรุณาเลือกพนักงานที่ต้องการประเมิน");
  }

  const nowIso = new Date().toISOString();
  const reviewDate =
    input.reviewDate && /^\d{4}-\d{2}-\d{2}$/.test(input.reviewDate)
      ? input.reviewDate
      : toBangkokDateIso(nowIso);
  const size = normalizeWorkSize(input.size);
  const qualityScore = clamp(Math.round(Number(input.qualityScore) || 4), 1, 5);
  const revisionRounds = clamp(Math.round(Number(input.revisionRounds ?? 1)), 0, 20);
  const evidenceUrl = sanitizeHttpUrl(input.evidenceUrl);
  const comment = (input.comment ?? "").trim().slice(0, 600);
  const projectTitle = (input.projectTitle ?? "").trim().slice(0, 160);
  const targetName = (input.targetName ?? "").trim() || input.targetUserId;
  const department: Department = input.department ?? "graphic";
  const reviewerName = user.fullName || user.email || "Reviewer";

  const payload = {
    targetUserId: input.targetUserId.trim(),
    targetName,
    department,
    reviewDate,
    size,
    qualityScore,
    revisionRounds,
    evidenceUrl,
    comment,
  };

  let created: PerformanceRatingRecord;

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("department_items")
      .insert({
        department: STORE_DEPARTMENT,
        module: STORE_MODULE,
        project_title: projectTitle,
        title: workTitle.slice(0, 240),
        status: `${size}:${qualityScore}`,
        due_date: reviewDate,
        payload,
        created_by: user.id,
        created_by_name: reviewerName,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select(
        "id, project_title, title, due_date, payload, created_by, created_by_name, created_at"
      )
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Failed to save performance rating");
    }
    created = rowToRating(data as Record<string, unknown>);
  } else {
    created = {
      id: crypto.randomUUID(),
      targetUserId: payload.targetUserId,
      targetName,
      department,
      reviewDate,
      projectTitle,
      workTitle: workTitle.slice(0, 240),
      size,
      qualityScore,
      revisionRounds,
      evidenceUrl,
      comment,
      reviewerId: user.id,
      reviewerName,
      createdAt: nowIso,
    };
    const existing = await readLocalRatings();
    existing.unshift(created);
    await writeLocalRatings(existing);
  }

  await recordAuditEvent(user, {
    category: "member",
    action: "rate_performance",
    summary: `ประเมินผลงาน ${targetName}: "${workTitle}" (${size}, ${qualityScore}/5 ดาว, แก้ ${revisionRounds} รอบ)`,
    targetId: created.id,
  });

  return created;
}

export async function deletePerformanceRating(
  user: AppUser,
  id: string
): Promise<void> {
  if (!canReviewPerformance(user)) {
    throw new Error("ไม่มีสิทธิ์ลบรายการประเมิน");
  }

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    let query = supabase
      .from("department_items")
      .delete()
      .eq("id", id)
      .eq("department", STORE_DEPARTMENT)
      .eq("module", STORE_MODULE);
    if (!canViewExecutiveStats(user)) {
      query = query.eq("created_by", user.id);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
  } else {
    const existing = await readLocalRatings();
    const target = existing.find((r) => r.id === id);
    if (!target) return;
    if (!canViewExecutiveStats(user) && target.reviewerId !== user.id) {
      throw new Error("ลบได้เฉพาะรายการที่คุณเป็นผู้ประเมิน");
    }
    await writeLocalRatings(existing.filter((r) => r.id !== id));
  }

  await recordAuditEvent(user, {
    category: "member",
    action: "delete_performance_rating",
    summary: `ลบรายการประเมินผลงาน (${id.slice(0, 8)})`,
    targetId: id,
  });
}

/* -------------------------------------------------------------------------- */
/* Pure Scoring Engine                                                        */
/* -------------------------------------------------------------------------- */

function normalizeName(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function matchesMemberName(
  candidate: string | null | undefined,
  member: Pick<TeamProfileRecord, "fullName" | "notionName">
): boolean {
  const c = normalizeName(candidate);
  if (!c) return false;
  const full = normalizeName(member.fullName);
  const notion = normalizeName(member.notionName);
  if (notion && (c === notion || c.includes(notion) || notion.includes(c))) {
    return true;
  }
  if (full && (c === full || c.includes(full) || full.includes(c))) {
    return true;
  }
  const shortFull = full.split("(")[0]?.trim();
  if (shortFull && shortFull.length >= 2 && c.includes(shortFull)) {
    return true;
  }
  return false;
}

function countWeekdaysBetween(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const day = cur.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

function getPeriodBounds(
  mode: PerformancePeriodMode,
  year: number,
  month: number,
  todayIso: string
): { startIso: string; endIso: string; effectiveEndIso: string } {
  const y = String(year);
  if (mode === "year") {
    const startIso = `${y}-01-01`;
    const endIso = `${y}-12-31`;
    const effectiveEndIso = endIso > todayIso ? todayIso : endIso;
    return { startIso, endIso, effectiveEndIso };
  }
  const m = String(clamp(month, 1, 12)).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, clamp(month, 1, 12), 0)).getUTCDate();
  const startIso = `${y}-${m}-01`;
  const endIso = `${y}-${m}-${String(lastDay).padStart(2, "0")}`;
  const effectiveEndIso = endIso > todayIso ? todayIso : endIso;
  return { startIso, endIso, effectiveEndIso };
}

function inRange(dateIso: string | null | undefined, startIso: string, endIso: string): boolean {
  if (!dateIso) return false;
  const d = dateIso.slice(0, 10);
  return d >= startIso && d <= endIso;
}

function countApprovedLeaveDaysInRange(
  leaves: LeaveRequestRecord[],
  userId: string,
  startIso: string,
  endIso: string
): { days: number; matched: LeaveRequestRecord[] } {
  let days = 0;
  const matched: LeaveRequestRecord[] = [];
  for (const leave of leaves) {
    if (leave.userId !== userId || leave.status !== "approved") continue;
    // WFH is still working, don't subtract working days
    if (leave.leaveType === "wfh") continue;
    const overlapStart = leave.startDate > startIso ? leave.startDate : startIso;
    const overlapEnd = leave.endDate < endIso ? leave.endDate : endIso;
    if (overlapStart <= overlapEnd) {
      days += countWeekdaysBetween(overlapStart, overlapEnd);
      matched.push(leave);
    }
  }
  return { days, matched };
}

export function gradeFromScore(score: number): {
  grade: PerformanceGrade;
  recommendation: string;
} {
  if (score >= 90) {
    return {
      grade: "S",
      recommendation: "โดดเด่น — พิจารณาโบนัสพิเศษ / เลื่อนตำแหน่ง",
    };
  }
  if (score >= 80) {
    return {
      grade: "A",
      recommendation: "ผลงานดีมาก — พิจารณาโบนัส / ปรับเงินเดือน",
    };
  }
  if (score >= 70) {
    return {
      grade: "B",
      recommendation: "ตามมาตรฐาน — รักษาระดับและต่อยอดจุดแข็ง",
    };
  }
  return {
    grade: "C",
    recommendation: "ต้อง Coaching — นัด 1-on-1 ปรับโฟกัสและติดตามใกล้ชิด",
  };
}

interface PeriodScoreResult {
  totalScore: number;
  qualityScore: number;
  outputScore: number;
  onTimeScore: number;
  disciplineScore: number;
  qualityDetailText: string;
  outputDetailText: string;
  onTimeDetailText: string;
  disciplineDetailText: string;
  weightedPoints: number;
  tasksDone: number;
  tasksOpen: number;
  tasksOverdue: number;
  tasksOnTimeRate: number;
  avgQualityStars: number | null;
  avgRevisionRounds: number | null;
  ratingsCount: number;
  approvalsCount: number;
  dailyReportsCount: number;
  reportLinkRate: number;
  attendanceDays: number;
  attendanceHours: number;
  dataCoveragePct: number;
  leaveDays: number;
  workingDays: number;
  hasData: boolean;
  nonLeaveEvidenceCount: number;
  evidence: PerformanceEvidenceItem[];
}

function evaluatePeriodForMember(params: {
  member: TeamProfileRecord;
  startIso: string;
  endIso: string;
  effectiveEndIso: string;
  todayIso: string;
  tasks: TaskItem[];
  dailyReports: DailyReportRecord[];
  approvals: ClientApprovalRecord[];
  leaves: LeaveRequestRecord[];
  ratings: PerformanceRatingRecord[];
  salesDeals: SalesDealRecord[];
  projectMargins: ProjectMarginRecord[];
  accountingDocs: DepartmentItemRecord[];
  workSessions: WorkSessionRecord[];
  flowAccount: FlowAccountDataset | null;
  collectEvidence: boolean;
}): PeriodScoreResult {
  const {
    member,
    startIso,
    endIso,
    effectiveEndIso,
    todayIso,
    tasks,
    dailyReports,
    approvals,
    leaves,
    ratings,
    salesDeals,
    projectMargins,
    accountingDocs,
    workSessions,
    flowAccount,
    collectEvidence,
  } = params;

  const pillarCfg = ROLE_PILLAR_CONFIG[member.department] ?? ROLE_PILLAR_CONFIG.graphic;

  // 1. Working days (after approved leaves)
  const rawWeekdays =
    effectiveEndIso >= startIso
      ? countWeekdaysBetween(startIso, effectiveEndIso)
      : 0;
  const { days: leaveDays, matched: matchedLeaves } =
    countApprovedLeaveDaysInRange(leaves, member.id, startIso, endIso);
  const workingDays = Math.max(1, rawWeekdays - leaveDays);

  // 2. Ratings in range
  const memberRatings = ratings.filter(
    (r) =>
      (r.targetUserId === member.id ||
        matchesMemberName(r.targetName, member)) &&
      inRange(r.reviewDate, startIso, endIso)
  );

  // 3. Daily reports in range
  const memberReports = dailyReports.filter(
    (r) =>
      (r.userId === member.id || matchesMemberName(r.authorName, member)) &&
      inRange(r.reportDate, startIso, endIso)
  );

  // 4. Client approvals in range
  const memberApprovals = approvals.filter(
    (a) =>
      (a.createdBy === member.id ||
        matchesMemberName(a.createdByName, member)) &&
      inRange(a.respondedAt ?? a.createdAt, startIso, endIso)
  );

  // 5. Notion tasks assigned to member in range
  const memberTasks = tasks.filter((t) => {
    const assigned = t.assignees.some((a) => matchesMemberName(a, member));
    if (!assigned) return false;
    if (t.dueDate) return inRange(t.dueDate, startIso, endIso);
    // Undated tasks only count in the current period
    return inRange(todayIso, startIso, endIso);
  });

  // 6. Role-specific records (AE: Deals + Margins, Accounting: Accounting Docs)
  const memberDeals =
    member.department === "ae"
      ? salesDeals.filter(
          (d) =>
            (d.createdBy === member.id ||
              matchesMemberName(d.ownerName, member) ||
              matchesMemberName(d.createdByName, member)) &&
            inRange(d.updatedAt || d.createdAt, startIso, endIso)
        )
      : [];

  const memberMargins =
    member.department === "ae"
      ? projectMargins.filter(
          (m) =>
            (m.createdBy === member.id ||
              matchesMemberName(m.createdByName, member)) &&
            inRange(m.updatedAt || m.createdAt, startIso, endIso)
        )
      : [];

  const memberAccDocs =
    member.department === "accounting"
      ? accountingDocs.filter(
          (doc) =>
            (doc.createdBy === member.id ||
              matchesMemberName(doc.createdByName, member)) &&
            inRange(doc.dueDate ?? doc.updatedAt ?? doc.createdAt, startIso, endIso)
        )
      : [];

  const tasksDone = memberTasks.filter((t) => t.done).length;
  const tasksOpen = memberTasks.filter((t) => !t.done).length;
  const tasksOverdue = memberTasks.filter(
    (t) => !t.done && Boolean(t.dueDate) && t.dueDate!.slice(0, 10) < todayIso
  ).length;

  // --- Base Pillar 1: Quality (Stars + Client Approvals) ---
  const qualitySignals: number[] = [];
  let starSum = 0;
  let revSum = 0;
  let revCount = 0;

  for (const r of memberRatings) {
    starSum += r.qualityScore;
    revSum += r.revisionRounds;
    revCount += 1;
    const starPct = (r.qualityScore / 5) * 100;
    const revPct = clamp(100 - Math.max(0, r.revisionRounds - 1) * 15, 45, 100);
    qualitySignals.push(starPct * 0.7 + revPct * 0.3);
  }

  for (const a of memberApprovals) {
    revSum += a.roundNumber;
    revCount += 1;
    let approvalPct = clamp(100 - Math.max(0, a.roundNumber - 1) * 15, 45, 100);
    if (a.status === "changes_requested") approvalPct = Math.max(40, approvalPct - 10);
    qualitySignals.push(approvalPct);
  }

  let hasQualitySignal = qualitySignals.length > 0;
  let qualityScore =
    qualitySignals.length > 0
      ? Math.round(
          qualitySignals.reduce((acc, v) => acc + v, 0) / qualitySignals.length
        )
      : 0;

  const avgQualityStars =
    memberRatings.length > 0
      ? Math.round((starSum / memberRatings.length) * 10) / 10
      : null;
  const avgRevisionRounds =
    revCount > 0 ? Math.round((revSum / revCount) * 10) / 10 : null;

  let qualityDetailText =
    avgQualityStars !== null
      ? `เฉลี่ย ${avgQualityStars}/5 ★ • แก้ ${avgRevisionRounds ?? "-"} รอบ`
      : memberApprovals.length > 0
      ? `Client Review ${memberApprovals.length} รายการ`
      : "ยังไม่มีคะแนนตรวจงาน (ยังไม่คิดน้ำหนัก)";

  // --- Base Pillar 2: Weighted Output ---
  const ratingPoints = memberRatings.reduce(
    (sum, r) => sum + WORK_SIZE_POINTS[r.size],
    0
  );
  const unratedDoneTasks = Math.max(0, tasksDone - memberRatings.length);
  const weightedPoints =
    ratingPoints +
    unratedDoneTasks * WORK_SIZE_POINTS.M +
    memberDeals.filter((d) => d.stage === "won").length * 5 +
    memberAccDocs.length * 2;
  const targetPoints = Math.max(3, workingDays * 0.9);
  let hasOutputSignal = weightedPoints > 0 || memberReports.length > 0;
  let outputScore =
    weightedPoints > 0
      ? clamp(Math.round((weightedPoints / targetPoints) * 100), 20, 100)
      : memberReports.length > 0
      ? clamp(
          Math.round((memberReports.length / Math.max(1, workingDays * 0.6)) * 75),
          25,
          80
        )
      : 0;
  let outputDetailText = `${weightedPoints} pts • งานเสร็จ ${tasksDone} ชิ้น`;

  // --- Base Pillar 3: On-Time Delivery ---
  const totalTrackedTasks = memberTasks.length;
  const tasksOnTimeRate =
    totalTrackedTasks > 0
      ? clamp(
          Math.round(((totalTrackedTasks - tasksOverdue) / totalTrackedTasks) * 100),
          0,
          100
        )
      : 100;
  let hasOnTimeSignal = totalTrackedTasks > 0;
  let onTimeScore =
    totalTrackedTasks > 0
      ? clamp(
          Math.round(
            tasksOnTimeRate * 0.8 + (tasksDone / totalTrackedTasks) * 20
          ),
          0,
          100
        )
      : 0;
  let onTimeDetailText =
    totalTrackedTasks > 0
      ? `ตรงเวลา ${tasksOnTimeRate}% • เลยกำหนด ${tasksOverdue} งาน`
      : "ยังไม่มีงานที่มีกำหนดส่งในช่วงนี้";

  // --- FlowAccount Live Signals (for Accounting & AE when manual docs/deals are empty) ---
  const faInvoicesInPeriod =
    flowAccount && flowAccount.source !== "demo"
      ? (flowAccount.invoices ?? []).filter(
          (inv) => inv.status !== "draft" && inRange(inv.issueDate, startIso, endIso)
        )
      : [];
  const faExpensesInPeriod =
    flowAccount && flowAccount.source !== "demo"
      ? (flowAccount.expenses ?? []).filter(
          (exp) => exp.status !== "draft" && inRange(exp.issueDate, startIso, endIso)
        )
      : [];
  let usedFlowAccount = false;

  // --- Role-Specific Overrides: AE (CRM Sales + Project Margins + FlowAccount fallback) ---
  if (member.department === "ae") {
    if (memberDeals.length > 0) {
      const wonDeals = memberDeals.filter((d) => d.stage === "won");
      const closedDeals = memberDeals.filter(
        (d) => d.stage === "won" || d.stage === "lost"
      );
      const winRate =
        closedDeals.length > 0
          ? Math.round((wonDeals.length / closedDeals.length) * 100)
          : Math.round(
              memberDeals.reduce((s, d) => s + (d.probability || 0), 0) /
                memberDeals.length
            );
      const dealScore = clamp(
        Math.round(winRate * 0.7 + Math.min(30, wonDeals.length * 15)),
        30,
        100
      );
      qualityScore =
        qualitySignals.length > 0
          ? Math.round(dealScore * 0.65 + qualityScore * 0.35)
          : dealScore;
      hasQualitySignal = true;
      qualityDetailText = `ดีล ${memberDeals.length} (ปิดได้ ${wonDeals.length} • Win ${winRate}%)`;
    } else if (faInvoicesInPeriod.length > 0) {
      const paidInv = faInvoicesInPeriod.filter((i) => i.status === "paid").length;
      const collectionPct = Math.round((paidInv / faInvoicesInPeriod.length) * 100);
      qualityScore =
        qualitySignals.length > 0
          ? Math.round(collectionPct * 0.5 + qualityScore * 0.5)
          : collectionPct;
      hasQualitySignal = true;
      usedFlowAccount = true;
      qualityDetailText = `FlowAccount เก็บเงินแล้ว ${paidInv}/${faInvoicesInPeriod.length} บิล (${collectionPct}%)`;
    }
    if (memberMargins.length > 0) {
      const healthyMargins = memberMargins.filter(
        (m) =>
          (m.status === "on_track" || m.status === "completed") &&
          m.revisionsUsed <= m.revisionQuota
      ).length;
      const marginPct = Math.round((healthyMargins / memberMargins.length) * 100);
      outputScore = clamp(marginPct, 35, 100);
      hasOutputSignal = true;
      outputDetailText = `คุมกำไร/Scope ผ่าน ${healthyMargins}/${memberMargins.length} โปรเจกต์`;
    }
  }

  // --- Role-Specific Overrides: Accounting (Document Checklist Accuracy + FlowAccount Billing) ---
  if (member.department === "accounting" && memberAccDocs.length > 0) {
    let checkSum = 0;
    let overdueDocs = 0;
    for (const doc of memberAccDocs) {
      const cl =
        doc.payload &&
        typeof doc.payload === "object" &&
        doc.payload.checklist &&
        typeof doc.payload.checklist === "object"
          ? (doc.payload.checklist as Record<string, unknown>)
          : {};
      const keys = ["receipt", "taxInvoice", "wht", "paid", "flowAccount"];
      const ticked = keys.filter((k) => Boolean(cl[k])).length;
      checkSum += Math.round((ticked / keys.length) * 100);
      const isDone = doc.status === "done" || doc.status === "paid" || Boolean(cl.paid);
      if (!isDone && doc.dueDate && doc.dueDate.slice(0, 10) < todayIso) {
        overdueDocs += 1;
      }
    }
    const accQuality = Math.round(checkSum / memberAccDocs.length);
    qualityScore =
      qualitySignals.length > 0
        ? Math.round(accQuality * 0.7 + qualityScore * 0.3)
        : accQuality;
    hasQualitySignal = true;
    qualityDetailText = `เอกสารครบถ้วน ${accQuality}% (${memberAccDocs.length} รายการ)`;

    const docOnTimePct = Math.round(
      ((memberAccDocs.length - overdueDocs) / memberAccDocs.length) * 100
    );
    onTimeScore =
      totalTrackedTasks > 0
        ? Math.round(docOnTimePct * 0.65 + onTimeScore * 0.35)
        : docOnTimePct;
    hasOnTimeSignal = true;
    onTimeDetailText = `ตรงงวด ${docOnTimePct}% • ค้างเลยกำหนด ${overdueDocs} ใบ`;
    outputDetailText = `จัดการเอกสารบัญชี ${memberAccDocs.length} รายการ`;
  } else if (
    member.department === "accounting" &&
    faInvoicesInPeriod.length + faExpensesInPeriod.length > 0
  ) {
    const faTotal = faInvoicesInPeriod.length + faExpensesInPeriod.length;
    const paidInv = faInvoicesInPeriod.filter((i) => i.status === "paid").length;
    const overdueInv = faInvoicesInPeriod.filter((i) => i.status === "overdue").length;
    const faPaidPct =
      faInvoicesInPeriod.length > 0
        ? Math.round((paidInv / faInvoicesInPeriod.length) * 100)
        : 90;
    const faOnTimePct =
      faInvoicesInPeriod.length > 0
        ? Math.round(((faInvoicesInPeriod.length - overdueInv) / faInvoicesInPeriod.length) * 100)
        : 100;
    qualityScore =
      qualitySignals.length > 0
        ? Math.round(faPaidPct * 0.6 + qualityScore * 0.4)
        : faPaidPct;
    onTimeScore =
      totalTrackedTasks > 0
        ? Math.round(faOnTimePct * 0.65 + onTimeScore * 0.35)
        : faOnTimePct;
    outputScore = clamp(
      Math.round((faTotal / Math.max(4, workingDays * 0.6)) * 100),
      40,
      100
    );
    hasQualitySignal = true;
    hasOnTimeSignal = true;
    hasOutputSignal = true;
    usedFlowAccount = true;
    qualityDetailText = `FlowAccount ปิดรับชำระ ${paidInv}/${faInvoicesInPeriod.length} บิล (${faPaidPct}%)`;
    onTimeDetailText = `AR ไม่เลยกำหนด ${faOnTimePct}% • ค้าง ${overdueInv} บิล`;
    outputDetailText = `FlowAccount ${faInvoicesInPeriod.length} บิล • ${faExpensesInPeriod.length} รายจ่าย`;
  }

  // --- Pillar 4: Discipline & Handoff (Virtual Office Attendance + Daily Reports) ---
  const memberSessions = workSessions.filter(
    (s) =>
      (s.userId === member.id || matchesMemberName(s.memberName, member)) &&
      inRange(toBangkokDateIso(s.clockIn), startIso, endIso)
  );
  const attendanceDays = new Set(
    memberSessions.map((s) => toBangkokDateIso(s.clockIn))
  ).size;
  let totalSessionMs = 0;
  let completedSessions = 0;
  for (const s of memberSessions) {
    if (s.clockOut) {
      completedSessions += 1;
      const diff = Date.parse(s.clockOut) - Date.parse(s.clockIn);
      if (Number.isFinite(diff) && diff > 0) {
        totalSessionMs += Math.min(diff, 16 * 3_600_000);
      }
    }
  }
  const attendanceHours = Math.round((totalSessionMs / 3_600_000) * 10) / 10;
  const targetAttendanceDays = Math.max(1, Math.round(workingDays * 0.75));
  const attendanceConsistencyPct = clamp(
    Math.round((attendanceDays / targetAttendanceDays) * 100),
    0,
    100
  );
  const clockOutRate =
    memberSessions.length > 0
      ? Math.round((completedSessions / memberSessions.length) * 100)
      : 0;
  const attendanceScore =
    memberSessions.length > 0
      ? clamp(
          Math.round(attendanceConsistencyPct * 0.8 + clockOutRate * 0.2),
          0,
          100
        )
      : 0;

  const uniqueReportDays = new Set(memberReports.map((r) => r.reportDate)).size;
  const targetReportDays = Math.max(1, Math.round(workingDays * 0.65));
  const reportConsistencyPct = clamp(
    Math.round((uniqueReportDays / targetReportDays) * 100),
    0,
    100
  );
  const reportsWithLink = memberReports.filter((r) => Boolean(r.submissionUrl)).length;
  const reportLinkRate =
    memberReports.length > 0
      ? Math.round((reportsWithLink / memberReports.length) * 100)
      : 0;
  const reportScore =
    memberReports.length > 0
      ? clamp(
          Math.round(reportConsistencyPct * 0.75 + reportLinkRate * 0.25),
          0,
          100
        )
      : 0;

  const hasDisciplineSignal =
    memberReports.length > 0 || memberSessions.length > 0;
  const disciplineScore =
    memberSessions.length > 0 && memberReports.length > 0
      ? clamp(Math.round(attendanceScore * 0.55 + reportScore * 0.45), 0, 100)
      : memberSessions.length > 0
      ? attendanceScore
      : reportScore;

  const disciplineDetailText =
    memberSessions.length > 0 && memberReports.length > 0
      ? `เข้างาน ${attendanceDays} วัน (${attendanceHours} ชม.) • ส่งงาน ${memberReports.length} ครั้ง`
      : memberSessions.length > 0
      ? `เข้างาน ${attendanceDays} วัน (${attendanceHours} ชม. • ออกงานครบ ${clockOutRate}%)`
      : `ส่งงาน/Report ${memberReports.length} ครั้ง • แนบลิงก์ ${reportLinkRate}%`;

  const nonLeaveEvidenceCount =
    memberRatings.length +
    memberTasks.length +
    memberReports.length +
    memberApprovals.length +
    memberDeals.length +
    memberMargins.length +
    memberAccDocs.length +
    memberSessions.length +
    (usedFlowAccount ? 1 : 0);

  // Dynamic Weight Normalization: only average pillars that actually have signals
  let weightedSum = 0;
  let activeWeightSum = 0;
  if (hasQualitySignal) {
    weightedSum += qualityScore * pillarCfg.qualityWeight;
    activeWeightSum += pillarCfg.qualityWeight;
  }
  if (hasOutputSignal) {
    weightedSum += outputScore * pillarCfg.outputWeight;
    activeWeightSum += pillarCfg.outputWeight;
  }
  if (hasOnTimeSignal) {
    weightedSum += onTimeScore * pillarCfg.onTimeWeight;
    activeWeightSum += pillarCfg.onTimeWeight;
  }
  if (hasDisciplineSignal) {
    weightedSum += disciplineScore * pillarCfg.disciplineWeight;
    activeWeightSum += pillarCfg.disciplineWeight;
  }

  const dataCoveragePct = Math.round(activeWeightSum);
  const hasData = nonLeaveEvidenceCount > 0 && activeWeightSum > 0;
  const totalScore = hasData
    ? clamp(Math.round(weightedSum / activeWeightSum), 0, 100)
    : 0;

  const evidence: PerformanceEvidenceItem[] = [];
  if (collectEvidence) {
    for (const r of memberRatings) {
      evidence.push({
        id: `rating-${r.id}`,
        kind: "rating",
        date: r.reviewDate,
        title: r.workTitle,
        projectTitle: r.projectTitle || "-",
        metricBadge: `Size ${r.size} (+${WORK_SIZE_POINTS[r.size]} pt) • ${r.qualityScore}/5 ★ • แก้ ${r.revisionRounds} รอบ`,
        detail: r.comment || "บันทึกคะแนนตรวจงาน",
        actorName: r.reviewerName,
        url: r.evidenceUrl || null,
      });
    }
    for (const t of memberTasks) {
      const isOverdue = !t.done && Boolean(t.dueDate) && t.dueDate!.slice(0, 10) < todayIso;
      evidence.push({
        id: `task-${t.id}`,
        kind: "notion_task",
        date: t.dueDate ? t.dueDate.slice(0, 10) : todayIso,
        title: t.title,
        projectTitle: t.projectTitles[0] || "-",
        metricBadge: t.done
          ? "Done (Notion)"
          : isOverdue
          ? `เลยกำหนด (${t.status})`
          : t.status,
        detail: t.department ? `แผนก: ${t.department}` : "Notion Task",
        actorName: member.fullName,
        url: t.url,
      });
    }
    for (const a of memberApprovals) {
      evidence.push({
        id: `approval-${a.id}`,
        kind: "client_approval",
        date: (a.respondedAt ?? a.createdAt).slice(0, 10),
        title: a.title,
        projectTitle: a.projectTitle || a.clientName || "-",
        metricBadge: `รอบที่ ${a.roundNumber} • ${
          a.status === "approved"
            ? "ลูกค้าอนุมัติ"
            : a.status === "changes_requested"
            ? "ขอปรับแก้"
            : "รอตรวจ"
        }`,
        detail: a.clientComment || a.previewNote || "Client Review Link",
        actorName: a.clientReviewerName || a.clientName || "Client",
        url: `/review/${a.token}`,
      });
    }
    for (const d of memberDeals) {
      evidence.push({
        id: `deal-${d.id}`,
        kind: "crm_deal",
        date: (d.updatedAt || d.createdAt).slice(0, 10),
        title: d.dealTitle,
        projectTitle: d.clientName || "-",
        metricBadge: `CRM ${d.stage.toUpperCase()} • ฿${Math.round(d.estimatedValue).toLocaleString()}`,
        detail: d.serviceScope || d.notes || `โอกาสปิด ${d.probability}%`,
        actorName: d.ownerName || d.createdByName || member.fullName,
        url: null,
      });
    }
    for (const m of memberMargins) {
      evidence.push({
        id: `margin-${m.id}`,
        kind: "project_margin",
        date: (m.updatedAt || m.createdAt).slice(0, 10),
        title: `Margin & Scope: ${m.projectTitle}`,
        projectTitle: m.projectTitle || m.clientName || "-",
        metricBadge: `${m.status} • แก้ ${m.revisionsUsed}/${m.revisionQuota} รอบ`,
        detail: `ขาย ฿${Math.round(m.sellingPrice).toLocaleString()} / ต้นทุนจริง ฿${Math.round(m.actualCost).toLocaleString()}`,
        actorName: m.createdByName || member.fullName,
        url: null,
      });
    }
    for (const doc of memberAccDocs) {
      evidence.push({
        id: `acc-${doc.id}`,
        kind: "accounting_doc",
        date: (doc.dueDate ?? doc.updatedAt ?? doc.createdAt).slice(0, 10),
        title: doc.title,
        projectTitle: doc.projectTitle || "-",
        metricBadge: `สถานะ: ${doc.status}`,
        detail:
          typeof doc.payload?.note === "string" && doc.payload.note
            ? doc.payload.note
            : "เอกสารบัญชี / วางบิล / ภาษี",
        actorName: doc.createdByName || member.fullName,
        url:
          typeof doc.payload?.docUrl === "string" && doc.payload.docUrl
            ? doc.payload.docUrl
            : null,
      });
    }
    for (const dr of memberReports) {
      evidence.push({
        id: `report-${dr.id}`,
        kind: "daily_report",
        date: dr.reportDate,
        title: dr.taskTitle || dr.summary.slice(0, 80),
        projectTitle: dr.projectTitle || "-",
        metricBadge: dr.submissionUrl ? "Daily Report + แนบลิงก์" : "Daily Report",
        detail: dr.summary,
        actorName: dr.authorName,
        url: dr.submissionUrl,
      });
    }
    for (const s of memberSessions.slice(0, 15)) {
      const day = toBangkokDateIso(s.clockIn);
      const mins = s.clockOut
        ? Math.max(
            0,
            Math.round((Date.parse(s.clockOut) - Date.parse(s.clockIn)) / 60_000)
          )
        : null;
      const durText =
        mins !== null
          ? `${Math.floor(mins / 60)} ชม. ${mins % 60} น.`
          : "ยังไม่ลงเวลาออก";
      evidence.push({
        id: `att-${s.id}`,
        kind: "attendance",
        date: day,
        title: `ลงเวลาเข้างาน (${s.mode === "wfh" ? "WFH" : "Office"})`,
        projectTitle: "Virtual Office Attendance",
        metricBadge: `${s.mode.toUpperCase()} • ${durText}`,
        detail: s.note || "บันทึกเวลาเข้า-ออกงานจริง",
        actorName: s.memberName || member.fullName,
        url: null,
      });
    }
    if (usedFlowAccount) {
      const paidInv = faInvoicesInPeriod.filter((i) => i.status === "paid").length;
      const revSum = faInvoicesInPeriod.reduce((acc, i) => acc + i.total, 0);
      evidence.push({
        id: `fa-${startIso}-${endIso}`,
        kind: "flowaccount",
        date: effectiveEndIso,
        title: `FlowAccount รอบ ${startIso.slice(0, 7)}`,
        projectTitle: "FlowAccount Production",
        metricBadge: `${faInvoicesInPeriod.length} บิล (ชำระ ${paidInv}) • ${faExpensesInPeriod.length} รายจ่าย`,
        detail: `ยอดออกบิลรวม ฿${Math.round(revSum).toLocaleString("th-TH")}`,
        actorName: "FlowAccount OpenAPI",
        url: null,
      });
    }
    for (const lv of matchedLeaves) {
      evidence.push({
        id: `leave-${lv.id}`,
        kind: "leave",
        date: lv.startDate,
        title: `ลา (${lv.leaveType}) ${lv.startDate} ถึง ${lv.endDate}`,
        projectTitle: "หักวันทำงานอัตโนมัติ (ไม่ลดคะแนน)",
        metricBadge: "Approved Leave",
        detail: lv.reason || "-",
        actorName: lv.reviewedBy || "HR/Executive",
        url: null,
      });
    }
    evidence.sort((a, b) => b.date.localeCompare(a.date));
  }

  return {
    totalScore,
    qualityScore,
    outputScore,
    onTimeScore,
    disciplineScore,
    qualityDetailText,
    outputDetailText,
    onTimeDetailText,
    disciplineDetailText,
    weightedPoints,
    tasksDone,
    tasksOpen,
    tasksOverdue,
    tasksOnTimeRate,
    avgQualityStars,
    avgRevisionRounds,
    ratingsCount: memberRatings.length,
    approvalsCount: memberApprovals.length,
    dailyReportsCount: memberReports.length,
    reportLinkRate,
    attendanceDays,
    attendanceHours,
    dataCoveragePct,
    leaveDays,
    workingDays,
    hasData,
    nonLeaveEvidenceCount,
    evidence,
  };
}

export function computeStaffPerformance(params: {
  members: TeamProfileRecord[];
  mode: PerformancePeriodMode;
  year: number;
  month: number;
  todayIso: string;
  tasks: TaskItem[];
  dailyReports: DailyReportRecord[];
  approvals: ClientApprovalRecord[];
  leaves: LeaveRequestRecord[];
  ratings: PerformanceRatingRecord[];
  salesDeals?: SalesDealRecord[];
  projectMargins?: ProjectMarginRecord[];
  accountingDocs?: DepartmentItemRecord[];
  hrNotes?: ExecutiveHrNoteRecord[];
  workSessions?: WorkSessionRecord[];
  flowAccount?: FlowAccountDataset | null;
}): EmployeePerformanceSummary[] {
  const {
    members,
    mode,
    year,
    month,
    todayIso,
    tasks,
    dailyReports,
    approvals,
    leaves,
    ratings,
    salesDeals = [],
    projectMargins = [],
    accountingDocs = [],
    hrNotes = [],
    workSessions = [],
    flowAccount = null,
  } = params;

  const { startIso, endIso, effectiveEndIso } = getPeriodBounds(
    mode,
    year,
    month,
    todayIso
  );

  const prevYear = mode === "year" ? year - 1 : month === 1 ? year - 1 : year;
  const prevMonth = mode === "year" ? 1 : month === 1 ? 12 : month - 1;
  const prevBounds = getPeriodBounds(mode, prevYear, prevMonth, todayIso);

  const noteByUser = new Map<string, ExecutiveHrNoteRecord>();
  for (const note of hrNotes) {
    if (note.year === year) noteByUser.set(note.targetUserId, note);
  }

  const summaries: EmployeePerformanceSummary[] = members.map((member) => {
    const pillarConfig =
      ROLE_PILLAR_CONFIG[member.department] ?? ROLE_PILLAR_CONFIG.graphic;

    const current = evaluatePeriodForMember({
      member,
      startIso,
      endIso,
      effectiveEndIso,
      todayIso,
      tasks,
      dailyReports,
      approvals,
      leaves,
      ratings,
      salesDeals,
      projectMargins,
      accountingDocs,
      workSessions,
      flowAccount,
      collectEvidence: true,
    });

    const prev = evaluatePeriodForMember({
      member,
      startIso: prevBounds.startIso,
      endIso: prevBounds.endIso,
      effectiveEndIso: prevBounds.effectiveEndIso,
      todayIso,
      tasks,
      dailyReports,
      approvals,
      leaves,
      ratings,
      salesDeals,
      projectMargins,
      accountingDocs,
      workSessions,
      flowAccount,
      collectEvidence: false,
    });

    const monthlyTrend: MonthlyTrendPoint[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const mBounds = getPeriodBounds("month", year, m, todayIso);
      const res = evaluatePeriodForMember({
        member,
        startIso: mBounds.startIso,
        endIso: mBounds.endIso,
        effectiveEndIso: mBounds.effectiveEndIso,
        todayIso,
        tasks,
        dailyReports,
        approvals,
        leaves,
        ratings,
        salesDeals,
        projectMargins,
        accountingDocs,
        workSessions,
        flowAccount,
        collectEvidence: false,
      });
      monthlyTrend.push({
        month: `${year}-${String(m).padStart(2, "0")}`,
        label: THAI_MONTH_SHORT[m - 1] ?? `M${m}`,
        totalScore: res.totalScore,
        qualityScore: res.qualityScore,
        outputScore: res.outputScore,
        onTimeScore: res.onTimeScore,
        disciplineScore: res.disciplineScore,
        weightedPoints: res.weightedPoints,
        tasksDone: res.tasksDone,
        reportsCount: res.dailyReportsCount,
        hasData: res.hasData,
      });
    }

    const { grade, recommendation } = gradeFromScore(current.totalScore);
    const lowDataWarning = current.nonLeaveEvidenceCount < 3;
    const prevPeriodDelta =
      current.hasData && prev.hasData
        ? current.totalScore - prev.totalScore
        : null;

    return {
      userId: member.id,
      fullName: member.fullName,
      notionName: member.notionName,
      department: member.department,
      avatarUrl: member.avatarUrl ?? null,
      totalScore: current.totalScore,
      grade,
      hrRecommendation: !current.hasData
        ? "ยังไม่มีข้อมูลในช่วงเวลานี้"
        : lowDataWarning
        ? `${recommendation} (หลักฐานน้อยกว่า 3 ชิ้น — ควรตรวจเพิ่มก่อนตัดสินใจ)`
        : recommendation,
      lowDataWarning,
      pillarConfig,
      qualityScore: current.qualityScore,
      outputScore: current.outputScore,
      onTimeScore: current.onTimeScore,
      disciplineScore: current.disciplineScore,
      qualityDetailText: current.qualityDetailText,
      outputDetailText: current.outputDetailText,
      onTimeDetailText: current.onTimeDetailText,
      disciplineDetailText: current.disciplineDetailText,
      weightedPoints: current.weightedPoints,
      tasksDone: current.tasksDone,
      tasksOpen: current.tasksOpen,
      tasksOverdue: current.tasksOverdue,
      tasksOnTimeRate: current.tasksOnTimeRate,
      avgQualityStars: current.avgQualityStars,
      avgRevisionRounds: current.avgRevisionRounds,
      ratingsCount: current.ratingsCount,
      approvalsCount: current.approvalsCount,
      dailyReportsCount: current.dailyReportsCount,
      reportLinkRate: current.reportLinkRate,
      attendanceDays: current.attendanceDays,
      attendanceHours: current.attendanceHours,
      dataCoveragePct: current.dataCoveragePct,
      leaveDays: current.leaveDays,
      workingDays: current.workingDays,
      prevPeriodDelta,
      monthlyTrend,
      evidence: current.evidence,
      hrNote: noteByUser.get(member.id) ?? null,
    };
  });

  summaries.sort(
    (a, b) =>
      Number(a.lowDataWarning) - Number(b.lowDataWarning) ||
      b.totalScore - a.totalScore ||
      b.weightedPoints - a.weightedPoints
  );
  return summaries;
}

/* -------------------------------------------------------------------------- */
/* Executive-Only Private HR Decision Notes                                   */
/* -------------------------------------------------------------------------- */

function rowToHrNote(row: Record<string, unknown>): ExecutiveHrNoteRecord {
  const payload =
    row.payload && typeof row.payload === "object"
      ? (row.payload as Record<string, unknown>)
      : {};
  return {
    id: String(row.id),
    targetUserId: String(payload.targetUserId ?? ""),
    year: Number(payload.year ?? new Date().getFullYear()),
    bonusDecision: String(payload.bonusDecision ?? ""),
    raiseDecision: String(payload.raiseDecision ?? ""),
    nextYearGoal: String(payload.nextYearGoal ?? ""),
    privateNote: String(payload.privateNote ?? ""),
    updatedByName: String(row.created_by_name ?? ""),
    updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
  };
}

export async function listExecutiveHrNotes(
  user: AppUser
): Promise<ExecutiveHrNoteRecord[]> {
  if (!canViewExecutiveStats(user)) return [];

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("department_items")
      .select("id, payload, created_by_name, created_at, updated_at")
      .eq("department", STORE_DEPARTMENT)
      .eq("module", HR_NOTE_MODULE)
      .order("updated_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => rowToHrNote(r as Record<string, unknown>));
  }

  try {
    const raw = await fs.readFile(LOCAL_HR_NOTES_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ExecutiveHrNoteRecord[]) : [];
  } catch {
    return [];
  }
}

export async function upsertExecutiveHrNote(
  user: AppUser,
  input: {
    targetUserId: string;
    targetName?: string;
    year: number;
    bonusDecision: string;
    raiseDecision: string;
    nextYearGoal: string;
    privateNote: string;
  }
): Promise<ExecutiveHrNoteRecord> {
  if (!canViewExecutiveStats(user)) {
    throw new Error("Forbidden: จำกัดสิทธิ์เฉพาะผู้บริหาร (Executive)");
  }

  const nowIso = new Date().toISOString();
  const actorName = user.fullName || user.email || "Executive";
  const key = `${input.targetUserId}:${input.year}`;
  const payload = {
    targetUserId: input.targetUserId,
    year: input.year,
    bonusDecision: input.bonusDecision.trim().slice(0, 240),
    raiseDecision: input.raiseDecision.trim().slice(0, 240),
    nextYearGoal: input.nextYearGoal.trim().slice(0, 400),
    privateNote: input.privateNote.trim().slice(0, 1000),
  };

  let saved: ExecutiveHrNoteRecord;

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data: existing } = await supabase
      .from("department_items")
      .select("id")
      .eq("department", STORE_DEPARTMENT)
      .eq("module", HR_NOTE_MODULE)
      .eq("project_title", key)
      .limit(1);

    if (existing && existing[0]?.id) {
      const { data, error } = await supabase
        .from("department_items")
        .update({
          title: `HR Note ${input.targetName || input.targetUserId} (${input.year})`,
          payload,
          created_by: user.id,
          created_by_name: actorName,
          updated_at: nowIso,
        })
        .eq("id", existing[0].id)
        .select("id, payload, created_by_name, created_at, updated_at")
        .single();
      if (error || !data) throw new Error(error?.message || "Update failed");
      saved = rowToHrNote(data as Record<string, unknown>);
    } else {
      const { data, error } = await supabase
        .from("department_items")
        .insert({
          department: STORE_DEPARTMENT,
          module: HR_NOTE_MODULE,
          project_title: key,
          title: `HR Note ${input.targetName || input.targetUserId} (${input.year})`,
          status: "private",
          payload,
          created_by: user.id,
          created_by_name: actorName,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select("id, payload, created_by_name, created_at, updated_at")
        .single();
      if (error || !data) throw new Error(error?.message || "Insert failed");
      saved = rowToHrNote(data as Record<string, unknown>);
    }
  } else {
    const notes = await listExecutiveHrNotes(user);
    const idx = notes.findIndex(
      (n) => n.targetUserId === input.targetUserId && n.year === input.year
    );
    saved = {
      id: idx >= 0 ? notes[idx].id : crypto.randomUUID(),
      ...payload,
      updatedByName: actorName,
      updatedAt: nowIso,
    };
    if (idx >= 0) notes[idx] = saved;
    else notes.unshift(saved);
    await fs.mkdir(path.dirname(LOCAL_HR_NOTES_PATH), { recursive: true });
    await fs.writeFile(LOCAL_HR_NOTES_PATH, JSON.stringify(notes, null, 2), "utf8");
  }

  await recordAuditEvent(user, {
    category: "member",
    action: "save_hr_note",
    summary: `บันทึก Executive HR Note (${input.year}) สำหรับ ${input.targetName || input.targetUserId}`,
    targetId: saved.id,
  });

  return saved;
}
