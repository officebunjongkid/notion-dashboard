import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { BRIEF_TEMPLATES, isBriefType } from "@/lib/brief-templates";
import { toBangkokDateIso } from "@/lib/date";
import { pushLineSubmission } from "@/lib/line";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LOCAL_PHASE2_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "phase2.local.json")
  : path.join(process.cwd(), "data", "phase2.local.json");

function formatAnswersSummary(
  briefType: string,
  answers: Record<string, unknown> | undefined
): string {
  if (!answers || !isBriefType(briefType)) return "";
  const tpl = BRIEF_TEMPLATES[briefType];
  const lines: string[] = [];
  for (const section of tpl.sections) {
    for (const field of section.fields) {
      const raw = answers[field.key];
      const val = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === "string").join(", ")
        : typeof raw === "string"
        ? raw.trim()
        : "";
      if (!val) continue;
      lines.push(`• ${field.label}: ${val}`);
    }
  }
  return lines.join("\n").slice(0, 12000);
}

const MAX_BRIEF_PAYLOAD_BYTES = 80 * 1024;

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(
    `brief-submit:${getClientIp(request)}`,
    6,
    10 * 60 * 1000
  );
  if (!rl.ok) {
    return NextResponse.json(
      { error: "ส่งบรีฟถี่เกินไป กรุณารอสักครู่แล้วลองใหม่" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BRIEF_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "ข้อมูลบรีฟมีขนาดใหญ่เกินกำหนด" },
        { status: 413 }
      );
    }

    const body = JSON.parse(rawText || "{}") as {
      website?: string;
      briefType?: string;
      clientName?: string;
      projectTitle?: string;
      contactName?: string;
      objective?: string;
      deliverables?: string;
      budgetNote?: string;
      dueDate?: string;
      refUrl?: string;
      attachments?: Array<{ name?: string; url?: string }>;
      answers?: Record<string, unknown>;
    };

    // Honeypot: silently accept bot submissions without writing DB or pushing LINE
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const briefType = isBriefType(body.briefType) ? body.briefType : null;
    const tpl = briefType ? BRIEF_TEMPLATES[briefType] : null;

    const clientName = (body.clientName ?? "").trim().slice(0, 120);
    const projectTitle = (body.projectTitle ?? "").trim().slice(0, 140);
    const objective = (body.objective ?? "").trim().slice(0, 1500);
    const deliverables = (body.deliverables ?? "").trim().slice(0, 1500);

    if (!clientName || !projectTitle || !objective) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อแบรนด์ ชื่อโปรเจกต์ และรายละเอียดหลักให้ครบถ้วน" },
        { status: 400 }
      );
    }

    const contactName = (body.contactName ?? "").trim().slice(0, 140);
    const budgetNote = (body.budgetNote ?? "").trim().slice(0, 200);
    const refUrl = (body.refUrl ?? "").trim().slice(0, 400);
    const dueDate =
      body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate.trim())
        ? body.dueDate.trim()
        : toBangkokDateIso(new Date().toISOString());

    const detailedNotes = briefType
      ? formatAnswersSummary(briefType, body.answers)
      : "";

    const nowIso = new Date().toISOString();
    const prefix = tpl ? `[${tpl.badge}]` : "[บรีฟลูกค้า]";
    const title = `${prefix} ${projectTitle}`;
    const attachments = Array.isArray(body.attachments)
      ? body.attachments
          .filter(
            (a) =>
              a &&
              typeof a.url === "string" &&
              /^https:\/\//i.test(a.url.trim())
          )
          .slice(0, 8)
          .map((a) => ({
            name:
              typeof a.name === "string" && a.name.trim()
                ? a.name.trim().slice(0, 120)
                : "Reference Image",
            url: a.url!.trim(),
          }))
      : [];

    const payload = {
      briefType: briefType ?? "general",
      clientName,
      contactName,
      objective: detailedNotes || objective,
      deliverables,
      budgetNote,
      handoffDepartment: tpl?.handoffDepartment ?? "Creative + Graphic",
      refUrl,
      attachments,
      answers: body.answers ?? {},
      source: "public_client_brief_form",
    };

    if (isSupabaseAdminConfigured()) {
      const admin = createSupabaseAdminClient();
      const { error } = await admin.from("department_items").insert({
        department: "ae",
        module: "ae_briefs",
        project_title: projectTitle,
        title,
        status: "new",
        due_date: dueDate,
        payload,
        created_by: null,
        created_by_name: contactName
          ? `${contactName} (${clientName})`
          : clientName,
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (error) throw new Error(error.message);
    } else {
      let store: { dailyReports: unknown[]; departmentItems: unknown[] } = {
        dailyReports: [],
        departmentItems: [],
      };
      try {
        const raw = await fs.readFile(LOCAL_PHASE2_PATH, "utf8");
        const parsed = JSON.parse(raw) as typeof store;
        if (Array.isArray(parsed.departmentItems)) store = parsed;
      } catch {
        // Fresh local file
      }
      store.departmentItems.unshift({
        id: crypto.randomUUID(),
        department: "ae",
        module: "ae_briefs",
        projectTitle,
        title,
        status: "new",
        dueDate,
        payload,
        createdBy: null,
        createdByName: contactName
          ? `${contactName} (${clientName})`
          : clientName,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      await fs.mkdir(path.dirname(LOCAL_PHASE2_PATH), { recursive: true });
      await fs.writeFile(LOCAL_PHASE2_PATH, JSON.stringify(store, null, 2), "utf8");
    }

    await pushLineSubmission({
      message: [
        `📋 มีบรีฟใหม่จากลูกค้า ${prefix}`,
        `ลูกค้า/แบรนด์: ${clientName}`,
        `โปรเจกต์: ${projectTitle}`,
        contactName ? `ผู้ติดต่อ: ${contactName}` : "",
        attachments.length > 0 ? `แนบรูปเรฟ: ${attachments.length} รูป` : "",
        "ดูรายละเอียดทั้งหมดในแอป (โซนแผนก AE → รับบรีฟลูกค้า)",
      ]
        .filter(Boolean)
        .join("\n"),
    }).catch(() => null);

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ส่งบรีฟไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
