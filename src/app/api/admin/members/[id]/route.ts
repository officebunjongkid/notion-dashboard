import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateTeamProfile } from "@/lib/phase4-store";
import { isExecutive } from "@/lib/rbac";
import type { Department, UserRole } from "@/types/auth";

export const dynamic = "force-dynamic";

const VALID_DEPARTMENTS: readonly Department[] = [
  "executive",
  "accounting",
  "graphic",
  "creative",
  "ae",
];

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing member id" }, { status: 400 });
  }

  if (!isExecutive(user) && user.id !== id) {
    return NextResponse.json(
      { error: "Forbidden: ไม่มีสิทธิ์แก้ไขข้อมูลสมาชิกคนอื่น" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      notionName?: string | null;
      role?: UserRole;
      department?: Department;
    };

    if (
      body.department !== undefined &&
      !(VALID_DEPARTMENTS as readonly string[]).includes(body.department)
    ) {
      return NextResponse.json({ error: "Invalid department" }, { status: 400 });
    }
    if (
      body.role !== undefined &&
      body.role !== "executive" &&
      body.role !== "staff"
    ) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const updated = await updateTeamProfile(user, id, {
      fullName: typeof body.fullName === "string" ? body.fullName : undefined,
      notionName:
        body.notionName === null || typeof body.notionName === "string"
          ? body.notionName
          : undefined,
      role: body.role,
      department: body.department,
    });

    if (!updated) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, member: updated }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
