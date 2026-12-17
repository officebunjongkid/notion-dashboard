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

export interface LineSenderObject {
  name?: string;
  iconUrl?: string;
}

type LineMessageObject =
  | { type: "text"; text: string; sender?: LineSenderObject }
  | {
      type: "image";
      originalContentUrl: string;
      previewImageUrl: string;
      sender?: LineSenderObject;
    }
  | {
      type: "flex";
      altText: string;
      contents: Record<string, unknown>;
      sender?: LineSenderObject;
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

async function resolveLineSender(input?: {
  name?: string | null;
  iconUrl?: string | null;
  userId?: string | null;
}): Promise<LineSenderObject | undefined> {
  if (!input) return undefined;
  const cleanName = (input.name ?? "").trim().slice(0, 20);
  let resolvedIcon: string | undefined;

  const rawIcon = (input.iconUrl ?? "").trim();
  if (rawIcon.startsWith("https://") && rawIcon.length <= 2000) {
    resolvedIcon = rawIcon;
  } else if (
    rawIcon.startsWith("data:image/") &&
    process.env.BLOB_READ_WRITE_TOKEN?.trim()
  ) {
    try {
      const parsed = parseImageDataUrl(rawIcon);
      if (parsed) {
        const hash = crypto
          .createHash("sha1")
          .update(parsed.buffer)
          .digest("hex")
          .slice(0, 12);
        const uid = (input.userId || "staff")
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 24);
        const pathname = `line-avatars/${uid}-${hash}.${parsed.ext}`;
        const blob = await put(pathname, parsed.buffer, {
          access: "public",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: parsed.contentType,
        });
        if (blob.url.startsWith("https://")) {
          resolvedIcon = blob.url;
        }
      }
    } catch {
      // Fallback to name-only sender if avatar upload fails
    }
  }

  if (!cleanName && !resolvedIcon) return undefined;
  return {
    ...(cleanName ? { name: cleanName } : {}),
    ...(resolvedIcon ? { iconUrl: resolvedIcon } : {}),
  };
}

export interface LineCardStyleInput {
  bgMode?: "solid" | "gradient" | "image";
  bgColor?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientAngle?: number;
  glassStyle?: "none" | "dark" | "light" | "violet";
  glassOpacity?: number;
  borderColor?: string;
  borderWidth?: number;
  badgeText?: string;
  bgImageDataUrl?: string | null;
}

function normalizeHexColor(value?: string | null): string | undefined {
  const clean = (value ?? "").trim();
  if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean)) return clean.toUpperCase();
  return undefined;
}

function normalizeHexBg(value?: string | null): string | undefined {
  const clean = (value ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  return undefined;
}

function toAlphaHex(pct: number): string {
  const clamped = Math.max(40, Math.min(98, Math.round(pct)));
  return Math.round((clamped / 100) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

function isDarkHex(hex: string): boolean {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) || 255;
  const g = parseInt(h.slice(2, 4), 16) || 255;
  const b = parseInt(h.slice(4, 6), 16) || 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 145;
}

async function uploadLineCardBgImage(
  dataUrl?: string | null,
  userId?: string | null
): Promise<string | undefined> {
  if (!dataUrl || !process.env.BLOB_READ_WRITE_TOKEN?.trim()) return undefined;
  const trimmed = dataUrl.trim();
  if (trimmed.startsWith("https://") && trimmed.length <= 2000) return trimmed;
  if (!trimmed.startsWith("data:image/")) return undefined;
  try {
    const parsed = parseImageDataUrl(trimmed);
    if (!parsed) return undefined;
    const hash = crypto
      .createHash("sha1")
      .update(parsed.buffer)
      .digest("hex")
      .slice(0, 12);
    const uid = (userId || "staff")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 24);
    const pathname = `line-card-bg/${uid}-${hash}.${parsed.ext}`;
    const blob = await put(pathname, parsed.buffer, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: parsed.contentType,
    });
    return blob.url.startsWith("https://") ? blob.url : undefined;
  } catch {
    return undefined;
  }
}

