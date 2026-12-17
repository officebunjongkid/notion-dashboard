import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listAuditEvents } from "@/lib/audit-log";
import { canViewExecutiveStats } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewExecutiveStats(user)) {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์เฉพาะ Executive" },
      { status: 403 }
    );
  }

  try {
    const logs = await listAuditEvents(user, 80);
    return NextResponse.json({ logs }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load audit logs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
