import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteDepartmentItem,
  getDepartmentItemById,
  updateDepartmentItem,
} from "@/lib/phase2-store";
import { canAccessDepartmentZone } from "@/lib/rbac";
import {
  isValidModuleForDepartment,
  type UpdateDepartmentItemInput,
} from "@/types/phase2";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const existing = await getDepartmentItemById(user, id);
    if (!existing || !isValidModuleForDepartment(existing.department, existing.module)) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    if (!canAccessDepartmentZone(user, existing.department)) {
      return NextResponse.json(
        { error: "Forbidden: ไม่มีสิทธิ์แก้ไขข้อมูลของแผนกนี้" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as UpdateDepartmentItemInput;
    const updated = await updateDepartmentItem(user, id, {
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : undefined,
      title: typeof body.title === "string" ? body.title : undefined,
      status: typeof body.status === "string" ? body.status : undefined,
      dueDate:
        body.dueDate === null || typeof body.dueDate === "string"
          ? body.dueDate
          : undefined,
      payload:
        body.payload &&
        typeof body.payload === "object" &&
        !Array.isArray(body.payload)
          ? body.payload
          : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, item: updated }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const existing = await getDepartmentItemById(user, id);
    if (!existing || !isValidModuleForDepartment(existing.department, existing.module)) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    if (!canAccessDepartmentZone(user, existing.department)) {
      return NextResponse.json(
        { error: "Forbidden: ไม่มีสิทธิ์ลบข้อมูลของแผนกนี้" },
        { status: 403 }
      );
    }

    await deleteDepartmentItem(user, id);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
