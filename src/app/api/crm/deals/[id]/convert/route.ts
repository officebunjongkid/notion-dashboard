import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { pushLineSubmission } from "@/lib/line";
import { convertSalesDealToProject } from "@/lib/phase5-store";
import { canAccessCrmAndMargins } from "@/lib/rbac";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: ปิดดีลส่งต่อโปรเจกต์จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing deal id" }, { status: 400 });
  }

  try {
    let notifyLine = false;
    try {
      const body = (await request.json()) as { notifyLine?: boolean };
      notifyLine = Boolean(body?.notifyLine);
    } catch {
      // Optional JSON body
    }

    const result = await convertSalesDealToProject(auth.user, id);
    if (!result) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    let line = null;
    if (notifyLine) {
      const msg = [
        "[ปิดดีลสำเร็จ — ส่งต่อเปิดโปรเจกต์ & วางบิลมัดจำ]",
        `ลูกค้า: ${result.deal.clientName}`,
        `โปรเจกต์: ${result.deal.dealTitle}`,
        `มูลค่าดีล: ฿${result.deal.estimatedValue.toLocaleString("th-TH")}`,
        `ผู้ปิดดีล: ${auth.user.fullName}`,
      ].join("\n");
      line = await pushLineSubmission({ message: msg });
    }

    return NextResponse.json(
      {
        ok: true,
        ...result,
        line,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "ALREADY_CONVERTED") {
      return NextResponse.json(
        { error: "ดีลนี้ส่งต่อไปเปิดโปรเจกต์/วางบิลแล้ว" },
        { status: 409 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to convert deal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
