import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/notion";
import { sanitizeDashboardDataForUser } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const forceRefresh =
      request.nextUrl.searchParams.get("refresh") === "1";
    const raw = await getDashboardData({ forceRefresh });
    const data = sanitizeDashboardDataForUser(raw, user);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load Notion data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
