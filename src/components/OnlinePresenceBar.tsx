"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEPARTMENT_LABELS, type AppUser, type Department } from "@/types/auth";

interface OnlineMember {
  id: string;
  fullName: string;
  role: "executive" | "staff";
  department: Department;
  avatarUrl: string | null;
  lastSeenAt: string;
}

interface OnlinePresenceBarProps {
  currentUser: AppUser;
  accentColor: string;
}

const HEARTBEAT_MS = 45_000;
const MAX_VISIBLE = 5;

const DEPT_COLORS: Record<Department, string> = {
  executive: "#D97706",
  accounting: "#059669",
  graphic: "#2563EB",
  creative: "#DB2777",
  ae: "#0891B2",
};

export function OnlinePresenceBar({
  currentUser,
  accentColor,
}: OnlinePresenceBarProps) {
  const [members, setMembers] = useState<OnlineMember[]>([
    {
      id: currentUser.id,
      fullName: currentUser.fullName || currentUser.email,
      role: currentUser.role,
      department: currentUser.department,
      avatarUrl: currentUser.avatarUrl ?? null,
      lastSeenAt: new Date().toISOString(),
    },
  ]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const ping = useCallback(async () => {
    try {
      const res = await fetch("/api/presence", {
        method: "POST",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { members?: OnlineMember[] };
      if (Array.isArray(json.members) && json.members.length > 0) {
        setMembers(json.members);
      }
    } catch {
      // Silent retry on next interval
    }
  }, []);

  // Keep own avatar synced immediately when user changes it in Settings
  useEffect(() => {
    setMembers((prev) =>
      prev.map((m) =>
        m.id === currentUser.id
          ? { ...m, avatarUrl: currentUser.avatarUrl ?? null }
          : m
      )
    );
  }, [currentUser.avatarUrl, currentUser.id]);

  useEffect(() => {
    void ping();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void ping();
      }
    }, HEARTBEAT_MS);

    let lastFocusPing = 0;
    const onFocus = () => {
      const now = Date.now();
      if (document.visibilityState === "visible" && now - lastFocusPing > 5000) {
        lastFocusPing = now;
        void ping();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [ping]);

  // Close popover on outside click
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const visible = members.slice(0, MAX_VISIBLE);
  const overflow = Math.max(0, members.length - MAX_VISIBLE);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={`กำลังใช้งานอยู่ ${members.length} คน`}
        className="inline-flex items-center gap-2 rounded-full bento-subcard py-1 pl-2 pr-2.5 transition hover:border-slate-900/20 dark:hover:border-white/20 cursor-pointer"
      >
        <div className="flex items-center -space-x-2">
          {visible.map((m) => (
            <div key={m.id} className="relative" title={m.fullName}>
              {m.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.avatarUrl}
                  alt={m.fullName}
                  className="h-7 w-7 rounded-full object-cover ring-2 ring-white dark:ring-[#121417]"
                />
              ) : (
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-2 ring-white dark:ring-[#121417]"
                  style={{
                    backgroundColor:
                      DEPT_COLORS[m.department] ?? accentColor,
                  }}
                >
                  {(m.fullName || "?").slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#121417]" />
            </div>
          ))}
          {overflow > 0 && (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white dark:bg-zinc-800 dark:text-zinc-200 dark:ring-[#121417]">
              +{overflow}
            </div>
          )}
        </div>
        <span className="hidden text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0] xl:inline">
          ออนไลน์ {members.length}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xl z-40 dark:border-white/10 dark:bg-[#16181C]">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-white/10">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              กำลังใช้งานอยู่ ({members.length} คน)
            </span>
          </div>
          <div className="max-h-60 space-y-2 overflow-y-auto">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2.5">
                <div className="relative shrink-0">
                  {m.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.avatarUrl}
                      alt={m.fullName}
                      className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-white/15"
                    />
                  ) : (
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                      style={{
                        backgroundColor:
                          DEPT_COLORS[m.department] ?? accentColor,
                      }}
                    >
                      {(m.fullName || "?").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#16181C]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {m.fullName}
                    {m.id === currentUser.id && (
                      <span className="ml-1 text-[10px] text-slate-400">
                        (คุณ)
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-[#8E929B]">
                    {DEPARTMENT_LABELS[m.department]?.th ?? m.department}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
