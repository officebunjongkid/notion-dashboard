import type { DashboardData, TaskItem } from "@/types/dashboard";

export type LineNotionCommandKind =
  | "help"
  | "today"
  | "open"
  | "overdue"
  | "projects";

export interface ParsedLineNotionCommand {
  kind: LineNotionCommandKind;
  arg: string;
}

const COMMAND_MAP: Record<string, LineNotionCommandKind> = {
  help: "help",
  menu: "help",
  คำสั่ง: "help",
  ช่วยด้วย: "help",
  today: "today",
  summary: "today",
  สรุปวันนี้: "today",
  สรุป: "today",
  open: "open",
  tasks: "open",
  งานค้าง: "open",
  overdue: "overdue",
  late: "overdue",
  เลยกำหนด: "overdue",
  เกินกำหนด: "overdue",
  projects: "projects",
  project: "projects",
  โปรเจกต์: "projects",
};

export function parseLineNotionCommand(
  rawText: string | undefined | null
): ParsedLineNotionCommand | null {
  const trimmed = (rawText ?? "").trim();
  if (!trimmed.startsWith("/") && !trimmed.startsWith("!")) return null;

  const withoutPrefix = trimmed.slice(1).trim();
  if (!withoutPrefix) return null;

  const spaceIdx = withoutPrefix.search(/\s+/);
  const cmdToken = (
    spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx)
  ).toLowerCase();
  const arg = spaceIdx === -1 ? "" : withoutPrefix.slice(spaceIdx).trim();

  const kind = COMMAND_MAP[cmdToken];
  if (!kind) return null;
  return { kind, arg };
}

function taskMatchesQuery(task: TaskItem, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const haystack = [
    task.title,
    ...task.projectTitles,
    task.department ?? "",
    ...task.assignees,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function sortTasksByDueDate(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    const da = a.dueDate?.slice(0, 10) || "9999-12-31";
    const db = b.dueDate?.slice(0, 10) || "9999-12-31";
    return da.localeCompare(db);
  });
}

function formatTaskLine(t: TaskItem, idx: number): string {
  const due = t.dueDate ? t.dueDate.slice(0, 10) : "ไม่ระบุวัน";
  const owner = t.assignees.length > 0 ? t.assignees.join(", ") : "ไม่ระบุผู้รับผิดชอบ";
  const proj = t.projectTitles.length > 0 ? ` [${t.projectTitles.join(", ")}]` : "";
  return `${idx + 1}. ${t.title}${proj}\n   👤 ${owner} · 📅 ${due}`;
}

