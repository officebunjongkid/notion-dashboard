import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import { normalizeAllowedSections } from "@/lib/rbac";
import type { AppUser, Department, SectionKey, UserRole } from "@/types/auth";

export const DEMO_SESSION_COOKIE = "bunjongkid_demo_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface DemoAccount extends AppUser {
  password: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: "demo-exec-1",
    email: "boss@bunjongkid.com",
    password: "bjk2026",
    fullName: "พี่โจ (Executive)",
    notionName: "พี่โจ",
    role: "executive",
    department: "executive",
    isDemo: true,
  },
  {
    id: "demo-graphic-1",
    email: "graphic@bunjongkid.com",
    password: "bjk2026",
    fullName: "หมีพูห์ (Graphic)",
    notionName: "หมีพูห์",
    role: "staff",
    department: "graphic",
    isDemo: true,
  },
  {
    id: "demo-creative-1",
    email: "creative@bunjongkid.com",
    password: "bjk2026",
    fullName: "พี่เต้ (Creative)",
    notionName: "พี่เต้",
    role: "staff",
    department: "creative",
    isDemo: true,
  },
  {
    id: "demo-ae-1",
    email: "ae@bunjongkid.com",
    password: "bjk2026",
    fullName: "พี่เทพ (AE)",
    notionName: "พี่เทพ",
    role: "staff",
    department: "ae",
    isDemo: true,
  },
  {
    id: "demo-acc-1",
    email: "account@bunjongkid.com",
    password: "bjk2026",
    fullName: "ทีมบัญชี (Accounting)",
    notionName: "บัญชี",
    role: "staff",
    department: "accounting",
    isDemo: true,
  },
];

function getSessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET ||
    process.env.NOTION_TOKEN ||
    "bunjongkid-os-local-demo-secret"
  );
}

function signDemoToken(userId: string): string {
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(userId)
    .digest("hex");
  return `${userId}.${sig}`;
}

function verifyDemoToken(token: string): string | null {
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const userId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(userId)
    .digest("hex");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  return ok ? userId : null;
}

function normalizeRole(value: unknown): UserRole {
  return value === "executive" ? "executive" : "staff";
}

function normalizeDepartment(value: unknown): Department {
  const valid: Department[] = [
    "executive",
    "accounting",
    "graphic",
    "creative",
    "ae",
  ];
  return valid.includes(value as Department)
    ? (value as Department)
    : "graphic";
}

export async function getCurrentUser(): Promise<AppUser | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !user.email) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, notion_name, role, department, avatar_url, allowed_sections")
        .eq("id", user.id)
        .maybeSingle();

      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;

      return {
        id: user.id,
        email: user.email,
        fullName:
          profile?.full_name ||
          (typeof meta.full_name === "string" && meta.full_name) ||
          user.email.split("@")[0],
        notionName:
          profile?.notion_name ??
          (typeof meta.notion_name === "string" ? meta.notion_name : null),
        // Never trust user-writable user_metadata for authorization roles/departments
        role: normalizeRole(profile?.role),
        department: normalizeDepartment(profile?.department),
        avatarUrl: typeof profile?.avatar_url === "string" ? profile.avatar_url : null,
        allowedSections: normalizeAllowedSections(profile?.allowed_sections),
        isDemo: false,
      };
    } catch {
      return null;
    }
  }

  // Demo/Local fallback mode when Supabase is not configured yet
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const userId = verifyDemoToken(rawToken);
  if (!userId) return null;

  const found = DEMO_ACCOUNTS.find((acc) => acc.id === userId);
  if (!found) return null;

  const { password: _password, ...safeUser } = found;
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), "data", "phase4.local.json"),
      "utf8"
    );
    const parsed = JSON.parse(raw) as {
      memberOverrides?: Record<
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
    };
    const ov = parsed.memberOverrides?.[safeUser.id];
    if (ov) {
      return {
        ...safeUser,
        fullName: ov.fullName ?? safeUser.fullName,
        notionName:
          ov.notionName !== undefined ? ov.notionName : safeUser.notionName,
        role: ov.role ? normalizeRole(ov.role) : safeUser.role,
        department: ov.department
          ? normalizeDepartment(ov.department)
          : safeUser.department,
        avatarUrl: ov.avatarUrl !== undefined ? ov.avatarUrl : safeUser.avatarUrl ?? null,
        allowedSections: normalizeAllowedSections(ov.allowedSections),
      };
    }
  } catch {
    // No overrides file yet
  }
  return safeUser;
}

export function findDemoAccount(
  email: string,
  password: string
): AppUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const found = DEMO_ACCOUNTS.find(
    (acc) =>
      acc.email.toLowerCase() === normalizedEmail && acc.password === password
  );
  if (!found) return null;
  const { password: _password, ...safeUser } = found;
  return safeUser;
}

export function createDemoSessionValue(userId: string): string {
  return signDemoToken(userId);
}
