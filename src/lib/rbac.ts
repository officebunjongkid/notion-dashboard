import type { AppUser, Department } from "@/types/auth";
import type { DashboardData } from "@/types/dashboard";
import {
  WORKSPACE_DEPARTMENTS,
  type WorkspaceDepartment,
} from "@/types/phase2";

export function isExecutive(user: AppUser | null | undefined): boolean {
  return user?.role === "executive";
}

export function canViewFinance(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  return user.role === "executive" || user.department === "accounting";
}

export function canViewClients(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  return user.role === "executive";
}

export function canViewExecutiveStats(
  user: AppUser | null | undefined
): boolean {
  return isExecutive(user);
}

export function hasDepartmentAccess(
  user: AppUser | null | undefined,
  allowed: Department[]
): boolean {
  if (!user) return false;
  if (user.role === "executive") return true;
  return allowed.includes(user.department);
}

export function canAccessDepartmentZone(
  user: AppUser | null | undefined,
  department: WorkspaceDepartment
): boolean {
  if (!user) return false;
  if (user.role === "executive") return true;
  return user.department === department;
}

export function canAccessCrmAndMargins(
  user: AppUser | null | undefined
): boolean {
  return hasDepartmentAccess(user, ["ae"]);
}

export function canAccessSlideStudio(
  user: AppUser | null | undefined
): boolean {
  return hasDepartmentAccess(user, ["creative", "ae"]);
}

export function getAllowedWorkspaceDepartments(
  user: AppUser | null | undefined
): WorkspaceDepartment[] {
  if (!user) return [];
  if (user.role === "executive") {
    return [...WORKSPACE_DEPARTMENTS];
  }
  return WORKSPACE_DEPARTMENTS.includes(user.department as WorkspaceDepartment)
    ? [user.department as WorkspaceDepartment]
    : [];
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
