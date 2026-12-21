import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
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
  if (!isSupabaseAdminConfigured() || !seed.projectTitle.trim()) {
    return [seed];
  }
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("client_approvals")
      .select(
        "token, project_title, client_name, title, round_number, deliverable_url, preview_note, status, client_comment, client_reviewer_name, created_by_name, responded_at, created_at"
      )
      .eq("client_name", seed.clientName)
      .eq("project_title", seed.projectTitle)
      .order("created_at", { ascending: false })
      .limit(20);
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
    return Boolean(pt && st && pt === st);
  });

  return (
    <main
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FAFAF8] px-4 py-10 text-[#111316] sm:px-6 sm:py-14"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="rounded-2xl border border-black/10 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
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
                <p className="text-[11px] text-neutral-500">Client Project Portal</p>
              </div>
            </div>
            <span className="rounded-full border border-black/10 bg-[#FAFAF8] px-3 py-1 text-xs font-medium text-neutral-600">
              {approvals.length} รายการส่งตรวจ
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111316]">
              {seed.projectTitle || seed.title}
            </h1>
            <p className="mt-1 text-xs text-neutral-600">
              ลูกค้า: {seed.clientName}
            </p>
          </div>

          {matchedProject && (
            <div className="rounded-xl border border-black/8 bg-[#FAFAF8] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111316]">
                  ความคืบหน้าโปรเจกต์โดยรวม
                </span>
                <span className="font-bold tabular-nums text-[#111316]">
                  {Math.round(matchedProject.progress)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-black/10">
                <div
                  className="h-full rounded-full bg-[#111316]"
                  style={{ width: `${Math.min(100, Math.round(matchedProject.progress))}%` }}
                />
              </div>
              <p className="text-[11px] text-neutral-500">
                งานเสร็จแล้ว {matchedProject.taskDone} / {matchedProject.taskTotal} ชิ้น
                {matchedProject.endDate ? ` · เป้าหมายส่งมอบ ${matchedProject.endDate.slice(0, 10)}` : ""}
              </p>
            </div>
          )}
        </header>

        <div className="space-y-3">
          {approvals.map((item) => (
            <div
              key={item.token}
              className="rounded-2xl border border-black/10 bg-white p-5 space-y-3 transition hover:border-black/20"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-black/10 bg-[#FAFAF8] px-2.5 py-0.5 text-[11px] font-semibold text-neutral-700">
                      รอบ {item.roundNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "approved"
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                          : item.status === "changes_requested"
                          ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20"
                          : "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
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
                  <h2 className="mt-2 text-base font-bold text-[#111316]">
                    {item.title}
                  </h2>
                </div>
                <Link
                  href={`/review/${item.token}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#111316] px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
                >
                  เปิดตรวจงาน
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
              {item.previewNote && (
                <p className="text-xs leading-relaxed text-neutral-600">
                  {item.previewNote}
                </p>
              )}
              {item.clientComment && (
                <p className="rounded-xl border border-black/8 bg-[#FAFAF8] px-3.5 py-2.5 text-xs text-neutral-700">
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
