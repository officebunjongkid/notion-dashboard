import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { toBangkokDateIso } from "@/lib/date";
import {
  canAccessDepartmentZone,
  canViewExecutiveStats,
} from "@/lib/rbac";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { AppUser, Department } from "@/types/auth";
import {
  MODULE_DEPARTMENT_MAP,
  type CreateDailyReportInput,
  type CreateDepartmentItemInput,
  type DailyReportRecord,
  type DailyReportStatus,
  type DepartmentItemRecord,
  type UpdateDepartmentItemInput,
  type WorkspaceDepartment,
  type WorkspaceModule,
} from "@/types/phase2";

interface LocalPhase2Store {
  dailyReports: DailyReportRecord[];
  departmentItems: DepartmentItemRecord[];
}

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "phase2.local.json")
  : path.join(process.cwd(), "data", "phase2.local.json");

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

function buildSeedStore(): LocalPhase2Store {
  const nowIso = new Date().toISOString();
  const today = toBangkokDateIso(nowIso);

  const dailyReports: DailyReportRecord[] = [
    {
      id: "seed-dr-1",
      userId: "demo-graphic-1",
      authorName: "หมีพูห์ (Graphic)",
      department: "graphic",
      reportDate: today,
      notionTaskId: null,
      projectTitle: "Haksa Coffee Rebrand",
      taskTitle: "Key Visual & Packaging Mockup V2",
      summary: "ปรับโทนสีและ layout หน้าซองกาแฟรอบ 2 พร้อมส่งพรีวิวให้ AE",
      submissionUrl: "https://drive.google.com",
      tomorrowPlan: "แตกไฟล์ Artwork สำหรับโรงพิมพ์",
      lineSent: true,
      status: "submitted",
      createdAt: nowIso,
    },
    {
      id: "seed-dr-2",
      userId: "demo-creative-1",
      authorName: "พี่เต้ (Creative)",
      department: "creative",
      reportDate: today,
      notionTaskId: null,
      projectTitle: "BUNJONGKID Launch Campaign",
      taskTitle: "สคริปต์ Reel เปิดตัว 3 คลิป",
      summary: "เขียนสคริปต์คลิปสั้น 3 แนว (Hook + CTA) ส่งตรวจแล้ว",
      submissionUrl: null,
      tomorrowPlan: "ทำ Storyboard ร่วมกับทีมกราฟิก",
      lineSent: false,
      status: "in_progress",
      createdAt: nowIso,
    },
    {
      id: "seed-dr-3",
      userId: "demo-ae-1",
      authorName: "พี่เทพ (AE)",
      department: "ae",
      reportDate: today,
      notionTaskId: null,
      projectTitle: "Mola Skincare Q4",
      taskTitle: "อัปเดตบรีฟ & นัดประชุมลูกค้า",
      summary: "สรุปฟีดแบ็กจากลูกค้าและส่งต่อรอบแก้ให้ทีมครีเอทีฟเรียบร้อย",
      submissionUrl: null,
      tomorrowPlan: "ติดตามใบเสนอราคาและยอดมัดจำงวดแรก",
      lineSent: true,
      status: "approved",
      createdAt: nowIso,
    },
  ];

  const departmentItems: DepartmentItemRecord[] = [
    {
      id: "seed-acc-1",
      department: "accounting",
      module: "accounting_docs",
      projectTitle: "Haksa Coffee Rebrand",
      title: "ใบวางบิลมัดจำงวด 1 (50%) + ใบกำกับภาษี",
      status: "pending",
      dueDate: today,
      payload: {
        docType: "ใบวางบิล",
        counterparty: "Haksa Coffee Co., Ltd.",
        amount: "45000",
        referenceNo: "INV-2026-041",
        docUrl: "",
        checklist: {
          receipt: false,
          taxInvoice: true,
          wht: true,
          paid: false,
          flowAccount: true,
        },
        note: "รอโอนภายในวันศุกร์นี้",
      },
      createdBy: "demo-acc-1",
      createdByName: "ทีมบัญชี (Accounting)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-cr-1",
      department: "creative",
      module: "creative_briefs",
      projectTitle: "Haksa Coffee Rebrand",
      title: "Concept หลัก: Craft Morning Ritual",
      status: "approved",
      dueDate: today,
      payload: {
        concept: "ถ่ายทอดความละเมียดของการชงกาแฟตอนเช้าแบบมินิมอลร่วมสมัย",
        targetAudience: "คนทำงานอายุ 25-38 ปี สายคาเฟ่และดีไซน์",
        keyMessage: "เริ่มวันดีๆ ด้วยกาแฟคั่วสดที่ใส่ใจทุกรายละเอียด",
        references: "https://www.behance.net",
        note: "ลูกค้าชอบโทนอุ่น + ฟอนต์ Editorial",
      },
      createdBy: "demo-creative-1",
      createdByName: "พี่เต้ (Creative)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-cr-2",
      department: "creative",
      module: "creative_moodboards",
      projectTitle: "Mola Skincare Q4",
      title: "Moodboard แสงธรรมชาติ + Glass Texture",
      status: "active",
      dueDate: null,
      payload: {
        category: "Visual Direction",
        links: "https://www.pinterest.com",
        tags: "minimal, glass, soft-light, editorial",
        note: "ใช้เป็น ref สำหรับเซ็ตถ่ายสินค้าสัปดาห์หน้า",
      },
      createdBy: "demo-creative-1",
      createdByName: "พี่เต้ (Creative)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-cr-3",
      department: "creative",
      module: "creative_scripts",
      projectTitle: "BUNJONGKID Launch Campaign",
      title: "Reel #1: เบื้องหลัง 24 ชม. ในสตูดิโอ",
      status: "review",
      dueDate: today,
      payload: {
        format: "Reel / TikTok",
        body: "Hook (0-3s): กว่าจะได้แบรนด์ที่คนจำได้...\nBody: ตัดสลับสเก็ตช์ + เทสต์สี + โมชัน\nCTA: ทักแชทปรึกษาโปรเจกต์ได้เลย",
        reviewerNote: "กระชับ Hook ให้จบใน 2 วิ",
        docUrl: "",
      },
      createdBy: "demo-creative-1",
      createdByName: "พี่เต้ (Creative)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-cr-4",
      department: "creative",
      module: "creative_calendar",
      projectTitle: "BUNJONGKID Launch Campaign",
      title: "โพสต์ Case Study: Haksa Brand Book",
      status: "producing",
      dueDate: today,
      payload: {
        channel: "IG / Facebook",
        contentType: "Carousel 8 สไลด์",
        captionPreview: "เบื้องหลังการออกแบบอัตลักษณ์แบรนด์ Haksa ตั้งแต่โลโก้จนถึง Packaging",
        assetUrl: "",
        note: "นัดลงเวลา 18:00 น.",
      },
      createdBy: "demo-creative-1",
      createdByName: "พี่เต้ (Creative)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-ae-1",
      department: "ae",
      module: "ae_briefs",
      projectTitle: "Mola Skincare Q4",
      title: "บรีฟแคมเปญเปิดตัวเซรั่มสูตรใหม่",
      status: "handed_off",
      dueDate: today,
      payload: {
        clientName: "Mola Beauty Thailand",
        objective: "สร้าง Awareness + ยอดสั่งซื้อรอบ Pre-order",
        deliverables: "Key Visual 3 ชิ้น, Reel 4 คลิป, Packaging Box",
        budgetNote: "แพ็กเกจ Q4 Standard (ดูรายละเอียดใน FlowAccount)",
        handoffDepartment: "Creative + Graphic",
        refUrl: "",
      },
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-ae-2",
      department: "ae",
      module: "ae_revisions",
      projectTitle: "Haksa Coffee Rebrand",
      title: "ส่งตรวจ Packaging ซองกาแฟ รอบ 2",
      status: "waiting_client",
      dueDate: today,
      payload: {
        roundNumber: "2",
        deliverableUrl: "https://drive.google.com",
        clientFeedback: "ขอปรับขนาดโลโก้ด้านหน้าใหญ่ขึ้น 10% และเพิ่มไอคอนคั่วกลาง",
        ownerName: "หมีพูห์",
      },
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-ae-3",
      department: "ae",
      module: "ae_meetings",
      projectTitle: "Mola Skincare Q4",
      title: "ประชุม Kickoff & สรุป Moodboard กับลูกค้า",
      status: "scheduled",
      dueDate: today,
      payload: {
        meetingTime: "14:00 - 15:00",
        attendees: "พี่เทพ, พี่เต้, คุณแนน (Mola)",
        agenda: "1. คอนเฟิร์ม Concept\n2. ล็อกไทม์ไลน์ถ่ายทำ\n3. สรุป Deliverable งวดแรก",
        summary: "",
        actionItems: "ส่งสรุปประชุมในกรุ๊ป LINE หลังจบคอล",
        meetingUrl: "https://meet.google.com",
      },
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-ae-4",
      department: "ae",
      module: "ae_kickoffs",
      projectTitle: "Mola Skincare Q4",
      title: "เปิดโปรเจกต์ Mola Skincare Q4",
      status: "in_progress",
      dueDate: today,
      payload: {
        clientName: "Mola Beauty Thailand",
        checklist: {
          quotationApproved: true,
          depositReceived: true,
          lineGroupCreated: true,
          notionBoardReady: true,
          teamBriefed: false,
        },
        note: "เหลือบรีฟทีม Motion วันพรุ่งนี้เช้า",
      },
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return { dailyReports, departmentItems };
}

async function readLocalStore(): Promise<LocalPhase2Store> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPhase2Store>;
    if (
      Array.isArray(parsed.dailyReports) &&
      Array.isArray(parsed.departmentItems)
    ) {
      return {
        dailyReports: parsed.dailyReports,
        departmentItems: parsed.departmentItems,
      };
    }
  } catch {
    // Missing or invalid file — fall through and initialize seed store
  }

  const seed = buildSeedStore();
  await writeLocalStore(seed);
  return seed;
}

