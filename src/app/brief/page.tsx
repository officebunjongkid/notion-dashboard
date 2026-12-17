"use client";

import { useState } from "react";
import { CheckCircle2, Send, Sparkles } from "lucide-react";

export default function PublicClientBriefPage() {
  const [clientName, setClientName] = useState("");
  const [contactName, setContactName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [budgetNote, setBudgetNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/public/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          contactName,
          projectTitle,
          objective,
          deliverables,
          budgetNote,
          dueDate,
          refUrl,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "ส่งบรีฟไม่สำเร็จ");
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งบรีฟไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F6F8] px-4 py-10 text-slate-900 dark:bg-[#0D0F12] dark:text-[#F5F6F8]">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#15181E]">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-500">
            <Sparkles className="h-4 w-4" />
            BUNJONGKID STUDIO — Client Project Brief
          </div>
          <h1 className="mt-1.5 text-xl font-semibold">
            ส่งบรีฟโปรเจกต์ให้ทีมงาน
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8E929B]">
            กรอกรายละเอียดเบื้องต้นด้านล่าง ระบบจะส่งต่อให้ทีม AE และแจ้งเตือนทีมงานทันที
          </p>
        </div>

        {submitted ? (
          <div className="rounded-[26px] border border-emerald-500/35 bg-emerald-500/10 p-8 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="text-base font-semibold text-emerald-700 dark:text-emerald-300">
              ได้รับบรีฟเรียบร้อยแล้ว ขอบคุณครับ!
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              ทีม AE ของ BUNJONGKID ได้รับข้อมูลโปรเจกต์ &ldquo;{projectTitle}&rdquo; แล้ว และจะติดต่อกลับโดยเร็ว
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-sm space-y-4 dark:border-white/10 dark:bg-[#15181E]"
          >
            {error && (
              <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ชื่อบริษัท / แบรนด์ *
                </label>
                <input
                  required
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="เช่น Haksa Coffee Co., Ltd."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ชื่อผู้ติดต่อ
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="เช่น คุณต้น (Marketing)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                ชื่อโปรเจกต์ / แคมเปญ *
              </label>
              <input
                required
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="เช่น แคมเปญเปิดตัวสินค้า Q1 / Rebrand Packaging"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                เป้าหมายและรายละเอียดงาน *
              </label>
              <textarea
                required
                rows={4}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="อยากสื่อสารอะไร กลุ่มเป้าหมายคือใคร โทนภาพที่ชอบ..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                ชิ้นงานที่ต้องการ (Deliverables)
              </label>
              <textarea
                rows={2}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                placeholder="เช่น Key Visual 3 ชิ้น, Reel 4 คลิป, Packaging Box"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  งบประมาณโดยประมาณ
                </label>
                <input
                  type="text"
                  value={budgetNote}
                  onChange={(e) => setBudgetNote(e.target.value)}
                  placeholder="เช่น 80,000 - 120,000"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  วันที่ต้องการใช้งาน
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ลิงก์ Reference (ถ้ามี)
                </label>
                <input
                  type="url"
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "กำลังส่งบรีฟ..." : "ส่งบรีฟให้ทีมงาน"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
