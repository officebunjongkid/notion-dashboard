import { NextRequest, NextResponse } from "next/server";
import { toBangkokDateIso } from "@/lib/date";
import { replyLineText, verifyLineSignature } from "@/lib/line";
import {
  formatLineNotionReply,
  parseLineNotionCommand,
} from "@/lib/line-notion-commands";
import { getDashboardData } from "@/lib/notion";

export const dynamic = "force-dynamic";

interface LineWebhookEvent {
  type?: string;
  replyToken?: string;
  source?: {
    type?: "user" | "group" | "room";
    groupId?: string;
    roomId?: string;
    userId?: string;
  };
  message?: {
    type?: string;
    text?: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-line-signature");

    if (!verifyLineSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || "{}") as {
      events?: LineWebhookEvent[];
    };
    const events = Array.isArray(payload.events) ? payload.events : [];

    for (const event of events) {
      const groupId = event.source?.groupId;
      const roomId = event.source?.roomId;
      const targetId = groupId || roomId;

      if (event.type === "join" && targetId) {
        console.info(`[LINE Webhook] Bot joined ${event.source?.type}: ${targetId}`);
        if (event.replyToken) {
          await replyLineText(
            event.replyToken,
            `เชื่อมต่อบอทส่งงานเรียบร้อยครับ\n\nGroup ID ของห้องนี้:\n${targetId}\n\nนำค่านี้ไปใส่ใน LINE_GROUP_ID ได้เลย`
          );
        }
        continue;
      }

      if (
        event.type === "message" &&
        event.message?.type === "text" &&
        event.replyToken
      ) {
        const cmd = event.message.text?.trim().toLowerCase();
        if (cmd === "/groupid" || cmd === "!groupid") {
          const reply = targetId
            ? `Group ID ของห้องนี้คือ:\n${targetId}`
            : `ห้องนี้เป็นแชทส่วนตัว (User ID):\n${event.source?.userId ?? "-"}`;
          console.info(`[LINE Webhook] /groupid requested -> ${targetId ?? event.source?.userId}`);
          await replyLineText(event.replyToken, reply);
          continue;
        }

        const notionCmd = parseLineNotionCommand(event.message.text);
        if (notionCmd) {
          const allowedGroupId = process.env.LINE_GROUP_ID?.trim();
          if (!allowedGroupId || targetId !== allowedGroupId) {
            // Fail-closed: require LINE_GROUP_ID to prevent leaking Notion data to external chats
            continue;
          }
          try {
            const todayIso = toBangkokDateIso(new Date().toISOString());
            const data =
              notionCmd.kind === "help" ? null : await getDashboardData();
            const reply = formatLineNotionReply(notionCmd, data, todayIso);
            await replyLineText(event.replyToken, reply);
          } catch (cmdErr) {
            console.error("[LINE Webhook] Notion command failed:", cmdErr);
            await replyLineText(
              event.replyToken,
              "ขออภัยครับ ดึงข้อมูลจาก Notion ไม่สำเร็จชั่วคราว กรุณาลองใหม่อีกครั้ง"
            );
          }
        }
      }
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "line-webhook" });
}
