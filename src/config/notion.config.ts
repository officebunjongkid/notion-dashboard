export type StatusCategory = "done" | "in_progress" | "todo";

export const notionConfig = {
  /**
   * In-memory cache duration on the server (seconds) to avoid hitting Notion's
   * 3 req/sec rate limit when reloading the dashboard.
   */
  cacheTtlSeconds: 60,

  /**
   * Maximum pages fetched per database (100 items/page) to guard against
   * runaway pagination loops.
   */
  maxPagesPerDatabase: 5,

  /**
   * Property name mapping for the Projects database.
   * Edit these values if your Notion database uses different column names.
   */
  projects: {
    title: "ชื่องาน - Project",
    statusPrimary: "Status (CI)",
    statusStrategy: "Status(Strategy)",
    statusComm: "Status(Comm)",
    progress: "OverallCompletion",
    pm: "PM",
    pmMulti: "Project Manager",
    workTypes: "ประเภทงาน",
    clientType: "ประเภทลูกค้า",
    startDate: "วันเริ่มงาน",
    endDate: "วันที่จบโปรเจคต์",
  },

  /**
   * Property name mapping for the Tasks database.
   */
  tasks: {
    title: "Task",
    status: "Status",
    done: "Done",
    department: "ประเภทงาน*",
    projectRelation: "งาน-Project",
    assignee: "Assignee",
    dueDate: "กำหนดส่งงาน",
    submissionUrl: "Submission URL",
    note: "Note",
  },

  /**
   * Status names normalized into 3 buckets for KPI counts and filters.
   */
  completedStatuses: ["Done", "Published", "Finished", "Job End"],
  inProgressStatuses: ["In progress", "On process", "Feedback", "Pre-design"],
} as const;

export function normalizeStatusCategory(
  status: string | null | undefined,
  done?: boolean
): StatusCategory {
  if (done) return "done";
  if (!status) return "todo";
  const normalized = status.trim().toLowerCase();
  if (
    notionConfig.completedStatuses.some(
      (item) => item.toLowerCase() === normalized
    )
  ) {
    return "done";
  }
  if (
    notionConfig.inProgressStatuses.some(
      (item) => item.toLowerCase() === normalized
    )
  ) {
    return "in_progress";
  }
  return "todo";
}
