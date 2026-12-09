import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicReviewPortal } from "@/components/approvals/PublicReviewPortal";
import { getPublicClientApproval } from "@/lib/phase5-store";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const approval = await getPublicClientApproval(token);
  if (!approval) {
    return { title: "Client Review | BUNJONGKID STUDIO" };
  }
  return {
    title: `${approval.title} — Client Review | BUNJONGKID STUDIO`,
    description: `ตรวจสอบและอนุมัติงาน ${approval.projectTitle || approval.clientName}`,
  };
}

export default async function PublicReviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const approval = await getPublicClientApproval(token);
  if (!approval) {
    notFound();
  }

  return <PublicReviewPortal initialApproval={approval} />;
}
