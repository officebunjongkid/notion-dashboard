import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createDailyReports, listDailyReports } from "@/lib/phase2-store";
import type {
  CreateDailyReportInput,
  DailyReportStatus,
} from "@/types/phase2";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: readonly DailyReportStatus[] = [
  "submitted",
  "in_progress",
  "blocked",
  "approved",
];

function normalizeStatus(value: unknown): DailyReportStatus {
  if (
    typeof value === "string" &&
    (ALLOWED_STATUSES as readonly string[]).includes(value)
  ) {
    return value as DailyReportStatus;
  }
  return "submitted";
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const reports = await listDailyReports(user, {
      userId: searchParams.get("userId") || undefined,
      department: searchParams.get("department") || undefined,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
    });
    return NextResponse.json({ reports }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load daily reports";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as
      | CreateDailyReportInput
      | { items?: CreateDailyReportInput[] };

    const rawItems = Array.isArray(
      (body as { items?: CreateDailyReportInput[] })?.items
    )
      ? (body as { items: CreateDailyReportInput[] }).items
      : [body as CreateDailyReportInput];

    const normalized: CreateDailyReportInput[] = [];
    for (const item of rawItems) {
      const summary = typeof item?.summary === "string" ? item.summary.trim() : "";
      if (!summary) {
        return NextResponse.json(
          { error: "กรุณาระบุสรุปงานที่ทำวันนี้ (summary)" },
          { status: 400 }
        );
      }
      normalized.push({
        reportDate: item.reportDate,
        notionTaskId: item.notionTaskId ?? null,
        projectTitle: item.projectTitle?.trim() || null,
        taskTitle: item.taskTitle?.trim() || null,
        summary,
        submissionUrl:
          item.submissionUrl && /^https?:\/\//i.test(item.submissionUrl.trim())
            ? item.submissionUrl.trim()
            : null,
        tomorrowPlan: item.tomorrowPlan?.trim() || null,
        lineSent: Boolean(item.lineSent),
        status: normalizeStatus(item.status),
      });
    }

    const reports = await createDailyReports(user, normalized);
    return NextResponse.json({ ok: true, reports }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save daily report";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
