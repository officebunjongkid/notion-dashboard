import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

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

function hasValidImageMagicBytes(buf: Uint8Array, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === "image/gif") {
    return (
      buf[0] === 0x47 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x38
    );
  }
  if (mime === "image/webp") {
    return (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  return false;
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(
    `brief-upload:${getClientIp(request)}`,
    20,
    10 * 60 * 1000
  );
  if (!rl.ok) {
    return NextResponse.json(
      { error: "อัปโหลดถี่เกินไป กรุณารอสักครู่แล้วลองใหม่" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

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

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasValidImageMagicBytes(bytes, file.type)) {
      return NextResponse.json(
        { error: "ไฟล์ไม่ถูกต้อง (ไม่ใช่ไฟล์รูปภาพ JPG, PNG, WEBP หรือ GIF จริง)" },
        { status: 400 }
      );
    }

    const ext = extFromMime(file.type);
    const key = `client-briefs/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const blob = await put(key, Buffer.from(bytes), {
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
