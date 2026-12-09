"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  UserCog,
} from "lucide-react";
import type { Department, UserRole } from "@/types/auth";
import type { TaskItem, TeamMemberWorkload } from "@/types/dashboard";
import type { DailyReportRecord } from "@/types/phase2";
import type { TeamProfileRecord } from "@/types/phase4";

interface ExecutiveOpsPanelProps {
  mode: "members" | "digest";
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  dailyReports: DailyReportRecord[];
  todayIso: string;
  accentColor: string;
}

export function ExecutiveOpsPanel({
  mode,
  tasks,
  team,
  dailyReports,
  todayIso,
  accentColor,
}: ExecutiveOpsPanelProps) {
  // Members Admin state
  const [members, setMembers] = useState<TeamProfileRecord[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);

  // LINE Digest state
  const [lineConfigured, setLineConfigured] = useState<boolean | null>(null);
  const [digestDraft, setDigestDraft] = useState("");
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestResult, setDigestResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลดรายชื่อทีมไม่สำเร็จ");
      setMembers(json.members ?? []);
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
      `[BUNJOGKID OS · สรุปงานประจำวัน ${todayIso}]`,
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
    if (mode === "digest") {
      setDigestDraft(generatedDigest);
      fetch("/api/line/digest", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { line?: { configured?: boolean } } | null) => {
          setLineConfigured(Boolean(j?.line?.configured));
        })
        .catch(() => setLineConfigured(false));
    }
  }, [generatedDigest, mode]);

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
        </div>

        {memberError && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {memberError}
          </p>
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
                      className="w-48 rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                    <p className="mt-0.5 text-[10px] text-slate-400">{m.email}</p>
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
      </div>
    </div>
  );
}
