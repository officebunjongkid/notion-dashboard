import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { Department, UserRole } from "@/types/auth";

export const dynamic = "force-dynamic";

export interface OnlineMember {
  id: string;
  fullName: string;
  role: UserRole;
  department: Department;
  avatarUrl: string | null;
  lastSeenAt: string;
}

const ACTIVE_WINDOW_SECONDS = 180; // 3 minutes

async function handlePresence(doHeartbeat: boolean) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();

  if (user.isDemo || !isSupabaseConfigured()) {
    const selfMember: OnlineMember = {
      id: user.id,
      fullName: user.fullName || user.email,
      role: user.role,
      department: user.department,
      avatarUrl: user.avatarUrl ?? null,
      lastSeenAt: nowIso,
    };
    return NextResponse.json({ members: [selfMember] }, { status: 200 });
  }

  try {
    const supabase = await createSupabaseServerClient();

    if (doHeartbeat) {
      await supabase.rpc("heartbeat_presence");
    }

    const { data, error } = await supabase.rpc("get_online_members", {
      within_seconds: ACTIVE_WINDOW_SECONDS,
    });

    if (error) {
      // Graceful fallback if migration isn't applied yet
      const selfMember: OnlineMember = {
        id: user.id,
        fullName: user.fullName || user.email,
        role: user.role,
        department: user.department,
        avatarUrl: user.avatarUrl ?? null,
        lastSeenAt: nowIso,
      };
      return NextResponse.json({ members: [selfMember] }, { status: 200 });
    }

    const members: OnlineMember[] = (
      (data as Array<Record<string, unknown>> | null) ?? []
    ).map((row) => ({
      id: String(row.id),
      fullName: String(row.full_name ?? ""),
      role: row.role === "executive" ? "executive" : "staff",
      department: (row.department as Department) || "graphic",
      avatarUrl: typeof row.avatar_url === "string" ? row.avatar_url : null,
      lastSeenAt: String(row.last_seen_at ?? nowIso),
    }));

    return NextResponse.json({ members }, { status: 200 });
  } catch {
    const selfMember: OnlineMember = {
      id: user.id,
      fullName: user.fullName || user.email,
      role: user.role,
      department: user.department,
      avatarUrl: user.avatarUrl ?? null,
      lastSeenAt: nowIso,
    };
    return NextResponse.json({ members: [selfMember] }, { status: 200 });
  }
}

export async function GET() {
  return handlePresence(false);
}

export async function POST() {
  return handlePresence(true);
}
