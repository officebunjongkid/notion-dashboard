import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getLineConfigStatus,
  pushLineSubmission,
  uploadSubmissionPdf,
  type LineCardStyleInput,
  type LinePushResult,
  type UploadedSubmissionPdf,
} from "@/lib/line";
import { updateNotionTasks, type UpdateTaskInput } from "@/lib/notion";
import { createDailyReports } from "@/lib/phase2-store";
import type {
  CreateDailyReportInput,
  DailyReportRecord,
  DailyReportStatus,
} from "@/types/phase2";

export const dynamic = "force-dynamic";

interface SubmitItemInput extends UpdateTaskInput {
  taskTitle?: string;
  projectTitle?: string;
}

interface SubmitRequestBody {
  items?: SubmitItemInput[];
  tomorrowPlan?: string;
  pdfs?: Array<{ name: string; dataUrl: string }>;
  uploadedPdfs?: Array<{ name: string; url: string }>;
  line?: {
    send?: boolean;
    message?: string;
    images?: string[];
    cardBg?: string;
    cardStyle?: LineCardStyleInput;
  };
}

function mapProcessStatusToReportStatus(status: string): DailyReportStatus {
  const lower = status.trim().toLowerCase();
  if (
    lower.includes("done") ||
    lower.includes("finish") ||
    lower.includes("publish") ||
    lower.includes("end")
  ) {
    return "approved";
  }
  if (lower.includes("block") || lower.includes("wait")) {
    return "blocked";
  }
  if (lower.includes("progress") || lower.includes("process")) {
    return "in_progress";
  }
  return "submitted";
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ line: getLineConfigStatus() }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as SubmitRequestBody;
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

    // Collect PDFs pre-uploaded directly to Vercel Blob (up to 25 MB each), plus fallback base64 uploads
    const uploadedPdfs: UploadedSubmissionPdf[] = [];
    if (Array.isArray(body?.uploadedPdfs)) {
      for (const p of body.uploadedPdfs.slice(0, 3)) {
        const cleanUrl = typeof p?.url === "string" ? p.url.trim() : "";
        const cleanName = typeof p?.name === "string" ? p.name.trim().slice(0, 120) : "document.pdf";
        if (cleanUrl.startsWith("https://")) {
          uploadedPdfs.push({ name: cleanName || "document.pdf", url: cleanUrl });
        }
      }
    }
    if (uploadedPdfs.length < 3 && Array.isArray(body?.pdfs) && body.pdfs.length > 0) {
      const pdfResults = await Promise.allSettled(
        body.pdfs.slice(0, 3 - uploadedPdfs.length).map((pdf) => uploadSubmissionPdf(pdf))
      );
      for (const r of pdfResults) {
        if (r.status === "fulfilled" && r.value) {
          uploadedPdfs.push(r.value);
        }
      }
    }

    const firstPdfUrl = uploadedPdfs[0]?.url || "";

    // Do NOT push uploaded PDF/image URLs into Notion — update only task status/details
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

    let lineResult: LinePushResult | null = null;
    if (body?.line?.send && body.line.message?.trim()) {
      const senderName = (user.fullName || user.email.split("@")[0] || "").trim();
      lineResult = await pushLineSubmission({
        message: body.line.message.trim(),
        imageDataUrls: body.line.images,
        pdfs: uploadedPdfs,
        cardBg: body.line.cardBg,
        cardStyle: body.line.cardStyle,
        sender: {
          name: senderName,
          iconUrl: user.avatarUrl,
          userId: user.id,
        },
      });
    }

    let savedReports: DailyReportRecord[] = [];
    try {
      const tomorrowPlan = body?.tomorrowPlan?.trim() || null;
      const reportInputs: CreateDailyReportInput[] = items.map((item) => {
        const title = item.taskTitle?.trim() || item.taskId;
        const noteText = item.note?.trim();
        const summary = noteText
          ? `${title} [${item.status}] — ${noteText}`
          : `${title} [${item.status}]`;

        return {
          notionTaskId: item.taskId,
          projectTitle: item.projectTitle?.trim() || null,
          taskTitle: title,
          summary,
          submissionUrl: item.workUrl?.trim() || firstPdfUrl || null,
          tomorrowPlan,
          lineSent: Boolean(lineResult?.sent),
          status: mapProcessStatusToReportStatus(item.status),
        };
      });
      savedReports = await createDailyReports(user, reportInputs);
    } catch (dbErr) {
      console.error("[/api/submit] failed to persist daily_reports:", dbErr);
    }

    return NextResponse.json(
      { ok: true, updated, results, line: lineResult, savedReports, uploadedPdfs },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update Notion tasks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
