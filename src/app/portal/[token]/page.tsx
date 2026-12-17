import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  MessageSquareWarning,
} from "lucide-react";
import { getDashboardData } from "@/lib/notion";
import { getPublicClientApproval } from "@/lib/phase5-store";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase";
import type { PublicClientApprovalView } from "@/types/phase5";

export const dynamic = "force-dynamic";

async function listSiblingApprovals(
  seed: PublicClientApprovalView
): Promise<PublicClientApprovalView[]> {
  if (!isSupabaseAdminConfigured()) {
    return [seed];
  }
  try {
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("client_approvals")
      .select(
        "token, project_title, client_name, title, round_number, deliverable_url, preview_note, status, client_comment, client_reviewer_name, created_by_name, responded_at, created_at"
      )
      .eq("client_name", seed.clientName)
      .order("created_at", { ascending: false })
      .limit(20);

    if (seed.projectTitle) {
      query = query.eq("project_title", seed.projectTitle);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) return [seed];

    return data.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        token: String(r.token ?? ""),
        projectTitle: String(r.project_title ?? ""),
        clientName: String(r.client_name ?? ""),
        title: String(r.title ?? ""),
        roundNumber: Number(r.round_number ?? 1),
        deliverableUrl: String(r.deliverable_url ?? ""),
        previewNote: String(r.preview_note ?? ""),
        status: (r.status as PublicClientApprovalView["status"]) ?? "pending",
        clientComment: String(r.client_comment ?? ""),
        clientReviewerName: String(r.client_reviewer_name ?? ""),
        createdByName: String(r.created_by_name ?? ""),
        respondedAt: r.responded_at ? String(r.responded_at) : null,
        createdAt: String(r.created_at ?? ""),
      };
    });
  } catch {
    return [seed];
  }
}

export default async function ClientProjectPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const seed = await getPublicClientApproval(token);
  if (!seed) notFound();

  const [approvals, dashboard] = await Promise.all([
    listSiblingApprovals(seed),
    getDashboardData().catch(() => null),
  ]);

  const matchedProject = dashboard?.projects.find((p) => {
    const pt = p.title.trim().toLowerCase();
    const st = seed.projectTitle.trim().toLowerCase();
    return Boolean(pt && st && (pt.includes(st) || st.includes(pt)));
  });

  return (
    <main className="min-h-screen bg-[#F5F6F8] px-4 py-10 text-slate-900 dark:bg-[#0D0F12] dark:text-[#F5F6F8]">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-sm space-y-3 dark:border-white/10 dark:bg-[#15181E]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
              <FolderKanban className="h-3.5 w-3.5" />
              BUNJONGKID Client Portal
            </span>
            <span className="text-xs text-slate-400">
              {approvals.length} รายการส่งตรวจ
            </span>
          </div>
          <div>
            <h1 className="text-xl font-semibold">
              {seed.projectTitle || seed.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              ลูกค้า: {seed.clientName}
            </p>
          </div>

          {matchedProject && (
            <div className="rounded-2xl bg-slate-500/5 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  ความคืบหน้าโปรเจกต์โดยรวม
                </span>
                <span className="font-semibold tabular-nums text-indigo-500">
                  {Math.round(matchedProject.progress)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: `${Math.min(100, Math.round(matchedProject.progress))}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                งานเสร็จแล้ว {matchedProject.taskDone} / {matchedProject.taskTotal} ชิ้น
                {matchedProject.endDate ? ` · เป้าหมายส่งมอบ ${matchedProject.endDate.slice(0, 10)}` : ""}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {approvals.map((item) => (
            <div
              key={item.token}
              className="rounded-[22px] border border-slate-200/80 bg-white p-5 shadow-sm space-y-2.5 dark:border-white/10 dark:bg-[#15181E]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      รอบ {item.roundNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        item.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : item.status === "changes_requested"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      {item.status === "approved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : item.status === "changes_requested" ? (
                        <MessageSquareWarning className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {item.status === "approved"
                        ? "อนุมัติแล้ว"
                        : item.status === "changes_requested"
                        ? "ขอแก้ไข"
                        : "รอตรวจสอบ"}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-sm font-semibold">{item.title}</h2>
                </div>
                <Link
                  href={`/review/${item.token}`}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  เปิดตรวจงาน
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
              {item.previewNote && (
                <p className="text-xs text-slate-500 dark:text-[#A1A6B0]">
                  {item.previewNote}
                </p>
              )}
              {item.clientComment && (
                <p className="rounded-xl bg-slate-500/5 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
                  ฟีดแบ็ก: {item.clientComment}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
