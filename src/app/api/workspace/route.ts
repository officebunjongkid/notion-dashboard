import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createDepartmentItem, listDepartmentItems } from "@/lib/phase2-store";
import { canAccessDepartmentZone } from "@/lib/rbac";
import {
  isValidModuleForDepartment,
  isWorkspaceDepartment,
  type CreateDepartmentItemInput,
  type WorkspaceModule,
} from "@/types/phase2";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const deptParam =
    searchParams.get("department") ||
    (user.role === "executive" ? "accounting" : user.department);
  const moduleParam = searchParams.get("module") || undefined;

  if (!isWorkspaceDepartment(deptParam)) {
    return NextResponse.json(
      { error: "Invalid department parameter" },
      { status: 400 }
    );
  }

  if (!canAccessDepartmentZone(user, deptParam)) {
    return NextResponse.json(
      { error: "Forbidden: ไม่มีสิทธิ์เข้าถึงโซนแผนกนี้" },
      { status: 403 }
    );
  }

  if (moduleParam && !isValidModuleForDepartment(deptParam, moduleParam)) {
    return NextResponse.json(
      { error: "Invalid module for this department" },
      { status: 400 }
    );
  }

  try {
    const items = await listDepartmentItems(user, {
      department: deptParam,
      module: moduleParam as WorkspaceModule | undefined,
    });
    return NextResponse.json({ items }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load workspace items";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<CreateDepartmentItemInput>;

    if (!isWorkspaceDepartment(body?.department)) {
      return NextResponse.json(
        { error: "Invalid department" },
        { status: 400 }
      );
    }

    if (!canAccessDepartmentZone(user, body.department)) {
      return NextResponse.json(
        { error: "Forbidden: ไม่มีสิทธิ์เพิ่มข้อมูลในแผนกนี้" },
        { status: 403 }
      );
    }

    if (
      !body.module ||
      !isValidModuleForDepartment(body.department, body.module)
    ) {
      return NextResponse.json(
        { error: "Invalid module for this department" },
        { status: 400 }
      );
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json(
        { error: "กรุณาระบุหัวข้อรายการ (title)" },
        { status: 400 }
      );
    }

    const item = await createDepartmentItem(user, {
      department: body.department,
      module: body.module,
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : "",
      title,
      status: typeof body.status === "string" ? body.status : "open",
      dueDate: typeof body.dueDate === "string" ? body.dueDate : null,
      payload:
        body.payload &&
        typeof body.payload === "object" &&
        !Array.isArray(body.payload)
          ? body.payload
          : {},
    });

    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
