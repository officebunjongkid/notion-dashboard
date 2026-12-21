import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessVideoStudio } from "@/lib/rbac";
import {
  VALID_AI_EDIT_TARGETS,
  applyOfflineAiEdit,
  buildGeminiEditPrompt,
  finalizeAiEditResponse,
} from "@/lib/video/ai-edit-engine";
import type {
  AiEditScope,
  AiEditTarget,
  VideoAiEditRequest,
} from "@/types/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VALID_SCOPES: readonly AiEditScope[] = ["scene", "split_here", "all_scenes"];

function getModelName(): string {
  return (
    process.env.GEMINI_VIDEO_MODEL?.trim() ||
    process.env.GEMINI_MOTION_MODEL?.trim() ||
    process.env.GEMINI_VISION_MODEL?.trim() ||
    "gemini-2.5-flash"
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessVideoStudio,
    "Forbidden: Video Studio จำกัดเฉพาะผู้มีสิทธิ์"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Partial<VideoAiEditRequest>;

    const instruction =
      typeof body.instruction === "string" ? body.instruction.trim() : "";
    if (!instruction) {
      return NextResponse.json(
        { error: "กรุณาพิมพ์คำสั่งให้ AI ปรับแก้" },
        { status: 400 }
      );
    }
    if (instruction.length > 1500) {
      return NextResponse.json(
        { error: "คำสั่งยาวเกินไป (สูงสุด 1,500 ตัวอักษร)" },
        { status: 400 }
      );
    }

    const targets = Array.isArray(body.targets)
      ? (Array.from(new Set(body.targets)).filter((t): t is AiEditTarget =>
          (VALID_AI_EDIT_TARGETS as readonly string[]).includes(t)
        ))
      : [];
    if (targets.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกอย่างน้อย 1 หัวข้อที่ต้องการให้ AI ปรับแก้" },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.scenes) || body.scenes.length === 0) {
      return NextResponse.json(
        { error: "ไม่พบซีนใน Timeline" },
        { status: 400 }
      );
    }
    if (body.scenes.length > 60) {
      return NextResponse.json(
        { error: "จำนวนซีนมากเกินไป" },
        { status: 400 }
      );
    }

    const sceneIndex = Math.round(Number(body.sceneIndex));
    if (
      !Number.isFinite(sceneIndex) ||
      sceneIndex < 0 ||
      sceneIndex >= body.scenes.length
    ) {
      return NextResponse.json(
        { error: "ตำแหน่งซีนไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const scope: AiEditScope = VALID_SCOPES.includes(body.scope as AiEditScope)
      ? (body.scope as AiEditScope)
      : "scene";

    if (!body.overlay || !body.bgm) {
      return NextResponse.json(
        { error: "ข้อมูล overlay/bgm ไม่ครบ" },
        { status: 400 }
      );
    }

    const req: VideoAiEditRequest = {
      instruction,
      playheadSec: Number(body.playheadSec) || 0,
      sceneIndex,
      sceneElapsedSec: Number(body.sceneElapsedSec) || 0,
      scope,
      targets,
      aspectRatio: body.aspectRatio ?? "9:16",
      scenes: body.scenes,
      overlay: body.overlay,
      bgm: body.bgm,
    };

    const apiKey =
      process.env.GEMINI_API_KEY?.trim() ||
      (typeof body.clientApiKey === "string" ? body.clientApiKey.trim() : "");

    if (!apiKey) {
      return NextResponse.json(applyOfflineAiEdit(req, "no_api_key"));
    }

    const model = getModelName();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const gemRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildGeminiEditPrompt(req) }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!gemRes.ok) {
        const errText = await gemRes.text().catch(() => "");
        return NextResponse.json(
          applyOfflineAiEdit(
            req,
            `gemini_http_${gemRes.status}: ${errText.slice(0, 120)}`
          )
        );
      }

      const gemJson = (await gemRes.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText =
        gemJson.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim() || "";
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const parsed = JSON.parse(cleaned) as Record<string, unknown>;
      return NextResponse.json(
        finalizeAiEditResponse(parsed, req, {
          mode: "gemini",
          modelUsed: model,
        })
      );
    } catch (err) {
      return NextResponse.json(
        applyOfflineAiEdit(
          req,
          `gemini_error: ${err instanceof Error ? err.message : "unknown"}`
        )
      );
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AI edit failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
