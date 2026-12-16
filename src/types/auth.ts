export type UserRole = "executive" | "staff";

export type Department =
  | "executive"
  | "accounting"
  | "graphic"
  | "creative"
  | "ae";

export type SectionKey =
  | "executive"
  | "crm"
  | "margins"
  | "approvals"
  | "slides"
  | "brand_kit"
  | "video_studio"
  | "dept_accounting"
  | "dept_creative"
  | "dept_ae"
  | "dept_graphic";

export const ALL_SECTION_KEYS: readonly SectionKey[] = [
  "executive",
  "crm",
  "margins",
  "approvals",
  "slides",
  "brand_kit",
  "video_studio",
  "dept_accounting",
  "dept_creative",
  "dept_ae",
  "dept_graphic",
] as const;

export const SECTION_META: Record<
  SectionKey,
  { label: string; shortLabel: string; defaultNote: string }
> = {
  executive: {
    label: "Executive & การเงิน",
    shortLabel: "Executive",
    defaultNote: "ผู้บริหาร (Executive) เข้าถึงได้โดยอัตโนมัติ (สิทธิ์เพิ่ม/ลบพนักงานยังล็อกเฉพาะ Executive)",
  },
  crm: {
    label: "Sales Pipeline (CRM)",
    shortLabel: "CRM",
    defaultNote: "ผู้บริหาร และแผนก AE เข้าถึงได้โดยอัตโนมัติ",
  },
  margins: {
    label: "Project Margin & Scope",
    shortLabel: "Margin",
    defaultNote: "ผู้บริหาร และแผนก AE เข้าถึงได้โดยอัตโนมัติ",
  },
  approvals: {
    label: "Client Approval Links",
    shortLabel: "Approval",
    defaultNote: "ผู้บริหาร และแผนก AE เข้าถึงได้โดยอัตโนมัติ",
  },
  slides: {
    label: "Slide Studio",
    shortLabel: "Slide",
    defaultNote: "ผู้บริหาร, ครีเอทีฟ และ AE เข้าถึงได้โดยอัตโนมัติ",
  },
  brand_kit: {
    label: "Brand Kit & Motion",
    shortLabel: "Brand",
    defaultNote: "ผู้บริหาร, ครีเอทีฟ และกราฟิก เข้าถึงได้โดยอัตโนมัติ",
  },
  video_studio: {
    label: "Video Studio",
    shortLabel: "Video",
    defaultNote: "ผู้บริหาร, ครีเอทีฟ, กราฟิก และ AE เข้าถึงได้โดยอัตโนมัติ",
  },
  dept_accounting: {
    label: "โซนแผนกบัญชี",
    shortLabel: "โซนบัญชี",
    defaultNote: "ผู้บริหาร และแผนกบัญชี เข้าถึงได้โดยอัตโนมัติ",
  },
  dept_creative: {
    label: "โซนแผนกครีเอทีฟ",
    shortLabel: "โซนครีเอทีฟ",
    defaultNote: "ผู้บริหาร และแผนกครีเอทีฟ เข้าถึงได้โดยอัตโนมัติ",
  },
  dept_ae: {
    label: "โซนแผนกเออี (AE)",
    shortLabel: "โซน AE",
    defaultNote: "ผู้บริหาร และแผนก AE เข้าถึงได้โดยอัตโนมัติ",
  },
  dept_graphic: {
    label: "โซนแผนกกราฟิก",
    shortLabel: "โซนกราฟิก",
    defaultNote: "ผู้บริหาร และแผนกกราฟิก เข้าถึงได้โดยอัตโนมัติ",
  },
};

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  notionName: string | null;
  role: UserRole;
  department: Department;
  avatarUrl?: string | null;
  allowedSections?: SectionKey[];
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