function buildCompactSubmissionFlex(input: {
  text: string;
  imageUrls: string[];
  pdfs: UploadedSubmissionPdf[];
  cardBg?: string;
  cardStyle?: LineCardStyleInput;
  bgImageUrl?: string;
  sender?: LineSenderObject;
}): LineMessageObject {
  const st = input.cardStyle;
  const bgMode = st?.bgMode ?? "solid";
  const solidBg = normalizeHexBg(st?.bgColor) || input.cardBg || "#FFFFFF";
  const gradStart = normalizeHexBg(st?.gradientStart) || "#0F172A";
  const gradEnd = normalizeHexBg(st?.gradientEnd) || "#312E81";
  const gradAngle = Math.max(0, Math.min(360, Math.round(st?.gradientAngle ?? 135)));
  const useImageBg = bgMode === "image" && Boolean(input.bgImageUrl);
  const useGradientBg = bgMode === "gradient";

  const requestedGlass = st?.glassStyle ?? (useImageBg ? "dark" : "none");
  const glassStyle = useImageBg && requestedGlass === "none" ? "dark" : requestedGlass;
  const glassAlpha = toAlphaHex(st?.glassOpacity ?? 78);

  const glassBaseHex =
    glassStyle === "dark"
      ? "#0F172A"
      : glassStyle === "violet"
      ? "#1E1B4B"
      : glassStyle === "light"
      ? "#FFFFFF"
      : "";

  const effectiveSurfaceHex = glassBaseHex
    ? glassBaseHex
    : useGradientBg
    ? gradStart
    : solidBg;
  const dark = isDarkHex(effectiveSurfaceHex);
  const textColor = dark ? "#F8FAFC" : "#1E293B";
  const mutedColor = dark ? "#CBD5E1" : "#64748B";
  const borderColor = normalizeHexColor(st?.borderColor);
  const borderWidthPx =
    borderColor && st?.borderWidth && st.borderWidth > 0
      ? `${Math.min(3, Math.max(1, Math.round(st.borderWidth)))}px`
      : undefined;
  const badgeText = (st?.badgeText ?? "").trim().slice(0, 28);

  const innerContents: Array<Record<string, unknown>> = [];

  if (badgeText) {
    innerContents.push({
      type: "box",
      layout: "horizontal",
      margin: "none",
      contents: [
        {
          type: "box",
          layout: "vertical",
          backgroundColor:
            borderColor && borderColor.length === 7
              ? `${borderColor}33`
              : dark
              ? "#FFFFFF22"
              : "#0F172A12",
          cornerRadius: "xl",
          paddingStart: "10px",
          paddingEnd: "10px",
          paddingTop: "3px",
          paddingBottom: "3px",
          flex: 0,
          contents: [
            {
              type: "text",
              text: badgeText,
              size: "xxs",
              weight: "bold",
              color: textColor,
            },
          ],
        },
      ],
    });
  }

  innerContents.push({
    type: "text",
    text: input.text.slice(0, 2000),
    wrap: true,
    size: "sm",
    color: textColor,
    lineSpacing: "4px",
    ...(badgeText ? { margin: "sm" } : {}),
  });

  if (input.imageUrls.length === 1) {
    innerContents.push({
      type: "image",
      url: input.imageUrls[0],
      size: "full",
      aspectRatio: "16:10",
      aspectMode: "cover",
      margin: "md",
      action: { type: "uri", uri: input.imageUrls[0] },
    });
  } else if (input.imageUrls.length >= 2) {
    const cols = input.imageUrls.length >= 5 ? 3 : 2;
    const aspectRatio = cols === 3 ? "1:1" : "4:3";
    const rows: Array<Record<string, unknown>> = [];

    for (let i = 0; i < input.imageUrls.length; i += cols) {
      const slice = input.imageUrls.slice(i, i + cols);
      const rowItems: Array<Record<string, unknown>> = slice.map((url) => ({
        type: "box",
        layout: "vertical",
        flex: 1,
        cornerRadius: "md",
        contents: [
          {
            type: "image",
            url,
            size: "full",
            aspectRatio,
            aspectMode: "cover",
            action: { type: "uri", uri: url },
          },
        ],
      }));
      while (rowItems.length < cols) {
        rowItems.push({ type: "filler", flex: 1 });
      }
      rows.push({
        type: "box",
        layout: "horizontal",
        spacing: "xs",
        contents: rowItems,
      });
    }

    innerContents.push({
      type: "box",
      layout: "vertical",
      spacing: "xs",
      margin: "md",
      contents: rows,
    });
    innerContents.push({
      type: "text",
      text: `แตะที่รูปเพื่อดูขนาดเต็ม (${input.imageUrls.length} รูป)`,
      size: "xxs",
      color: mutedColor,
      align: "end",
      margin: "xs",
    });
  }

  if (input.pdfs.length > 0) {
    innerContents.push({
      type: "separator",
      margin: "md",
      color: dark ? "#FFFFFF28" : "#0F172A1A",
    });
    for (const pdf of input.pdfs) {
      innerContents.push({
        type: "button",
        style: dark ? "primary" : "secondary",
        color: dark ? "#334155" : undefined,
        height: "sm",
        margin: "sm",
        action: {
          type: "uri",
          label: `PDF: ${pdf.name}`.slice(0, 40),
          uri: pdf.url,
        },
      });
    }
  }

  const contentLayer: Record<string, unknown> = glassBaseHex
    ? {
        type: "box",
        layout: "vertical",
        backgroundColor: `${glassBaseHex}${glassAlpha}`,
        borderColor: dark ? "#FFFFFF38" : "#0F172A1C",
        borderWidth: "1px",
        cornerRadius: "xl",
        paddingAll: "14px",
        contents: innerContents,
      }
    : {
        type: "box",
        layout: "vertical",
        paddingAll: "2px",
        contents: innerContents,
      };

  const bodyBox: Record<string, unknown> = {
    type: "box",
    layout: "vertical",
    paddingAll: "14px",
    cornerRadius: "lg",
    ...(borderColor && borderWidthPx
      ? { borderColor, borderWidth: borderWidthPx }
      : {}),
    ...(useGradientBg
      ? {
          background: {
            type: "linearGradient",
            angle: `${gradAngle}deg`,
            startColor: gradStart,
            endColor: gradEnd,
          },
        }
      : { backgroundColor: solidBg }),
    contents: useImageBg
      ? [
          {
            type: "image",
            url: input.bgImageUrl!,
            position: "absolute",
            offsetTop: "0px",
            offsetBottom: "0px",
            offsetStart: "0px",
            offsetEnd: "0px",
            size: "full",
            aspectMode: "cover",
            gravity: "center",
          },
          contentLayer,
        ]
      : [contentLayer],
  };

  const firstLine = input.text.split("\n")[0] || "สรุปส่งงาน";
  const altText = `${input.sender?.name ? `${input.sender.name}: ` : ""}${firstLine}`.slice(
    0,
    390
  );

  return {
    type: "flex",
    altText,
    contents: {
      type: "bubble",
      size: "mega",
      body: bodyBox,
    },
    ...(input.sender ? { sender: input.sender } : {}),
  };
}

