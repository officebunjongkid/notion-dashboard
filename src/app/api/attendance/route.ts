import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  clockInSession,
  clockOutSession,
  getAttendanceSnapshot,
} from "@/lib/attendance-store";
import { canViewExecutiveStats } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  const requestedScope = request.nextUrl.searchParams.get("scope");
  const limitRaw = Number(request.nextUrl.searchParams.get("limit") || "100");
  const limit = Number.isFinite(limitRaw) ? limitRaw : 100;

  let scope: "me" | "team" | "all" = "team";
  if (requestedScope === "me") scope = "me";
  else if (requestedScope === "all" && canViewExecutiveStats(auth.user)) {
    scope = "all";
  }

  try {
    const snapshot = await getAttendanceSnapshot(auth.user, { scope, limit });
    return NextResponse.json(snapshot, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "โหลดข้อมูลลงเวลาไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  try {
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      mode?: string;
      note?: string;
    } | null;

    if (!body?.action || (body.action !== "clock_in" && body.action !== "clock_out")) {
      return NextResponse.json(
        { error: "ระบุ action เป็น clock_in หรือ clock_out" },
        { status: 400 }
      );
    }

    if (body.action === "clock_in") {
      if (body.mode !== undefined && body.mode !== "office" && body.mode !== "wfh") {
        return NextResponse.json(
          { error: "mode ต้องเป็น office หรือ wfh" },
          { status: 400 }
        );
      }
      const result = await clockInSession(auth.user, {
        mode: body.mode,
        note: body.note,
      });
      return NextResponse.json(
        {
          ok: true,
          alreadyOpen: result.alreadyOpen,
          session: result.session,
        },
        { status: result.alreadyOpen ? 200 : 201 }
      );
    }

    const session = await clockOutSession(auth.user, { note: body.note });
    if (!session) {
      return NextResponse.json(
        { error: "ไม่พบรายการลงเวลาเข้าที่เปิดอยู่" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, session }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "บันทึกเวลาไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
