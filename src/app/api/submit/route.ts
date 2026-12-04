import { NextRequest, NextResponse } from "next/server";
import { updateNotionTasks, type UpdateTaskInput } from "@/lib/notion";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { items?: UpdateTaskInput[] };
    const items = body?.items;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกงานอย่างน้อย 1 รายการ" },
        { status: 400 }
      );
    }

    for (const item of items) {
      if (!item?.taskId || !item?.status) {
        return NextResponse.json(
          { error: "ข้อมูลงานไม่ครบ (ต้องมี taskId และ status)" },
          { status: 400 }
        );
      }
    }

    const { updated, results } = await updateNotionTasks(items);

    if (updated === 0) {
      const firstError =
        results.find((r) => !r.ok)?.error || "ไม่สามารถอัปเดต Notion ได้";
      const isForbidden = firstError.includes("Update content");
      return NextResponse.json(
        { error: firstError, results },
        { status: isForbidden ? 403 : 400 }
      );
    }

    return NextResponse.json({ ok: true, updated, results }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update Notion tasks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
