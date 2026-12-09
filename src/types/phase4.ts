import type { Department, SectionKey, UserRole } from "@/types/auth";

export interface TeamProfileRecord {
  id: string;
  email: string;
  fullName: string;
  notionName: string | null;
  role: UserRole;
  department: Department;
  avatarUrl?: string | null;
  allowedSections: SectionKey[];
}

export interface CreateMemberInput {
  email: string;
  password: string;
  fullName: string;
  notionName?: string | null;
  role: UserRole;
  department: Department;
  allowedSections?: SectionKey[];
}

export interface UpdateMemberInput {
  fullName?: string;
  notionName?: string | null;
  role?: UserRole;
  department?: Department;
  avatarUrl?: string | null;
  allowedSections?: SectionKey[];
  newPassword?: string;
}

export type LeaveType = "wfh" | "vacation" | "sick" | "personal";
export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequestRecord {
  id: string;
  userId: string;
  authorName: string;
  department: Department;
  leaveType: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
  status: LeaveStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CreateLeaveRequestInput {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

export type ResourceCategory =
  | "Brand Assets"
  | "Templates"
  | "SOP"
  | "Tools & Accounts";

export interface CompanyResourceRecord {
  id: string;
  category: ResourceCategory;
  department: "all" | Department;
  title: string;
  url: string;
  description: string;
  pinned: boolean;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
}

export interface CreateCompanyResourceInput {
  category: ResourceCategory;
  department: "all" | Department;
  title: string;
  url?: string;
  description?: string;
  pinned?: boolean;
}
