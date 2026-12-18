import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DEMO_ACCOUNTS } from "@/lib/auth";
import { toBangkokDateIso } from "@/lib/date";
import { isExecutive, normalizeAllowedSections } from "@/lib/rbac";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { AppUser, Department, SectionKey, UserRole } from "@/types/auth";
import type {
  CompanyResourceRecord,
  CreateCompanyResourceInput,
  CreateLeaveRequestInput,
  CreateMemberInput,
  LeaveRequestRecord,
  LeaveStatus,
  LeaveType,
  ResourceCategory,
  TeamProfileRecord,
  UpdateMemberInput,
} from "@/types/phase4";

interface LocalPhase4Store {
  memberOverrides: Record<
    string,
    {
      fullName?: string;
      notionName?: string | null;
      role?: UserRole;
      department?: Department;
      avatarUrl?: string | null;
      allowedSections?: SectionKey[];
    }
  >;
  customMembers?: TeamProfileRecord[];
  deletedMemberIds?: string[];
  leaveRequests: LeaveRequestRecord[];
  companyResources: CompanyResourceRecord[];
}

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "phase4.local.json")
  : path.join(process.cwd(), "data", "phase4.local.json");

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

function buildSeedStore(): LocalPhase4Store {
  const nowIso = new Date().toISOString();
  const today = toBangkokDateIso(nowIso);

  return {
    memberOverrides: {},
    leaveRequests: [
      {
        id: "seed-leave-1",
        userId: "demo-graphic-1",
        authorName: "หมีพูห์ (Graphic)",
        department: "graphic",
        leaveType: "wfh",
        startDate: today,
        endDate: today,
        reason: "เร่งทำ Artwork Packaging รอบไฟนอลจากที่บ้าน",
        status: "approved",
        reviewedBy: "พี่โจ (Executive)",
        reviewedAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: "seed-leave-2",
        userId: "demo-creative-1",
        authorName: "พี่เต้ (Creative)",
        department: "creative",
        leaveType: "vacation",
        startDate: today,
        endDate: today,
        reason: "ลาพักร้อนครึ่งวันบ่าย (ส่งสคริปต์ครบก่อนออก)",
        status: "pending",
        reviewedBy: null,
        reviewedAt: null,
        createdAt: nowIso,
      },
    ],
    companyResources: [
      {
        id: "seed-res-1",
        category: "Brand Assets",
        department: "all",
        title: "โลโก้ & ฟอนต์ทางการ BUNJONGKID (Master Kit)",
        url: "https://drive.google.com",
        description: "รวมไฟล์โลโก้ SVG/PNG, ชุดสีทางการ และฟอนต์หลักที่ใช้ในงานนำเสนอทั้งหมด",
        pinned: true,
        createdBy: "demo-exec-1",
        createdByName: "พี่โจ (Executive)",
        createdAt: nowIso,
      },
      {
        id: "seed-res-2",
        category: "Templates",
        department: "ae",
        title: "เทมเพลตใบเสนอราคา + สไลด์ Pitching 2026",
        url: "https://docs.google.com",
        description: "ฟอร์มใบเสนอราคามาตรฐาน และ Deck เสนองานลูกค้าเวอร์ชันล่าสุด",
        pinned: true,
        createdBy: "demo-ae-1",
        createdByName: "พี่เทพ (AE)",
        createdAt: nowIso,
      },
      {
        id: "seed-res-3",
        category: "SOP",
        department: "accounting",
        title: "คู่มือส่งเบิกค่าใช้จ่าย & เอกสารหัก ณ ที่จ่าย",
        url: "https://www.notion.so",
        description: "ขั้นตอนการส่งใบเสร็จ ใบกำกับภาษี และรอบโอนเงินทุกวันศุกร์",
        pinned: false,
        createdBy: "demo-acc-1",
        createdByName: "ทีมบัญชี (Accounting)",
        createdAt: nowIso,
      },
      {
        id: "seed-res-4",
        category: "Tools & Accounts",
        department: "creative",
        title: "คลัง Reference & Stock Assets ของบริษัท",
        url: "https://www.behance.net",
        description: "รวมลิงก์บัญชี Envato, Adobe Stock และบอร์ดอ้างอิงสไตล์งานของทีม",
        pinned: false,
        createdBy: "demo-creative-1",
        createdByName: "พี่เต้ (Creative)",
        createdAt: nowIso,
      },
    ],
  };
}

