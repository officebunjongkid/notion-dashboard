import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { listRecentBrandKits, saveBrandKit } from "@/lib/brand/storage";
import type { BrandProject } from "@/lib/brand/types";
import { canAccessBrandTools } from "@/lib/rbac";

const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

export async function GET() {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const kits = await listRecentBrandKits(20);
  return NextResponse.json({ kits });
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Brand kit payload exceeds 8MB limit" },
        { status: 413 }
      );
    }

    const body = JSON.parse(rawText) as { project?: BrandProject; id?: string };
    const project = body?.project;

    if (
      !project ||
      typeof project.brandName !== "string" ||
      !project.brandName.trim() ||
      !project.logo?.variants?.full
    ) {
      return NextResponse.json(
        { error: "Invalid brand project payload" },
        { status: 400 }
      );
    }

    const id = await saveBrandKit(project, body.id);
    return NextResponse.json({ id, url: `/brand/${id}` }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save brand kit",
      },
      { status: 500 }
    );
  }
}
