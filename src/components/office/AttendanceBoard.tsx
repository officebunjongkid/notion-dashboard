"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, LogIn, LogOut, RefreshCw } from "lucide-react";
import { formatDurationThai, formatThaiDateTime } from "@/lib/date";
import type { AttendanceSnapshot, WorkMode } from "@/types/attendance";
import { DEPARTMENT_LABELS } from "@/types/auth";

interface AttendanceBoardProps {
  scope: "team" | "all";
  accentColor: string;
  allowClockControls?: boolean;
}

export function AttendanceBoard({
  scope,
  accentColor,
  allowClockControls = false,
}: AttendanceBoardProps) {
  const [data, setData] = useState<AttendanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<WorkMode>("office");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/attendance?scope=${scope}${scope === "all" ? "&limit=120" : ""}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as AttendanceSnapshot & { error?: string };
      if (!res.ok) throw new Error(json.error || "โหลดประวัติลงเวลาไม่สำเร็จ");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดประวัติลงเวลาไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleClock(action: "clock_in" | "clock_out") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "clock_in"
            ? { action, mode, note: note.trim() }
            : { action, note: note.trim() }
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "บันทึกเวลาไม่สำเร็จ");
      setNote("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกเวลาไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  const summary = data?.todaySummary ?? {
    clockedInToday: 0,
    activeNow: 0,
    officeToday: 0,
    wfhToday: 0,
    missingClockOut: 0,
  };
  const rows = data?.teamSessions ?? [];
  const openSession = data?.myOpenSession ?? null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            เข้างานวันนี้
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
            {summary.clockedInToday} คน
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-500">
            กำลังทำงานอยู่ {summary.activeNow} คน
          </p>
        </div>
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            เข้าออฟฟิศ (Office)
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-500 tabular-nums">
            {summary.officeToday} คน
          </p>
        </div>
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            Work From Home (WFH)
          </p>
          <p className="mt-1 text-2xl font-semibold text-sky-500 tabular-nums">
            {summary.wfhToday} คน
          </p>
        </div>
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            ค้างลงเวลาออก (ข้ามวัน)
          </p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              summary.missingClockOut > 0
                ? "text-amber-500"
                : "text-slate-900 dark:text-[#F5F6F8]"
            }`}
          >
            {summary.missingClockOut} รายการ
          </p>
        </div>
      </div>

      <div className="rounded-[24px] bento-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            <Clock className="h-4 w-4" style={{ color: accentColor }} />
            {scope === "all"
              ? "ประวัติลงเวลาเข้างาน / WFH ทั้งหมด"
              : "ลงเวลาเข้างาน / WFH วันนี้"}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {allowClockControls && (
              <>
                {!openSession && (
                  <select
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value === "wfh" ? "wfh" : "office")
                    }
                    className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    <option value="office">Office</option>
                    <option value="wfh">WFH</option>
                  </select>
                )}
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="หมายเหตุ (ถ้ามี)"
                  maxLength={120}
                  className="rounded-full bento-input w-36 px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleClock(openSession ? "clock_out" : "clock_in")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-white transition disabled:opacity-50 ${
                    openSession ? "bg-rose-500 hover:bg-rose-600" : ""
                  }`}
                  style={!openSession ? { backgroundColor: accentColor } : undefined}
                >
                  {openSession ? (
                    <LogOut className="h-3.5 w-3.5" />
                  ) : (
                    <LogIn className="h-3.5 w-3.5" />
                  )}
                  {openSession ? "ลงเวลาออก" : "ลงเวลาเข้า"}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-full bento-subcard p-2 text-slate-600 dark:text-[#A1A6B0]"
              aria-label="รีเฟรชเวลาทำงาน"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        )}

        {loading && rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            กำลังโหลดข้อมูลลงเวลา…
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            ยังไม่มีรายการลงเวลา
          </p>
        ) : (
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full min-w-[640px] text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                  <th className="py-2 pr-3">สมาชิก</th>
                  <th className="py-2 pr-3">แผนก</th>
                  <th className="py-2 pr-3">โหมด</th>
                  <th className="py-2 pr-3">เวลาเข้า</th>
                  <th className="py-2 pr-3">เวลาออก</th>
                  <th className="py-2 pr-3 text-right">รวม</th>
                  <th className="py-2">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                {rows.map((s) => (
                  <tr
                    key={s.id}
                    className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                  >
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {s.memberName}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {DEPARTMENT_LABELS[s.department]?.th ?? s.department}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          s.mode === "wfh"
                            ? "bg-sky-500/15 text-sky-600 dark:text-sky-300"
                            : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                        }`}
                      >
                        {s.mode === "wfh" ? "WFH" : "Office"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{formatThaiDateTime(s.clockIn)}</td>
                    <td className="py-2.5 pr-3">
                      {s.clockOut ? (
                        formatThaiDateTime(s.clockOut)
                      ) : (
                        <span className="text-emerald-500">กำลังทำงาน</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-slate-500">
                      {formatDurationThai(s.clockIn, s.clockOut)}
                    </td>
                    <td className="py-2.5 text-slate-500 max-w-[200px] truncate">
                      {s.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
