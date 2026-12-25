import { NextRequest, NextResponse } from "next/server";
import { getAttendanceSnapshot } from "@/lib/attendance-store";
import { getCurrentUser } from "@/lib/auth";
import { toBangkokDateIso } from "@/lib/date";
import { readFlowAccountSnapshot } from "@/lib/flowaccount-store";
import { getDashboardData } from "@/lib/notion";
import {
  canReviewPerformance,
  computeStaffPerformance,
  createPerformanceRating,
  listExecutiveHrNotes,
  listPerformanceRatings,
} from "@/lib/performance-store";
import { listDailyReports, listDepartmentItems } from "@/lib/phase2-store";
import { listLeaveRequests, listTeamProfiles } from "@/lib/phase4-store";
import {
  listClientApprovals,
  listProjectMargins,
  listSalesDeals,
} from "@/lib/phase5-store";
import { canViewExecutiveStats } from "@/lib/rbac";
import type { Department } from "@/types/auth";
import type { TeamProfileRecord } from "@/types/phase4";
import type {
  CreatePerformanceRatingInput,
  PerformanceOverviewResponse,
  PerformancePeriodMode,
  WorkSize,
} from "@/types/performance";

export const dynamic = "force-dynamic";

const THAI_MONTH_FULL = [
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

const VALID_DEPARTMENTS = new Set<string>([
  "executive",
  "accounting",
  "graphic",
  "creative",
  "ae",
]);

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const todayIso = toBangkokDateIso(new Date().toISOString());
    const currentYear = Number(todayIso.slice(0, 4)) || 2026;
    const currentMonth = Number(todayIso.slice(5, 7)) || 1;

    const { searchParams } = new URL(request.url);
    const mode: PerformancePeriodMode =
      searchParams.get("mode") === "year" ? "year" : "month";
    const yearRaw = Number(searchParams.get("year") ?? currentYear);
    const year =
      Number.isFinite(yearRaw) && yearRaw >= 2020 && yearRaw <= 2035
        ? Math.round(yearRaw)
        : currentYear;
    const monthRaw = Number(searchParams.get("month") ?? currentMonth);
    const month =
      Number.isFinite(monthRaw) && monthRaw >= 1 && monthRaw <= 12
        ? Math.round(monthRaw)
        : currentMonth;
    const deptFilter = searchParams.get("department") || "all";

    const canCompareAll = canViewExecutiveStats(user);
    const canReview = canReviewPerformance(user);

    const selfProfile: TeamProfileRecord = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      notionName: user.notionName,
      role: user.role,
      department: user.department,
      avatarUrl: user.avatarUrl ?? null,
      allowedSections: user.allowedSections ?? [],
    };

    const [
      dashboardData,
      dailyReports,
      leaveRequests,
      clientApprovals,
      ratings,
      allProfiles,
      salesDeals,
      projectMargins,
      accountingDocs,
      hrNotes,
      attendanceSnapshot,
      flowAccountSnapshot,
    ] = await Promise.all([
      getDashboardData().catch(() => ({
        tasks: [],
      })),
      listDailyReports(user).catch(() => []),
      listLeaveRequests(user).catch(() => []),
      listClientApprovals(user).catch(() => []),
      listPerformanceRatings(user).catch(() => []),
      canCompareAll || canReview
        ? listTeamProfiles(user).catch(() => [selfProfile])
        : Promise.resolve([selfProfile]),
      canCompareAll || user.department === "ae"
        ? listSalesDeals(user).catch(() => [])
        : Promise.resolve([]),
      canCompareAll || user.department === "ae"
        ? listProjectMargins(user).catch(() => [])
        : Promise.resolve([]),
      canCompareAll || user.department === "accounting"
        ? listDepartmentItems(user, {
            department: "accounting",
            module: "accounting_docs",
          }).catch(() => [])
        : Promise.resolve([]),
      canCompareAll
        ? listExecutiveHrNotes(user).catch(() => [])
        : Promise.resolve([]),
      getAttendanceSnapshot(user, {
        scope: canCompareAll ? "all" : "me",
        limit: 200,
      }).catch(() => null),
      canCompareAll ||
      user.department === "accounting" ||
      user.department === "ae"
        ? readFlowAccountSnapshot(user).catch(() => null)
        : Promise.resolve(null),
    ]);

    // Determine which profiles are scored & returned
    let scoredMembers: TeamProfileRecord[] = canCompareAll
      ? allProfiles
      : [selfProfile];

    if (canCompareAll && deptFilter !== "all" && VALID_DEPARTMENTS.has(deptFilter)) {
      scoredMembers = scoredMembers.filter((m) => m.department === deptFilter);
    }

    const employees = computeStaffPerformance({
      members: scoredMembers,
      mode,
      year,
      month,
      todayIso,
      tasks: dashboardData.tasks ?? [],
      dailyReports,
      approvals: clientApprovals,
      leaves: leaveRequests,
      ratings,
      salesDeals,
      projectMargins,
      accountingDocs,
      hrNotes: canCompareAll ? hrNotes : [],
      workSessions: canCompareAll
        ? attendanceSnapshot?.teamSessions ?? []
        : attendanceSnapshot?.mySessions ?? [],
      flowAccount: flowAccountSnapshot,
    }).map((emp) => (canCompareAll ? emp : { ...emp, hrNote: undefined }));

    const withData = employees.filter((e) => e.totalScore > 0);
    const reliable = withData.filter((e) => !e.lowDataWarning);
    const avgScore =
      withData.length > 0
        ? Math.round(
            withData.reduce((sum, e) => sum + e.totalScore, 0) / withData.length
          )
        : 0;
    const totalWeightedPoints = employees.reduce(
      (sum, e) => sum + e.weightedPoints,
      0
    );
    const top = reliable[0] ?? withData[0] ?? null;
    const needsCoachingCount = withData.filter((e) => e.totalScore < 70).length;
    const totalRatingsCount = employees.reduce(
      (sum, e) => sum + e.ratingsCount,
      0
    );

    const periodLabel =
      mode === "year"
        ? `ปี ${year}`
        : `${THAI_MONTH_FULL[month - 1] ?? month} ${year}`;

    const availableYears = Array.from(
      new Set([currentYear - 1, currentYear, currentYear + 1, year])
    ).sort((a, b) => b - a);

    const payload: PerformanceOverviewResponse = {
      mode,
      year,
      month,
      periodLabel,
      canReview,
      canCompareAll,
      availableYears,
      members: allProfiles.map((p) => ({
        id: p.id,
        fullName: p.fullName,
        department: p.department,
      })),
      employees,
      teamSummary: {
        avgScore,
        totalWeightedPoints,
        topPerformerName: top ? top.fullName : null,
        topPerformerScore: top ? top.totalScore : 0,
        needsCoachingCount,
        totalRatingsCount,
      },
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load performance overview";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canReviewPerformance(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์การประเมินเฉพาะ Executive / AE / Creative Lead" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Partial<CreatePerformanceRatingInput>;
    const targetUserId =
      typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const workTitle =
      typeof body.workTitle === "string" ? body.workTitle.trim() : "";

    if (!targetUserId || !workTitle) {
      return NextResponse.json(
        { error: "กรุณาเลือกพนักงานและระบุชื่องาน" },
        { status: 400 }
      );
    }

    const rating = await createPerformanceRating(user, {
      targetUserId,
      targetName: typeof body.targetName === "string" ? body.targetName : undefined,
      department:
        typeof body.department === "string" && VALID_DEPARTMENTS.has(body.department)
          ? (body.department as Department)
          : undefined,
      reviewDate: typeof body.reviewDate === "string" ? body.reviewDate : undefined,
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : undefined,
      workTitle,
      size: (body.size as WorkSize) || "M",
      qualityScore: Number(body.qualityScore ?? 4),
      revisionRounds: Number(body.revisionRounds ?? 1),
      evidenceUrl:
        typeof body.evidenceUrl === "string" ? body.evidenceUrl : undefined,
      comment: typeof body.comment === "string" ? body.comment : undefined,
    });

    return NextResponse.json({ ok: true, rating }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save rating";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
