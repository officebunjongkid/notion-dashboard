import type { WorkspaceDepartment, WorkspaceModule } from "@/types/phase2";

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "url" | "number";
  placeholder?: string;
  options?: string[];
}

export interface ChecklistItemSpec {
  key: string;
  label: string;
}

export interface StatusOptionSpec {
  value: string;
  label: string;
  colorClass: string;
}

export interface WorkspaceModuleConfig {
  id: WorkspaceModule;
  department: WorkspaceDepartment;
  title: string;
  shortTitle: string;
  description: string;
  titlePlaceholder: string;
  dueDateLabel?: string;
  defaultStatus: string;
  statuses: StatusOptionSpec[];
  fields: FieldSpec[];
  checklist?: ChecklistItemSpec[];
}

export const WORKSPACE_DEPARTMENT_META: Record<
  WorkspaceDepartment,
  { label: string; description: string }
> = {
  accounting: {
    label: "แผนกบัญชี (Accounting)",
    description: "เช็คลิสต์เอกสาร ใบเสร็จ ใบกำกับภาษี วางบิล และเบิกจ่าย",
  },
  creative: {
    label: "แผนกครีเอทีฟ (Creative)",
    description: "คลังบรีฟ คอนเซปต์ ไอเดีย Moodboard สคริปต์ และปฏิทินคอนเทนต์",
  },
  ae: {
    label: "แผนก AE (Account Executive)",
    description: "รับบรีฟลูกค้า ติดตามรอบแก้ไข นัดประชุม และเช็คลิสต์เปิดโปรเจกต์",
  },
  graphic: {
    label: "แผนกกราฟิก (Graphic)",
    description: "ศูนย์รวมเครื่องมือ Brand Kit และ Brand Motion Studio",
  },
};

