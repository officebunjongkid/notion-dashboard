import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { canViewExecutiveStats } from "@/lib/rbac";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { AppUser } from "@/types/auth";

export type AuditCategory =
  | "finance"
  | "margin"
  | "leave"
  | "member"
  | "approval"
  | "crm"
  | "system";

export interface AuditLogRecord {
  id: string;
  category: AuditCategory;
  action: string;
  summary: string;
  actorName: string;
  actorId: string | null;
  targetId?: string;
  createdAt: string;
}

const AUDIT_DEPARTMENT = "accounting";
const AUDIT_MODULE = "audit_log";

const LOCAL_AUDIT_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "audit.local.json")
  : path.join(process.cwd(), "data", "audit.local.json");

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

async function getSupabaseClient() {
  return isSupabaseAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
}

export async function recordAuditEvent(
  user: AppUser,
  input: {
    category: AuditCategory;
    action: string;
    summary: string;
    targetId?: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const actorName = user.fullName || user.email || "Unknown";

  try {
    if (useLiveSupabase(user)) {
      const supabase = await getSupabaseClient();
      const { error } = await supabase.from("department_items").insert({
        department: AUDIT_DEPARTMENT,
        module: AUDIT_MODULE,
        project_title: input.category,
        title: input.summary.slice(0, 240),
        status: input.action,
        payload: {
          category: input.category,
          action: input.action,
          targetId: input.targetId ?? null,
        },
        created_by: user.id,
        created_by_name: actorName,
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (error) {
        console.error("[audit-log] Supabase insert failed:", error.message);
      }
      return;
    }

    let existing: AuditLogRecord[] = [];
    try {
      const raw = await fs.readFile(LOCAL_AUDIT_PATH, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) existing = parsed as AuditLogRecord[];
    } catch {
      existing = [];
    }

    const entry: AuditLogRecord = {
      id: crypto.randomUUID(),
      category: input.category,
      action: input.action,
      summary: input.summary.slice(0, 240),
      actorName,
      actorId: user.id,
      targetId: input.targetId,
      createdAt: nowIso,
    };

    const next = [entry, ...existing].slice(0, 200);
    await fs.mkdir(path.dirname(LOCAL_AUDIT_PATH), { recursive: true });
    await fs.writeFile(LOCAL_AUDIT_PATH, JSON.stringify(next, null, 2), "utf8");
  } catch (err) {
    // Audit logging is best-effort and must never break primary actions
    console.warn("[audit-log] Failed to record event:", err);
  }
}

export async function listAuditEvents(
  user: AppUser,
  limit = 60
): Promise<AuditLogRecord[]> {
  if (!canViewExecutiveStats(user)) {
    throw new Error("Forbidden: จำกัดสิทธิ์ดู Audit Log เฉพาะ Executive");
  }

  const safeLimit = Math.max(1, Math.min(limit, 150));

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("department_items")
      .select("id, project_title, title, status, payload, created_by, created_by_name, created_at")
      .eq("department", AUDIT_DEPARTMENT)
      .eq("module", AUDIT_MODULE)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error) throw new Error(error.message);

    return (data ?? []).map((row) => {
      const r = row as Record<string, unknown>;
      const payload = (r.payload ?? {}) as Record<string, unknown>;
      return {
        id: String(r.id ?? ""),
        category: ((payload.category ?? r.project_title ?? "system") as AuditCategory),
        action: String(payload.action ?? r.status ?? "update"),
        summary: String(r.title ?? ""),
        actorName: String(r.created_by_name ?? "System"),
        actorId: r.created_by ? String(r.created_by) : null,
        targetId: payload.targetId ? String(payload.targetId) : undefined,
        createdAt: String(r.created_at ?? new Date().toISOString()),
      };
    });
  }

  try {
    const raw = await fs.readFile(LOCAL_AUDIT_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AuditLogRecord[]).slice(0, safeLimit)
      : [];
  } catch {
    return [];
  }
}
