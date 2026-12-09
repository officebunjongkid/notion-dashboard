import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createTeamMember, listTeamProfiles } from "@/lib/phase4-store";
import { isExecutive } from "@/lib/rbac";
import { isSupabaseAdminConfigured } from "@/lib/supabase";
import type { Department, UserRole } from "@/types/auth";

export const dynamic = "force-dynamic";

const VALID_DEPARTMENTS: readonly Department[] = [
  "executive",
  "accounting",
  "graphic",
  "creative",
  "ae",
];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isExecutive(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์เฉพาะผู้บริหาร (Executive)" },
      { status: 403 }
    );
  }

  try {
    const members = await listTeamProfiles(user);
    const adminReady = Boolean(user.isDemo) || isSupabaseAdminConfigured();
    return NextResponse.json({ members, adminReady }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load members";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isExecutive(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์เพิ่มพนักงานเฉพาะผู้บริหาร (Executive)" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      notionName?: string | null;
      role?: UserRole;
      department?: Department;
    };

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const role: UserRole = body.role === "executive" ? "executive" : "staff";
    const department: Department = (
      VALID_DEPARTMENTS as readonly string[]
    ).includes(String(body.department))
      ? (body.department as Department)
      : "graphic";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "กรุณาระบุอีเมลที่ถูกต้อง" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" },
        { status: 400 }
      );
    }

    const member = await createTeamMember(user, {
      email,
      password,
      fullName: fullName || email.split("@")[0],
      notionName:
        typeof body.notionName === "string" && body.notionName.trim()
          ? body.notionName.trim()
          : null,
      role,
      department,
    });

    return NextResponse.json({ ok: true, member }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ADMIN_KEY_MISSING") {
        return NextResponse.json(
          {
            error:
              "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์ (ไม่สามารถสร้างบัญชีจากในแอพได้)",
          },
          { status: 503 }
        );
      }
      if (
        error.message === "EMAIL_ALREADY_EXISTS" ||
        error.message.toLowerCase().includes("already been registered")
      ) {
        return NextResponse.json(
          { error: "อีเมลนี้มีอยู่ในระบบแล้ว" },
          { status: 409 }
        );
      }
    }
    const message =
      error instanceof Error ? error.message : "Failed to create member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
