import Image from "next/image";
import Link from "next/link";

export default function ReviewNotFound() {
  return (
    <main
      style={{ colorScheme: "light" }}
      className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4 py-12 text-[#111316]"
    >
      <div className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto mb-5 flex items-center justify-center gap-2.5">
          <Image
            src="/logo-icon.png"
            alt="BUNJONGKID STUDIO"
            width={28}
            height={28}
            className="rounded-md"
          />
          <span className="text-xs font-semibold tracking-[0.14em] text-[#111316]">
            BUNJONGKID STUDIO
          </span>
        </div>
        <h1 className="text-lg font-semibold text-[#111316]">
          ไม่พบหน้าตรวจรับงานนี้
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#555B66]">
          ลิงก์ตรวจงานอาจไม่ถูกต้อง หมดอายุ หรือถูกปิดรอบอนุมัติแล้ว
          กรุณาติดต่อทีม AE ของ BUNJONGKID STUDIO เพื่อขอลิงก์ล่าสุด
        </p>
        <div className="mt-6">
          <Link
            href="/brief"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[#111316] px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            ไปหน้าส่งบรีฟโปรเจกต์
          </Link>
        </div>
      </div>
    </main>
  );
}
