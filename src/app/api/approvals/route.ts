import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  createClientApproval,
  listClientApprovals,
} from "@/lib/phase5-store";
import { canAccessCrmAndMargins } from "@/lib/rbac";
import type { CreateClientApprovalInput } from "@/types/phase5";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: ลิงก์ตรวจงานลูกค้าจำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const approvals = await listClientApprovals(auth.user);
    return NextResponse.json({ approvals }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load approvals";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: ลิงก์ตรวจงานลูกค้าจำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Partial<CreateClientApprovalInput>;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const clientName =
      typeof body.clientName === "string" ? body.clientName.trim() : "";
    const deliverableUrl =
      typeof body.deliverableUrl === "string"
        ? body.deliverableUrl.trim()
        : "";

    if (!title || !clientName || !deliverableUrl) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่องาน ชื่อลูกค้า และลิงก์ไฟล์งาน (https://...)" },
        { status: 400 }
      );
    }

    const approval = await createClientApproval(auth.user, {
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : "",
      clientName,
      title,
      roundNumber:
        typeof body.roundNumber === "number" ? body.roundNumber : 1,
      deliverableUrl,
      previewNote:
        typeof body.previewNote === "string" ? body.previewNote : undefined,
      linkedDepartmentItemId:
        typeof body.linkedDepartmentItemId === "string"
          ? body.linkedDepartmentItemId
          : null,
    });

    return NextResponse.json({ ok: true, approval }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_URL") {
      return NextResponse.json(
        { error: "ลิงก์ไฟล์งานต้องขึ้นต้นด้วย http:// หรือ https://" },
        { status: 400 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to create approval link";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
