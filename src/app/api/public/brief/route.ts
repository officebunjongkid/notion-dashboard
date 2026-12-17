import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { toBangkokDateIso } from "@/lib/date";
import { pushLineSubmission } from "@/lib/line";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LOCAL_PHASE2_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "phase2.local.json")
  : path.join(process.cwd(), "data", "phase2.local.json");

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      clientName?: string;
      projectTitle?: string;
      contactName?: string;
      objective?: string;
      deliverables?: string;
      budgetNote?: string;
      dueDate?: string;
      refUrl?: string;
    };

    const clientName = (body.clientName ?? "").trim().slice(0, 120);
    const projectTitle = (body.projectTitle ?? "").trim().slice(0, 140);
    const objective = (body.objective ?? "").trim().slice(0, 1200);
    const deliverables = (body.deliverables ?? "").trim().slice(0, 1200);

    if (!clientName || !projectTitle || !objective) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อลูกค้า ชื่อโปรเจกต์ และเป้าหมายของงาน" },
        { status: 400 }
      );
    }

    const contactName = (body.contactName ?? "").trim().slice(0, 100);
    const budgetNote = (body.budgetNote ?? "").trim().slice(0, 200);
    const refUrl = (body.refUrl ?? "").trim().slice(0, 400);
    const dueDate =
      body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate.trim())
        ? body.dueDate.trim()
        : toBangkokDateIso(new Date().toISOString());

    const nowIso = new Date().toISOString();
    const title = `บรีฟลูกค้า: ${projectTitle}`;
    const payload = {
      clientName,
      contactName,
      objective,
      deliverables,
      budgetNote,
      handoffDepartment: "Creative + Graphic",
      refUrl,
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
        "[บรีฟใหม่จากลูกค้า]",
        `ลูกค้า: ${clientName}${contactName ? ` (${contactName})` : ""}`,
        `โปรเจกต์: ${projectTitle}`,
        `เป้าหมาย: ${objective.slice(0, 200)}`,
        deliverables ? `Deliverables: ${deliverables.slice(0, 200)}` : "",
        budgetNote ? `งบประมาณ: ${budgetNote}` : "",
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