async function readLocalStore(): Promise<LocalPhase4Store> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPhase4Store>;
    if (
      parsed &&
      typeof parsed.memberOverrides === "object" &&
      Array.isArray(parsed.leaveRequests) &&
      Array.isArray(parsed.companyResources)
    ) {
      return {
        memberOverrides: parsed.memberOverrides ?? {},
        customMembers: Array.isArray(parsed.customMembers)
          ? parsed.customMembers
          : [],
        deletedMemberIds: Array.isArray(parsed.deletedMemberIds)
          ? parsed.deletedMemberIds
          : [],
        leaveRequests: parsed.leaveRequests,
        companyResources: parsed.companyResources,
      };
    }
  } catch {
    // Initialize seed store if missing/corrupt
  }

  const seed = buildSeedStore();
  await writeLocalStore(seed);
  return seed;
}

async function writeLocalStore(store: LocalPhase4Store): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

// ============================================================================
// 1. TEAM PROFILES & NOTION MAPPING
// ============================================================================

export async function listTeamProfiles(
  user: AppUser
): Promise<TeamProfileRecord[]> {
  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, notion_name, role, department, avatar_url, allowed_sections")
      .order("role", { ascending: true })
      .order("full_name", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name ?? ""),
      notionName: row.notion_name ? String(row.notion_name) : null,
      role: row.role === "executive" ? "executive" : "staff",
      department: (row.department as Department) || "graphic",
      avatarUrl: typeof row.avatar_url === "string" ? row.avatar_url : null,
      allowedSections: normalizeAllowedSections(row.allowed_sections),
    }));
  }

  const store = await readLocalStore();
  const deletedSet = new Set(store.deletedMemberIds ?? []);
  const demoList: TeamProfileRecord[] = DEMO_ACCOUNTS.filter(
    (acc) => !deletedSet.has(acc.id)
  ).map((acc) => {
    const ov = store.memberOverrides[acc.id];
    return {
      id: acc.id,
      email: acc.email,
      fullName: ov?.fullName ?? acc.fullName,
      notionName: ov?.notionName !== undefined ? ov.notionName : acc.notionName,
      role: ov?.role ?? acc.role,
      department: ov?.department ?? acc.department,
      avatarUrl: ov?.avatarUrl !== undefined ? ov.avatarUrl : acc.avatarUrl ?? null,
      allowedSections: normalizeAllowedSections(ov?.allowedSections),
    };
  });
  const customList: TeamProfileRecord[] = (store.customMembers ?? [])
    .filter((m) => !deletedSet.has(m.id))
    .map((m) => {
      const ov = store.memberOverrides[m.id];
      return {
        ...m,
        fullName: ov?.fullName ?? m.fullName,
        notionName: ov?.notionName !== undefined ? ov.notionName : m.notionName,
        role: ov?.role ?? m.role,
        department: ov?.department ?? m.department,
        avatarUrl: ov?.avatarUrl !== undefined ? ov.avatarUrl : m.avatarUrl ?? null,
        allowedSections: normalizeAllowedSections(
          ov?.allowedSections ?? m.allowedSections
        ),
      };
    });
  return [...demoList, ...customList];
}

