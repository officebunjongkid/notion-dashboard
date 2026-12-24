import type { Department } from "@/types/auth";

export type WorkMode = "office" | "wfh";

export interface WorkSessionRecord {
  id: string;
  userId: string;
  memberName: string;
  department: Department;
  mode: WorkMode;
  clockIn: string;
  clockOut: string | null;
  note: string;
  createdAt: string;
}

export interface AttendanceSummary {
  clockedInToday: number;
  activeNow: number;
  officeToday: number;
  wfhToday: number;
  missingClockOut: number;
}

export interface AttendanceSnapshot {
  myOpenSession: WorkSessionRecord | null;
  mySessions: WorkSessionRecord[];
  teamSessions: WorkSessionRecord[];
  todaySummary: AttendanceSummary;
}
