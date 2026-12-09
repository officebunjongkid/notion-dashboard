export type UserRole = "executive" | "staff";

export type Department =
  | "executive"
  | "accounting"
  | "graphic"
  | "creative"
  | "ae";

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  notionName: string | null;
  role: UserRole;
  department: Department;
  isDemo?: boolean;
}

export const DEPARTMENT_LABELS: Record<
  Department,
  { th: string; en: string }
> = {
  executive: { th: "ผู้บริหาร", en: "Executive" },
  accounting: { th: "บัญชี", en: "Accounting" },
  graphic: { th: "กราฟิก", en: "Graphic" },
  creative: { th: "ครีเอทีฟ", en: "Creative" },
  ae: { th: "เออี (AE)", en: "AE" },
};

export const ROLE_LABELS: Record<UserRole, { th: string; en: string }> = {
  executive: { th: "ผู้บริหาร", en: "Executive" },
  staff: { th: "พนักงาน", en: "Staff" },
};
