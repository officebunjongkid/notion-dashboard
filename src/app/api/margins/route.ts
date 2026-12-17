import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { recordAuditEvent } from "@/lib/audit-log";
import { createProjectMargin, listProjectMargins } from "@/lib/phase5-store";
import { canAccessMargins } from "@/lib/rbac";
import type { CreateProjectMarginInput, MarginStatus } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_STATUSES: readonly MarginStatus[] = [
  "on_track",
  "at_risk",
  "over_scope",
  "completed",
];

export async function GET() {
  const auth = await requireApiUser(
    canAccessMargins,
    "Forbidden: Project Margin & Scope Guard จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const margins = await listProjectMargins(auth.user);
    return NextResponse.json({ margins }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load project margins";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessMargins,
    "Forbidden: Project Margin & Scope Guard จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Partial<CreateProjectMarginInput>;
    const projectTitle =
      typeof body.projectTitle === "string" ? body.projectTitle.trim() : "";

    if (!projectTitle) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อโปรเจกต์" },
        { status: 400 }
      );
    }

    if (
      body.status !== undefined &&
      !(VALID_STATUSES as readonly string[]).includes(body.status)
    ) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const margin = await createProjectMargin(auth.user, {
      projectTitle,
      clientName:
        typeof body.clientName === "string" ? body.clientName : undefined,
      sellingPrice: Number(body.sellingPrice ?? 0),
      estimatedCost: Number(body.estimatedCost ?? 0),
      actualCost: Number(body.actualCost ?? 0),
      revisionQuota:
        typeof body.revisionQuota === "number" ? body.revisionQuota : 2,
      revisionsUsed:
        typeof body.revisionsUsed === "number" ? body.revisionsUsed : 0,
      status: body.status,
      notes: typeof body.notes === "string" ? body.notes : undefined,
    });

    void recordAuditEvent(auth.user, {
      category: "margin",
      action: "create_margin",
      summary: `สร้าง Project Margin: ${margin.projectTitle} (ขาย ฿${Math.round(margin.sellingPrice).toLocaleString("th-TH")})`,
      targetId: margin.id,
    });

    return NextResponse.json({ ok: true, margin }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to create project margin";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