export async function createTeamMember(
  actor: AppUser,
  input: CreateMemberInput
): Promise<TeamProfileRecord> {
  if (!isExecutive(actor)) {
    throw new Error("FORBIDDEN_MEMBER_CREATE");
  }

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim() || email.split("@")[0];
  const notionName = input.notionName?.trim() || null;

  if (useLiveSupabase(actor)) {
    if (!isSupabaseAdminConfigured()) {
      throw new Error("ADMIN_KEY_MISSING");
    }
    const admin = createSupabaseAdminClient();
    const { data: createdAuth, error: authErr } =
      await admin.auth.admin.createUser({
        email,
        password: input.password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          notion_name: notionName,
          role: input.role,
          department: input.department,
        },
      });
    if (authErr || !createdAuth.user) {
      throw new Error(authErr?.message || "Failed to create auth user");
    }

    const userId = createdAuth.user.id;
    const supabase = await createSupabaseServerClient();
    const allowedSections = normalizeAllowedSections(input.allowedSections);
    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        notion_name: notionName,
        role: input.role,
        department: input.department,
        allowed_sections: allowedSections,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .select("id, email, full_name, notion_name, role, department, allowed_sections")
      .single();
    if (profErr || !profile) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      throw new Error(profErr?.message || "Failed to save member profile");
    }

    return {
      id: String(profile.id),
      email: String(profile.email),
      fullName: String(profile.full_name ?? ""),
      notionName: profile.notion_name ? String(profile.notion_name) : null,
      role: profile.role === "executive" ? "executive" : "staff",
      department: (profile.department as Department) || "graphic",
      allowedSections: normalizeAllowedSections(profile.allowed_sections),
    };
  }

  const store = await readLocalStore();
  const existing = await listTeamProfiles(actor);
  if (existing.some((m) => m.email.toLowerCase() === email)) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const created: TeamProfileRecord = {
    id: crypto.randomUUID(),
    email,
    fullName,
    notionName,
    role: input.role,
    department: input.department,
    allowedSections: normalizeAllowedSections(input.allowedSections),
  };
  store.customMembers = [...(store.customMembers ?? []), created];
  await writeLocalStore(store);
  return created;
}

export async function deleteTeamMember(
  actor: AppUser,
  memberId: string
): Promise<boolean> {
  if (!isExecutive(actor)) {
    throw new Error("FORBIDDEN_MEMBER_DELETE");
  }
  if (actor.id === memberId) {
    throw new Error("CANNOT_DELETE_SELF");
  }

  if (useLiveSupabase(actor)) {
    if (!isSupabaseAdminConfigured()) {
      throw new Error("ADMIN_KEY_MISSING");
    }
    const admin = createSupabaseAdminClient();
    const { error } = await admin.auth.admin.deleteUser(memberId);
    if (error) {
      if (error.message.toLowerCase().includes("not found")) return false;
      throw new Error(error.message);
    }
    return true;
  }

  const store = await readLocalStore();
  const isCustom = (store.customMembers ?? []).some((m) => m.id === memberId);
  const isDemo = DEMO_ACCOUNTS.some((a) => a.id === memberId);
  if (!isCustom && !isDemo) return false;

  if (isCustom) {
    store.customMembers = (store.customMembers ?? []).filter(
      (m) => m.id !== memberId
    );
  }
  if (isDemo) {
    const nextDeleted = new Set(store.deletedMemberIds ?? []);
    nextDeleted.add(memberId);
    store.deletedMemberIds = Array.from(nextDeleted);
  }
  delete store.memberOverrides[memberId];
  await writeLocalStore(store);
  return true;
}

