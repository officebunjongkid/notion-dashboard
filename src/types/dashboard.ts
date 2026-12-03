import type { StatusCategory } from "@/config/notion.config";

export interface ProjectItem {
  id: string;
  url: string | null;
  title: string;
  statusPrimary: string | null;
  statusStrategy: string | null;
  statusComm: string | null;
  statusCategory: StatusCategory;
  progress: number;
  pms: string[];
  workTypes: string[];
  clientType: string | null;
  startDate: string | null;
  endDate: string | null;
  taskTotal: number;
  taskDone: number;
}

export interface TaskItem {
  id: string;
  url: string | null;
  title: string;
  status: string;
  statusCategory: StatusCategory;
  done: boolean;
  department: string | null;
  projectIds: string[];
  projectTitles: string[];
  assignees: string[];
  dueDate: string | null;
}

export interface DashboardSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalTasks: number;
  openTasks: number;
  overdueTasks: number;
  dueThisWeekTasks: number;
}

export interface DashboardData {
  mode: "live" | "demo";
  fetchedAt: string;
  summary: DashboardSummary;
  projects: ProjectItem[];
  tasks: TaskItem[];
  warnings?: string[];
}
