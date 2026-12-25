import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { toBangkokDateIso } from "@/lib/date";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type {
  AttendanceSnapshot,
  AttendanceSummary,
  WorkMode,
  WorkSessionRecord,
} from "@/types/attendance";
import type { AppUser, Department } from "@/types/auth";

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "attendance.local.json")
  : path.join(process.cwd(), "data", "attendance.local.json");

const VALID_DEPARTMENTS = new Set<Department>([
  "executive",
  "accounting",
  "graphic",
  "creative",
  "ae",
]);

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

function normalizeMode(value: unknown): WorkMode {
  return value === "wfh" ? "wfh" : "office";
}

function normalizeDepartment(value: unknown): Department {
  return VALID_DEPARTMENTS.has(value as Department)
    ? (value as Department)
    : "graphic";
}

function summarizeToday(
  sessions: WorkSessionRecord[],
  todayIso: string
): AttendanceSummary {
  const seenToday = new Set<string>();
  const seenOffice = new Set<string>();
  const seenWfh = new Set<string>();
  const activeUsers = new Set<string>();
  let missingClockOut = 0;

  for (const s of sessions) {
    const inDay = toBangkokDateIso(s.clockIn);
    if (inDay === todayIso) {
      seenToday.add(s.userId);
      if (s.mode === "wfh") seenWfh.add(s.userId);
      else seenOffice.add(s.userId);
    }
    if (!s.clockOut) {
      if (inDay === todayIso) activeUsers.add(s.userId);
      else missingClockOut += 1;
    }
  }

  return {
    clockedInToday: seenToday.size,
    activeNow: activeUsers.size,
    officeToday: seenOffice.size,
    wfhToday: seenWfh.size,
    missingClockOut,
  };
}

async function readLocalSessions(): Promise<WorkSessionRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WorkSessionRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalSessions(rows: WorkSessionRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(rows, null, 2), "utf8");
}

function mapSupabaseRow(
  row: Record<string, unknown>,
  deptMap: Map<string, Department>
): WorkSessionRecord {
  const userId = String(row.user_id ?? "");
  return {
    id: String(row.id ?? ""),
    userId,
    memberName: String(row.member_name ?? ""),
    department: deptMap.get(userId) ?? "graphic",
    mode: normalizeMode(row.mode),
    clockIn: String(row.clock_in ?? ""),
    clockOut: row.clock_out ? String(row.clock_out) : null,
    note: String(row.note ?? ""),
    createdAt: String(row.created_at ?? row.clock_in ?? ""),
  };
}

export async function getAttendanceSnapshot(
  user: AppUser,
  options: { scope?: "me" | "team" | "all"; limit?: number } = {}
): Promise<AttendanceSnapshot> {
  const todayIso = toBangkokDateIso(new Date().toISOString());
  const scope = options.scope ?? "team";
  const limit = Math.max(10, Math.min(options.limit ?? 100, 200));

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();

    const [
      { data: mine, error: mineErr },
      { data: allRows, error: allErr },
      { data: openRows, error: openErr },
    ] = await Promise.all([
      supabase
        .from("work_sessions")
        .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
        .eq("user_id", user.id)
        .order("clock_in", { ascending: false })
        .limit(30),
      scope === "me"
        ? Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null })
        : supabase
            .from("work_sessions")
            .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
            .order("clock_in", { ascending: false })
            .limit(scope === "all" ? limit : 80),
      scope === "me"
        ? Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null })
        : supabase
            .from("work_sessions")
            .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
            .is("clock_out", null)
            .order("clock_in", { ascending: false })
            .limit(50),
    ]);

    if (mineErr) throw new Error(mineErr.message);
    if (allErr) throw new Error(allErr.message);
    if (openErr) throw new Error(openErr.message);

    // Merge recent rows + any older unclosed sessions so missingClockOut never drops off
    const mergedRawMap = new Map<string, Record<string, unknown>>();
    for (const r of (allRows ?? []) as Array<Record<string, unknown>>) {
      mergedRawMap.set(String(r.id), r);
    }
    for (const r of (openRows ?? []) as Array<Record<string, unknown>>) {
      if (!mergedRawMap.has(String(r.id))) mergedRawMap.set(String(r.id), r);
    }
    const mergedAllRows = Array.from(mergedRawMap.values()).sort((a, b) =>
      String(b.clock_in ?? "").localeCompare(String(a.clock_in ?? ""))
    );

    const userIds = new Set<string>();
    for (const r of mine ?? []) userIds.add(String(r.user_id));
    for (const r of mergedAllRows) userIds.add(String(r.user_id));

    const deptMap = new Map<string, Department>([[user.id, user.department]]);
    if (userIds.size > 0 && scope !== "me") {
      // Use admin client (id + department only) so staff see accurate teammate departments despite profiles RLS
      const lookupClient = isSupabaseAdminConfigured()
        ? createSupabaseAdminClient()
        : supabase;
      const { data: profiles } = await lookupClient
        .from("profiles")
        .select("id, department")
        .in("id", Array.from(userIds));
      for (const p of profiles ?? []) {
        deptMap.set(String(p.id), normalizeDepartment(p.department));
      }
    }

    const mySessions = ((mine ?? []) as Array<Record<string, unknown>>).map(
      (r) => mapSupabaseRow(r, deptMap)
    );
    const mappedTeam = mergedAllRows.map((r) => mapSupabaseRow(r, deptMap));
    const teamSessions =
      scope === "all"
        ? mappedTeam
        : mappedTeam.filter(
            (s) => toBangkokDateIso(s.clockIn) === todayIso || !s.clockOut
          );

    return {
      myOpenSession: mySessions.find((s) => !s.clockOut) ?? null,
      mySessions,
      teamSessions,
      todaySummary: summarizeToday(
        scope === "me" ? mySessions : mappedTeam,
        todayIso
      ),
    };
  }

  const all = (await readLocalSessions()).sort((a, b) =>
    b.clockIn.localeCompare(a.clockIn)
  );
  const mySessions = all.filter((s) => s.userId === user.id).slice(0, 30);
  const teamSessions =
    scope === "me"
      ? []
      : scope === "all"
      ? all.slice(0, limit)
      : all.filter(
          (s) => toBangkokDateIso(s.clockIn) === todayIso || !s.clockOut
        );

  return {
    myOpenSession: mySessions.find((s) => !s.clockOut) ?? null,
    mySessions,
    teamSessions,
    todaySummary: summarizeToday(scope === "me" ? mySessions : all, todayIso),
  };
}

