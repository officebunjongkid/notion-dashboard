import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientBriefForm } from "@/components/brief/ClientBriefForm";
import { BRIEF_TEMPLATES, isBriefType } from "@/lib/brief-templates";

export async function generateStaticParams() {
  return [
    { type: "strategy" },
    { type: "identity" },
    { type: "communication" },
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ type: string }>;
}): Promise<Metadata> {
  const { type } = await params;
  if (!isBriefType(type)) {
    return { title: "Client Brief | BUNJONGKID STUDIO" };
  }
  const tpl = BRIEF_TEMPLATES[type];
  return {
    title: `${tpl.title} | BUNJONGKID STUDIO`,
    description: tpl.subtitle,
  };
}

export default async function TypedClientBriefPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;
  if (!isBriefType(type)) {
    notFound();
  }
  return <ClientBriefForm template={BRIEF_TEMPLATES[type]} />;
}