export async function updateTeamProfile(
  actor: AppUser,
  memberId: string,
  input: UpdateMemberInput
): Promise<TeamProfileRecord | null> {
  const canEditAny = isExecutive(actor);
  if (!canEditAny && actor.id !== memberId) {
    throw new Error("FORBIDDEN_MEMBER_EDIT");
  }

  if (useLiveSupabase(actor)) {
    if (input.newPassword && canEditAny) {
      if (!isSupabaseAdminConfigured()) {
        throw new Error("ADMIN_KEY_MISSING");
      }
      const admin = createSupabaseAdminClient();
      const { error: pwErr } = await admin.auth.admin.updateUserById(memberId, {
        password: input.newPassword,
      });
      if (pwErr) throw new Error(pwErr.message);
    }

    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.fullName !== undefined) patch.full_name = input.fullName.trim();
    if (input.avatarUrl !== undefined) {
      patch.avatar_url = input.avatarUrl?.trim() || null;
    }
    if (canEditAny) {
      if (input.notionName !== undefined) {
        patch.notion_name = input.notionName?.trim() || null;
      }
      if (input.role !== undefined) patch.role = input.role;
      if (input.department !== undefined) patch.department = input.department;
      if (input.allowedSections !== undefined) {
        patch.allowed_sections = normalizeAllowedSections(input.allowedSections);
      }
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", memberId)
      .select("id, email, full_name, notion_name, role, department, avatar_url, allowed_sections")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      id: String(data.id),
      email: String(data.email),
      fullName: String(data.full_name ?? ""),
      notionName: data.notion_name ? String(data.notion_name) : null,
      role: data.role === "executive" ? "executive" : "staff",
      department: (data.department as Department) || "graphic",
      avatarUrl: typeof data.avatar_url === "string" ? data.avatar_url : null,
      allowedSections: normalizeAllowedSections(data.allowed_sections),
    };
  }

  const store = await readLocalStore();
  const base =
    DEMO_ACCOUNTS.find((a) => a.id === memberId) ??
    (store.customMembers ?? []).find((m) => m.id === memberId);
  if (!base) return null;

  const prev = store.memberOverrides[memberId] ?? {};
  const next = { ...prev };
  if (input.fullName !== undefined) next.fullName = input.fullName.trim();
  if (input.avatarUrl !== undefined) {
    next.avatarUrl = input.avatarUrl?.trim() || null;
  }
  if (canEditAny) {
    if (input.notionName !== undefined) {
      next.notionName = input.notionName?.trim() || null;
    }
    if (input.role !== undefined) next.role = input.role;
    if (input.department !== undefined) next.department = input.department;
    if (input.allowedSections !== undefined) {
      next.allowedSections = normalizeAllowedSections(input.allowedSections);
    }
  }
  store.memberOverrides[memberId] = next;
  await writeLocalStore(store);

  return {
    id: base.id,
    email: base.email,
    fullName: next.fullName ?? base.fullName,
    notionName: next.notionName !== undefined ? next.notionName : base.notionName,
    role: next.role ?? base.role,
    department: next.department ?? base.department,
    avatarUrl: next.avatarUrl !== undefined ? next.avatarUrl : base.avatarUrl ?? null,
    allowedSections: normalizeAllowedSections(
      next.allowedSections ?? ("allowedSections" in base ? base.allowedSections : [])
    ),
  };
}

// ============================================================================
// 2. LEAVE & WFH REQUESTS
// ============================================================================

