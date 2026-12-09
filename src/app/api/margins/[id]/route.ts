import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { deleteProjectMargin, updateProjectMargin } from "@/lib/phase5-store";
import { canAccessCrmAndMargins } from "@/lib/rbac";
import type { MarginStatus, UpdateProjectMarginInput } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_STATUSES: readonly MarginStatus[] = [
  "on_track",
  "at_risk",
  "over_scope",
  "completed",
];

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Project Margin & Scope Guard จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing margin id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as UpdateProjectMarginInput;
    if (
      body.status !== undefined &&
      !(VALID_STATUSES as readonly string[]).includes(body.status)
    ) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const margin = await updateProjectMargin(auth.user, id, {
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : undefined,
      clientName:
        typeof body.clientName === "string" ? body.clientName : undefined,
      sellingPrice:
        typeof body.sellingPrice === "number" ? body.sellingPrice : undefined,
      estimatedCost:
        typeof body.estimatedCost === "number" ? body.estimatedCost : undefined,
      actualCost:
        typeof body.actualCost === "number" ? body.actualCost : undefined,
      revisionQuota:
        typeof body.revisionQuota === "number" ? body.revisionQuota : undefined,
      revisionsUsed:
        typeof body.revisionsUsed === "number" ? body.revisionsUsed : undefined,
      status: body.status,
      notes: typeof body.notes === "string" ? body.notes : undefined,
    });

    if (!margin) {
      return NextResponse.json(
        { error: "Project margin not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, margin }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update project margin";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Project Margin & Scope Guard จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing margin id" }, { status: 400 });
  }

  try {
    const deleted = await deleteProjectMargin(auth.user, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Project margin not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete project margin";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
