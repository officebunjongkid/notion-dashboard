import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessVideoStudio } from "@/lib/rbac";
import {
  computeTargetShotCount,
  synthesizeOfflineStoryboard,
  type ScriptPacing,
  type ScriptTone,
} from "@/lib/video/script-fallback";
import {
  VIDEO_ASPECT_DIMENSIONS,
  type MotionStyle,
  type SceneSectionType,
  type VideoAspectRatio,
  type VideoScriptResponse,
  type VideoScriptSceneDraft,
} from "@/types/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ScriptRequestBody {
  brief?: string;
  aspectRatio?: VideoAspectRatio;
  durationSec?: number;
  tone?: ScriptTone;
  pacing?: ScriptPacing;
  shotCount?: number;
  language?: "th" | "en";
  brandName?: string;
  projectTitle?: string;
  clientApiKey?: string;
}

const VALID_MOTIONS: readonly MotionStyle[] = [
  "ken-burns-in",
  "ken-burns-out",
  "pan-left",
  "pan-right",
  "static",
  "text-card",
];

const VALID_SECTIONS: readonly SceneSectionType[] = ["hook", "body", "cta"];

function getModelName(): string {
  return (
    process.env.GEMINI_VIDEO_MODEL?.trim() ||
    process.env.GEMINI_MOTION_MODEL?.trim() ||
    process.env.GEMINI_VISION_MODEL?.trim() ||
    "gemini-2.5-flash"
  );
}

function normalizeAspectRatio(value: unknown): VideoAspectRatio {
  if (typeof value === "string" && value in VIDEO_ASPECT_DIMENSIONS) {
    return value as VideoAspectRatio;
  }
  return "9:16";
}

function normalizeDuration(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 30;
  return Math.max(10, Math.min(120, Math.round(num)));
}

function normalizePacing(value: unknown): ScriptPacing {
  if (value === "fast" || value === "cinematic" || value === "standard") {
    return value;
  }
  return "standard";
}

