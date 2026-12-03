import { NextRequest, NextResponse } from "next/server";
import { getDashboardData } from "@/lib/notion";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const forceRefresh =
      request.nextUrl.searchParams.get("refresh") === "1";
    const data = await getDashboardData({ forceRefresh });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load Notion data";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
