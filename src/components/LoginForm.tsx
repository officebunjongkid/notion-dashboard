"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck, Sparkles, User } from "lucide-react";
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  type Department,
  type UserRole,
} from "@/types/auth";

export interface DemoQuickAccount {
  email: string;
  fullName: string;
  role: UserRole;
  department: Department;
}

interface LoginFormProps {
  appTitle: string;
  isDemoAuth: boolean;
  demoAccounts: DemoQuickAccount[];
}

export function LoginForm({
  appTitle,
  isDemoAuth,
  demoAccounts,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitCredentials(email, password);
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="rounded-[24px] bento-card p-6 sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt={appTitle}
              className="mb-3 h-14 w-14 rounded-2xl object-cover shadow-md"
            />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F5F6F8]">
              {appTitle}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8E929B]">
              ระบบจัดการงานและพื้นที่ทำงานกลางออฟฟิศ
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-700 dark:text-[#C4C7CE]"
              >
                อีเมลบริษัท (Email)
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@bunjongkid.com"
                  className="w-full rounded-xl bento-input py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-slate-700 dark:text-[#C4C7CE]"
              >
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bento-input py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-[#8E929B] dark:hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-[#6B707B]">
                ลืมรหัสผ่าน? ติดต่อผู้บริหารเพื่อรีเซ็ตให้ได้ทันที
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4B8BF5] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#3B7CE8] disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}</span>
            </button>
          </form>
        </div>

        {isDemoAuth && demoAccounts.length > 0 && (
          <div className="rounded-[20px] bento-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Demo Auth Mode (ยังไม่ต่อ Supabase)</span>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#9CA0AA]">
                รหัส: bjk2026
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {demoAccounts.map((acc) => {
                const isExec = acc.role === "executive";
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => submitCredentials(acc.email, "bjk2026")}
                    className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-white/50 px-3 py-2 text-left text-xs transition hover:border-[#4B8BF5]/50 hover:bg-white disabled:opacity-50 dark:border-white/5 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isExec
                            ? "bg-amber-500/15 text-amber-500"
                            : "bg-blue-500/15 text-blue-400"
                        }`}
                      >
                        {isExec ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <User className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800 dark:text-[#F5F6F8]">
                          {acc.fullName}
                        </p>
                        <p className="truncate text-[11px] text-slate-400 dark:text-[#8E929B]">
                          {acc.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        isExec
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : "bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-[#C4C7CE]"
                      }`}
                    >
                      {ROLE_LABELS[acc.role].th ===
                      DEPARTMENT_LABELS[acc.department].th
                        ? ROLE_LABELS[acc.role].th
                        : `${ROLE_LABELS[acc.role].th} • ${DEPARTMENT_LABELS[acc.department].th}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
