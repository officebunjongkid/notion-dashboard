import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { upsertExecutiveHrNote } from "@/lib/performance-store";
import { canViewExecutiveStats } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewExecutiveStats(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์เฉพาะผู้บริหาร (Executive)" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      targetUserId?: string;
      targetName?: string;
      year?: number;
      bonusDecision?: string;
      raiseDecision?: string;
      nextYearGoal?: string;
      privateNote?: string;
    };

    const targetUserId =
      typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const year = Number(body.year);
    if (!targetUserId || !Number.isFinite(year) || year < 2020 || year > 2035) {
      return NextResponse.json(
        { error: "ข้อมูลพนักงานหรือปีไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const note = await upsertExecutiveHrNote(user, {
      targetUserId,
      targetName: typeof body.targetName === "string" ? body.targetName : undefined,
      year: Math.round(year),
      bonusDecision: typeof body.bonusDecision === "string" ? body.bonusDecision : "",
      raiseDecision: typeof body.raiseDecision === "string" ? body.raiseDecision : "",
      nextYearGoal: typeof body.nextYearGoal === "string" ? body.nextYearGoal : "",
      privateNote: typeof body.privateNote === "string" ? body.privateNote : "",
    });

    return NextResponse.json({ ok: true, note }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save HR note";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
