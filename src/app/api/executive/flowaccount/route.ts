import { after, NextResponse } from "next/server";
import { recordAuditEvent } from "@/lib/audit-log";
import { getCurrentUser } from "@/lib/auth";
import { isFlowAccountApiConfigured } from "@/lib/flowaccount-api";
import {
  getFlowAccountDemoData,
  mergeFlowAccountCsvImport,
} from "@/lib/flowaccount-demo";
import {
  clearFlowAccountSnapshot,
  readFlowAccountSnapshot,
  saveFlowAccountSnapshot,
  syncFlowAccountFromApi,
} from "@/lib/flowaccount-store";
import { canViewExecutiveStats } from "@/lib/rbac";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_CSV_CHARS = 5 * 1024 * 1024;

export async function POST(request: Request) {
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
    const body = (await request.json()) as {
      action?: string;
      csvText?: string;
      kind?: "auto" | "invoices" | "expenses";
    };

    if (body.action === "sync_api") {
      if (!isFlowAccountApiConfigured()) {
        return NextResponse.json(
          {
            error:
              "ยังไม่ได้ตั้งค่า FLOWACCOUNT_CLIENT_ID / FLOWACCOUNT_CLIENT_SECRET ในระบบ",
          },
          { status: 400 }
        );
      }
      const flowAccount = await syncFlowAccountFromApi(user);
      after(() =>
        recordAuditEvent(user, {
          category: "finance",
          action: "flowaccount_api_sync",
          summary: `ซิงก์ FlowAccount API (${flowAccount.invoices.length} บิล, ${flowAccount.expenses?.length ?? 0} รายจ่าย)`,
        })
      );
      return NextResponse.json(
        {
          flowAccount,
          flowAccountApiConfigured: true,
        },
        { status: 200 }
      );
    }

    if (body.action === "import_csv") {
      const csvText = typeof body.csvText === "string" ? body.csvText : "";
      if (!csvText.trim()) {
        return NextResponse.json(
          { error: "กรุณาเลือกไฟล์ CSV ที่มีข้อมูล" },
          { status: 400 }
        );
      }
      if (csvText.length > MAX_CSV_CHARS) {
        return NextResponse.json(
          { error: "ไฟล์ CSV มีขนาดใหญ่เกิน 5MB" },
          { status: 400 }
        );
      }

      const kind =
        body.kind === "invoices" || body.kind === "expenses"
          ? body.kind
          : "auto";
      const existing = await readFlowAccountSnapshot(user);
      const { dataset, importedKind } = mergeFlowAccountCsvImport(
        csvText,
        existing,
        kind
      );
      const saved = await saveFlowAccountSnapshot(user, dataset);
      after(() =>
        recordAuditEvent(user, {
          category: "finance",
          action: "flowaccount_csv_import",
          summary: `นำเข้า CSV FlowAccount (${importedKind === "expenses" ? "รายจ่าย" : "ใบแจ้งหนี้"}: ${saved.invoices.length} บิล, ${saved.expenses?.length ?? 0} รายจ่าย)`,
        })
      );

      return NextResponse.json(
        {
          flowAccount: saved,
          importedKind,
          flowAccountApiConfigured: isFlowAccountApiConfigured(),
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "FlowAccount sync failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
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
    await clearFlowAccountSnapshot(user);
    void recordAuditEvent(user, {
      category: "finance",
      action: "flowaccount_reset",
      summary: "ล้างข้อมูล FlowAccount กลับสู่โหมด Demo",
    });
    return NextResponse.json(
      {
        flowAccount: getFlowAccountDemoData(),
        flowAccountApiConfigured: isFlowAccountApiConfigured(),
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reset FlowAccount data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
