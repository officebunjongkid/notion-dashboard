import fs from "node:fs";
import path from "node:path";
import { notionConfig, normalizeStatusCategory } from "@/config/notion.config";
import { getDemoDashboardData } from "@/lib/demo-data";
import type {
  DashboardData,
  ProjectItem,
  TaskItem,
  TeamMemberWorkload,
} from "@/types/dashboard";

const NOTION_API_BASE = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

type NotionRichText = { plain_text?: string };
type NotionProperty = {
  type?: string;
  title?: NotionRichText[];
  rich_text?: NotionRichText[];
  select?: { name?: string } | null;
  multi_select?: Array<{ name?: string }>;
  status?: { name?: string } | null;
  checkbox?: boolean;
  date?: { start?: string | null; end?: string | null } | null;
  people?: Array<{ name?: string; id?: string }>;
  relation?: Array<{ id?: string }>;
  number?: number | null;
  rollup?: {
    type?: string;
    number?: number | null;
  } | null;
  formula?: {
    type?: string;
    number?: number | null;
    string?: string | null;
    boolean?: boolean | null;
  } | null;
};

interface NotionPage {
  id: string;
  url?: string;
  properties?: Record<string, NotionProperty>;
}

interface NotionQueryResponse {
  results?: NotionPage[];
  has_more?: boolean;
  next_cursor?: string | null;
}

interface CacheEntry {
  expiresAt: number;
  data: DashboardData;
}

let memoryCache: CacheEntry | null = null;

function getProp(
  page: NotionPage,
  name: string
): NotionProperty | undefined {
  return page.properties?.[name];
}

function readTitle(page: NotionPage, name: string): string {
  const prop = getProp(page, name);
  const text = prop?.title?.map((t) => t.plain_text ?? "").join("").trim();
  return text || "Untitled";
}

function readSelectOrStatus(page: NotionPage, name: string): string | null {
  const prop = getProp(page, name);
  if (!prop) return null;
  if (prop.type === "status") return prop.status?.name ?? null;
  if (prop.type === "select") return prop.select?.name ?? null;
  if (prop.type === "formula" && prop.formula?.type === "string") {
    return prop.formula.string ?? null;
  }
  return null;
}

function readMultiSelect(page: NotionPage, name: string): string[] {
  const prop = getProp(page, name);
  if (!prop) return [];
  if (prop.type === "multi_select") {
    return (prop.multi_select ?? [])
      .map((o) => o.name)
      .filter((v): v is string => Boolean(v));
  }
  if (prop.type === "select" && prop.select?.name) {
    return [prop.select.name];
  }
  return [];
}

function readCheckbox(page: NotionPage, name: string): boolean {
  const prop = getProp(page, name);
  return prop?.type === "checkbox" ? Boolean(prop.checkbox) : false;
}

function readDateStart(page: NotionPage, name: string): string | null {
  const prop = getProp(page, name);
  if (prop?.type === "date") {
    return prop.date?.start ?? null;
  }
  return null;
}

function readPeople(page: NotionPage, name: string): string[] {
  const prop = getProp(page, name);
  if (prop?.type !== "people") return [];
  return (prop.people ?? [])
    .map((p) => p.name ?? p.id)
    .filter((v): v is string => Boolean(v));
}

function readRelationIds(page: NotionPage, name: string): string[] {
  const prop = getProp(page, name);
  if (prop?.type !== "relation") return [];
  return (prop.relation ?? [])
    .map((r) => r.id)
    .filter((v): v is string => Boolean(v));
}

function readProgressPercent(page: NotionPage, name: string): number | null {
  const prop = getProp(page, name);
  if (!prop) return null;

  let raw: number | null | undefined;
  if (prop.type === "rollup" && prop.rollup?.type === "number") {
    raw = prop.rollup.number;
  } else if (prop.type === "number") {
    raw = prop.number;
  } else if (prop.type === "formula" && prop.formula?.type === "number") {
    raw = prop.formula.number;
  }

  if (typeof raw !== "number" || Number.isNaN(raw)) return null;
  // Notion percent rollups are usually 0..1; normalize to 0..100
  const pct = raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
  return Math.max(0, Math.min(100, pct));
}

