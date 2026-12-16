import {
  ALL_SECTION_KEYS,
  type AppUser,
  type Department,
  type SectionKey,
} from "@/types/auth";
import type { DashboardData } from "@/types/dashboard";
import {
  WORKSPACE_DEPARTMENTS,
  type WorkspaceDepartment,
} from "@/types/phase2";

const VALID_SECTIONS = new Set<string>(ALL_SECTION_KEYS);

export function normalizeAllowedSections(value: unknown): SectionKey[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<SectionKey>();
  for (const item of value) {
    if (typeof item === "string" && VALID_SECTIONS.has(item)) {
      unique.add(item as SectionKey);
    }
  }
  return Array.from(unique);
}

/**
 * Strict executive check — ONLY true for `role === "executive"`.
 * Always use this for admin-only operations (add/delete/reset members, edit permissions).
 */
export function isExecutive(user: AppUser | null | undefined): boolean {
  return user?.role === "executive";
}

export function hasDefaultSectionAccess(
  role: AppUser["role"],
  department: Department,
  section: SectionKey
): boolean {
  if (role === "executive") return true;
  switch (section) {
    case "executive":
      return false;
    case "crm":
    case "margins":
    case "approvals":
      return department === "ae";
    case "slides":
      return department === "creative" || department === "ae";
    case "brand_kit":
      return department === "creative" || department === "graphic";
    case "video_studio":
      return (
        department === "creative" ||
        department === "graphic" ||
        department === "ae"
      );
    case "dept_accounting":
      return department === "accounting";
    case "dept_creative":
      return department === "creative";
    case "dept_ae":
      return department === "ae";
    case "dept_graphic":
      return department === "graphic";
  }
}

export function hasSectionAccess(
  user: AppUser | null | undefined,
  section: SectionKey
): boolean {
  if (!user) return false;
  if (user.role === "executive") return true;
  if (hasDefaultSectionAccess(user.role, user.department, section)) return true;
  const extras = user.allowedSections ?? [];
  if (extras.includes(section)) return true;
  // Granting "executive" section also enables reading CRM/Margins/Approvals needed by Executive Overview
  if (
    (section === "crm" || section === "margins" || section === "approvals") &&
    extras.includes("executive")
  ) {
    return true;
  }
  return false;
}

export function canViewFinance(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  return (
    hasSectionAccess(user, "executive") ||
    hasSectionAccess(user, "dept_accounting")
  );
}

export function canViewClients(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "executive");
}

export function canViewExecutiveStats(
  user: AppUser | null | undefined
): boolean {
  return hasSectionAccess(user, "executive");
}

export function hasDepartmentAccess(
  user: AppUser | null | undefined,
  allowed: Department[]
): boolean {
  if (!user) return false;
  if (user.role === "executive") return true;
  return allowed.includes(user.department);
}

export function departmentToSectionKey(
  department: WorkspaceDepartment
): SectionKey {
  switch (department) {
    case "accounting":
      return "dept_accounting";
    case "creative":
      return "dept_creative";
    case "ae":
      return "dept_ae";
    case "graphic":
      return "dept_graphic";
  }
}

export function canAccessDepartmentZone(
  user: AppUser | null | undefined,
  department: WorkspaceDepartment
): boolean {
  return hasSectionAccess(user, departmentToSectionKey(department));
}

export function canAccessCrm(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "crm");
}

export function canAccessMargins(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "margins");
}

export function canAccessApprovals(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "approvals");
}

export function canAccessCrmAndMargins(
  user: AppUser | null | undefined
): boolean {
  return (
    canAccessCrm(user) || canAccessMargins(user) || canAccessApprovals(user)
  );
}

export function canAccessSlideStudio(
  user: AppUser | null | undefined
): boolean {
  return hasSectionAccess(user, "slides");
}

export function canAccessBrandTools(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "brand_kit");
}

export function canAccessVideoStudio(user: AppUser | null | undefined): boolean {
  return hasSectionAccess(user, "video_studio");
}

export function getAllowedWorkspaceDepartments(
  user: AppUser | null | undefined
): WorkspaceDepartment[] {
  if (!user) return [];
  return WORKSPACE_DEPARTMENTS.filter((dept) =>
    canAccessDepartmentZone(user, dept)
  );
}

/**
 * Server-side data sanitizer: strips client-sensitive fields for non-executives
 * so staff users cannot inspect client metadata even via direct API calls.
 */
export function sanitizeDashboardDataForUser(
  data: DashboardData,
  user: AppUser
): DashboardData {
  if (canViewClients(user)) {
    return data;
  }

  return {
    ...data,
    projects: data.projects.map((project) => ({
      ...project,
      clientType: null,
    })),
  };
}
