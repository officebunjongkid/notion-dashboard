import { NextRequest, NextResponse } from "next/server";
import { isValidBrandKitId, loadBrandKit } from "@/lib/brand/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidBrandKitId(id)) {
    return NextResponse.json({ error: "Invalid brand kit ID" }, { status: 400 });
  }

  const saved = await loadBrandKit(id);
  if (!saved) {
    return NextResponse.json({ error: "Brand kit not found" }, { status: 404 });
  }

  return NextResponse.json(saved);
}
