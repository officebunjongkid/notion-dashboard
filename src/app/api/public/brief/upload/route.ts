import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_BYTES = 6 * 1024 * 1024; // 6 MB per image

function extFromMime(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}

export async function POST(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return NextResponse.json(
      { error: "ระบบอัปโหลดรูปยังไม่พร้อมใช้งาน (ยังไม่ได้ตั้งค่า Blob Storage)" },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WEBP หรือ GIF เท่านั้น" },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "ไฟล์รูปภาพต้องมีขนาดไม่เกิน 6 MB ต่อรูป" },
        { status: 400 }
      );
    }

    const ext = extFromMime(file.type);
    const key = `client-briefs/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const blob = await put(key, file, {
      access: "public",
      contentType: file.type,
    });

    return NextResponse.json(
      {
        ok: true,
        url: blob.url,
        name: file.name.slice(0, 120),
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "อัปโหลดรูปภาพไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
