import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createCompanyResource,
  listCompanyResources,
} from "@/lib/phase4-store";
import type { Department } from "@/types/auth";
import type { ResourceCategory } from "@/types/phase4";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES: readonly ResourceCategory[] = [
  "Brand Assets",
  "Templates",
  "SOP",
  "Tools & Accounts",
];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const resources = await listCompanyResources(user);
    return NextResponse.json({ resources }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load resources";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      category?: ResourceCategory;
      department?: "all" | Department;
      title?: string;
      url?: string;
      description?: string;
      pinned?: boolean;
    };

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อรายการ (title)" },
        { status: 400 }
      );
    }

    const category: ResourceCategory =
      body.category &&
      (VALID_CATEGORIES as readonly string[]).includes(body.category)
        ? body.category
        : "SOP";

    const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
    const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : "";

    const resource = await createCompanyResource(user, {
      category,
      department: body.department ?? "all",
      title,
      url: safeUrl,
      description: typeof body.description === "string" ? body.description : "",
      pinned: Boolean(body.pinned),
    });

    return NextResponse.json({ ok: true, resource }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create resource";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