export async function pushLineSubmission(input: {
  message: string;
  imageDataUrls?: string[];
  pdfs?: UploadedSubmissionPdf[];
  cardBg?: string;
  cardStyle?: LineCardStyleInput;
  sender?: {
    name?: string | null;
    iconUrl?: string | null;
    userId?: string | null;
  };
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
  const pdfs = Array.isArray(input.pdfs) ? input.pdfs.slice(0, 3) : [];

  const [resolvedSender, bgImageUrl, uploadOutcome] = await Promise.all([
    resolveLineSender(input.sender),
    input.cardStyle?.bgMode === "image"
      ? uploadLineCardBgImage(input.cardStyle.bgImageDataUrl, input.sender?.userId)
      : Promise.resolve(undefined),
    (async () => {
      const urls: string[] = [];
      let skipped = 0;
      if (rawImages.length > 0) {
        if (!status.hasBlobStorage) {
          skipped = rawImages.length;
        } else {
          const results = await Promise.allSettled(
            rawImages.map((dataUrl, idx) => uploadSubmissionImage(dataUrl, idx))
          );
          for (const r of results) {
            if (r.status === "fulfilled" && r.value) {
              urls.push(r.value);
            } else {
              skipped++;
            }
          }
        }
      }
      return { urls, skipped };
    })(),
  ]);

  const uploadedUrls = uploadOutcome.urls;
  const skippedImages = uploadOutcome.skipped;

  const safeCardBg = normalizeHexBg(input.cardStyle?.bgColor || input.cardBg);
  const hasCustomStyle = Boolean(
    (safeCardBg && safeCardBg !== "#FFFFFF") ||
      input.cardStyle?.bgMode === "gradient" ||
      (input.cardStyle?.bgMode === "image" && bgImageUrl) ||
      Boolean(input.cardStyle?.borderColor) ||
      Boolean(input.cardStyle?.badgeText?.trim()) ||
      (input.cardStyle?.glassStyle && input.cardStyle.glassStyle !== "none")
  );

  // Send 1 compact Flex bubble when images, PDFs, or a custom card style are used
  const allMessages: LineMessageObject[] =
    uploadedUrls.length > 0 || pdfs.length > 0 || hasCustomStyle
      ? [
          buildCompactSubmissionFlex({
            text,
            imageUrls: uploadedUrls,
            pdfs,
            cardBg: safeCardBg,
            cardStyle: input.cardStyle,
            bgImageUrl,
            sender: resolvedSender,
          }),
        ]
      : [
          {
            type: "text",
            text,
            ...(resolvedSender ? { sender: resolvedSender } : {}),
          },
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
