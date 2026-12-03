import { DashboardClient } from "@/components/DashboardClient";
import { getDemoDashboardData } from "@/lib/demo-data";
import { getDashboardData } from "@/lib/notion";
import type { DashboardData } from "@/types/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialData: DashboardData;
  let initialError: string | null = null;

  try {
    initialData = await getDashboardData();
  } catch (error) {
    initialError =
      error instanceof Error ? error.message : "ไม่สามารถเชื่อมต่อ Notion API ได้";
    initialData = getDemoDashboardData();
  }

  const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "Notion Dashboard";

  return (
    <DashboardClient
      appTitle={appTitle}
      initialData={initialData}
      initialError={initialError}
    />
  );
}
