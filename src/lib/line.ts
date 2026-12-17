import { put } from "@vercel/blob";
import crypto from "node:crypto";

const LINE_PUSH_ENDPOINT = "https://api.line.me/v2/bot/message/push";
const LINE_REPLY_ENDPOINT = "https://api.line.me/v2/bot/message/reply";
const MAX_MESSAGES_PER_PUSH = 5;
const MAX_LINE_TEXT_LENGTH = 4900;

export interface LineConfigStatus {
  configured: boolean;
  hasToken: boolean;
  hasGroupId: boolean;
  hasSecret: boolean;
  hasBlobStorage: boolean;
}

export interface LinePushResult {
  configured: boolean;
  sent: boolean;
  uploadedImages: number;
  skippedImages: number;
  error?: string;
}

type LineMessageObject =
  | { type: "text"; text: string }
  | {
      type: "image";
      originalContentUrl: string;
      previewImageUrl: string;
    };

export function getLineConfigStatus(): LineConfigStatus {
  const hasToken = Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim());
  const hasGroupId = Boolean(process.env.LINE_GROUP_ID?.trim());
  const hasSecret = Boolean(process.env.LINE_CHANNEL_SECRET?.trim());
  const hasBlobStorage = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  return {
    configured: hasToken && hasGroupId,
    hasToken,
    hasGroupId,
    hasSecret,
    hasBlobStorage,
  };
}

export function verifyLineSignature(
  rawBody: string,
  signature: string | null
): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET?.trim();
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("base64");
  const expectedBuf = Buffer.from(expected, "utf8");
  const sigBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

function parseImageDataUrl(dataUrl: string): {
  buffer: Buffer;
  contentType: string;
  ext: string;
} | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const contentType = rawType === "image/jpg" ? "image/jpeg" : rawType;
  const ext =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
      ? "webp"
      : "jpg";
  const buffer = Buffer.from(match[2], "base64");
  // LINE image limit is 10 MB; guard against oversized payloads
  if (buffer.length === 0 || buffer.length > 9.5 * 1024 * 1024) return null;
  return { buffer, contentType, ext };
}

async function uploadSubmissionImage(
  dataUrl: string,
  index: number
): Promise<string | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) return null;
  const parsed = parseImageDataUrl(dataUrl);
  if (!parsed) return null;

  const stamp = Date.now();
  const rand = crypto.randomBytes(4).toString("hex");
  const pathname = `line-submissions/${stamp}-${index}-${rand}.${parsed.ext}`;

  const blob = await put(pathname, parsed.buffer, {
    access: "public",
    addRandomSuffix: false,
    contentType: parsed.contentType,
  });
  return blob.url;
}

export interface UploadedSubmissionPdf {
  name: string;
  url: string;
}

export async function uploadSubmissionPdf(input: {
  name: string;
  dataUrl: string;
}): Promise<UploadedSubmissionPdf | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) return null;
  const match = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(
    input.dataUrl.trim()
  );
  if (!match) return null;

  const buffer = Buffer.from(match[1], "base64");
  // Guard against oversized payloads (Vercel function body limit is 4.5 MB)
  if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) return null;

  const cleanLabel = (input.name || "document.pdf").trim().slice(0, 120);
  const safeSlug = cleanLabel
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "document";
  const stamp = Date.now();
  const rand = crypto.randomBytes(4).toString("hex");
  const pathname = `line-submissions/pdf-${stamp}-${rand}-${safeSlug}.pdf`;

  const blob = await put(pathname, buffer, {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/pdf",
  });
  return { name: cleanLabel, url: blob.url };
}

async function callLinePush(
  token: string,
  to: string,
  messages: LineMessageObject[]
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(LINE_PUSH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ to, messages }),
  });

  if (res.ok) return { ok: true };

  let detail = `LINE API error (${res.status})`;
  try {
    const json = (await res.json()) as {
      message?: string;
      details?: Array<{ message?: string; property?: string }>;
    };
    if (json?.message) {
      const sub = json.details?.[0]?.message;
      detail = sub ? `${json.message}: ${sub}` : json.message;
    }
  } catch {
    // Ignore non-JSON error body
  }
  return { ok: false, error: detail };
}

export async function replyLineText(
  replyToken: string,
  text: string
): Promise<boolean> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  if (!token || !replyToken) return false;

  const res = await fetch(LINE_REPLY_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      replyToken,
      messages: [{ type: "text", text: text.slice(0, MAX_LINE_TEXT_LENGTH) }],
    }),
  });
  return res.ok;
}

export async function pushLineSubmission(input: {
  message: string;
  imageDataUrls?: string[];
}): Promise<LinePushResult> {
  const status = getLineConfigStatus();
  if (!status.configured) {
    return {
      configured: false,
      sent: false,
      uploadedImages: 0,
      skippedImages: input.imageDataUrls?.length ?? 0,
      error:
        "ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN หรือ LINE_GROUP_ID ใน .env.local",
    };
  }

  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN!.trim();
  const groupId = process.env.LINE_GROUP_ID!.trim();
  const text = input.message.trim().slice(0, MAX_LINE_TEXT_LENGTH);
  if (!text) {
    return {
      configured: true,
      sent: false,
      uploadedImages: 0,
      skippedImages: 0,
      error: "ข้อความที่จะส่งเข้า LINE ว่างเปล่า",
    };
  }

  const rawImages = Array.isArray(input.imageDataUrls)
    ? input.imageDataUrls.slice(0, 6)
    : [];

  const uploadedUrls: string[] = [];
  let skippedImages = 0;

  if (rawImages.length > 0) {
    if (!status.hasBlobStorage) {
      skippedImages = rawImages.length;
    } else {
      const results = await Promise.allSettled(
        rawImages.map((dataUrl, idx) => uploadSubmissionImage(dataUrl, idx))
      );
      for (const r of results) {
        if (r.status === "fulfilled" && r.value) {
          uploadedUrls.push(r.value);
        } else {
          skippedImages++;
        }
      }
    }
  }

  const allMessages: LineMessageObject[] = [
    { type: "text", text },
    ...uploadedUrls.map((url) => ({
      type: "image" as const,
      originalContentUrl: url,
      previewImageUrl: url,
    })),
  ];

  // LINE Messaging API allows up to 5 message objects per push request
  for (let i = 0; i < allMessages.length; i += MAX_MESSAGES_PER_PUSH) {
    const batch = allMessages.slice(i, i + MAX_MESSAGES_PER_PUSH);
    const pushRes = await callLinePush(token, groupId, batch);
    if (!pushRes.ok) {
      return {
        configured: true,
        sent: i > 0,
        uploadedImages: uploadedUrls.length,
        skippedImages,
        error: pushRes.error,
      };
    }
  }

  return {
    configured: true,
    sent: true,
    uploadedImages: uploadedUrls.length,
    skippedImages,
    error:
      skippedImages > 0 && !status.hasBlobStorage
        ? "ส่งข้อความแล้ว แต่ยังไม่ได้ตั้งค่า BLOB_READ_WRITE_TOKEN จึงยังไม่ได้แนบรูป"
        : undefined,
  };
}
