import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listTeamProfiles } from "@/lib/phase4-store";
import { isExecutive } from "@/lib/rbac";

export const dynamic = "force-dynamic";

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
    return NextResponse.json({ members }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load members";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
