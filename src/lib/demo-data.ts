import type { DashboardData, ProjectItem, TaskItem } from "@/types/dashboard";

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

export function getDemoDashboardData(): DashboardData {
  const projects: ProjectItem[] = [
    {
      id: "demo-proj-1",
      url: null,
      title: "norm. content - May 2026",
      statusPrimary: "On process",
      statusStrategy: "Done",
      statusComm: "In progress",
      statusCategory: "in_progress",
      progress: 67,
      pms: ["พี่เต้"],
      workTypes: ["CI", "Strategy", "Commu"],
      clientType: "มาซ้ำ",
      startDate: offsetDate(-20),
      endDate: offsetDate(14),
      taskTotal: 3,
      taskDone: 2,
    },
    {
      id: "demo-proj-2",
      url: null,
      title: "ถังถัง — Brand & Packaging",
      statusPrimary: "Feedback",
      statusStrategy: "Done",
      statusComm: "Not started",
      statusCategory: "in_progress",
      progress: 50,
      pms: ["พี่โจ", "หมีพูห์"],
      workTypes: ["Logo", "Packaging"],
      clientType: "ใหม่",
      startDate: offsetDate(-12),
      endDate: offsetDate(10),
      taskTotal: 2,
      taskDone: 1,
    },
    {
      id: "demo-proj-3",
      url: null,
      title: "BJK Internal Guidelines 2026",
      statusPrimary: "Finished",
      statusStrategy: "Done",
      statusComm: "Done",
      statusCategory: "done",
      progress: 100,
      pms: ["พี่เทพ"],
      workTypes: ["CI", "Menu"],
      clientType: "มาซ้ำ",
      startDate: offsetDate(-45),
      endDate: offsetDate(-5),
      taskTotal: 2,
      taskDone: 2,
    },
    {
      id: "demo-proj-4",
      url: null,
      title: "Summer Launch Campaign",
      statusPrimary: "Pre-design",
      statusStrategy: "In progress",
      statusComm: "Not started",
      statusCategory: "in_progress",
      progress: 25,
      pms: ["พี่โจ"],
      workTypes: ["Strategy", "banner", "e-comerce ads"],
      clientType: "ใหม่",
      startDate: offsetDate(-3),
      endDate: offsetDate(25),
      taskTotal: 2,
      taskDone: 0,
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: "demo-task-1",
      url: null,
      title: "สรุป Moodboard & Key Visual รอบแก้ไข",
      status: "In progress",
      statusCategory: "in_progress",
      done: false,
      department: "🫆 Design",
      projectIds: ["demo-proj-2"],
      projectTitles: ["ถังถัง — Brand & Packaging"],
      assignees: ["ใบบัว", "เนม"],
      dueDate: offsetDate(-2), // Overdue demo task
    },
    {
      id: "demo-task-2",
      url: null,
      title: "วาง Content Pillar เดือนพฤษภาคม",
      status: "In progress",
      statusCategory: "in_progress",
      done: false,
      department: "📡 Communication",
      projectIds: ["demo-proj-1"],
      projectTitles: ["norm. content - May 2026"],
      assignees: ["หมีพูห์"],
      dueDate: offsetDate(2),
    },
    {
      id: "demo-task-3",
      url: null,
      title: "ทำ Brand Positioning Deck เสนอลูกค้า",
      status: "Not started",
      statusCategory: "todo",
      done: false,
      department: "♟️ Strategy",
      projectIds: ["demo-proj-4"],
      projectTitles: ["Summer Launch Campaign"],
      assignees: ["เนย", "ตง"],
      dueDate: offsetDate(4),
    },
    {
      id: "demo-task-4",
      url: null,
      title: "เช็กงวดวางบิลมัดจำ 1",
      status: "Not yet",
      statusCategory: "todo",
      done: false,
      department: "💰 Finance",
      projectIds: ["demo-proj-4"],
      projectTitles: ["Summer Launch Campaign"],
      assignees: ["สอง"],
      dueDate: offsetDate(6),
    },
    {
      id: "demo-task-5",
      url: null,
      title: "ส่งไฟล์ Final Artwork ป้ายหน้าร้าน",
      status: "Published",
      statusCategory: "done",
      done: true,
      department: "🫆 Design",
      projectIds: ["demo-proj-3"],
      projectTitles: ["BJK Internal Guidelines 2026"],
      assignees: ["เอิร์ธ"],
      dueDate: offsetDate(-6),
    },
    {
      id: "demo-task-6",
      url: null,
      title: "ตรวจบรีฟและ Kick-off Meeting",
      status: "Done",
      statusCategory: "done",
      done: true,
      department: "📡 Communication",
      projectIds: ["demo-proj-1"],
      projectTitles: ["norm. content - May 2026"],
      assignees: ["ลลิน"],
      dueDate: offsetDate(-15),
    },
  ];

  const todayStr = offsetDate(0);
  const nextWeekStr = offsetDate(7);
  const openTasks = tasks.filter((t) => t.statusCategory !== "done");
  const overdueTasks = openTasks.filter(
    (t) => t.dueDate && t.dueDate < todayStr
  ).length;
  const dueThisWeekTasks = openTasks.filter(
    (t) => t.dueDate && t.dueDate >= todayStr && t.dueDate <= nextWeekStr
  ).length;

  return {
    mode: "demo",
    fetchedAt: new Date().toISOString(),
    summary: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.statusCategory !== "done").length,
      completedProjects: projects.filter((p) => p.statusCategory === "done")
        .length,
      totalTasks: tasks.length,
      openTasks: openTasks.length,
      overdueTasks,
      dueThisWeekTasks,
    },
    projects,
    tasks,
    warnings: [
      "กำลังแสดงข้อมูลตัวอย่าง (Demo Mode) — ตั้งค่า NOTION_TOKEN และ NOTION_PROJECTS_DB_ID ใน .env.local เพื่อดึงข้อมูลจริงจาก Notion",
    ],
  };
}
