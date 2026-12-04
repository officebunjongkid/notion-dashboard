import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedBrandView } from "@/components/brand/SharedBrandView";
import { loadBrandKit } from "@/lib/brand/storage";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const saved = await loadBrandKit(id);
  if (!saved) {
    return { title: "Brand Presentation | Bunjongkid Space" };
  }
  return {
    title: `${saved.project.brandName} — Brand Presentation | Bunjongkid Space`,
    description:
      saved.project.tagline ||
      `Brand identity presentation for ${saved.project.brandName}`,
  };
}

export default async function SharedBrandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const saved = await loadBrandKit(id);
  if (!saved) {
    notFound();
  }

  return <SharedBrandView project={saved.project} />;
}
