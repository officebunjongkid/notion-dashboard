"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { diffDaysIso } from "@/lib/date";
import type { AppUser } from "@/types/auth";
import type { TaskItem, TeamMemberWorkload } from "@/types/dashboard";
import type { LeaveRequestRecord, LeaveType } from "@/types/phase4";

interface TeamCapacityTimelineProps {
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  todayIso: string;
  accentColor: string;
  currentUser?: AppUser;
  externalLeaves?: LeaveRequestRecord[];
}

const THAI_WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."] as const;

const LEAVE_SHORT: Record<LeaveType, string> = {
  wfh: "WFH",
  vacation: "ลาพักร้อน",
  sick: "ลาป่วย",
  personal: "ลากิจ",
};

function addDaysIso(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function getWeekdayInfo(iso: string): {
  weekdayLabel: string;
  shortDate: string;
  isWeekend: boolean;
} {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const day = Number.isNaN(d.getTime()) ? 1 : d.getUTCDay();
  const [, m, dd] = iso.split("-");
  return {
    weekdayLabel: THAI_WEEKDAYS[day] ?? "",
    shortDate: `${dd}/${m}`,
    isWeekend: day === 0 || day === 6,
  };
}

function normalizeNameToken(raw: string): string {
  return raw
    .split(" - ")[0]
    .split(" (")[0]
    .trim()
    .toLowerCase();
}

function namesMatch(a: string, b: string): boolean {
  const na = normalizeNameToken(a);
  const nb = normalizeNameToken(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

interface PersonEntry {
  key: string;
  displayName: string;
  department: string;
  aliases: string[];
}

export function TeamCapacityTimeline({
  tasks,
  team,
  todayIso,
  accentColor,
  currentUser,
  externalLeaves,
}: TeamCapacityTimelineProps) {
  const [daysCount, setDaysCount] = useState<7 | 14>(7);
  const [offsetDays, setOffsetDays] = useState(0);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [leaves, setLeaves] = useState<LeaveRequestRecord[]>(
    externalLeaves ?? []
  );
  const [loadingLeaves, setLoadingLeaves] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{
    personKey: string;
    dateIso: string;
  } | null>(null);

  const loadLeaves = useCallback(async () => {
    setLoadingLeaves(true);
    try {
      const res = await fetch("/api/leaves", { cache: "no-store" });
      const json = (await res.json()) as { leaves?: LeaveRequestRecord[] };
      if (res.ok && Array.isArray(json.leaves)) {
        setLeaves(json.leaves);
      }
    } finally {
      setLoadingLeaves(false);
    }
  }, []);

  useEffect(() => {
    if (externalLeaves) {
      setLeaves(externalLeaves);
      return;
    }
    void loadLeaves();
  }, [externalLeaves, loadLeaves]);

  const dateColumns = useMemo(() => {
    const start = addDaysIso(todayIso, offsetDays);
    return Array.from({ length: daysCount }, (_, i) => {
      const iso = addDaysIso(start, i);
      return { iso, ...getWeekdayInfo(iso) };
    });
  }, [daysCount, offsetDays, todayIso]);

  const people = useMemo(() => {
    const list: PersonEntry[] = [];

    const addOrMerge = (name: string, dept: string, alias?: string) => {
      const clean = name.trim();
      if (!clean) return;
      const existing = list.find((p) =>
        p.aliases.some((al) => namesMatch(al, clean))
      );
      if (existing) {
        if (!existing.aliases.includes(clean)) existing.aliases.push(clean);
        if (alias && !existing.aliases.includes(alias)) existing.aliases.push(alias);
        if (existing.department === "-" && dept && dept !== "-") {
          existing.department = dept;
        }
        return;
      }
      const aliases = [clean];
      if (alias && alias.trim()) aliases.push(alias.trim());
      list.push({
        key: normalizeNameToken(clean),
        displayName: clean,
        department: dept || "-",
        aliases,
      });
    };

    for (const m of team) {
      addOrMerge(m.name, m.departments.join(", ") || "-");
    }

    if (currentUser) {
      addOrMerge(
        currentUser.fullName,
        currentUser.department,
        currentUser.notionName ?? undefined
      );
    }

    for (const l of leaves) {
      addOrMerge(l.authorName, l.department);
    }

    for (const t of tasks) {
      if (t.statusCategory === "done") continue;
      for (const a of t.assignees) {
        addOrMerge(a, t.department || "-");
      }
    }

    return list;
  }, [currentUser, leaves, tasks, team]);

  const deptOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of people) {
      if (p.department && p.department !== "-") set.add(p.department);
    }
    return Array.from(set).sort();
  }, [people]);

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((p) => {
      if (deptFilter !== "all" && p.department !== deptFilter) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.aliases.some((al) => al.toLowerCase().includes(q))
      );
    });
  }, [deptFilter, people, search]);

  const getPersonTasksForDate = useCallback(
    (person: PersonEntry, dateIso: string) =>
      tasks.filter(
        (t) =>
          t.statusCategory !== "done" &&
          t.dueDate?.slice(0, 10) === dateIso &&
          t.assignees.some((a) => person.aliases.some((al) => namesMatch(al, a)))
      ),
    [tasks]
  );

  const getPersonOverdueTasks = useCallback(
    (person: PersonEntry) =>
      tasks.filter(
        (t) =>
          t.statusCategory !== "done" &&
          t.dueDate &&
          t.dueDate.slice(0, 10) < todayIso &&
          t.assignees.some((a) => person.aliases.some((al) => namesMatch(al, a)))
      ),
    [tasks, todayIso]
  );

  const getPersonLeavesForDate = useCallback(
    (person: PersonEntry, dateIso: string) =>
      leaves.filter(
        (l) =>
          l.status !== "rejected" &&
          l.startDate <= dateIso &&
          l.endDate >= dateIso &&
          person.aliases.some((al) => namesMatch(al, l.authorName))
      ),
    [leaves]
  );

  const selectedDetail = useMemo(() => {
    if (!selectedCell) return null;
    const person = people.find((p) => p.key === selectedCell.personKey);
    if (!person) return null;
    return {
      person,
      dateIso: selectedCell.dateIso,
      dayTasks: getPersonTasksForDate(person, selectedCell.dateIso),
      dayLeaves: getPersonLeavesForDate(person, selectedCell.dateIso),
    };
  }, [
    getPersonLeavesForDate,
    getPersonTasksForDate,
    people,
    selectedCell,
  ]);

  const todayStats = useMemo(() => {
    let available = 0;
    let busy = 0;
    let overloaded = 0;
    let onLeaveOrWfh = 0;

    for (const p of filteredPeople) {
      const dayTasks = getPersonTasksForDate(p, todayIso);
      const overdueCount = getPersonOverdueTasks(p).length;
      const dayLeaves = getPersonLeavesForDate(p, todayIso).filter(
        (l) => l.status === "approved"
      );
      const effectiveLoad = dayTasks.length + overdueCount;
      if (dayLeaves.length > 0) {
        onLeaveOrWfh += 1;
      } else if (effectiveLoad >= 3) {
        overloaded += 1;
      } else if (effectiveLoad > 0) {
        busy += 1;
      } else {
        available += 1;
      }
    }
    return { available, busy, overloaded, onLeaveOrWfh };
  }, [filteredPeople, getPersonLeavesForDate, getPersonTasksForDate, todayIso]);

  return (
    <div className="space-y-4">
      {/* Today Capacity Snapshot */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            ว่างวันนี้ (รับงานเพิ่มได้)
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-500 tabular-nums">
            {todayStats.available} คน
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            ไม่มีเดดไลน์ส่งงานวันนี้
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            มีงานกำลังทำวันนี้ (1–2 งาน)
          </p>
          <p className="mt-1 text-2xl font-semibold text-sky-500 tabular-nums">
            {todayStats.busy} คน
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">โหลดงานระดับพอดี</p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            งานแน่นวันนี้ (3+ งาน)
          </p>
          <p className="mt-1 text-2xl font-semibold text-rose-500 tabular-nums">
            {todayStats.overloaded} คน
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            ควรเกลี่ยงานหรือเลื่อนกำหนด
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            ลา / WFH วันนี้ (อนุมัติแล้ว)
          </p>
          <p className="mt-1 text-2xl font-semibold text-violet-500 tabular-nums">
            {todayStats.onLeaveOrWfh} คน
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            ดึงข้อมูลตรงจากปฏิทินลา
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            <CalendarRange className="h-4 w-4" style={{ color: accentColor }} />
            Team Capacity Timeline ({daysCount} วัน)
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            รวมเดดไลน์งาน Notion + วันลา/WFH เพื่อเช็กว่าใครว่าง แน่น หรือติดลา — คลิกช่องเพื่อดูรายละเอียดงาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อทีม..."
              className="w-40 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="all">ทุกแผนก</option>
            {deptOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs dark:bg-[#1A1C21]">
            <button
              type="button"
              onClick={() => setDaysCount(7)}
              className={`rounded-full px-3 py-1 font-medium transition ${
                daysCount === 7
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 dark:text-[#8E929B]"
              }`}
            >
              7 วัน
            </button>
            <button
              type="button"
              onClick={() => setDaysCount(14)}
              className={`rounded-full px-3 py-1 font-medium transition ${
                daysCount === 14
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 dark:text-[#8E929B]"
              }`}
            >
              14 วัน
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bento-subcard px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setOffsetDays((d) => d - 7)}
              className="rounded-full p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              title="ย้อน 7 วัน"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setOffsetDays(0)}
              className="px-2 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={() => setOffsetDays((d) => d + 7)}
              className="rounded-full p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              title="ถัดไป 7 วัน"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {!externalLeaves && (
            <button
              type="button"
              onClick={() => void loadLeaves()}
              disabled={loadingLeaves}
              className="rounded-full bento-subcard p-2 text-slate-600 dark:text-[#A1A6B0]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingLeaves ? "animate-spin" : ""}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-[#8E929B]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-600 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          ว่าง (0 งาน)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-600 dark:text-sky-300">
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          มีงาน (1–2 งาน)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-rose-600 dark:text-rose-300">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          แน่น (3+ งาน)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-indigo-600 dark:text-indigo-300">
          WFH
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-600 dark:text-amber-300">
          ลางาน / รออนุมัติ
        </span>
      </div>

      {/* Capacity Grid Matrix */}
      <div className="overflow-x-auto rounded-[24px] bento-card p-4">
        <table className="w-full min-w-[780px] border-separate border-spacing-1 text-left text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[180px] rounded-xl bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-600 backdrop-blur-sm dark:bg-[#191B20]/95 dark:text-[#A1A6B0]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  สมาชิก ({filteredPeople.length})
                </span>
              </th>
              {dateColumns.map((col) => {
                const isToday = col.iso === todayIso;
                return (
                  <th
                    key={col.iso}
                    className={`min-w-[72px] rounded-xl px-2 py-2 text-center text-[11px] font-medium tabular-nums ${
                      isToday
                        ? "text-white shadow-sm"
                        : col.isWeekend
                        ? "bg-slate-500/10 text-slate-400"
                        : "bg-slate-500/5 text-slate-600 dark:text-[#A1A6B0]"
                    }`}
                    style={isToday ? { backgroundColor: accentColor } : undefined}
                  >
                    <div>{col.weekdayLabel}</div>
                    <div className="text-[10px] opacity-85">{col.shortDate}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filteredPeople.length === 0 ? (
              <tr>
                <td
                  colSpan={dateColumns.length + 1}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  ไม่พบรายชื่อทีมงานตามตัวกรอง
                </td>
              </tr>
            ) : (
              filteredPeople.map((person) => {
                const overdueCount = getPersonOverdueTasks(person).length;
                return (
                  <tr key={person.key}>
                    <td className="sticky left-0 z-10 rounded-xl bg-white/90 px-3 py-2 backdrop-blur-sm dark:bg-[#191B20]/95">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-[#F5F6F8]">
                            {person.displayName}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">
                            {person.department}
                          </p>
                        </div>
                        {overdueCount > 0 && (
                          <span
                            className="shrink-0 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500"
                            title={`งานค้างเกินกำหนด ${overdueCount} งาน`}
                          >
                            +{overdueCount} เลย
                          </span>
                        )}
                      </div>
                    </td>

                    {dateColumns.map((col) => {
                      const dayTasks = getPersonTasksForDate(person, col.iso);
                      const dayLeaves = getPersonLeavesForDate(person, col.iso);
                      const approvedLeave = dayLeaves.find(
                        (l) => l.status === "approved"
                      );
                      const pendingLeave = dayLeaves.find(
                        (l) => l.status === "pending"
                      );
                      const isSelected =
                        selectedCell?.personKey === person.key &&
                        selectedCell?.dateIso === col.iso;

                      let cellClass =
                        "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300";
                      let label = col.isWeekend ? "-" : "ว่าง";

                      if (approvedLeave) {
                        if (approvedLeave.leaveType === "wfh") {
                          cellClass =
                            "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300";
                          label =
                            dayTasks.length > 0
                              ? `WFH · ${dayTasks.length}`
                              : "WFH";
                        } else {
                          cellClass =
                            dayTasks.length > 0
                              ? "bg-rose-500/25 text-rose-600 ring-1 ring-rose-500/60 dark:text-rose-200"
                              : "bg-amber-500/20 text-amber-700 dark:text-amber-300";
                          label =
                            dayTasks.length > 0
                              ? `${LEAVE_SHORT[approvedLeave.leaveType]} !${dayTasks.length}`
                              : LEAVE_SHORT[approvedLeave.leaveType];
                        }
                      } else if (dayTasks.length >= 3) {
                        cellClass =
                          "bg-rose-500/20 text-rose-600 font-semibold dark:text-rose-300";
                        label = `${dayTasks.length} งาน`;
                      } else if (dayTasks.length > 0) {
                        cellClass =
                          "bg-sky-500/15 text-sky-600 font-semibold dark:text-sky-300";
                        label = `${dayTasks.length} งาน`;
                      } else if (pendingLeave) {
                        cellClass =
                          "bg-amber-500/10 text-amber-600 dark:text-amber-300";
                        label = "รออนุมัติลา";
                      } else if (col.isWeekend) {
                        cellClass = "bg-slate-500/5 text-slate-400";
                      }

                      return (
                        <td key={col.iso} className="p-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                personKey: person.key,
                                dateIso: col.iso,
                              })
                            }
                            className={`flex h-10 w-full items-center justify-center rounded-xl px-1.5 text-[10px] transition hover:opacity-85 ${cellClass} ${
                              isSelected ? "ring-2 ring-slate-900 dark:ring-white" : ""
                            }`}
                          >
                            <span className="truncate">{label}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Selected Cell Drilldown */}
      {selectedDetail && (
        <div className="rounded-[22px] bento-card p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <UserCheck className="h-4 w-4" style={{ color: accentColor }} />
              {selectedDetail.person.displayName} · วันที่ {selectedDetail.dateIso} (
              {diffDaysIso(selectedDetail.dateIso, todayIso) === 0
                ? "วันนี้"
                : `ห่าง ${diffDaysIso(selectedDetail.dateIso, todayIso)} วัน`}
              )
            </h4>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              ปิด
            </button>
          </div>

          {selectedDetail.dayLeaves.length > 0 && (
            <div className="space-y-1">
              {selectedDetail.dayLeaves.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
                >
                  <strong>{LEAVE_SHORT[l.leaveType]}</strong> ({l.status}) —{" "}
                  {l.reason}
                </div>
              ))}
            </div>
          )}

          {selectedDetail.dayTasks.length === 0 ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-300">
              ไม่มีงานครบกำหนดส่งในวันนี้ (สามารถมอบหมายงานเพิ่มได้)
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {selectedDetail.dayTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-200/70 bg-white/50 p-3 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <p className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {task.projectTitles.join(", ") || "No project"} · {task.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