async function writeLocalStore(store: LocalPhase2Store): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function mapSupabaseDailyReport(row: Record<string, unknown>): DailyReportRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    authorName: String(row.author_name ?? ""),
    department: (row.department as Department) || "graphic",
    reportDate: String(row.report_date ?? "").slice(0, 10),
    notionTaskId: row.notion_task_id ? String(row.notion_task_id) : null,
    projectTitle: row.project_title ? String(row.project_title) : null,
    taskTitle: row.task_title ? String(row.task_title) : null,
    summary: String(row.summary ?? ""),
    submissionUrl: row.submission_url ? String(row.submission_url) : null,
    tomorrowPlan: row.tomorrow_plan ? String(row.tomorrow_plan) : null,
    lineSent: Boolean(row.line_sent),
    status: (row.status as DailyReportStatus) || "submitted",
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapSupabaseDepartmentItem(
  row: Record<string, unknown>
): DepartmentItemRecord {
  return {
    id: String(row.id),
    department: row.department as WorkspaceDepartment,
    module: row.module as WorkspaceModule,
    projectTitle: String(row.project_title ?? ""),
    title: String(row.title ?? ""),
    status: String(row.status ?? "open"),
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
    payload:
      row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
        ? (row.payload as Record<string, unknown>)
        : {},
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function listDailyReports(
  user: AppUser,
  filters?: {
    userId?: string;
    department?: string;
    from?: string;
    to?: string;
  }
): Promise<DailyReportRecord[]> {
  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("daily_reports")
      .select("*")
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);

    const canViewAll = canViewExecutiveStats(user);
    if (!canViewAll) {
      query = query.eq("user_id", user.id);
    } else {
      if (filters?.userId) query = query.eq("user_id", filters.userId);
      if (filters?.department) query = query.eq("department", filters.department);
    }
    if (filters?.from) query = query.gte("report_date", filters.from);
    if (filters?.to) query = query.lte("report_date", filters.to);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) =>
      mapSupabaseDailyReport(row as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  const canViewAll = canViewExecutiveStats(user);
  return store.dailyReports
    .filter((report) => {
      if (!canViewAll && report.userId !== user.id) return false;
      if (canViewAll && filters?.userId && report.userId !== filters.userId) {
        return false;
      }
      if (
        canViewAll &&
        filters?.department &&
        report.department !== filters.department
      ) {
        return false;
      }
      if (filters?.from && report.reportDate < filters.from) return false;
      if (filters?.to && report.reportDate > filters.to) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.reportDate !== b.reportDate) {
        return b.reportDate.localeCompare(a.reportDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export async function createDailyReports(
  user: AppUser,
  inputs: CreateDailyReportInput[]
): Promise<DailyReportRecord[]> {
  const nowIso = new Date().toISOString();
  const today = toBangkokDateIso(nowIso);

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const rows = inputs.map((item) => ({
      user_id: user.id,
      author_name: user.fullName || user.email,
      department: user.department,
      report_date: item.reportDate || today,
      notion_task_id: item.notionTaskId ?? null,
      project_title: item.projectTitle ?? null,
      task_title: item.taskTitle ?? null,
      summary: item.summary.trim(),
      submission_url: item.submissionUrl?.trim() || null,
      tomorrow_plan: item.tomorrowPlan?.trim() || null,
      line_sent: Boolean(item.lineSent),
      status: item.status ?? "submitted",
    }));

    const { data, error } = await supabase
      .from("daily_reports")
      .insert(rows)
      .select("*");
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) =>
      mapSupabaseDailyReport(row as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  const created: DailyReportRecord[] = inputs.map((item) => ({
    id: crypto.randomUUID(),
    userId: user.id,
    authorName: user.fullName || user.email,
    department: user.department,
    reportDate: item.reportDate || today,
    notionTaskId: item.notionTaskId ?? null,
    projectTitle: item.projectTitle ?? null,
    taskTitle: item.taskTitle ?? null,
    summary: item.summary.trim(),
    submissionUrl: item.submissionUrl?.trim() || null,
    tomorrowPlan: item.tomorrowPlan?.trim() || null,
    lineSent: Boolean(item.lineSent),
    status: item.status ?? "submitted",
    createdAt: nowIso,
  }));

  store.dailyReports = [...created, ...store.dailyReports];
  await writeLocalStore(store);
  return created;
}

export async function listDepartmentItems(
  user: AppUser,
  filters: {
    department: WorkspaceDepartment;
    module?: WorkspaceModule;
  }
): Promise<DepartmentItemRecord[]> {
  if (!canAccessDepartmentZone(user, filters.department)) {
    throw new Error("FORBIDDEN_DEPARTMENT");
  }

  const allowedModules = Object.entries(MODULE_DEPARTMENT_MAP)
    .filter(([, dept]) => dept === filters.department)
    .map(([mod]) => mod);

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    if (allowedModules.length === 0) return [];
    let query = supabase
      .from("department_items")
      .select("*")
      .eq("department", filters.department)
      .order("updated_at", { ascending: false })
      .limit(300);

    if (filters.module) {
      if (!allowedModules.includes(filters.module)) return [];
      query = query.eq("module", filters.module);
    } else {
      query = query.in("module", allowedModules);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) =>
      mapSupabaseDepartmentItem(row as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  return store.departmentItems
    .filter((item) => {
      if (item.department !== filters.department) return false;
      if (!allowedModules.includes(item.module)) return false;
      if (filters.module && item.module !== filters.module) return false;
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDepartmentItemById(
  user: AppUser,
  id: string
): Promise<DepartmentItemRecord | null> {
  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("department_items")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return mapSupabaseDepartmentItem(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  return store.departmentItems.find((item) => item.id === id) ?? null;
}

export async function createDepartmentItem(
  user: AppUser,
  input: CreateDepartmentItemInput,
  options?: { bypassDepartmentRls?: boolean }
): Promise<DepartmentItemRecord> {
  if (!options?.bypassDepartmentRls && !canAccessDepartmentZone(user, input.department)) {
    throw new Error("FORBIDDEN_DEPARTMENT");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase =
      options?.bypassDepartmentRls && isSupabaseAdminConfigured()
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("department_items")
      .insert({
        department: input.department,
        module: input.module,
        project_title: input.projectTitle?.trim() || "",
        title: input.title.trim(),
        status: input.status?.trim() || "open",
        due_date: input.dueDate || null,
        payload: input.payload ?? {},
        created_by: user.id,
        created_by_name: user.fullName || user.email,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseDepartmentItem(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: DepartmentItemRecord = {
    id: crypto.randomUUID(),
    department: input.department,
    module: input.module,
    projectTitle: input.projectTitle?.trim() || "",
    title: input.title.trim(),
    status: input.status?.trim() || "open",
    dueDate: input.dueDate || null,
    payload: input.payload ?? {},
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.departmentItems = [created, ...store.departmentItems];
  await writeLocalStore(store);
  return created;
}

export async function updateDepartmentItem(
  user: AppUser,
  id: string,
  input: UpdateDepartmentItemInput
): Promise<DepartmentItemRecord | null> {
  const existing = await getDepartmentItemById(user, id);
  if (!existing) return null;
  if (!canAccessDepartmentZone(user, existing.department)) {
    throw new Error("FORBIDDEN_DEPARTMENT");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = { updated_at: nowIso };
    if (input.projectTitle !== undefined) {
      patch.project_title = input.projectTitle.trim();
    }
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.status !== undefined) patch.status = input.status.trim();
    if (input.dueDate !== undefined) patch.due_date = input.dueDate || null;
    if (input.payload !== undefined) {
      patch.payload = { ...existing.payload, ...input.payload };
    }

    const { data, error } = await supabase
      .from("department_items")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseDepartmentItem(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const idx = store.departmentItems.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const updated: DepartmentItemRecord = {
    ...store.departmentItems[idx],
    projectTitle:
      input.projectTitle !== undefined
        ? input.projectTitle.trim()
        : store.departmentItems[idx].projectTitle,
    title:
      input.title !== undefined
        ? input.title.trim()
        : store.departmentItems[idx].title,
    status:
      input.status !== undefined
        ? input.status.trim()
        : store.departmentItems[idx].status,
    dueDate:
      input.dueDate !== undefined
        ? input.dueDate || null
        : store.departmentItems[idx].dueDate,
    payload:
      input.payload !== undefined
        ? { ...store.departmentItems[idx].payload, ...input.payload }
        : store.departmentItems[idx].payload,
    updatedAt: nowIso,
  };

  store.departmentItems[idx] = updated;
  await writeLocalStore(store);
  return updated;
}

export async function deleteDepartmentItem(
  user: AppUser,
  id: string
): Promise<boolean> {
  const existing = await getDepartmentItemById(user, id);
  if (!existing) return false;
  if (!canAccessDepartmentZone(user, existing.department)) {
    throw new Error("FORBIDDEN_DEPARTMENT");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("department_items")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  const store = await readLocalStore();
  const before = store.departmentItems.length;
  store.departmentItems = store.departmentItems.filter((item) => item.id !== id);
  if (store.departmentItems.length === before) return false;
  await writeLocalStore(store);
  return true;
}

export async function handoffDepartmentItem(
  actor: AppUser,
  sourceId: string,
  target: {
    department: WorkspaceDepartment;
    module: WorkspaceModule;
    title: string;
    projectTitle: string;
    status: string;
    dueDate: string | null;
    payload: Record<string, unknown>;
  },
  sourceNextStatus?: string
): Promise<{
  created: DepartmentItemRecord;
  sourceUpdated: DepartmentItemRecord;
} | null> {
  const existing = await getDepartmentItemById(actor, sourceId);
  if (!existing) return null;
  if (!canAccessDepartmentZone(actor, existing.department)) {
    throw new Error("FORBIDDEN_DEPARTMENT");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(actor)) {
    const isCrossDept = target.department !== existing.department;
    const supabase =
      isCrossDept && isSupabaseAdminConfigured()
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
    const { data: createdRow, error: insertErr } = await supabase
      .from("department_items")
      .insert({
        department: target.department,
        module: target.module,
        project_title: target.projectTitle,
        title: target.title,
        status: target.status,
        due_date: target.dueDate,
        payload: target.payload,
        created_by: actor.id,
        created_by_name: `${actor.fullName || actor.email} (Handoff)`,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (insertErr) throw new Error(insertErr.message);

    let sourceUpdated = existing;
    if (sourceNextStatus) {
      const updated = await updateDepartmentItem(actor, sourceId, {
        status: sourceNextStatus,
      });
      if (updated) sourceUpdated = updated;
    }

    return {
      created: mapSupabaseDepartmentItem(createdRow as Record<string, unknown>),
      sourceUpdated,
    };
  }

  const store = await readLocalStore();
  const created: DepartmentItemRecord = {
    id: crypto.randomUUID(),
    department: target.department,
    module: target.module,
    projectTitle: target.projectTitle,
    title: target.title,
    status: target.status,
    dueDate: target.dueDate,
    payload: target.payload,
    createdBy: actor.id,
    createdByName: `${actor.fullName || actor.email} (Handoff)`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.departmentItems = [created, ...store.departmentItems];

  let sourceUpdated = existing;
  if (sourceNextStatus) {
    const idx = store.departmentItems.findIndex((it) => it.id === sourceId);
    if (idx !== -1) {
      store.departmentItems[idx] = {
        ...store.departmentItems[idx],
        status: sourceNextStatus,
        updatedAt: nowIso,
      };
      sourceUpdated = store.departmentItems[idx];
    }
  }

  await writeLocalStore(store);
  return { created, sourceUpdated };
}
