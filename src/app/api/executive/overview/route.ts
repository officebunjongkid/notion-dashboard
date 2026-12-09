import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFlowAccountDemoData } from "@/lib/flowaccount-demo";
import { listDailyReports } from "@/lib/phase2-store";
import { listLeaveRequests, listTeamProfiles } from "@/lib/phase4-store";
import {
  listClientApprovals,
  listProjectMargins,
  listSalesDeals,
} from "@/lib/phase5-store";
import { canViewExecutiveStats } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canViewExecutiveStats(user)) {
    return NextResponse.json(
      { error: "Forbidden: หน้านี้จำกัดสิทธิ์เฉพาะผู้บริหาร (Executive)" },
      { status: 403 }
    );
  }

  try {
    const [
      dailyReports,
      flowAccount,
      salesDeals,
      projectMargins,
      clientApprovals,
      leaveRequests,
      teamProfiles,
    ] = await Promise.all([
      listDailyReports(user),
      Promise.resolve(getFlowAccountDemoData()),
      listSalesDeals(user),
      listProjectMargins(user),
      listClientApprovals(user),
      listLeaveRequests(user),
      listTeamProfiles(user),
    ]);

    return NextResponse.json(
      {
        flowAccount,
        dailyReports,
        salesDeals,
        projectMargins,
        clientApprovals,
        leaveRequests,
        teamProfiles,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load executive overview";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