export async function clockInSession(
  user: AppUser,
  input: { mode?: unknown; note?: unknown }
): Promise<{ session: WorkSessionRecord; alreadyOpen: boolean }> {
  const mode = normalizeMode(input.mode);
  const note =
    typeof input.note === "string"
      ? input.note.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200)
      : "";
  const memberName = (user.fullName || user.email).trim().slice(0, 80);

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("work_sessions")
      .insert({
        user_id: user.id,
        member_name: memberName,
        mode,
        note,
      })
      .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        const { data: existing, error: fetchErr } = await supabase
          .from("work_sessions")
          .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
          .eq("user_id", user.id)
          .is("clock_out", null)
          .order("clock_in", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (fetchErr || !existing) {
          throw new Error(fetchErr?.message || error.message);
        }
        return {
          session: mapSupabaseRow(
            existing as Record<string, unknown>,
            new Map([[user.id, user.department]])
          ),
          alreadyOpen: true,
        };
      }
      throw new Error(error.message);
    }

    return {
      session: mapSupabaseRow(
        data as Record<string, unknown>,
        new Map([[user.id, user.department]])
      ),
      alreadyOpen: false,
    };
  }

  const rows = await readLocalSessions();
  const existing = rows.find((r) => r.userId === user.id && !r.clockOut);
  if (existing) return { session: existing, alreadyOpen: true };

  const nowIso = new Date().toISOString();
  const created: WorkSessionRecord = {
    id: crypto.randomUUID(),
    userId: user.id,
    memberName,
    department: user.department,
    mode,
    clockIn: nowIso,
    clockOut: null,
    note,
    createdAt: nowIso,
  };
  await writeLocalSessions([created, ...rows].slice(0, 500));
  return { session: created, alreadyOpen: false };
}

export async function clockOutSession(
  user: AppUser,
  input: { note?: unknown } = {}
): Promise<WorkSessionRecord | null> {
  const cleanNote =
    typeof input.note === "string"
      ? input.note.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200)
      : "";
  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data: open } = await supabase
      .from("work_sessions")
      .select("id, note")
      .eq("user_id", user.id)
      .is("clock_out", null)
      .order("clock_in", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!open) return null;

    const mergedNote = cleanNote
      ? open.note
        ? `${String(open.note)} | ${cleanNote}`.slice(0, 200)
        : cleanNote
      : String(open.note ?? "");

    const { data, error } = await supabase
      .from("work_sessions")
      .update({ clock_out: nowIso, note: mergedNote })
      .eq("id", open.id)
      .eq("user_id", user.id)
      .is("clock_out", null)
      .select("id, user_id, member_name, mode, clock_in, clock_out, note, created_at")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return null;

    return mapSupabaseRow(
      data as Record<string, unknown>,
      new Map([[user.id, user.department]])
    );
  }

  const rows = await readLocalSessions();
  const idx = rows.findIndex((r) => r.userId === user.id && !r.clockOut);
  if (idx === -1) return null;

  const target = rows[idx];
  const updated: WorkSessionRecord = {
    ...target,
    clockOut: nowIso,
    note: cleanNote
      ? target.note
        ? `${target.note} | ${cleanNote}`.slice(0, 200)
        : cleanNote
      : target.note,
  };
  rows[idx] = updated;
  await writeLocalSessions(rows);
  return updated;
}
