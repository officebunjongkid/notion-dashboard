import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { pushLineSubmission } from "@/lib/line";
import {
  getDepartmentItemById,
  handoffDepartmentItem,
} from "@/lib/phase2-store";
import { canAccessDepartmentZone } from "@/lib/rbac";
import type { WorkspaceDepartment, WorkspaceModule } from "@/types/phase2";

export const dynamic = "force-dynamic";

type HandoffTargetKey =
  | "creative_briefs"
  | "accounting_docs"
  | "ae_revisions";

const TARGET_MAP: Record<
  HandoffTargetKey,
  { department: WorkspaceDepartment; module: WorkspaceModule; label: string }
> = {
  creative_briefs: {
    department: "creative",
    module: "creative_briefs",
    label: "แผนกครีเอทีฟ (คลังบรีฟ & คอนเซปต์)",
  },
  accounting_docs: {
    department: "accounting",
    module: "accounting_docs",
    label: "แผนกบัญชี (เช็คลิสต์เอกสาร & เบิกจ่าย)",
  },
  ae_revisions: {
    department: "ae",
    module: "ae_revisions",
    label: "แผนก AE (ส่งมอบ & รอบแก้ไข)",
  },
};

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const existing = await getDepartmentItemById(user, id);
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    if (!canAccessDepartmentZone(user, existing.department)) {
      return NextResponse.json(
        { error: "Forbidden: ไม่มีสิทธิ์ส่งต่อรายการของแผนกนี้" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      target?: HandoffTargetKey;
      notifyLine?: boolean;
    };
    const targetKey = body?.target;
    if (!targetKey || !TARGET_MAP[targetKey]) {
      return NextResponse.json(
        { error: "Invalid handoff target" },
        { status: 400 }
      );
    }

    const targetSpec = TARGET_MAP[targetKey];
    const p = existing.payload ?? {};

    let targetPayload: Record<string, unknown> = {};
    let targetTitle = existing.title;
    let targetStatus = "draft";
    let sourceNextStatus: string | undefined;

    if (targetKey === "creative_briefs") {
      targetTitle = `[Handoff จาก AE] ${existing.title}`;
      targetStatus = "draft";
      targetPayload = {
        concept: String(p.objective ?? ""),
        targetAudience: String(p.clientName ?? ""),
        keyMessage: String(p.deliverables ?? ""),
        references: String(p.refUrl ?? ""),
        note: `ส่งต่อจาก AE โดย ${user.fullName}${p.budgetNote ? ` · ${String(p.budgetNote)}` : ""}`,
      };
      if (existing.module === "ae_briefs") sourceNextStatus = "handed_off";
    } else if (targetKey === "accounting_docs") {
      targetTitle = `[เปิดบิล/มัดจำ] ${existing.title}`;
      targetStatus = "pending";
      targetPayload = {
        docType: "ใบวางบิล",
        counterparty: String(p.clientName ?? existing.projectTitle ?? ""),
        amount: "",
        referenceNo: "",
        docUrl: String(p.refUrl ?? ""),
        checklist: {
          receipt: false,
          taxInvoice: false,
          wht: false,
          paid: false,
          flowAccount: false,
        },
        note: `ส่งต่อจาก AE โดย ${user.fullName}${p.budgetNote ? ` · ${String(p.budgetNote)}` : ""}`,
      };
    } else if (targetKey === "ae_revisions") {
      targetTitle = `[ส่งตรวจจากครีเอทีฟ] ${existing.title}`;
      targetStatus = "waiting_client";
      targetPayload = {
        roundNumber: "1",
        ownerName: user.fullName,
        deliverableUrl: String(p.references ?? p.docUrl ?? ""),
        clientFeedback: String(p.concept ?? p.body ?? ""),
      };
    }

    const result = await handoffDepartmentItem(
      user,
      id,
      {
        department: targetSpec.department,
        module: targetSpec.module,
        title: targetTitle,
        projectTitle: existing.projectTitle,
        status: targetStatus,
        dueDate: existing.dueDate,
        payload: targetPayload,
      },
      sourceNextStatus
    );

    if (!result) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    let line = null;
    if (body.notifyLine) {
      const msg = [
        `[ส่งต่องานข้ามแผนก]`,
        `ปลายทาง: ${targetSpec.label}`,
        `โปรเจกต์: ${existing.projectTitle || "-"}`,
        `หัวข้อ: ${existing.title}`,
        `ผู้ส่งต่อ: ${user.fullName}`,
      ].join("\n");
      line = await pushLineSubmission({ message: msg });
    }

    return NextResponse.json(
      {
        ok: true,
        targetLabel: targetSpec.label,
        created: result.created,
        sourceUpdated: result.sourceUpdated,
        line,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to handoff item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
