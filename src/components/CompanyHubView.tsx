"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  ExternalLink,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AttendanceBoard } from "@/components/office/AttendanceBoard";
import { TeamCapacityTimeline } from "@/components/capacity/TeamCapacityTimeline";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DEPARTMENT_LABELS, type AppUser, type Department } from "@/types/auth";
import type { TaskItem, TeamMemberWorkload } from "@/types/dashboard";
import type {
  CompanyResourceRecord,
  LeaveRequestRecord,
  LeaveStatus,
  LeaveType,
  ResourceCategory,
} from "@/types/phase4";

interface CompanyHubViewProps {
  currentUser: AppUser;
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  todayIso: string;
  accentColor: string;
}

const LEAVE_TYPE_META: Record<LeaveType, { label: string; colorClass: string }> =
  {
    wfh: {
      label: "WFH",
      colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
    },
    vacation: {
      label: "ลาพักร้อน",
      colorClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
    },
    sick: {
      label: "ลาป่วย",
      colorClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    },
    personal: {
      label: "ลากิจ",
      colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    },
  };

const LEAVE_STATUS_META: Record<
  LeaveStatus,
  { label: string; colorClass: string }
> = {
  pending: {
    label: "รออนุมัติ",
    colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
  approved: {
    label: "อนุมัติแล้ว",
    colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
  rejected: {
    label: "ไม่อนุมัติ",
    colorClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  },
};

const RESOURCE_CATEGORIES: ResourceCategory[] = [
  "Brand Assets",
  "Templates",
  "SOP",
  "Tools & Accounts",
];

export function CompanyHubView({
  currentUser,
  tasks,
  team,
  todayIso,
  accentColor,
}: CompanyHubViewProps) {
  const isExec = currentUser.role === "executive";
  const [subTab, setSubTab] = useState<
    "leaves" | "attendance" | "capacity" | "resources"
  >("leaves");

  // Leaves state
  const [leaves, setLeaves] = useState<LeaveRequestRecord[]>([]);
  const [loadingLeaves, setLoadingLeaves] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "leave" | "resource";
    id: string;
  } | null>(null);
  const [leaveType, setLeaveType] = useState<LeaveType>("wfh");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [reason, setReason] = useState("");
  const [savingLeave, setSavingLeave] = useState(false);
  const [showLeaveForm, setShowLeaveForm] = useState(false);

  // Resources state
  const [resources, setResources] = useState<CompanyResourceRecord[]>([]);
  const [loadingRes, setLoadingRes] = useState(false);
  const [resCategoryFilter, setResCategoryFilter] = useState<
    "all" | ResourceCategory
  >("all");
  const [resSearch, setResSearch] = useState("");
  const [showResForm, setShowResForm] = useState(false);
  const [resTitle, setResTitle] = useState("");
  const [resCategory, setResCategory] = useState<ResourceCategory>("SOP");
  const [resDept, setResDept] = useState<"all" | Department>("all");
  const [resUrl, setResUrl] = useState("");
  const [resDesc, setResDesc] = useState("");
  const [resPinned, setResPinned] = useState(false);
  const [savingRes, setSavingRes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLeaves = useCallback(async () => {
    setLoadingLeaves(true);
    try {
      const res = await fetch("/api/leaves", { cache: "no-store" });
      const json = (await res.json()) as {
        leaves?: LeaveRequestRecord[];
        error?: string;
      };
      if (res.ok) setLeaves(json.leaves ?? []);
    } finally {
      setLoadingLeaves(false);
    }
  }, []);

  const loadResources = useCallback(async () => {
    setLoadingRes(true);
    try {
      const res = await fetch("/api/resources", { cache: "no-store" });
      const json = (await res.json()) as {
        resources?: CompanyResourceRecord[];
        error?: string;
      };
      if (res.ok) setResources(json.resources ?? []);
    } finally {
      setLoadingRes(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaves();
    void loadResources();
  }, [loadLeaves, loadResources]);

  const todayOutList = useMemo(
    () =>
      leaves.filter(
        (l) =>
          l.status === "approved" &&
          l.startDate <= todayIso &&
          l.endDate >= todayIso
      ),
    [leaves, todayIso]
  );

  const filteredResources = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return resources.filter((r) => {
      if (resCategoryFilter !== "all" && r.category !== resCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return [r.title, r.description, r.category, r.createdByName]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [resCategoryFilter, resSearch, resources]);

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim() || savingLeave) return;
    setSavingLeave(true);
    setError(null);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveType,
          startDate,
          endDate: endDate || startDate,
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as {
        leave?: LeaveRequestRecord;
        error?: string;
      };
      if (!res.ok || !json.leave) {
        throw new Error(json.error || "ส่งคำขอลา/WFH ไม่สำเร็จ");
      }
      setLeaves((prev) => [json.leave!, ...prev]);
      setReason("");
      setShowLeaveForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งคำขอไม่สำเร็จ");
    } finally {
      setSavingLeave(false);
    }
  }

  async function handleReviewLeave(id: string, status: LeaveStatus) {
    try {
      const res = await fetch(`/api/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { leave?: LeaveRequestRecord };
      if (res.ok && json.leave) {
        setLeaves((prev) =>
          prev.map((l) => (l.id === json.leave!.id ? json.leave! : l))
        );
      }
    } catch {
      // Ignore transient error
    }
  }

  function handleDeleteLeave(id: string) {
    setPendingDelete({ kind: "leave", id });
  }

  async function executePendingDelete() {
    if (!pendingDelete) return;
    const { kind, id } = pendingDelete;
    setPendingDelete(null);
    if (kind === "leave") {
      const res = await fetch(`/api/leaves/${id}`, { method: "DELETE" });
      if (res.ok) {
        setLeaves((prev) => prev.filter((l) => l.id !== id));
      }
    } else {
      const res = await fetch(`/api/resources/${id}`, { method: "DELETE" });
      if (res.ok) {
        setResources((prev) => prev.filter((r) => r.id !== id));
      }
    }
  }

  async function handleCreateResource(e: React.FormEvent) {
    e.preventDefault();
    if (!resTitle.trim() || savingRes) return;
    setSavingRes(true);
    setError(null);
    try {
      const res = await fetch("/api/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: resCategory,
          department: resDept,
          title: resTitle.trim(),
          url: resUrl.trim(),
          description: resDesc.trim(),
          pinned: resPinned,
        }),
      });
      const json = (await res.json()) as {
        resource?: CompanyResourceRecord;
        error?: string;
      };
      if (!res.ok || !json.resource) {
        throw new Error(json.error || "เพิ่มรายการคลังกลางไม่สำเร็จ");
      }
      setResources((prev) => [json.resource!, ...prev]);
      setResTitle("");
      setResUrl("");
      setResDesc("");
      setResPinned(false);
      setShowResForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เพิ่มรายการไม่สำเร็จ");
    } finally {
      setSavingRes(false);
    }
  }

  function handleDeleteResource(id: string) {
    setPendingDelete({ kind: "resource", id });
  }

  return (
    <section className="space-y-4">
      {/* Header + Switcher */}
      <div className="rounded-[24px] bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <BookOpen className="h-4 w-4" style={{ color: accentColor }} />
              ทีม & คลังกลางบริษัท (Team Hub)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              ปฏิทินแจ้ง WFH / ลางานของทีม และศูนย์รวม SOP เทมเพลต ลิงก์สำคัญของบริษัท
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: "leaves",
                  label: `ปฏิทินลา / WFH (${leaves.length})`,
                  icon: CalendarDays,
                },
                {
                  id: "attendance",
                  label: "ลงเวลาเข้างาน / WFH",
                  icon: Clock,
                },
                {
                  id: "capacity",
                  label: "ตารางกำลังคน (7–14 วัน)",
                  icon: CalendarRange,
                },
                {
                  id: "resources",
                  label: `คลัง SOP & ลิงก์ (${resources.length})`,
                  icon: BookOpen,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    active
                      ? "text-white shadow-sm"
                      : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                  }`}
                  style={active ? { backgroundColor: accentColor } : undefined}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          {error}
        </p>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 1: LEAVE & WFH CALENDAR                                      */}
      {/* ==================================================================== */}
      {subTab === "leaves" && (
        <div className="space-y-4">
          {/* Today's Availability Banner */}
          <div className="rounded-[24px] bento-card p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                สถานะทีมวันนี้ ({todayIso})
              </h3>
              <div className="flex items-center gap-2">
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
                <button
                  type="button"
                  onClick={() => setShowLeaveForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  แจ้งลา / WFH
                </button>
              </div>
            </div>

            {todayOutList.length === 0 ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                วันนี้ทีมเข้าทำงานครบทุกคน (ไม่มีรายการลา/WFH ที่อนุมัติ)
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {todayOutList.map((item) => {
                  const typeMeta = LEAVE_TYPE_META[item.leaveType];
                  return (
                    <span
                      key={item.id}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${typeMeta.colorClass}`}
                    >
                      <span>{item.authorName}</span>
                      <span>· {typeMeta.label}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Create Leave Form */}
          {showLeaveForm && (
            <form
              onSubmit={handleCreateLeave}
              className="rounded-[24px] bento-card p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  ส่งคำขอลา / แจ้ง WFH
                </h4>
                <button
                  type="button"
                  onClick={() => setShowLeaveForm(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">ประเภท</label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    <option value="wfh">WFH (ทำงานจากบ้าน)</option>
                    <option value="vacation">ลาพักร้อน</option>
                    <option value="sick">ลาป่วย</option>
                    <option value="personal">ลากิจ</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">วันที่เริ่ม</label>
                  <input
                    required
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate || endDate < e.target.value) {
                        setEndDate(e.target.value);
                      }
                    }}
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[color-scheme:dark]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">ถึงวันที่</label>
                  <input
                    required
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">
                  เหตุผล / หมายเหตุงานที่ฝากไว้ *
                </label>
                <input
                  required
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="เช่น ส่งไฟล์ลูกค้าครบแล้ว / ฝากพี่เต้ช่วยเช็กงานต่อ"
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingLeave || !reason.trim()}
                  className="rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  {savingLeave ? "กำลังส่ง..." : "ส่งคำขอ"}
                </button>
              </div>
            </form>
          )}

          {/* Leaves Feed */}
          <div className="rounded-[24px] bento-card p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              รายการลา / WFH ทั้งหมด ({leaves.length})
            </h3>

            {leaves.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                ยังไม่มีรายการลาหรือ WFH
              </p>
            ) : (
              <div className="space-y-2">
                {leaves.map((item) => {
                  const typeMeta = LEAVE_TYPE_META[item.leaveType];
                  const statusMeta = LEAVE_STATUS_META[item.status];
                  const canDelete = isExec || item.userId === currentUser.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/50 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                            {item.authorName}
                          </span>
                          <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] text-slate-500 dark:text-[#A1A6B0]">
                            {DEPARTMENT_LABELS[item.department]?.th ??
                              item.department}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeMeta.colorClass}`}
                          >
                            {typeMeta.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.colorClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#C5C9D2]">
                          {item.reason}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          วันที่:{" "}
                          {item.startDate === item.endDate
                            ? item.startDate
                            : `${item.startDate} ถึง ${item.endDate}`}
                          {item.reviewedBy
                            ? ` · พิจารณาโดย ${item.reviewedBy}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isExec && item.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewLeave(item.id, "approved")
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-300"
                            >
                              <Check className="h-3 w-3" />
                              อนุมัติ
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewLeave(item.id, "rejected")
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-500/25 dark:text-rose-300"
                            >
                              <X className="h-3 w-3" />
                              ไม่อนุมัติ
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteLeave(item.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                            title="ลบรายการ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: TEAM ATTENDANCE / WFH */}
      {subTab === "attendance" && (
        <AttendanceBoard
          scope="team"
          accentColor={accentColor}
          allowClockControls
        />
      )}

      {/* SUB-TAB 3: TEAM CAPACITY TIMELINE */}
      {subTab === "capacity" && (
        <TeamCapacityTimeline
          tasks={tasks}
          team={team}
          todayIso={todayIso}
          accentColor={accentColor}
          currentUser={currentUser}
          externalLeaves={leaves}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 3: COMPANY SOP & QUICK LINKS HUB                             */}
      {/* ==================================================================== */}
      {subTab === "resources" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", ...RESOURCE_CATEGORIES] as const).map((cat) => {
                const active = resCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setResCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "text-white"
                        : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {cat === "all" ? "ทั้งหมด" : cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="ค้นหา SOP / ลิงก์..."
                  className="w-52 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowResForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มลิงก์ / SOP
              </button>
            </div>
          </div>

          {showResForm && (
            <form
              onSubmit={handleCreateResource}
              className="rounded-[24px] bento-card p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  เพิ่มรายการเข้าคลังกลางบริษัท
                </h4>
                <button
                  type="button"
                  onClick={() => setShowResForm(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1 md:col-span-2">
                  <label className="text-[11px] text-slate-500">ชื่อรายการ *</label>
                  <input
                    required
                    type="text"
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="เช่น คู่มือส่งไฟล์โรงพิมพ์ / เทมเพลตใบเสนอราคา"
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">หมวดหมู่</label>
                  <select
                    value={resCategory}
                    onChange={(e) =>
                      setResCategory(e.target.value as ResourceCategory)
                    }
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    {RESOURCE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">ลิงก์ (URL)</label>
                  <input
                    type="url"
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">แผนกที่เกี่ยวข้อง</label>
                  <select
                    value={resDept}
                    onChange={(e) =>
                      setResDept(e.target.value as "all" | Department)
                    }
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    <option value="all">ทุกแผนก</option>
                    <option value="accounting">บัญชี</option>
                    <option value="graphic">กราฟิก</option>
                    <option value="creative">ครีเอทีฟ</option>
                    <option value="ae">AE</option>
                    <option value="executive">ผู้บริหาร</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">คำอธิบายสั้นๆ</label>
                <textarea
                  rows={2}
                  value={resDesc}
                  onChange={(e) => setResDesc(e.target.value)}
                  placeholder="ใช้สำหรับทำอะไร หรือวิธีใช้งาน..."
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#A1A6B0]">
                  <input
                    type="checkbox"
                    checked={resPinned}
                    onChange={(e) => setResPinned(e.target.checked)}
                    className="rounded accent-blue-500"
                  />
                  ปักหมุดไว้ด้านบน
                </label>

                <button
                  type="submit"
                  disabled={savingRes || !resTitle.trim()}
                  className="rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  {savingRes ? "กำลังบันทึก..." : "เพิ่มเข้าคลังกลาง"}
                </button>
              </div>
            </form>
          )}

          {loadingRes && resources.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              กำลังโหลดคลังกลาง...
            </p>
          ) : filteredResources.length === 0 ? (
            <div className="rounded-[22px] bento-card p-8 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-[#8E929B]">
                ไม่พบเอกสารหรือลิงก์ที่ตรงกับเงื่อนไขการค้นหา
              </p>
              {(resSearch || resCategoryFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setResSearch("");
                    setResCategoryFilter("all");
                  }}
                  className="rounded-full bento-subcard px-3.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredResources.map((res) => {
                const canDelete = isExec || res.createdBy === currentUser.id;
                return (
                  <div
                    key={res.id}
                    className="rounded-[22px] bento-card p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {res.pinned && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-300">
                              <Pin className="h-2.5 w-2.5" />
                              ปักหมุด
                            </span>
                          )}
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: `${accentColor}20`,
                              color: accentColor,
                            }}
                          >
                            {res.category}
                          </span>
                          <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] text-slate-500 dark:text-[#A1A6B0]">
                            {res.department === "all"
                              ? "ทุกแผนก"
                              : DEPARTMENT_LABELS[res.department]?.th ??
                                res.department}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                          {res.title}
                        </h4>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteResource(res.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          title="ลบ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {res.description && (
                      <p className="text-xs text-slate-600 dark:text-[#C5C9D2]">
                        {res.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 text-[11px] dark:border-white/5">
                      <span className="text-slate-400">
                        โดย {res.createdByName || "ทีมงาน"}
                      </span>
                      {res.url && /^https?:\/\//i.test(res.url.trim()) && (
                        <a
                          href={res.url.trim()}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium hover:underline"
                          style={{ color: accentColor }}
                        >
                          เปิดลิงก์
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === "leave"
            ? "ลบรายการลา/WFH นี้?"
            : "ลบรายการนี้จากคลังกลาง?"
        }
        description="ยืนยันการลบข้อมูลรายการนี้"
        confirmLabel="ลบรายการ"
        danger
        onConfirm={() => void executePendingDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
