import Link from "next/link";
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { BRIEF_TEMPLATE_LIST } from "@/lib/brief-templates";

export const metadata = {
  title: "เลือกฟอร์มรับบรีฟสร้างแบรนด์ | BUNJONGKID STUDIO",
  description:
    "เลือกฟอร์มรับบรีฟสร้างแบรนด์: Brand Strategy, Brand Design (Identity), และ Brand Communication & Marketing",
};

export default function ClientBriefHubPage() {
  return (
    <main className="min-h-screen bg-[#F5F6F8] px-4 py-12 text-slate-900 dark:bg-[#0D0F12] dark:text-[#F5F6F8]">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="rounded-[28px] border border-slate-200/80 bg-white p-7 shadow-sm space-y-2 dark:border-white/10 dark:bg-[#15181E]">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            BUNJONGKID STUDIO — Branding Brief Portal
          </div>
          <h1 className="text-2xl font-semibold sm:text-3xl">
            เลือกฟอร์มรับบรีฟสำหรับโปรเจกต์แบรนด์ของคุณ
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-[#8E929B]">
            เราแบ่งกระบวนการสร้างแบรนด์ออกเป็น 3 ส่วนหลัก — เลือกกรอกเฉพาะส่วนที่ต้องการเริ่ม หรือกรอกครบทั้ง 3 ส่วนเพื่อให้ทีมเข้าใจแบรนด์ของคุณอย่างลึกซึ้งที่สุด
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-3">
          {BRIEF_TEMPLATE_LIST.map((tpl) => (
            <Link
              key={tpl.type}
              href={`/brief/${tpl.type}`}
              className="group flex flex-col justify-between rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#15181E]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex rounded-full px-3 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: tpl.accentHex }}
                  >
                    {tpl.badge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {tpl.estimatedMinutes}
                  </span>
                </div>

                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  {tpl.title.replace(/\s*\(.*?\)\s*$/, "")}
                </h2>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-[#8E929B]">
                  {tpl.subtitle}
                </p>

                <ul className="space-y-1 border-t border-slate-200/60 pt-3 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#A1A6B0]">
                  {tpl.sections.map((s) => (
                    <li key={s.id} className="truncate">
                      • {s.title}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold transition group-hover:translate-x-0.5"
                style={{ color: tpl.accentHex }}
              >
                เริ่มกรอกฟอร์มนี้
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