export async function GET() {
  const auth = await requireApiUser(
    canAccessVideoStudio,
    "Forbidden: Video Studio จำกัดเฉพาะผู้มีสิทธิ์"
  );
  if (auth.response) return auth.response;

  return NextResponse.json({
    hasServerKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: getModelName(),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessVideoStudio,
    "Forbidden: Video Studio จำกัดเฉพาะผู้มีสิทธิ์"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as ScriptRequestBody;
    const brief = typeof body.brief === "string" ? body.brief.trim() : "";

    if (!brief) {
      return NextResponse.json(
        { error: "กรุณาระบุบรีฟหรือหัวข้อวิดีโอ" },
        { status: 400 }
      );
    }

    const aspectRatio = normalizeAspectRatio(body.aspectRatio);
    const durationSec = normalizeDuration(body.durationSec);
    const pacing = normalizePacing(body.pacing);
    const shotCount =
      typeof body.shotCount === "number" && Number.isFinite(body.shotCount)
        ? body.shotCount
        : undefined;
    const targetShots = computeTargetShotCount(durationSec, pacing, shotCount);

    const tone: ScriptTone =
      body.tone &&
      ["energetic", "professional", "luxury", "storytelling", "minimal"].includes(
        body.tone
      )
        ? body.tone
        : "energetic";
    const language: "th" | "en" = body.language === "en" ? "en" : "th";
    const brandName =
      typeof body.brandName === "string" ? body.brandName.trim() : "";
    const projectTitle =
      typeof body.projectTitle === "string" ? body.projectTitle.trim() : "";

    const fallbackParams = {
      brief,
      aspectRatio,
      durationSec,
      tone,
      pacing,
      shotCount,
      language,
      brandName,
      projectTitle,
    };

    const apiKey =
      process.env.GEMINI_API_KEY?.trim() || body.clientApiKey?.trim() || "";
    const model = getModelName();

    if (!apiKey) {
      return NextResponse.json({
        ...synthesizeOfflineStoryboard(fallbackParams),
        fallbackReason: "no_api_key",
      });
    }

    const prompt = `You are a Senior Creative Director & Video Scriptwriter at a Thai creative agency (BUNJONGKID).
Break down the user's video brief into a tight, production-ready multi-shot storyboard with Hook / Body / CTA structure.

INPUT:
- Brief: "${brief}"
- Aspect Ratio: ${aspectRatio} (${aspectRatio === "9:16" ? "Vertical Reels/TikTok" : aspectRatio === "16:9" ? "Landscape YouTube/Presentation" : "Square Social"})
- Target Total Duration: ${durationSec} seconds
- Target Shot Count: ${targetShots} visual shots (pacing: ${pacing})
- Tone: ${tone}
- Voiceover & Subtitle Language: ${language === "th" ? "Natural spoken Thai (ภาษาไทยพูดเป็นธรรมชาติ กระชับ อ่านพากย์ง่าย)" : "Natural spoken English"}
- Brand / Project: ${brandName || projectTitle || "BUNJONGKID"}

REQUIREMENTS:
1. Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "title": "Short project video title",
  "scenes": [
    {
      "id": "scene-1",
      "sectionType": "hook" | "body" | "cta",
      "label": "Short scene label e.g. Hook · เปิดคลิป",
      "durationSec": 3.5,
      "headline": "Short punchy on-screen headline (<= 6 words)",
      "voiceover": "Spoken script for TTS voiceover (fits durationSec comfortably at ~3.5 words/sec)",
      "subtitle": "Readable on-screen subtitle line (<= 14 words)",
      "visualPrompt": "Detailed English prompt for video/image generation specifying exact camera framing (Wide / Medium / Close-Up / Macro / Tracking / Overhead), subject, lighting, movement",
      "motionPreset": "ken-burns-in" | "ken-burns-out" | "pan-left" | "pan-right" | "static" | "text-card",
      "bgColor": "#0D111A",
      "accentColor": "#4B8BF5"
    }
  ]
}
2. Create exactly ${targetShots} distinct visual shots: Shot 1 = Hook, Shots 2..${targetShots - 1} = Body (varied camera framing and beat per shot), Final Shot = CTA.
3. Sum of durationSec across all ${targetShots} shots should match ${durationSec}s closely (each shot 2.0–6.0s).
4. Vary camera framing and motionPreset across consecutive shots so the edit feels dynamic and commercial-grade.
5. Keep voiceover free of stage directions or brackets like [music] so Edge TTS can read it directly.`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const gemRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!gemRes.ok) {
      const errText = await gemRes.text().catch(() => "");
      return NextResponse.json({
        ...synthesizeOfflineStoryboard(fallbackParams),
        fallbackReason: `gemini_http_${gemRes.status}: ${errText.slice(0, 140)}`,
      });
    }

    const gemJson = (await gemRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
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

    const parsed = JSON.parse(cleaned) as {
      title?: string;
      scenes?: Array<Partial<VideoScriptSceneDraft>>;
    };

    if (!Array.isArray(parsed.scenes) || parsed.scenes.length < 2) {
      return NextResponse.json({
        ...synthesizeOfflineStoryboard(fallbackParams),
        fallbackReason: "invalid_gemini_schema",
      });
    }

    const normalizedScenes: VideoScriptSceneDraft[] = parsed.scenes.map(
      (s, idx) => {
        const sectionType: SceneSectionType =
          s.sectionType && VALID_SECTIONS.includes(s.sectionType)
            ? s.sectionType
            : idx === 0
            ? "hook"
            : idx === parsed.scenes!.length - 1
            ? "cta"
            : "body";
        const motionPreset: MotionStyle =
          s.motionPreset && VALID_MOTIONS.includes(s.motionPreset)
            ? s.motionPreset
            : idx % 2 === 0
            ? "ken-burns-in"
            : "pan-right";
        const rawDur = Number(s.durationSec);
        return {
          id: `scene-${idx + 1}`,
          sectionType,
          label:
            typeof s.label === "string" && s.label.trim()
              ? s.label.trim()
              : `${sectionType.toUpperCase()} · Shot ${idx + 1}`,
          durationSec:
            Number.isFinite(rawDur) && rawDur >= 1.5 && rawDur <= 25
              ? Math.round(rawDur * 10) / 10
              : 3.5,
          headline:
            typeof s.headline === "string" ? s.headline.trim() : `Shot ${idx + 1}`,
          voiceover: typeof s.voiceover === "string" ? s.voiceover.trim() : "",
          subtitle:
            typeof s.subtitle === "string" && s.subtitle.trim()
              ? s.subtitle.trim()
              : typeof s.voiceover === "string"
              ? s.voiceover.trim()
              : "",
          visualPrompt:
            typeof s.visualPrompt === "string" && s.visualPrompt.trim()
              ? s.visualPrompt.trim()
              : `Cinematic ${aspectRatio} shot for ${brandName || "brand"}, ${brief}`,
          motionPreset,
          bgColor:
            typeof s.bgColor === "string" && /^#[0-9a-fA-F]{6}$/.test(s.bgColor)
              ? s.bgColor
              : "#0D111A",
          accentColor:
            typeof s.accentColor === "string" &&
            /^#[0-9a-fA-F]{6}$/.test(s.accentColor)
              ? s.accentColor
              : "#4B8BF5",
        };
      }
    );

    const responsePayload: VideoScriptResponse = {
      title:
        typeof parsed.title === "string" && parsed.title.trim()
          ? parsed.title.trim()
          : projectTitle || `${brandName || "Video"} Storyboard`,
      aspectRatio,
      mode: "gemini",
      modelUsed: model,
      scenes: normalizedScenes,
    };

    return NextResponse.json(responsePayload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Script generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
