import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createLeaveRequest, listLeaveRequests } from "@/lib/phase4-store";
import type { LeaveType } from "@/types/phase4";

export const dynamic = "force-dynamic";

const VALID_TYPES: readonly LeaveType[] = ["wfh", "vacation", "sick", "personal"];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const leaves = await listLeaveRequests(user);
    return NextResponse.json({ leaves }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load leave requests";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      leaveType?: LeaveType;
      startDate?: string;
      endDate?: string;
      reason?: string;
    };

    if (
      !body.leaveType ||
      !(VALID_TYPES as readonly string[]).includes(body.leaveType)
    ) {
      return NextResponse.json(
        { error: "Invalid leaveType" },
        { status: 400 }
      );
    }

    const startDate = typeof body.startDate === "string" ? body.startDate.trim() : "";
    const endDate =
      typeof body.endDate === "string" && body.endDate.trim()
        ? body.endDate.trim()
        : startDate;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!startDate || !reason) {
      return NextResponse.json(
        { error: "กรุณาระบุวันที่และเหตุผล" },
        { status: 400 }
      );
    }

    const leave = await createLeaveRequest(user, {
      leaveType: body.leaveType,
      startDate,
      endDate,
      reason,
    });

    return NextResponse.json({ ok: true, leave }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create leave request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
