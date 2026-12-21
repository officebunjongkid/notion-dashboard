import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { BRIEF_TEMPLATE_LIST } from "@/lib/brief-templates";

export const metadata = {
  title: "เลือกฟอร์มรับบรีฟสร้างแบรนด์ | BUNJONGKID STUDIO",
  description:
    "เลือกฟอร์มรับบรีฟสร้างแบรนด์: Brand Strategy, Brand Design (Identity), และ Brand Communication & Marketing",
};

export default function ClientBriefHubPage() {
  return (
    <main
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FAFAF8] px-4 py-12 text-[#111316] sm:px-6 sm:py-16"
    >
      <div className="mx-auto max-w-5xl space-y-10">
        {/* Studio Header */}
        <header className="space-y-5 border-b border-black/10 pb-8">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="BUNJONGKID STUDIO"
              className="h-9 w-9 rounded-full object-cover ring-1 ring-black/10"
            />
            <div className="leading-tight">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#111316]">
                BUNJONGKID STUDIO
              </p>
              <p className="text-[11px] text-neutral-500">
                Client Branding Brief Portal
              </p>
            </div>
          </div>

          <div className="max-w-2xl space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#111316] sm:text-4xl">
              เลือกฟอร์มรับบรีฟสำหรับโปรเจกต์แบรนด์ของคุณ
            </h1>
            <p className="text-sm leading-relaxed text-neutral-600">
              แบ่งกระบวนการสร้างแบรนด์ออกเป็น 3 ส่วนหลัก — เลือกกรอกเฉพาะส่วนที่ต้องการเริ่ม
              หรือกรอกครบทั้ง 3 ส่วนเพื่อให้ทีมเข้าใจแบรนด์ของคุณอย่างชัดเจนที่สุด
            </p>
          </div>
        </header>

        {/* 3 Brief Cards */}
        <div className="grid gap-5 md:grid-cols-3">
          {BRIEF_TEMPLATE_LIST.map((tpl, idx) => (
            <Link
              key={tpl.type}
              href={`/brief/${tpl.type}`}
              className="group flex flex-col justify-between rounded-2xl border border-black/10 bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:border-black/25 hover:shadow-[0_12px_30px_-14px_rgba(17,19,22,0.18)]"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-neutral-500">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111316] text-[11px] font-bold text-white">
                      0{idx + 1}
                    </span>
                    <span className="leading-snug">{tpl.badge.replace(/^0\d\s+/, "")}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-1 text-[11px] text-neutral-500">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    {tpl.estimatedMinutes}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold tracking-tight text-[#111316]">
                    {tpl.title.replace(/\s*\(.*?\)\s*$/, "")}
                  </h2>
                  <p className="text-xs leading-relaxed text-neutral-600">
                    {tpl.subtitle}
                  </p>
                </div>

                <ul className="space-y-1.5 border-t border-black/8 pt-4 text-xs text-neutral-600">
                  {tpl.sections.map((s) => (
                    <li key={s.id} className="truncate">
                      {s.title}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 inline-flex min-h-[44px] items-center justify-between rounded-xl border border-black/10 bg-[#FAFAF8] px-4 text-xs font-semibold text-[#111316] transition group-hover:border-[#111316] group-hover:bg-[#111316] group-hover:text-white">
                <span>เริ่มกรอกฟอร์มนี้</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>

        <footer className="border-t border-black/8 pt-6 text-xs text-neutral-500">
          ข้อมูลทั้งหมดจะถูกเก็บเป็นความลับและส่งตรงถึงทีม AE ของ BUNJONGKID STUDIO
        </footer>
      </div>
    </main>
  );
}
