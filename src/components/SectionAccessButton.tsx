"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { hasDefaultSectionAccess } from "@/lib/rbac";
import {
  DEPARTMENT_LABELS,
  SECTION_META,
  type AppUser,
  type SectionKey,
} from "@/types/auth";
import type { TeamProfileRecord } from "@/types/phase4";

interface SectionAccessButtonProps {
  section: SectionKey;
  currentUser: AppUser;
  className?: string;
}

// Lightweight shared cache so multiple buttons on the page stay in sync
let cachedMembers: TeamProfileRecord[] | null = null;
const listeners = new Set<(members: TeamProfileRecord[]) => void>();

function broadcastMembers(next: TeamProfileRecord[]) {
  cachedMembers = next;
  listeners.forEach((fn) => fn(next));
}

async function fetchMembersShared(force = false): Promise<TeamProfileRecord[]> {
  if (cachedMembers && !force) return cachedMembers;
  const res = await fetch("/api/admin/members", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("โหลดรายชื่อพนักงานไม่สำเร็จ");
  }
  const data = (await res.json()) as { members?: TeamProfileRecord[] };
  const list = data.members ?? [];
  broadcastMembers(list);
  return list;
}

export function SectionAccessButton({
  section,
  currentUser,
  className = "",
}: SectionAccessButtonProps) {
  const isStrictExec = currentUser.role === "executive";
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<TeamProfileRecord[]>(
    () => cachedMembers ?? []
  );
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isStrictExec) return;
    const onUpdate = (next: TeamProfileRecord[]) => setMembers(next);
    listeners.add(onUpdate);
    if (!cachedMembers) {
      fetchMembersShared().catch(() => {});
    }
    return () => {
      listeners.delete(onUpdate);
    };
  }, [isStrictExec]);

  const loadLatest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchMembersShared(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดรายชื่อไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOpen = () => {
    setOpen(true);
    setSavedMsg(null);
    void loadLatest();
  };

  const extraGranted = useMemo(
    () =>
      members.filter(
        (m) =>
          !hasDefaultSectionAccess(m.role, m.department, section) &&
          (m.allowedSections ?? []).includes(section)
      ),
    [members, section]
  );

  const eligibleToAdd = useMemo(
    () =>
      members.filter(
        (m) =>
          !hasDefaultSectionAccess(m.role, m.department, section) &&
          !(m.allowedSections ?? []).includes(section)
      ),
    [members, section]
  );

  const defaultMembers = useMemo(
    () =>
      members.filter((m) =>
        hasDefaultSectionAccess(m.role, m.department, section)
      ),
    [members, section]
  );

  if (!isStrictExec) return null;

  const meta = SECTION_META[section];

  async function updateMemberSections(
    member: TeamProfileRecord,
    nextSections: SectionKey[],
    successText: string
  ) {
    setBusyId(member.id);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch(`/api/admin/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowedSections: nextSections }),
      });
      const data = (await res.json()) as {
        member?: TeamProfileRecord;
        error?: string;
      };
      if (!res.ok || !data.member) {
        throw new Error(data.error || "บันทึกสิทธิ์ไม่สำเร็จ");
      }
      const nextList = members.map((m) =>
        m.id === member.id ? data.member! : m
      );
      broadcastMembers(nextList);
      setSavedMsg(successText);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกสิทธิ์ไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  async function handleGrant() {
    if (!selectedMemberId) return;
    const target = members.find((m) => m.id === selectedMemberId);
    if (!target) return;
    const nextSections = Array.from(
      new Set<SectionKey>([...(target.allowedSections ?? []), section])
    );
    await updateMemberSections(
      target,
      nextSections,
      `เพิ่มสิทธิ์ให้ ${target.fullName || target.email} แล้ว`
    );
    setSelectedMemberId("");
  }

  async function handleRevoke(member: TeamProfileRecord) {
    const nextSections = (member.allowedSections ?? []).filter(
      (s) => s !== section
    );
    await updateMemberSections(
      member,
      nextSections,
      `ถอดสิทธิ์ของ ${member.fullName || member.email} แล้ว`
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title={`จัดการสิทธิ์เข้าถึงส่วน ${meta.label}`}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600 transition-colors cursor-pointer ${className}`}
      >
        <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        <span>สิทธิ์เข้าถึง</span>
        {extraGranted.length > 0 && (
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold">
            +{extraGranted.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    สิทธิ์เข้าถึง — {meta.label}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {meta.defaultNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Add person control */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  เพิ่มพนักงานให้เข้าถึงส่วนนี้
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedMemberId}
                    onChange={(e) => setSelectedMemberId(e.target.value)}
                    disabled={loading || eligibleToAdd.length === 0}
                    className="flex-1 min-w-0 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <option value="">
                      {loading
                        ? "กำลังโหลดรายชื่อ..."
                        : eligibleToAdd.length === 0
                        ? "ทุกคนมีสิทธิ์เข้าถึงส่วนนี้อยู่แล้ว"
                        : "-- เลือกพนักงาน --"}
                    </option>
                    {eligibleToAdd.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName || m.email} ({DEPARTMENT_LABELS[m.department].th})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleGrant}
                    disabled={!selectedMemberId || busyId !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer shrink-0"
                  >
                    {busyId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    เพิ่มสิทธิ์
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              {savedMsg && (
                <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              {/* Extra granted list */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  ผู้ที่ได้รับสิทธิ์เพิ่มเติม ({extraGranted.length})
                </div>
                {extraGranted.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 px-3 py-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    ยังไม่มีการเพิ่มสิทธิ์พิเศษให้พนักงานนอกแผนก
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {extraGranted.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {m.fullName || m.email}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {m.email} · {DEPARTMENT_LABELS[m.department].th}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRevoke(m)}
                          disabled={busyId === m.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 bg-white dark:bg-zinc-950 px-2 py-1 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                          ถอดสิทธิ์
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Default access list */}
              <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  ผู้ที่มีสิทธิ์อัตโนมัติตาม Role / แผนก ({defaultMembers.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {defaultMembers.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800/90 px-2.5 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-300"
                    >
                      {m.fullName || m.email}
                      <span className="text-zinc-400 dark:text-zinc-500">
                        ({m.role === "executive" ? "Exec" : DEPARTMENT_LABELS[m.department].th})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
