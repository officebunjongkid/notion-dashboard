import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteTeamMember, updateTeamProfile } from "@/lib/phase4-store";
import { isExecutive, normalizeAllowedSections } from "@/lib/rbac";
import type { Department, SectionKey, UserRole } from "@/types/auth";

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
      avatarUrl?: string | null;
      allowedSections?: SectionKey[];
      newPassword?: string;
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
    if (
      body.newPassword !== undefined &&
      (typeof body.newPassword !== "string" || body.newPassword.length < 6)
    ) {
      return NextResponse.json(
        { error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (
      body.avatarUrl !== undefined &&
      body.avatarUrl !== null &&
      typeof body.avatarUrl === "string"
    ) {
      const trimmed = body.avatarUrl.trim();
      if (trimmed.length > 350_000) {
        return NextResponse.json(
          { error: "รูปโปรไฟล์มีขนาดใหญ่เกินไป กรุณาเลือกรูปที่เล็กลง" },
          { status: 400 }
        );
      }
      if (
        trimmed &&
        !trimmed.startsWith("data:image/") &&
        !trimmed.startsWith("https://")
      ) {
        return NextResponse.json(
          { error: "รูปแบบรูปโปรไฟล์ไม่ถูกต้อง" },
          { status: 400 }
        );
      }
    }

    const updated = await updateTeamProfile(user, id, {
      fullName: typeof body.fullName === "string" ? body.fullName : undefined,
      notionName:
        body.notionName === null || typeof body.notionName === "string"
          ? body.notionName
          : undefined,
      role: body.role,
      department: body.department,
      avatarUrl:
        body.avatarUrl === null || typeof body.avatarUrl === "string"
          ? body.avatarUrl
          : undefined,
      allowedSections: Array.isArray(body.allowedSections)
        ? normalizeAllowedSections(body.allowedSections)
        : undefined,
      newPassword:
        typeof body.newPassword === "string" ? body.newPassword : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, member: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof Error && error.message === "ADMIN_KEY_MISSING") {
      return NextResponse.json(
        { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์" },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to update member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isExecutive(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์ลบพนักงานเฉพาะผู้บริหาร (Executive)" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing member id" }, { status: 400 });
  }

  try {
    const deleted = await deleteTeamMember(user, id);
    if (!deleted) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CANNOT_DELETE_SELF") {
        return NextResponse.json(
          { error: "ไม่สามารถลบบัญชีตัวเองที่กำลังล็อกอินอยู่ได้" },
          { status: 400 }
        );
      }
      if (error.message === "ADMIN_KEY_MISSING") {
        return NextResponse.json(
          { error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์" },
          { status: 503 }
        );
      }
    }
    const message =
      error instanceof Error ? error.message : "Failed to delete member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
