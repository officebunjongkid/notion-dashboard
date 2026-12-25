import type { Department } from "@/types/auth";

export type WorkSize = "S" | "M" | "L" | "XL";

export const WORK_SIZE_POINTS: Record<WorkSize, number> = {
  S: 1,
  M: 3,
  L: 5,
  XL: 8,
};

export const WORK_SIZE_META: Record<
  WorkSize,
  { label: string; points: number; hint: string }
> = {
  S: { label: "S (1 pt)", points: 1, hint: "Adapt / Resize / แก้เล็กน้อย" },
  M: { label: "M (3 pt)", points: 3, hint: "Social Post / Poster / Banner หลัก" },
  L: { label: "L (5 pt)", points: 5, hint: "Key Visual / Packaging / Campaign" },
  XL: { label: "XL (8 pt)", points: 8, hint: "CI / Brand System / Rebrand" },
};

export type PerformanceGrade = "S" | "A" | "B" | "C";

export type PerformancePeriodMode = "month" | "year";

export interface PerformanceRatingRecord {
  id: string;
  targetUserId: string;
  targetName: string;
  department: Department;
  reviewDate: string; // YYYY-MM-DD
  projectTitle: string;
  workTitle: string;
  size: WorkSize;
  qualityScore: number; // 1..5
  revisionRounds: number; // 0..10
  evidenceUrl: string;
  comment: string;
  reviewerId: string | null;
  reviewerName: string;
  createdAt: string;
}

export interface CreatePerformanceRatingInput {
  targetUserId: string;
  targetName?: string;
  department?: Department;
  reviewDate?: string;
  projectTitle?: string;
  workTitle: string;
  size: WorkSize;
  qualityScore: number;
  revisionRounds?: number;
  evidenceUrl?: string;
  comment?: string;
}

export type EvidenceKind =
  | "rating"
  | "notion_task"
  | "daily_report"
  | "client_approval"
  | "crm_deal"
  | "project_margin"
  | "accounting_doc"
  | "attendance"
  | "flowaccount"
  | "leave";

export interface RolePillarConfig {
  qualityLabel: string;
  qualityWeight: number;
  outputLabel: string;
  outputWeight: number;
  onTimeLabel: string;
  onTimeWeight: number;
  disciplineLabel: string;
  disciplineWeight: number;
}

export interface ExecutiveHrNoteRecord {
  id: string;
  targetUserId: string;
  year: number;
  bonusDecision: string;
  raiseDecision: string;
  nextYearGoal: string;
  privateNote: string;
  updatedByName: string;
  updatedAt: string;
}

export interface PerformanceEvidenceItem {
  id: string;
  kind: EvidenceKind;
  date: string; // YYYY-MM-DD
  title: string;
  projectTitle: string;
  metricBadge: string;
  detail: string;
  actorName: string;
  url: string | null;
}

export interface MonthlyTrendPoint {
  month: string; // YYYY-MM
  label: string; // ม.ค., ก.พ., ...
  totalScore: number;
  qualityScore: number;
  outputScore: number;
  onTimeScore: number;
  disciplineScore: number;
  weightedPoints: number;
  tasksDone: number;
  reportsCount: number;
  hasData: boolean;
}

export interface EmployeePerformanceSummary {
  userId: string;
  fullName: string;
  notionName: string | null;
  department: Department;
  avatarUrl: string | null;
  // Weighted scores (each 0..100, total 0..100)
  totalScore: number;
  grade: PerformanceGrade;
  hrRecommendation: string;
  lowDataWarning: boolean;
  pillarConfig: RolePillarConfig;
  qualityScore: number;
  outputScore: number;
  onTimeScore: number;
  disciplineScore: number;
  qualityDetailText: string;
  outputDetailText: string;
  onTimeDetailText: string;
  disciplineDetailText: string;
  // Executive-only private HR decision note (stripped for non-executives)
  hrNote?: ExecutiveHrNoteRecord | null;
  // Raw measurable metrics
  weightedPoints: number;
  tasksDone: number;
  tasksOpen: number;
  tasksOverdue: number;
  tasksOnTimeRate: number; // 0..100
  avgQualityStars: number | null; // 1..5
  avgRevisionRounds: number | null;
  ratingsCount: number;
  approvalsCount: number;
  dailyReportsCount: number;
  reportLinkRate: number; // 0..100
  attendanceDays: number;
  attendanceHours: number;
  dataCoveragePct: number; // 0..100
  leaveDays: number;
  workingDays: number;
  // Trend & Evidence
  prevPeriodDelta: number | null;
  monthlyTrend: MonthlyTrendPoint[];
  evidence: PerformanceEvidenceItem[];
}

export interface PerformanceOverviewResponse {
  mode: PerformancePeriodMode;
  year: number;
  month: number; // 1..12
  periodLabel: string;
  canReview: boolean;
  canCompareAll: boolean;
  availableYears: number[];
  members: Array<{
    id: string;
    fullName: string;
    department: Department;
  }>;
  employees: EmployeePerformanceSummary[];
  teamSummary: {
    avgScore: number;
    totalWeightedPoints: number;
    topPerformerName: string | null;
    topPerformerScore: number;
    needsCoachingCount: number;
    totalRatingsCount: number;
  };
}
