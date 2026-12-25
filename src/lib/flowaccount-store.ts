import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  fetchFlowAccountApiData,
  isFlowAccountApiConfigured,
} from "@/lib/flowaccount-api";
import { getFlowAccountDemoData } from "@/lib/flowaccount-demo";
import { canViewExecutiveStats, canViewFinance } from "@/lib/rbac";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { AppUser } from "@/types/auth";
import type { FlowAccountDataset } from "@/types/executive";

const SNAPSHOT_DEPARTMENT = "accounting";
const SNAPSHOT_MODULE = "flowaccount_snapshot";
const SNAPSHOT_TITLE = "FlowAccount Sync Snapshot";

const LOCAL_SNAPSHOT_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "flowaccount.local.json")
  : path.join(process.cwd(), "data", "flowaccount.local.json");

function assertFinanceAccess(user: AppUser): void {
  if (!canViewExecutiveStats(user) && !canViewFinance(user)) {
    throw new Error("Forbidden: ไม่มีสิทธิ์เข้าถึงข้อมูล FlowAccount");
  }
}

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

async function getSupabaseClient() {
  return isSupabaseAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
}

function isValidDataset(value: unknown): value is FlowAccountDataset {
  if (!value || typeof value !== "object") return false;
  const obj = value as Partial<FlowAccountDataset>;
  return (
    typeof obj.source === "string" &&
    Boolean(obj.summary) &&
    Array.isArray(obj.invoices) &&
    Array.isArray(obj.clients) &&
    Array.isArray(obj.monthlySeries)
  );
}

export async function readFlowAccountSnapshot(
  user: AppUser
): Promise<FlowAccountDataset | null> {
  assertFinanceAccess(user);

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("department_items")
      .select("payload")
      .eq("department", SNAPSHOT_DEPARTMENT)
      .eq("module", SNAPSHOT_MODULE)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return null;
    const payload = (data as { payload?: unknown }).payload;
    return isValidDataset(payload) ? payload : null;
  }

  try {
    const raw = await fs.readFile(LOCAL_SNAPSHOT_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return isValidDataset(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function stripUnsupportedJsonbChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 0) continue;
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    out += input[i];
  }
  return out;
}

// Postgres jsonb rejects \u0000 and unpaired UTF-16 surrogates (22P05)
function sanitizeForJsonb<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) =>
      typeof v === "string" ? stripUnsupportedJsonbChars(v) : v
    )
  ) as T;
}

export async function saveFlowAccountSnapshot(
  user: AppUser,
  dataset: FlowAccountDataset
): Promise<FlowAccountDataset> {
  assertFinanceAccess(user);
  const cleanDataset = sanitizeForJsonb(dataset);

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { data: existing, error: fetchErr } = await supabase
      .from("department_items")
      .select("id")
      .eq("department", SNAPSHOT_DEPARTMENT)
      .eq("module", SNAPSHOT_MODULE)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);

    const nowIso = new Date().toISOString();
    const rowPayload = {
      department: SNAPSHOT_DEPARTMENT,
      module: SNAPSHOT_MODULE,
      project_title: "FlowAccount",
      title: SNAPSHOT_TITLE,
      status: cleanDataset.source,
      payload: cleanDataset,
      created_by: user.id,
      created_by_name: user.fullName || user.email,
      updated_at: nowIso,
    };

    if (existing && (existing as { id?: string }).id) {
      const { error: updateErr } = await supabase
        .from("department_items")
        .update(rowPayload)
        .eq("id", (existing as { id: string }).id);
      if (updateErr) throw new Error(updateErr.message);
    } else {
      const { error: insertErr } = await supabase
        .from("department_items")
        .insert(rowPayload);
      if (insertErr) throw new Error(insertErr.message);
    }

    return cleanDataset;
  }

  await fs.mkdir(path.dirname(LOCAL_SNAPSHOT_PATH), { recursive: true });
  await fs.writeFile(
    LOCAL_SNAPSHOT_PATH,
    JSON.stringify(cleanDataset, null, 2),
    "utf8"
  );
  return cleanDataset;
}

export async function clearFlowAccountSnapshot(user: AppUser): Promise<void> {
  assertFinanceAccess(user);

  if (useLiveSupabase(user)) {
    const supabase = await getSupabaseClient();
    const { error } = await supabase
      .from("department_items")
      .delete()
      .eq("department", SNAPSHOT_DEPARTMENT)
      .eq("module", SNAPSHOT_MODULE);
    if (error) throw new Error(error.message);
    return;
  }

  try {
    await fs.unlink(LOCAL_SNAPSHOT_PATH);
  } catch {
    // Ignore when local snapshot doesn't exist
  }
}

export async function syncFlowAccountFromApi(
  user: AppUser
): Promise<FlowAccountDataset> {
  assertFinanceAccess(user);
  const live = await fetchFlowAccountApiData();
  return saveFlowAccountSnapshot(user, live);
}

export async function getActiveFlowAccountDataset(
  user: AppUser
): Promise<FlowAccountDataset> {
  assertFinanceAccess(user);

  const saved = await readFlowAccountSnapshot(user);
  if (saved) return saved;

  if (isFlowAccountApiConfigured()) {
    try {
      return await syncFlowAccountFromApi(user);
    } catch (err) {
      const demo = getFlowAccountDemoData();
      return {
        ...demo,
        apiError:
          err instanceof Error ? err.message : "FlowAccount API sync failed",
      };
    }
  }

  return getFlowAccountDemoData();
}