export const WORKSPACE_MODULES: WorkspaceModuleConfig[] = [
  // ==========================================================================
  // ACCOUNTING (1 module)
  // ==========================================================================
  {
    id: "accounting_docs",
    department: "accounting",
    title: "เช็คลิสต์เอกสาร & เบิกจ่าย",
    shortTitle: "เอกสาร & เบิกจ่าย",
    description: "ติดตามใบเสร็จ ใบกำกับภาษี ใบวางบิล หัก ณ ที่จ่าย และบันทึก FlowAccount",
    titlePlaceholder: "เช่น ใบวางบิลมัดจำงวด 1 (50%) / เบิกค่าอุปกรณ์ถ่ายทำ",
    dueDateLabel: "วันครบกำหนด / วันจ่าย",
    defaultStatus: "pending",
    statuses: [
      {
        value: "pending",
        label: "รอเอกสาร / รอดำเนินการ",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "verifying",
        label: "กำลังตรวจสอบ",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "completed",
        label: "ครบถ้วน / ปิดรายการ",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "docType",
        label: "ประเภทเอกสาร",
        type: "select",
        options: ["ใบวางบิล", "ใบกำกับภาษี", "ใบเสร็จรับเงิน", "เบิกค่าใช้จ่าย", "หัก ณ ที่จ่าย"],
      },
      {
        key: "counterparty",
        label: "ลูกค้า / คู่ค้า / ผู้เบิก",
        type: "text",
        placeholder: "ชื่อบริษัทหรือชื่อพนักงาน",
      },
      {
        key: "amount",
        label: "ยอดเงิน (บาท)",
        type: "number",
        placeholder: "0",
      },
      {
        key: "referenceNo",
        label: "เลขที่เอกสาร",
        type: "text",
        placeholder: "เช่น INV-2026-041",
      },
      {
        key: "docUrl",
        label: "ลิงก์ไฟล์เอกสาร (Drive / FlowAccount)",
        type: "url",
        placeholder: "https://...",
      },
      {
        key: "whtCertUrl",
        label: "ลิงก์หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ / PDF)",
        type: "url",
        placeholder: "https://...",
      },
      {
        key: "whtTaxId",
        label: "เลขผู้เสียภาษี / เลขที่อ้างอิง 50 ทวิ",
        type: "text",
        placeholder: "เช่น 010556xxxxxxx / WHT-2026-01",
      },
      {
        key: "note",
        label: "หมายเหตุ",
        type: "textarea",
        placeholder: "รายละเอียดเพิ่มเติม...",
      },
    ],
    checklist: [
      { key: "receipt", label: "ได้รับใบเสร็จ / หลักฐานโอน" },
      { key: "taxInvoice", label: "ออก/รับใบกำกับภาษีแล้ว" },
      { key: "wht", label: "เช็กหัก ณ ที่จ่าย (3%)" },
      { key: "paid", label: "โอนจ่าย / รับชำระแล้ว" },
      { key: "flowAccount", label: "ลงบันทึกใน FlowAccount แล้ว" },
    ],
  },

  // ==========================================================================
  // CREATIVE (4 modules)
  // ==========================================================================
  {
    id: "creative_briefs",
    department: "creative",
    title: "คลังบรีฟ & คอนเซปต์งาน",
    shortTitle: "บรีฟ & คอนเซปต์",
    description: "รวบรวม Creative Brief, Big Idea, กลุ่มเป้าหมาย และลิงก์ Reference",
    titlePlaceholder: "เช่น Concept หลัก: Craft Morning Ritual",
    dueDateLabel: "วันนำเสนอ",
    defaultStatus: "draft",
    statuses: [
      {
        value: "draft",
        label: "ร่างคอนเซปต์",
        colorClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
      },
      {
        value: "review",
        label: "รอตรวจภายใน",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "approved",
        label: "อนุมัติแล้ว",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "concept",
        label: "Big Idea / คอนเซปต์หลัก",
        type: "textarea",
        placeholder: "อธิบายแนวคิดและทิศทางงาน...",
      },
      {
        key: "targetAudience",
        label: "กลุ่มเป้าหมาย",
        type: "text",
        placeholder: "เช่น คนทำงานอายุ 25-38 ปี",
      },
      {
        key: "keyMessage",
        label: "Key Message",
        type: "text",
        placeholder: "สารหลักที่ต้องการสื่อสาร",
      },
      {
        key: "references",
        label: "ลิงก์ Reference",
        type: "url",
        placeholder: "https://...",
      },
      {
        key: "note",
        label: "โน้ตเพิ่มเติม",
        type: "textarea",
        placeholder: "ข้อควรระวังหรือโทนที่ลูกค้าชอบ...",
      },
    ],
  },
  {
    id: "creative_moodboards",
    department: "creative",
    title: "คลังไอเดีย & Moodboard Links",
    shortTitle: "ไอเดีย & Moodboard",
    description: "เก็บลิงก์ Pinterest, Behance, Figma และแท็กแยกตามโปรเจกต์",
    titlePlaceholder: "เช่น Moodboard แสงธรรมชาติ + Glass Texture",
    defaultStatus: "active",
    statuses: [
      {
        value: "active",
        label: "ใช้งานอยู่",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "selected",
        label: "เลือกใช้จริง",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
      {
        value: "archived",
        label: "เก็บเข้าคลัง",
        colorClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
      },
    ],
    fields: [
      {
        key: "category",
        label: "หมวดหมู่",
        type: "select",
        options: ["Visual Direction", "Typography", "Photography / Lighting", "Motion / Video", "Packaging"],
      },
      {
        key: "links",
        label: "ลิงก์ Moodboard / Reference",
        type: "url",
        placeholder: "https://www.pinterest.com/...",
      },
      {
        key: "tags",
        label: "แท็ก (คั่นด้วยจุลภาค)",
        type: "text",
        placeholder: "minimal, editorial, warm-tone",
      },
      {
        key: "note",
        label: "ไอเดีย / จุดที่อยากหยิบมาใช้",
        type: "textarea",
        placeholder: "อธิบายจุดเด่นของ ref นี้...",
      },
    ],
  },
  {
    id: "creative_scripts",
    department: "creative",
    title: "ร่างสคริปต์ / แคปชัน & สถานะตรวจงาน",
    shortTitle: "สคริปต์ & แคปชัน",
    description: "เขียนและตรวจสคริปต์คลิปสั้น แคปชันโพสต์ และเก็บคอมเมนต์แก้งาน",
    titlePlaceholder: "เช่น Reel #1: เบื้องหลัง 24 ชม. ในสตูดิโอ",
    dueDateLabel: "กำหนดส่งตรวจ",
    defaultStatus: "draft",
    statuses: [
      {
        value: "draft",
        label: "กำลังร่าง",
        colorClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
      },
      {
        value: "review",
        label: "ส่งตรวจแล้ว",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "revision",
        label: "รอแก้ไข",
        colorClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
      },
      {
        value: "approved",
        label: "ผ่านอนุมัติ",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "format",
        label: "รูปแบบคอนเทนต์",
        type: "select",
        options: ["Reel / TikTok", "Facebook / IG Post", "YouTube / Brand Film", "Ad Copy", "Storyboard"],
      },
      {
        key: "body",
        label: "เนื้อหาสคริปต์ / แคปชัน",
        type: "textarea",
        placeholder: "Hook / Body / CTA...",
      },
      {
        key: "reviewerNote",
        label: "คอมเมนต์จากผู้ตรวจ / ลูกค้า",
        type: "textarea",
        placeholder: "บันทึกจุดที่ต้องปรับ...",
      },
      {
        key: "docUrl",
        label: "ลิงก์เอกสารเต็ม (ถ้ามี)",
        type: "url",
        placeholder: "https://docs.google.com/...",
      },
    ],
  },
  {
    id: "creative_calendar",
    department: "creative",
    title: "ปฏิทินคอนเทนต์ / แผนปล่อยงาน",
    shortTitle: "ปฏิทินคอนเทนต์",
    description: "วางแผนวันลงคอนเทนต์ ช่องทาง ประเภทชิ้นงาน และสถานะการผลิต",
    titlePlaceholder: "เช่น โพสต์ Case Study: Haksa Brand Book",
    dueDateLabel: "วันที่ปล่อยคอนเทนต์",
    defaultStatus: "planned",
    statuses: [
      {
        value: "planned",
        label: "วางแผนแล้ว",
        colorClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
      },
      {
        value: "producing",
        label: "กำลังผลิต",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "ready",
        label: "พร้อมโพสต์",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "published",
        label: "เผยแพร่แล้ว",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "channel",
        label: "ช่องทาง",
        type: "select",
        options: ["IG / Facebook", "TikTok", "YouTube", "LINE OA", "Website / Blog"],
      },
      {
        key: "contentType",
        label: "ประเภทชิ้นงาน",
        type: "text",
        placeholder: "เช่น Carousel 8 สไลด์ / Short Video 30s",
      },
      {
        key: "captionPreview",
        label: "สรุปแคปชัน / พาดหัว",
        type: "textarea",
        placeholder: "ข้อความหลักที่จะลง...",
      },
      {
        key: "assetUrl",
        label: "ลิงก์ไฟล์งาน / โพสต์",
        type: "url",
        placeholder: "https://...",
      },
      {
        key: "note",
        label: "เวลาลง / หมายเหตุ",
        type: "text",
        placeholder: "เช่น นัดลงเวลา 18:00 น.",
      },
    ],
  },

  // ==========================================================================
  // AE (4 modules)
  // ==========================================================================
  {
    id: "ae_briefs",
    department: "ae",
    title: "ฟอร์มรับบรีฟลูกค้า (Client Brief)",
    shortTitle: "รับบรีฟลูกค้า",
    description: "บันทึกความต้องการลูกค้า ชิ้นงานที่ต้องส่งมอบ และส่งต่อให้ทีมผลิต",
    titlePlaceholder: "เช่น บรีฟแคมเปญเปิดตัวเซรั่มสูตรใหม่",
    dueDateLabel: "เดดไลน์ลูกค้า",
    defaultStatus: "new",
    statuses: [
      {
        value: "new",
        label: "รับบรีฟใหม่",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "clarifying",
        label: "รอข้อมูลเพิ่ม",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "handed_off",
        label: "ส่งต่อทีมผลิตแล้ว",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "clientName",
        label: "ชื่อลูกค้า / แบรนด์",
        type: "text",
        placeholder: "ชื่อลูกค้าหรือแบรนด์",
      },
      {
        key: "objective",
        label: "เป้าหมายแคมเปญ / งาน",
        type: "textarea",
        placeholder: "ลูกค้าอยากได้ผลลัพธ์อะไร...",
      },
      {
        key: "deliverables",
        label: "รายการส่งมอบ (Deliverables)",
        type: "textarea",
        placeholder: "เช่น Key Visual 3 ชิ้น, Reel 4 คลิป...",
      },
      {
        key: "handoffDepartment",
        label: "ทีมที่รับช่วงต่อ",
        type: "select",
        options: ["Creative + Graphic", "Creative", "Graphic", "Motion / Video", "All Teams"],
      },
      {
        key: "budgetNote",
        label: "โน้ตแพ็กเกจ / งบประมาณ",
        type: "text",
        placeholder: "หมายเหตุเงื่อนไขแพ็กเกจ",
      },
      {
        key: "refUrl",
        label: "ลิงก์ไฟล์บรีฟลูกค้า",
        type: "url",
        placeholder: "https://...",
      },
    ],
  },
  {
    id: "ae_revisions",
    department: "ae",
    title: "ติดตามสถานะส่งมอบ & รอบแก้ไขงาน",
    shortTitle: "ส่งมอบ & รอบแก้",
    description: "เช็กจำนวนรอบแก้ไข ลิงก์ไฟล์ที่ส่งลูกค้า และฟีดแบ็กแต่ละรอบ",
    titlePlaceholder: "เช่น ส่งตรวจ Packaging ซองกาแฟ รอบ 2",
    dueDateLabel: "กำหนดส่งรอบนี้",
    defaultStatus: "waiting_client",
    statuses: [
      {
        value: "waiting_client",
        label: "รอลูกค้าตรวจ",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "revising",
        label: "ทีมกำลังแก้ไข",
        colorClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
      },
      {
        value: "approved",
        label: "ลูกค้าอนุมัติแล้ว",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "delivered",
        label: "ส่งมอบไฟล์ไฟนอลแล้ว",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "roundNumber",
        label: "รอบที่ (Revision Round)",
        type: "number",
        placeholder: "1",
      },
      {
        key: "ownerName",
        label: "ผู้รับผิดชอบฝั่งทีมผลิต",
        type: "text",
        placeholder: "เช่น หมีพูห์ / พี่เต้",
      },
      {
        key: "deliverableUrl",
        label: "ลิงก์ไฟล์ที่ส่งตรวจ",
        type: "url",
        placeholder: "https://drive.google.com/...",
      },
      {
        key: "clientFeedback",
        label: "ฟีดแบ็กจากลูกค้า",
        type: "textarea",
        placeholder: "สรุปจุดที่ลูกค้าขอปรับ...",
      },
    ],
  },
  {
    id: "ae_meetings",
    department: "ae",
    title: "ตารางนัดประชุมลูกค้า & Meeting Notes",
    shortTitle: "นัดประชุม & Notes",
    description: "เก็บวาระประชุม สรุปผลประชุม และ Action Items หลังจบคอล",
    titlePlaceholder: "เช่น ประชุม Kickoff & สรุป Moodboard กับลูกค้า",
    dueDateLabel: "วันนัดประชุม",
    defaultStatus: "scheduled",
    statuses: [
      {
        value: "scheduled",
        label: "นัดหมายแล้ว",
        colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
      },
      {
        value: "done",
        label: "ประชุมแล้ว / สรุปครบ",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
      {
        value: "rescheduled",
        label: "เลื่อนนัด",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
    ],
    fields: [
      {
        key: "meetingTime",
        label: "เวลา",
        type: "text",
        placeholder: "เช่น 14:00 - 15:00",
      },
      {
        key: "attendees",
        label: "ผู้เข้าร่วมประชุม",
        type: "text",
        placeholder: "รายชื่อทีมและฝั่งลูกค้า",
      },
      {
        key: "agenda",
        label: "วาระการประชุม (Agenda)",
        type: "textarea",
        placeholder: "หัวข้อที่จะคุย...",
      },
      {
        key: "summary",
        label: "สรุปผลการประชุม (Meeting Notes)",
        type: "textarea",
        placeholder: "ข้อสรุปสำคัญ...",
      },
      {
        key: "actionItems",
        label: "Action Items / สิ่งที่ต้องทำต่อ",
        type: "textarea",
        placeholder: "ใครต้องทำอะไรต่อ...",
      },
      {
        key: "meetingUrl",
        label: "ลิงก์ประชุม (Google Meet / Zoom)",
        type: "url",
        placeholder: "https://meet.google.com/...",
      },
    ],
  },
  {
    id: "ae_kickoffs",
    department: "ae",
    title: "เช็คลิสต์เปิดโปรเจกต์ใหม่",
    shortTitle: "เปิดโปรเจกต์ใหม่",
    description: "เช็กความพร้อมก่อนเริ่มผลิต: ใบเสนอราคา มัดจำ กรุ๊ป LINE และบอร์ด Notion",
    titlePlaceholder: "เช่น เปิดโปรเจกต์ Mola Skincare Q4",
    dueDateLabel: "วันเริ่มโปรเจกต์",
    defaultStatus: "in_progress",
    statuses: [
      {
        value: "in_progress",
        label: "กำลังเตรียมเปิดโปรเจกต์",
        colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
      },
      {
        value: "ready",
        label: "พร้อมเริ่มผลิตแล้ว",
        colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      },
    ],
    fields: [
      {
        key: "clientName",
        label: "ชื่อลูกค้า / แบรนด์",
        type: "text",
        placeholder: "ชื่อลูกค้า",
      },
      {
        key: "note",
        label: "หมายเหตุเพิ่มเติม",
        type: "textarea",
        placeholder: "สิ่งที่ยังรอหรือข้อควรระวัง...",
      },
    ],
    checklist: [
      { key: "quotationApproved", label: "ลูกค้าอนุมัติใบเสนอราคาแล้ว" },
      { key: "depositReceived", label: "ได้รับยอดมัดจำงวดแรกแล้ว" },
      { key: "lineGroupCreated", label: "ตั้งกรุ๊ป LINE ลูกค้า + ทีมแล้ว" },
      { key: "notionBoardReady", label: "เปิดโปรเจกต์และแตก Task ใน Notion แล้ว" },
      { key: "teamBriefed", label: "บรีฟทีมผลิตเรียบร้อยแล้ว" },
    ],
  },
];

export function getModulesForDepartment(
  department: WorkspaceDepartment
): WorkspaceModuleConfig[] {
  return WORKSPACE_MODULES.filter((m) => m.department === department);
}