function mapSupabaseLeave(row: Record<string, unknown>): LeaveRequestRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    authorName: String(row.author_name ?? ""),
    department: (row.department as Department) || "graphic",
    leaveType: (row.leave_type as LeaveType) || "wfh",
    startDate: String(row.start_date ?? "").slice(0, 10),
    endDate: String(row.end_date ?? "").slice(0, 10),
    reason: String(row.reason ?? ""),
    status: (row.status as LeaveStatus) || "pending",
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function listLeaveRequests(
  user: AppUser
): Promise<LeaveRequestRecord[]> {
  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("leave_requests")
      .select("*")
      .order("start_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(150);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => mapSupabaseLeave(r as Record<string, unknown>));
  }

  const store = await readLocalStore();
  return [...store.leaveRequests].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function createLeaveRequest(
  user: AppUser,
  input: CreateLeaveRequestInput
): Promise<LeaveRequestRecord> {
  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("leave_requests")
      .insert({
        user_id: user.id,
        author_name: user.fullName || user.email,
        department: user.department,
        leave_type: input.leaveType,
        start_date: input.startDate,
        end_date: input.endDate,
        reason: input.reason.trim(),
        status: "pending",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseLeave(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: LeaveRequestRecord = {
    id: crypto.randomUUID(),
    userId: user.id,
    authorName: user.fullName || user.email,
    department: user.department,
    leaveType: input.leaveType,
    startDate: input.startDate,
    endDate: input.endDate,
    reason: input.reason.trim(),
    status: "pending",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: nowIso,
  };
  store.leaveRequests = [created, ...store.leaveRequests];
  await writeLocalStore(store);
  return created;
}

export async function reviewLeaveRequest(
  actor: AppUser,
  id: string,
  status: LeaveStatus
): Promise<LeaveRequestRecord | null> {
  if (!isExecutive(actor)) {
    throw new Error("FORBIDDEN_LEAVE_REVIEW");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(actor)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("leave_requests")
      .update({
        status,
        reviewed_by: actor.fullName || actor.email,
        reviewed_at: nowIso,
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSupabaseLeave(data as Record<string, unknown>) : null;
  }

  const store = await readLocalStore();
  const idx = store.leaveRequests.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  store.leaveRequests[idx] = {
    ...store.leaveRequests[idx],
    status,
    reviewedBy: actor.fullName || actor.email,
    reviewedAt: nowIso,
  };
  await writeLocalStore(store);
  return store.leaveRequests[idx];
}

export async function deleteLeaveRequest(
  actor: AppUser,
  id: string
): Promise<boolean> {
  if (useLiveSupabase(actor)) {
    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("leave_requests")
      .select("user_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return false;
    if (!isExecutive(actor) && existing.user_id !== actor.id) {
      throw new Error("FORBIDDEN_LEAVE_DELETE");
    }
    const { error } = await supabase.from("leave_requests").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  const store = await readLocalStore();
  const existing = store.leaveRequests.find((r) => r.id === id);
  if (!existing) return false;
  if (!isExecutive(actor) && existing.userId !== actor.id) {
    throw new Error("FORBIDDEN_LEAVE_DELETE");
  }
  store.leaveRequests = store.leaveRequests.filter((r) => r.id !== id);
  await writeLocalStore(store);
  return true;
}

// ============================================================================
// 3. COMPANY RESOURCES (SOP & QUICK LINKS HUB)
// ============================================================================

function mapSupabaseResource(row: Record<string, unknown>): CompanyResourceRecord {
  return {
    id: String(row.id),
    category: (row.category as ResourceCategory) || "SOP",
    department: (row.department as "all" | Department) || "all",
    title: String(row.title ?? ""),
    url: String(row.url ?? ""),
    description: String(row.description ?? ""),
    pinned: Boolean(row.pinned),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function listCompanyResources(
  user: AppUser
): Promise<CompanyResourceRecord[]> {
  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("company_resources")
      .select("*")
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) =>
      mapSupabaseResource(r as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  return [...store.companyResources].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function createCompanyResource(
  user: AppUser,
  input: CreateCompanyResourceInput
): Promise<CompanyResourceRecord> {
  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("company_resources")
      .insert({
        category: input.category,
        department: input.department,
        title: input.title.trim(),
        url: input.url?.trim() || "",
        description: input.description?.trim() || "",
        pinned: Boolean(input.pinned),
        created_by: user.id,
        created_by_name: user.fullName || user.email,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseResource(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: CompanyResourceRecord = {
    id: crypto.randomUUID(),
    category: input.category,
    department: input.department,
    title: input.title.trim(),
    url: input.url?.trim() || "",
    description: input.description?.trim() || "",
    pinned: Boolean(input.pinned),
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: nowIso,
  };
  store.companyResources = [created, ...store.companyResources];
  await writeLocalStore(store);
  return created;
}

export async function deleteCompanyResource(
  actor: AppUser,
  id: string
): Promise<boolean> {
  if (useLiveSupabase(actor)) {
    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("company_resources")
      .select("created_by")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return false;
    if (!isExecutive(actor) && existing.created_by !== actor.id) {
      throw new Error("FORBIDDEN_RESOURCE_DELETE");
    }
    const { error } = await supabase
      .from("company_resources")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  const store = await readLocalStore();
  const existing = store.companyResources.find((r) => r.id === id);
  if (!existing) return false;
  if (!isExecutive(actor) && existing.createdBy !== actor.id) {
    throw new Error("FORBIDDEN_RESOURCE_DELETE");
  }
  store.companyResources = store.companyResources.filter((r) => r.id !== id);
  await writeLocalStore(store);
  return true;
}
