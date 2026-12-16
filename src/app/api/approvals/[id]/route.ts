import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  deleteClientApproval,
  resetClientApprovalToPending,
} from "@/lib/phase5-store";
import { canAccessApprovals } from "@/lib/rbac";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessApprovals,
    "Forbidden: ลิงก์ตรวจงานลูกค้าจำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing approval id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      action?: "reset_pending";
      nextRound?: number;
      deliverableUrl?: string;
      previewNote?: string;
    };

    if (body.action !== "reset_pending") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const approval = await resetClientApprovalToPending(
      auth.user,
      id,
      typeof body.nextRound === "number" ? body.nextRound : undefined,
      {
        deliverableUrl:
          typeof body.deliverableUrl === "string"
            ? body.deliverableUrl
            : undefined,
        previewNote:
          typeof body.previewNote === "string" ? body.previewNote : undefined,
      }
    );
    if (!approval) {
      return NextResponse.json(
        { error: "Approval not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, approval }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update approval";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessApprovals,
    "Forbidden: ลิงก์ตรวจงานลูกค้าจำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing approval id" }, { status: 400 });
  }

  try {
    const deleted = await deleteClientApproval(auth.user, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Approval not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete approval";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
