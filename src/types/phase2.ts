import type { Department } from "@/types/auth";

export type WorkspaceDepartment = "accounting" | "creative" | "ae" | "graphic";

export type WorkspaceModule =
  | "accounting_docs"
  | "creative_briefs"
  | "creative_moodboards"
  | "creative_scripts"
  | "creative_calendar"
  | "ae_briefs"
  | "ae_revisions"
  | "ae_meetings"
  | "ae_kickoffs";

export const WORKSPACE_DEPARTMENTS: readonly WorkspaceDepartment[] = [
  "accounting",
  "creative",
  "ae",
  "graphic",
];

export const MODULE_DEPARTMENT_MAP: Record<WorkspaceModule, WorkspaceDepartment> =
  {
    accounting_docs: "accounting",
    creative_briefs: "creative",
    creative_moodboards: "creative",
    creative_scripts: "creative",
    creative_calendar: "creative",
    ae_briefs: "ae",
    ae_revisions: "ae",
    ae_meetings: "ae",
    ae_kickoffs: "ae",
  };

export function isWorkspaceDepartment(
  value: unknown
): value is WorkspaceDepartment {
  return (
    typeof value === "string" &&
    (WORKSPACE_DEPARTMENTS as readonly string[]).includes(value)
  );
}

export function isWorkspaceModule(value: unknown): value is WorkspaceModule {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(MODULE_DEPARTMENT_MAP, value)
  );
}

export function isValidModuleForDepartment(
  department: WorkspaceDepartment,
  module: string
): module is WorkspaceModule {
  if (!isWorkspaceModule(module)) return false;
  return MODULE_DEPARTMENT_MAP[module] === department;
}

export type DailyReportStatus =
  | "submitted"
  | "in_progress"
  | "blocked"
  | "approved";

export interface DailyReportRecord {
  id: string;
  userId: string;
  authorName: string;
  department: Department;
  reportDate: string; // YYYY-MM-DD
  notionTaskId: string | null;
  projectTitle: string | null;
  taskTitle: string | null;
  summary: string;
  submissionUrl: string | null;
  tomorrowPlan: string | null;
  lineSent: boolean;
  status: DailyReportStatus;
  createdAt: string;
}

export interface CreateDailyReportInput {
  reportDate?: string;
  notionTaskId?: string | null;
  projectTitle?: string | null;
  taskTitle?: string | null;
  summary: string;
  submissionUrl?: string | null;
  tomorrowPlan?: string | null;
  lineSent?: boolean;
  status?: DailyReportStatus;
}

export interface DepartmentItemRecord {
  id: string;
  department: WorkspaceDepartment;
  module: WorkspaceModule;
  projectTitle: string;
  title: string;
  status: string;
  dueDate: string | null; // YYYY-MM-DD
  payload: Record<string, unknown>;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentItemInput {
  department: WorkspaceDepartment;
  module: WorkspaceModule;
  projectTitle?: string;
  title: string;
  status?: string;
  dueDate?: string | null;
  payload?: Record<string, unknown>;
}

export interface UpdateDepartmentItemInput {
  projectTitle?: string;
  title?: string;
  status?: string;
  dueDate?: string | null;
  payload?: Record<string, unknown>;
}
