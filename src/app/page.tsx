import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getCurrentUser } from "@/lib/auth";
import { getDemoDashboardData } from "@/lib/demo-data";
import { getDashboardData } from "@/lib/notion";
import { sanitizeDashboardDataForUser } from "@/lib/rbac";
import type { DashboardData } from "@/types/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    redirect("/login");
  }

  let rawData: DashboardData;
  let initialError: string | null = null;

  try {
    rawData = await getDashboardData();
  } catch (error) {
    initialError =
      error instanceof Error ? error.message : "ไม่สามารถเชื่อมต่อ Notion API ได้";
    rawData = getDemoDashboardData();
  }

  const initialData = sanitizeDashboardDataForUser(rawData, currentUser);
  const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "BUNJONGKID OS";

  return (
    <DashboardClient
      appTitle={appTitle}
      currentUser={currentUser}
      initialData={initialData}
      initialError={initialError}
    />
  );
}
