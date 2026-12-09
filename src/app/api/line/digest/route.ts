import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLineConfigStatus, pushLineSubmission } from "@/lib/line";
import { isExecutive } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ line: getLineConfigStatus() }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isExecutive(user) && user.department !== "ae") {
    return NextResponse.json(
      { error: "Forbidden: จำกัดสิทธิ์ส่งสรุป LINE เฉพาะ Executive หรือ AE" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { message?: string };
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json(
        { error: "กรุณาระบุข้อความที่จะส่งเข้า LINE" },
        { status: 400 }
      );
    }

    const line = await pushLineSubmission({ message });
    return NextResponse.json(
      {
        ok: true,
        line,
      },
      { status: 200 }
    );
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Failed to send LINE digest";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