export function formatLineNotionReply(
  parsed: ParsedLineNotionCommand,
  data: DashboardData | null,
  todayIso: string
): string {
  if (parsed.kind === "help" || !data) {
    return [
      "🤖 คำสั่งบอท Notion (Bunjongkid Team)",
      "• /สรุปวันนี้ — สรุปงานครบกำหนดวันนี้ & เลยกำหนด",
      "• /งานค้าง [ชื่อคน/โปรเจกต์] — ดูงานที่ยังไม่เสร็จ",
      "• /เลยกำหนด [ชื่อคน/โปรเจกต์] — ดูงานที่เลยเดดไลน์",
      "• /โปรเจกต์ [คำค้น] — ดูความคืบหน้าโปรเจกต์",
      "• /groupid — ดู Group ID ของห้องนี้",
    ].join("\n");
  }

  const openTasks = data.tasks.filter((t) => t.statusCategory !== "done");
  const overdueTasks = sortTasksByDueDate(
    openTasks.filter(
      (t) => Boolean(t.dueDate) && (t.dueDate as string).slice(0, 10) < todayIso
    )
  );
  const dueTodayTasks = openTasks.filter(
    (t) => Boolean(t.dueDate) && (t.dueDate as string).slice(0, 10) === todayIso
  );

  if (parsed.kind === "today") {
    const activeProjects = data.projects.filter(
      (p) => p.statusCategory !== "done"
    );
    const lines: string[] = [
      `📋 สรุปงาน Notion ประจำวัน (${todayIso})`,
      `• โปรเจกต์ที่กำลังทำ: ${activeProjects.length} โปรเจกต์`,
      `• งานค้างทั้งหมด: ${openTasks.length} ชิ้น`,
      `• ครบกำหนดวันนี้: ${dueTodayTasks.length} ชิ้น`,
      `• เลยกำหนด: ${overdueTasks.length} ชิ้น`,
    ];

    if (dueTodayTasks.length > 0) {
      lines.push("", "📌 ครบกำหนดวันนี้:");
      dueTodayTasks.slice(0, 6).forEach((t, i) => {
        lines.push(formatTaskLine(t, i));
      });
      if (dueTodayTasks.length > 6) {
        lines.push(`...และอีก ${dueTodayTasks.length - 6} ชิ้น`);
      }
    }

    if (overdueTasks.length > 0) {
      lines.push("", "⚠️ เลยกำหนด (ด่วน):");
      overdueTasks.slice(0, 6).forEach((t, i) => {
        lines.push(formatTaskLine(t, i));
      });
      if (overdueTasks.length > 6) {
        lines.push(`...และอีก ${overdueTasks.length - 6} ชิ้น (พิมพ์ /เลยกำหนด เพื่อดูเพิ่ม)`);
      }
    }

    return lines.join("\n").slice(0, 4500);
  }

  if (parsed.kind === "open") {
    const matched = sortTasksByDueDate(
      openTasks.filter((t) => taskMatchesQuery(t, parsed.arg))
    );
    const header = parsed.arg
      ? `📌 งานค้างที่ตรงกับ "${parsed.arg}" (${matched.length} ชิ้น)`
      : `📌 งานค้างทั้งหมดใน Notion (${matched.length} ชิ้น)`;
    if (matched.length === 0) {
      return `${header}\nไม่พบงานค้างครับ 🎉`;
    }
    const lines = [header, ""];
    matched.slice(0, 12).forEach((t, i) => lines.push(formatTaskLine(t, i)));
    if (matched.length > 12) {
      lines.push("", `...และอีก ${matched.length - 12} ชิ้น`);
    }
    return lines.join("\n").slice(0, 4500);
  }

  if (parsed.kind === "overdue") {
    const matched = overdueTasks.filter((t) => taskMatchesQuery(t, parsed.arg));
    const header = parsed.arg
      ? `⚠️ งานเลยกำหนดที่ตรงกับ "${parsed.arg}" (${matched.length} ชิ้น)`
      : `⚠️ งานเลยกำหนดใน Notion (${matched.length} ชิ้น)`;
    if (matched.length === 0) {
      return `${header}\nไม่มีงานเลยกำหนดครับ 🎉`;
    }
    const lines = [header, ""];
    matched.slice(0, 12).forEach((t, i) => lines.push(formatTaskLine(t, i)));
    if (matched.length > 12) {
      lines.push("", `...และอีก ${matched.length - 12} ชิ้น`);
    }
    return lines.join("\n").slice(0, 4500);
  }

  // projects
  const activeProjects = data.projects.filter((p) => {
    if (p.statusCategory === "done") return false;
    if (!parsed.arg) return true;
    const q = parsed.arg.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      (p.statusPrimary ?? "").toLowerCase().includes(q)
    );
  });

  const header = parsed.arg
    ? `🗂 โปรเจกต์ที่ตรงกับ "${parsed.arg}" (${activeProjects.length})`
    : `🗂 โปรเจกต์ที่กำลังทำใน Notion (${activeProjects.length})`;
  if (activeProjects.length === 0) {
    return `${header}\nไม่พบโปรเจกต์ที่ตรงเงื่อนไข`;
  }

  const openCountByProject = new Map<string, number>();
  for (const t of openTasks) {
    for (const pid of t.projectIds) {
      openCountByProject.set(pid, (openCountByProject.get(pid) ?? 0) + 1);
    }
  }

  const lines = [header, ""];
  activeProjects.slice(0, 12).forEach((p, i) => {
    const openCount = openCountByProject.get(p.id) ?? 0;
    const pct = Math.round(p.progress ?? 0);
    const due = p.endDate ? ` · เดดไลน์ ${p.endDate.slice(0, 10)}` : "";
    lines.push(
      `${i + 1}. ${p.title}\n   ความคืบหน้า ${pct}% · งานค้าง ${openCount} ชิ้น${due}`
    );
  });
  if (activeProjects.length > 12) {
    lines.push("", `...และอีก ${activeProjects.length - 12} โปรเจกต์`);
  }

  return lines.join("\n").slice(0, 4500);
}
