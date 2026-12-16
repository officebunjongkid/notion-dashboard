import { NextRequest, NextResponse } from "next/server";
import { pushLineSubmission } from "@/lib/line";
import {
  getPublicClientApproval,
  submitPublicClientApproval,
} from "@/lib/phase5-store";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  try {
    const approval = await getPublicClientApproval(token);
    if (!approval) {
      return NextResponse.json(
        { error: "ไม่พบลิงก์ตรวจงานนี้ หรือลิงก์ถูกยกเลิกแล้ว" },
        { status: 404 }
      );
    }
    return NextResponse.json({ approval }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load review";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      decision?: string;
      comment?: string;
      reviewerName?: string;
    };

    if (
      body.decision !== "approved" &&
      body.decision !== "changes_requested"
    ) {
      return NextResponse.json(
        { error: "Invalid decision (must be approved or changes_requested)" },
        { status: 400 }
      );
    }

    const comment = typeof body.comment === "string" ? body.comment.trim() : "";
    const reviewerName =
      typeof body.reviewerName === "string" ? body.reviewerName.trim() : "";

    if (body.decision === "changes_requested" && !comment) {
      return NextResponse.json(
        { error: "กรุณาระบุรายละเอียดจุดที่ต้องการให้แก้ไข" },
        { status: 400 }
      );
    }

    const existing = await getPublicClientApproval(token);
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบลิงก์ตรวจงานนี้ หรือลิงก์ถูกยกเลิกแล้ว" },
        { status: 404 }
      );
    }
    if (existing.status === "approved") {
      return NextResponse.json(
        { error: "งานนี้ได้รับการอนุมัติเรียบร้อยแล้ว ไม่สามารถส่งคำตอบซ้ำได้" },
        { status: 409 }
      );
    }
    if (existing.status === "changes_requested") {
      return NextResponse.json(
        { error: "ส่งคำขอแก้ไขรอบนี้ไปแล้ว กรุณารอทีมงานส่งไฟล์รอบถัดไป" },
        { status: 409 }
      );
    }

    const approval = await submitPublicClientApproval(token, {
      decision: body.decision,
      comment,
      reviewerName,
    });

    if (!approval) {
      return NextResponse.json(
        { error: "ไม่พบลิงก์ตรวจงานนี้ หรือลิงก์ถูกยกเลิกแล้ว" },
        { status: 404 }
      );
    }

    const lineMsg = [
      body.decision === "approved"
        ? "[ลูกค้าอนุมัติงานแล้ว]"
        : "[ลูกค้าขอแก้ไขงาน]",
      `โปรเจกต์: ${approval.projectTitle || "-"}`,
      `ชิ้นงาน: ${approval.title} (รอบ ${approval.roundNumber})`,
      `ลูกค้า: ${approval.clientName}${reviewerName ? ` · ผู้ตรวจ: ${reviewerName}` : ""}`,
      comment ? `คอมเมนต์: ${comment}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const line = await pushLineSubmission({ message: lineMsg }).catch(
      () => null
    );

    return NextResponse.json({ ok: true, approval, line }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit client review";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
