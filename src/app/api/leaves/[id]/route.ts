import { NextRequest, NextResponse } from "next/server";
import { recordAuditEvent } from "@/lib/audit-log";
import { getCurrentUser } from "@/lib/auth";
import { deleteLeaveRequest, reviewLeaveRequest } from "@/lib/phase4-store";
import { isExecutive } from "@/lib/rbac";
import type { LeaveStatus } from "@/types/phase4";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isExecutive(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์อนุมัติเฉพาะ Executive" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { status?: LeaveStatus };
    if (
      body.status !== "approved" &&
      body.status !== "rejected" &&
      body.status !== "pending"
    ) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const leave = await reviewLeaveRequest(user, id, body.status);
    if (!leave) {
      return NextResponse.json(
        { error: "Leave request not found" },
        { status: 404 }
      );
    }
    void recordAuditEvent(user, {
      category: "leave",
      action: `leave_${body.status}`,
      summary: `${body.status === "approved" ? "อนุมัติ" : body.status === "rejected" ? "ไม่อนุมัติ" : "ปรับสถานะ"}คำขอลาของ ${leave.authorName} (${leave.startDate})`,
      targetId: leave.id,
    });

    return NextResponse.json({ ok: true, leave }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to review leave request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const deleted = await deleteLeaveRequest(user, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Leave request not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN_LEAVE_DELETE") {
      return NextResponse.json(
        { error: "Forbidden: ลบได้เฉพาะรายการของตัวเองหรือ Executive" },
        { status: 403 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to delete leave request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
