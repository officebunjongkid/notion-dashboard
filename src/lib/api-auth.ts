import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { AppUser } from "@/types/auth";

export type AccessCheck = (user: AppUser) => boolean;

export async function requireApiUser(
  check?: AccessCheck,
  forbiddenMessage = "Forbidden: ไม่มีสิทธิ์เข้าถึงส่วนนี้"
): Promise<
  | { user: AppUser; response?: never }
  | { user?: never; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (check && !check(user)) {
    return {
      response: NextResponse.json({ error: forbiddenMessage }, { status: 403 }),
    };
  }
  return { user };
}