async function queryAllDatabasePages(
  databaseId: string,
  token: string
): Promise<NotionPage[]> {
  const pages: NotionPage[] = [];
  let cursor: string | undefined;

  for (let i = 0; i < notionConfig.maxPagesPerDatabase; i++) {
    const res = await fetch(
      `${NOTION_API_BASE}/databases/${databaseId}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Notion-Version": NOTION_VERSION,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `Notion API error (${res.status}) for database ${databaseId}: ${body.slice(0, 200)}`
      );
    }

    const data = (await res.json()) as NotionQueryResponse;
    if (Array.isArray(data.results)) {
      pages.push(...data.results);
    }
    if (!data.has_more || !data.next_cursor) {
      break;
    }
    cursor = data.next_cursor;
  }

  return pages;
}

export async function getDashboardData(options?: {
  forceRefresh?: boolean;
}): Promise<DashboardData> {
  const token = process.env.NOTION_TOKEN?.trim();
  const projectsDbId = process.env.NOTION_PROJECTS_DB_ID?.trim();
  const tasksDbId = process.env.NOTION_TASKS_DB_ID?.trim();

  if (!token || !projectsDbId) {
    const snapshotPath = path.join(
      process.cwd(),
      "data",
      "notion-snapshot.local.json"
    );
    if (fs.existsSync(snapshotPath)) {
      try {
        const raw = fs.readFileSync(snapshotPath, "utf8");
        const parsed = JSON.parse(raw) as DashboardData;
        return {
          ...parsed,
          team: parsed.team ?? [],
        };
      } catch {
        // Fallback to demo data if snapshot is malformed
      }
    }
    return getDemoDashboardData();
  }

  const now = Date.now();
  if (!options?.forceRefresh && memoryCache && memoryCache.expiresAt > now) {
    return memoryCache.data;
  }

  const warnings: string[] = [];
  const projectPages = await queryAllDatabasePages(projectsDbId, token);

  let taskPages: NotionPage[] = [];
  if (tasksDbId) {
    taskPages = await queryAllDatabasePages(tasksDbId, token);
  } else {
    warnings.push(
      "ยังไม่ได้ตั้งค่า NOTION_TASKS_DB_ID — แสดงเฉพาะข้อมูล Projects"
    );
  }

  const pCfg = notionConfig.projects;
  const projectMap = new Map<string, ProjectItem>();

  const projects: ProjectItem[] = projectPages.map((page) => {
    const statusPrimary = readSelectOrStatus(page, pCfg.statusPrimary);
    const statusStrategy = readSelectOrStatus(page, pCfg.statusStrategy);
    const statusComm = readSelectOrStatus(page, pCfg.statusComm);

    const pmSingle = readSelectOrStatus(page, pCfg.pm);
    const pmMulti = readMultiSelect(page, pCfg.pmMulti);
    const pms = Array.from(
      new Set([...(pmSingle ? [pmSingle] : []), ...pmMulti])
    );

    const primaryOrFallbackStatus =
      statusPrimary ?? statusStrategy ?? statusComm;
    const statusCategory = normalizeStatusCategory(primaryOrFallbackStatus);

    const item: ProjectItem = {
      id: page.id,
      url: page.url ?? null,
      title: readTitle(page, pCfg.title),
      statusPrimary,
      statusStrategy,
      statusComm,
      statusCategory,
      progress: readProgressPercent(page, pCfg.progress) ?? 0,
      pms,
      workTypes: readMultiSelect(page, pCfg.workTypes),
      clientType: readSelectOrStatus(page, pCfg.clientType),
      startDate: readDateStart(page, pCfg.startDate),
      endDate: readDateStart(page, pCfg.endDate),
      taskTotal: 0,
      taskDone: 0,
    };

    projectMap.set(page.id, item);
    return item;
  });

  const tCfg = notionConfig.tasks;
  const tasks: TaskItem[] = taskPages.map((page) => {
    const done = readCheckbox(page, tCfg.done);
    const status = readSelectOrStatus(page, tCfg.status) ?? "Not started";
    const statusCategory = normalizeStatusCategory(status, done);
    const projectIds = readRelationIds(page, tCfg.projectRelation);
    const projectTitles = projectIds
      .map((id) => projectMap.get(id)?.title)
      .filter((t): t is string => Boolean(t));

    for (const pid of projectIds) {
      const proj = projectMap.get(pid);
      if (proj) {
        proj.taskTotal += 1;
        if (statusCategory === "done") {
          proj.taskDone += 1;
        }
      }
    }

    return {
      id: page.id,
      url: page.url ?? null,
      title: readTitle(page, tCfg.title),
      status,
      statusCategory,
      done,
      department: readSelectOrStatus(page, tCfg.department),
      projectIds,
      projectTitles,
      assignees: readPeople(page, tCfg.assignee),
      dueDate: readDateStart(page, tCfg.dueDate),
    };
  });

  // Fallback progress calculation from linked tasks if rollup was 0/missing
  for (const proj of projects) {
    if (proj.progress === 0 && proj.taskTotal > 0) {
      proj.progress = Math.round((proj.taskDone / proj.taskTotal) * 100);
    }
    if (proj.statusCategory === "done" && proj.progress === 0) {
      proj.progress = 100;
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const nextWeekDate = new Date();
  nextWeekDate.setDate(nextWeekDate.getDate() + 7);
  const nextWeek = nextWeekDate.toISOString().slice(0, 10);

  const openTasks = tasks.filter((t) => t.statusCategory !== "done");
  const overdueTasks = openTasks.filter(
    (t) => t.dueDate && t.dueDate.slice(0, 10) < today
  ).length;
  const dueThisWeekTasks = openTasks.filter(
    (t) =>
      t.dueDate &&
      t.dueDate.slice(0, 10) >= today &&
      t.dueDate.slice(0, 10) <= nextWeek
  ).length;

  const teamMap = new Map<string, TeamMemberWorkload>();
  for (const task of tasks) {
    for (const person of task.assignees) {
      const entry = teamMap.get(person) ?? {
        id: person,
        url: null,
        name: person,
        departments: task.department ? [task.department] : [],
        openTasks: 0,
        doneTasks: 0,
        totalTasks: 0,
      };
      entry.totalTasks += 1;
      if (task.statusCategory === "done") entry.doneTasks += 1;
      else entry.openTasks += 1;
      teamMap.set(person, entry);
    }
  }

  const result: DashboardData = {
    mode: "live",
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
    team: Array.from(teamMap.values()).sort(
      (a, b) => b.openTasks - a.openTasks
    ),
    ...(warnings.length > 0 ? { warnings } : {}),
  };

  memoryCache = {
    expiresAt: now + notionConfig.cacheTtlSeconds * 1000,
    data: result,
  };

  return result;
}

export function invalidateDashboardCache(): void {
  memoryCache = null;
}

export interface UpdateTaskInput {
  taskId: string;
  status: string;
  workUrl?: string;
  note?: string;
}

export interface UpdateTaskResult {
  taskId: string;
  ok: boolean;
  updatedFields: string[];
  error?: string;
}

export async function updateNotionTasks(
  items: UpdateTaskInput[]
): Promise<{ updated: number; results: UpdateTaskResult[] }> {
  const token = process.env.NOTION_TOKEN?.trim();
  const tasksDbId = process.env.NOTION_TASKS_DB_ID?.trim();

  if (!token || !tasksDbId) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า NOTION_TOKEN หรือ NOTION_TASKS_DB_ID ใน Environment Variables"
    );
  }

  // Inspect Tasks database schema to match exact property types (status vs select, optional URL/Note)
  const schemaRes = await fetch(`${NOTION_API_BASE}/databases/${tasksDbId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
    },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (!schemaRes.ok) {
    const body = await schemaRes.text();
    throw new Error(
      `ไม่สามารถอ่านโครงสร้าง TasksBJK (${schemaRes.status}): ${body.slice(0, 180)}`
    );
  }

  const dbSchema = (await schemaRes.json()) as {
    properties?: Record<string, { type?: string }>;
  };
  const dbProps = dbSchema.properties ?? {};
  const tCfg = notionConfig.tasks;

  const statusType = dbProps[tCfg.status]?.type;
  const doneType = dbProps[tCfg.done]?.type;
  const urlType = dbProps[tCfg.submissionUrl]?.type;
  const noteType = dbProps[tCfg.note]?.type;

  const results: UpdateTaskResult[] = [];

  for (const item of items) {
    const properties: Record<string, unknown> = {};
    const updatedFields: string[] = [];

    if (statusType === "status") {
      properties[tCfg.status] = { status: { name: item.status } };
      updatedFields.push(tCfg.status);
    } else if (statusType === "select") {
      properties[tCfg.status] = { select: { name: item.status } };
      updatedFields.push(tCfg.status);
    }

    if (doneType === "checkbox") {
      properties[tCfg.done] = {
        checkbox: normalizeStatusCategory(item.status) === "done",
      };
      updatedFields.push(tCfg.done);
    }

    if (item.workUrl && item.workUrl.trim()) {
      const cleanUrl = item.workUrl.trim();
      if (urlType === "url") {
        properties[tCfg.submissionUrl] = { url: cleanUrl };
        updatedFields.push(tCfg.submissionUrl);
      } else if (urlType === "rich_text") {
        properties[tCfg.submissionUrl] = {
          rich_text: [{ text: { content: cleanUrl.slice(0, 1900) } }],
        };
        updatedFields.push(tCfg.submissionUrl);
      }
    }

    if (item.note && item.note.trim() && noteType === "rich_text") {
      properties[tCfg.note] = {
        rich_text: [{ text: { content: item.note.trim().slice(0, 1900) } }],
      };
      updatedFields.push(tCfg.note);
    }

    if (updatedFields.length === 0) {
      results.push({
        taskId: item.taskId,
        ok: false,
        updatedFields: [],
        error: "ไม่พบคอลัมน์ที่อัปเดตได้ใน TasksBJK",
      });
      continue;
    }

    const patchRes = await fetch(`${NOTION_API_BASE}/pages/${item.taskId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ properties }),
      cache: "no-store",
    });

    if (!patchRes.ok) {
      const errText = await patchRes.text();
      const errorMessage =
        patchRes.status === 403
          ? "Integration ยังไม่ได้เปิดสิทธิ์ Update content ใน Notion (notion.so/my-integrations → Bunjongkid Dashboard → เปิด Update content)"
          : `Notion PATCH ${patchRes.status}: ${errText.slice(0, 180)}`;
      results.push({
        taskId: item.taskId,
        ok: false,
        updatedFields: [],
        error: errorMessage,
      });
      continue;
    }

    results.push({
      taskId: item.taskId,
      ok: true,
      updatedFields,
    });
  }

  const updated = results.filter((r) => r.ok).length;
  if (updated > 0) {
    invalidateDashboardCache();
  }

  return { updated, results };
}
