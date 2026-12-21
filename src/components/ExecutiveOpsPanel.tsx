"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  History,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { AuditLogRecord } from "@/lib/audit-log";
import { SECTION_META, type Department, type UserRole } from "@/types/auth";
import type { TaskItem, TeamMemberWorkload } from "@/types/dashboard";
import type { DailyReportRecord } from "@/types/phase2";
import type { TeamProfileRecord } from "@/types/phase4";

interface ExecutiveOpsPanelProps {
  mode: "members" | "digest" | "audit";
  currentUserId: string;
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  dailyReports: DailyReportRecord[];
  todayIso: string;
  accentColor: string;
}

export function ExecutiveOpsPanel({
  mode,
  currentUserId,
  tasks,
  team,
  dailyReports,
  todayIso,
  accentColor,
}: ExecutiveOpsPanelProps) {
  // Members Admin state
  const [members, setMembers] = useState<TeamProfileRecord[]>([]);
  const [adminReady, setAdminReady] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberNotice, setMemberNotice] = useState<string | null>(null);

  // Add Member Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("staff");
  const [newDept, setNewDept] = useState<Department>("graphic");
  const [newNotionName, setNewNotionName] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);

  // LINE Digest state
  const [lineConfigured, setLineConfigured] = useState<boolean | null>(null);
  const [digestDraft, setDigestDraft] = useState("");
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestResult, setDigestResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Audit Log state
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Confirm / Password Reset modals
  const [resetTarget, setResetTarget] = useState<TeamProfileRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeamProfileRecord | null>(null);

  const loadAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const res = await fetch("/api/executive/audit", { cache: "no-store" });
      const json = (await res.json()) as { logs?: AuditLogRecord[] };
      if (res.ok) setAuditLogs(json.logs ?? []);
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "audit") {
      void loadAuditLogs();
    }
  }, [loadAuditLogs, mode]);

  const notionAssigneeNames = useMemo(() => {
    const set = new Set<string>();
    for (const m of team) {
      if (m.name?.trim()) set.add(m.name.trim());
    }
    for (const t of tasks) {
      for (const a of t.assignees) {
        if (a?.trim()) set.add(a.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks, team]);

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    setMemberError(null);
    try {
      const res = await fetch("/api/admin/members", { cache: "no-store" });
      const json = (await res.json()) as {
        members?: TeamProfileRecord[];
        adminReady?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลดรายชื่อทีมไม่สำเร็จ");
      setMembers(json.members ?? []);
      if (typeof json.adminReady === "boolean") setAdminReady(json.adminReady);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : "โหลดรายชื่อทีมไม่สำเร็จ"
      );
    } finally {
      setLoadingMembers(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "members") {
      void loadMembers();
    }
  }, [loadMembers, mode]);

  const generatedDigest = useMemo(() => {
    const overdue = tasks.filter(
      (t) =>
        t.statusCategory !== "done" &&
        t.dueDate &&
        t.dueDate.slice(0, 10) < todayIso
    );
    const dueToday = tasks.filter(
      (t) =>
        t.statusCategory !== "done" &&
        t.dueDate &&
        t.dueDate.slice(0, 10) === todayIso
    );
    const openCount = tasks.filter((t) => t.statusCategory !== "done").length;
    const todayReports = dailyReports.filter((r) => r.reportDate === todayIso);
    const checkedInNames = Array.from(
      new Set(todayReports.map((r) => r.authorName).filter(Boolean))
    );

    const lines: string[] = [
      `[BUNJONGKID OS · สรุปงานประจำวัน ${todayIso}]`,
      `งานค้างทั้งหมด: ${openCount} | เกินกำหนด: ${overdue.length} | ครบกำหนดวันนี้: ${dueToday.length}`,
      "",
    ];

    if (overdue.length > 0) {
      lines.push(`งานเกินกำหนด (${overdue.length} รายการ — ตัวอย่างสูงสุด 5):`);
      overdue.slice(0, 5).forEach((t, i) => {
        const who = t.assignees.join(", ") || "ยังไม่ระบุ";
        lines.push(`${i + 1}) ${t.title} (${who}) · เดดไลน์ ${t.dueDate?.slice(0, 10)}`);
      });
      lines.push("");
    }

    if (dueToday.length > 0) {
      lines.push(`งานครบกำหนดวันนี้ (${dueToday.length} รายการ):`);
      dueToday.slice(0, 5).forEach((t, i) => {
        const who = t.assignees.join(", ") || "ยังไม่ระบุ";
        lines.push(`${i + 1}) ${t.title} (${who})`);
      });
      lines.push("");
    }

    lines.push(
      `เช็คอินส่งงานวันนี้แล้ว (${checkedInNames.length} คน): ${
        checkedInNames.length > 0 ? checkedInNames.join(", ") : "ยังไม่มีผู้ส่ง"
      }`
    );

    return lines.join("\n");
  }, [dailyReports, tasks, todayIso]);

  useEffect(() => {
    if (mode !== "digest") return;
    setDigestDraft((prev) => (prev.trim() ? prev : generatedDigest));
  }, [generatedDigest, mode]);

  useEffect(() => {
    if (mode !== "digest") return;
    let cancelled = false;
    fetch("/api/line/digest", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { line?: { configured?: boolean } } | null) => {
        if (!cancelled) setLineConfigured(Boolean(j?.line?.configured));
      })
      .catch(() => {
        if (!cancelled) setLineConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  async function handleSaveMember(member: TeamProfileRecord) {
    setSavingId(member.id);
    setMemberError(null);
    try {
      const res = await fetch(`/api/admin/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: member.fullName,
          notionName: member.notionName,
          role: member.role,
          department: member.department,
        }),
      });
      const json = (await res.json()) as {
        member?: TeamProfileRecord;
        error?: string;
      };
      if (!res.ok || !json.member) {
        throw new Error(json.error || "บันทึกข้อมูลสมาชิกไม่สำเร็จ");
      }
      setMembers((prev) =>
        prev.map((m) => (m.id === json.member!.id ? json.member! : m))
      );
      setSavedId(member.id);
      window.setTimeout(() => {
        setSavedId((cur) => (cur === member.id ? null : cur));
      }, 1800);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : "บันทึกข้อมูลสมาชิกไม่สำเร็จ"
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail.trim() || newPassword.length < 6 || creatingMember) return;
    setCreatingMember(true);
    setMemberError(null);
    setMemberNotice(null);
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          fullName: newFullName.trim() || newEmail.split("@")[0],
          notionName: newNotionName.trim() || null,
          role: newRole,
          department: newDept,
        }),
      });
      const json = (await res.json()) as {
        member?: TeamProfileRecord;
        error?: string;
      };
      if (!res.ok || !json.member) {
        throw new Error(json.error || "เพิ่มพนักงานไม่สำเร็จ");
      }
      setMembers((prev) => [...prev, json.member!]);
      setMemberNotice(`เพิ่มบัญชี "${json.member.fullName}" (${json.member.email}) เรียบร้อยแล้ว`);
      setNewFullName("");
      setNewEmail("");
      setNewPassword("");
      setNewNotionName("");
      setNewRole("staff");
      setNewDept("graphic");
      setShowAddForm(false);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : "เพิ่มพนักงานไม่สำเร็จ"
      );
    } finally {
      setCreatingMember(false);
    }
  }

  function handleResetPassword(member: TeamProfileRecord) {
    setResetTarget(member);
  }

  async function executeResetPassword(member: TeamProfileRecord, pw: string) {
    if (pw.length < 6) {
      setMemberError("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    setSavingId(member.id);
    setMemberError(null);
    setMemberNotice(null);
    try {
      const res = await fetch(`/api/admin/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: pw }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
      setMemberNotice(`เปลี่ยนรหัสผ่านให้ ${member.email} เรียบร้อยแล้ว`);
      setResetTarget(null);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ"
      );
    } finally {
      setSavingId(null);
    }
  }

  function handleDeleteMember(member: TeamProfileRecord) {
    if (member.id === currentUserId) return;
    setDeleteTarget(member);
  }

  async function executeDeleteMember(member: TeamProfileRecord) {
    setDeletingId(member.id);
    setMemberError(null);
    setMemberNotice(null);
    try {
      const res = await fetch(`/api/admin/members/${member.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "ลบบัญชีพนักงานไม่สำเร็จ");
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setMemberNotice(`ลบบัญชี ${member.email} ออกจากระบบแล้ว`);
      setDeleteTarget(null);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : "ลบบัญชีพนักงานไม่สำเร็จ"
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSendDigest() {
    if (!digestDraft.trim() || sendingDigest) return;
    setSendingDigest(true);
    setDigestResult(null);
    try {
      const res = await fetch("/api/line/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: digestDraft.trim() }),
      });
      const json = (await res.json()) as {
        line?: { configured?: boolean; sent?: boolean; error?: string };
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "ส่งสรุปเข้า LINE ไม่สำเร็จ");
      if (json.line?.sent) {
        setDigestResult("ส่งสรุปเข้ากลุ่ม LINE OA เรียบร้อยแล้ว");
      } else if (!json.line?.configured) {
        setDigestResult(
          "ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN / LINE_GROUP_ID ใน .env.local — สามารถกดคัดลอกไปวางใน LINE ได้เลย"
        );
      } else {
        setDigestResult(json.line?.error || "ไม่สามารถส่งเข้า LINE ได้");
      }
    } catch (err) {
      setDigestResult(
        err instanceof Error ? err.message : "ส่งสรุปเข้า LINE ไม่สำเร็จ"
      );
    } finally {
      setSendingDigest(false);
    }
  }

  async function handleCopyDigest() {
    try {
      await navigator.clipboard.writeText(digestDraft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  if (mode === "members") {
    return (
      <div className="rounded-[24px] bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <UserCog className="h-4 w-4" style={{ color: accentColor }} />
              จัดการสมาชิก แผนก สิทธิ์ & จับคู่ชื่อ Notion
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              จับคู่ชื่อพนักงานให้ตรงกับ Notion Assignee เพื่อให้หน้า &ldquo;งานของฉัน&rdquo; และสถิติรายคนดึงงานตรง 100%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadMembers()}
              disabled={loadingMembers}
              className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1.5 text-xs text-slate-700 dark:text-[#F5F6F8]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingMembers ? "animate-spin" : ""}`}
              />
              รีเฟรช
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มพนักงานใหม่
            </button>
          </div>
        </div>

        {!adminReady && (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">
            หมายเหตุ: ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน .env.local / Vercel — จะแก้ไขโปรไฟล์ได้แต่ยังเพิ่ม/ลบ/รีเซ็ตรหัสจากหน้านี้ไม่ได้
          </p>
        )}

        {memberError && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {memberError}
          </p>
        )}

        {memberNotice && (
          <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
            <span>{memberNotice}</span>
            <button type="button" onClick={() => setMemberNotice(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showAddForm && (
          <form
            onSubmit={handleCreateMember}
            className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 space-y-3 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                เพิ่มบัญชีพนักงานใหม่ (สร้างใน Supabase Auth + Profile อัตโนมัติ)
              </h4>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">ชื่อที่แสดง *</label>
                <input
                  required
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="เช่น พี่เต้ (Creative)"
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">อีเมลล็อกอิน *</label>
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="name@bunjongkid.com"
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">
                  รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัว) *
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="ตั้งรหัสผ่านให้พนักงาน"
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">สิทธิ์ (Role)</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="staff">ทีมงาน (Staff)</option>
                  <option value="executive">ผู้บริหาร (Executive)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">แผนก</label>
                <select
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as Department)}
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  <option value="graphic">กราฟิก</option>
                  <option value="creative">ครีเอทีฟ</option>
                  <option value="ae">AE</option>
                  <option value="accounting">บัญชี</option>
                  <option value="executive">ผู้บริหาร</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">
                  ชื่อใน Notion (Assignee)
                </label>
                <input
                  type="text"
                  list="notion-assignee-options"
                  value={newNotionName}
                  onChange={(e) => setNewNotionName(e.target.value)}
                  placeholder="เลือกหรือพิมพ์ชื่อใน Notion..."
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-full bento-subcard px-4 py-1.5 text-xs text-slate-600 dark:text-[#A1A6B0]"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={creatingMember}
                className="rounded-full px-5 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                style={{ backgroundColor: accentColor }}
              >
                {creatingMember ? "กำลังสร้างบัญชี..." : "สร้างบัญชีพนักงาน"}
              </button>
            </div>
          </form>
        )}

        <datalist id="notion-assignee-options">
          {notionAssigneeNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                <th className="py-2 pr-3">ชื่อที่แสดง / อีเมล</th>
                <th className="py-2 pr-3">สิทธิ์ (Role)</th>
                <th className="py-2 pr-3">แผนก</th>
                <th className="py-2 pr-3">ชื่อใน Notion (Assignee Mapping)</th>
                <th className="py-2 text-right">บันทึก</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      {m.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.avatarUrl}
                          alt={m.fullName}
                          className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-white/15"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-[#D1D5DB]">
                          {(m.fullName || m.email).slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <input
                          type="text"
                          value={m.fullName}
                          onChange={(e) =>
                            setMembers((prev) =>
                              prev.map((x) =>
                                x.id === m.id ? { ...x, fullName: e.target.value } : x
                              )
                            )
                          }
                          className="w-44 rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                        />
                        <p className="mt-0.5 text-[10px] text-slate-400">{m.email}</p>
                      </div>
                    </div>
                    {m.role !== "executive" && (m.allowedSections?.length ?? 0) > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.allowedSections.map((sec) => (
                          <span
                            key={sec}
                            className="inline-flex items-center rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-300"
                          >
                            +{SECTION_META[sec]?.shortLabel ?? sec}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={m.role}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((x) =>
                            x.id === m.id
                              ? { ...x, role: e.target.value as UserRole }
                              : x
                          )
                        )
                      }
                      className="rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                    >
                      <option value="staff">ทีมงาน (Staff)</option>
                      <option value="executive">ผู้บริหาร (Executive)</option>
                    </select>
                  </td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={m.department}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((x) =>
                            x.id === m.id
                              ? {
                                  ...x,
                                  department: e.target.value as Department,
                                }
                              : x
                          )
                        )
                      }
                      className="rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                    >
                      <option value="executive">ผู้บริหาร</option>
                      <option value="accounting">บัญชี</option>
                      <option value="graphic">กราฟิก</option>
                      <option value="creative">ครีเอทีฟ</option>
                      <option value="ae">AE</option>
                    </select>
                  </td>
                  <td className="py-2.5 pr-3">
                    <input
                      type="text"
                      list="notion-assignee-options"
                      value={m.notionName ?? ""}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((x) =>
                            x.id === m.id
                              ? { ...x, notionName: e.target.value || null }
                              : x
                          )
                        )
                      }
                      placeholder="เลือกชื่อจาก Notion..."
                      className="w-52 rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={savingId === m.id}
                        onClick={() => void handleSaveMember(m)}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                        style={{ backgroundColor: accentColor }}
                      >
                        {savedId === m.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            บันทึกแล้ว
                          </>
                        ) : (
                          <>
                            <Save className="h-3.5 w-3.5" />
                            {savingId === m.id ? "กำลังบันทึก..." : "บันทึก"}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={savingId === m.id}
                        onClick={() => void handleResetPassword(m)}
                        title="รีเซ็ตรหัสผ่าน"
                        className="rounded-full bento-subcard p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-40 dark:text-[#A1A6B0] dark:hover:text-white"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={m.id === currentUserId || deletingId === m.id}
                        onClick={() => void handleDeleteMember(m)}
                        title={
                          m.id === currentUserId
                            ? "ไม่สามารถลบบัญชีตัวเองได้"
                            : "ลบบัญชีพนักงาน"
                        }
                        className="rounded-full p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === "audit") {
    return (
      <div className="rounded-[24px] bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <History className="h-4 w-4" style={{ color: accentColor }} />
              ประวัติกิจกรรมระบบ (Audit Log)
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              บันทึกการเปลี่ยนแปลงสำคัญด้านการเงิน FlowAccount, Project Margin และการอนุมัติใบลา
            </p>
          </div>
          <button
            type="button"
            disabled={loadingAudit}
            onClick={() => void loadAuditLogs()}
            className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3 py-1.5 text-xs text-slate-600 dark:text-[#A1A6B0]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingAudit ? "animate-spin" : ""}`} />
            รีเฟรช
          </button>
        </div>

        {auditLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200/80 p-8 text-center text-xs text-slate-400 dark:border-white/10">
            {loadingAudit
              ? "กำลังโหลดประวัติกิจกรรม..."
              : "ยังไม่มีบันทึกกิจกรรม — ระบบจะบันทึกอัตโนมัติเมื่อมีการซิงก์การเงิน แก้ Margin หรืออนุมัติใบลา"}
          </div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-white/5">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-slate-600 dark:text-slate-300">
                      {log.category}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {log.summary}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    โดย {log.actorName} · {log.action}
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {new Date(log.createdAt).toLocaleString("th-TH")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[24px] bento-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            <MessageSquare className="h-4 w-4" style={{ color: accentColor }} />
            LINE สรุปงานประจำวัน (Daily Digest)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
            สรุปงานเกินกำหนด งานครบกำหนดวันนี้ และรายชื่อผู้เช็คอินส่งงาน พร้อมยิงเข้ากลุ่ม LINE OA ในคลิกเดียว
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-[11px] font-medium ${
            lineConfigured
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
              : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
          }`}
        >
          {lineConfigured
            ? "LINE OA พร้อมส่ง"
            : "โหมดพรีวิว (ยังไม่ตั้งค่า LINE Token)"}
        </span>
      </div>

      <textarea
        rows={11}
        value={digestDraft}
        onChange={(e) => setDigestDraft(e.target.value)}
        className="w-full rounded-2xl bento-input p-3.5 font-mono text-xs leading-relaxed text-slate-900 dark:text-[#F5F6F8]"
      />

      {digestResult && (
        <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-600 dark:text-sky-300">
          {digestResult}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDigestDraft(generatedDigest)}
          className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-2 text-xs text-slate-600 dark:text-[#A1A6B0]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          สร้างข้อความใหม่จากข้อมูลล่าสุด
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyDigest()}
            className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                คัดลอกแล้ว
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                คัดลอกข้อความ
              </>
            )}
          </button>

          <button
            type="button"
            disabled={sendingDigest || !digestDraft.trim()}
            onClick={() => void handleSendDigest()}
            className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="h-3.5 w-3.5" />
            {sendingDigest ? "กำลังส่ง..." : "ส่งเข้ากลุ่ม LINE"}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-slate-500/5 p-3.5 text-[11px] text-slate-600 dark:border-white/10 dark:text-[#A1A6B0]">
          <p className="font-semibold text-slate-800 dark:text-[#F5F6F8]">
            คำสั่ง LINE Bot 2 ทางในกลุ่ม (ดึงสดจาก Notion):
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[10px]">
            {[
              "/สรุปวันนี้",
              "/งานค้าง [ชื่อคน/โปรเจกต์]",
              "/เลยกำหนด",
              "/โปรเจกต์",
              "/help",
            ].map((cmd) => (
              <span
                key={cmd}
                className="rounded-full bg-white/80 px-2.5 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-200"
              >
                {cmd}
              </span>
            ))}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(resetTarget)}
        title={`ตั้งรหัสผ่านใหม่ให้ ${resetTarget?.fullName ?? ""}`}
        description={`บัญชี ${resetTarget?.email ?? ""} — กรอกรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร`}
        confirmLabel="บันทึกรหัสผ่าน"
        inputType="password"
        inputPlaceholder="รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)"
        inputMinLength={6}
        loading={Boolean(resetTarget && savingId === resetTarget.id)}
        onConfirm={(val) => {
          if (resetTarget && val) void executeResetPassword(resetTarget, val);
        }}
        onCancel={() => setResetTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ลบบัญชีพนักงานถาวร?"
        description={`ยืนยันลบบัญชี "${deleteTarget?.fullName ?? ""}" (${deleteTarget?.email ?? ""}) ออกจากระบบถาวร การกระทำนี้ไม่สามารถย้อนกลับได้`}
        confirmLabel="ลบบัญชีถาวร"
        danger
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onConfirm={() => {
          if (deleteTarget) void executeDeleteMember(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
