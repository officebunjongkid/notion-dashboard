import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessBrandTools } from "@/lib/rbac";

export const maxDuration = 60;

interface AnalyzeApiRequest {
  brandName?: string;
  description?: string;
  primaryHex?: string;
  paletteHexes?: string[];
  logoPngDataUrl?: string;
  isSvg?: boolean;
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as AnalyzeApiRequest;
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        mode: "fallback",
        reason: "no_api_key",
      });
    }

    const model =
      process.env.GEMINI_VISION_MODEL?.trim() || "gemini-2.5-flash";

    const match = body.logoPngDataUrl
      ? /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(
          body.logoPngDataUrl
        )
      : null;

    if (!match) {
      return NextResponse.json({
        mode: "fallback",
        reason: "missing_raster_image",
      });
    }

    const promptText = `You are a senior brand identity director. Inspect this logo image for "${
      body.brandName || "Brand"
    }".
Brand context: ${body.description || "Creative brand"}.
Primary color: ${body.primaryHex || "#111316"}. Palette: ${(
      body.paletteHexes ?? []
    ).join(", ")}.
Source format: ${body.isSvg ? "Vector SVG" : "Raster PNG"}.

Return ONLY a valid JSON object matching this exact structure (no markdown):
{
  "overallScore": 85,
  "summaryTh": "สรุปจุดแข็งและภาพรวมโลโก้ภาษาไทยกระชับ 1-2 ประโยค",
  "summaryEn": "Concise 1-2 sentence overall logo verdict in English.",
  "suggestedTaglineTh": "สโลแกนสั้นๆ ภาษาไทย",
  "suggestedTaglineEn": "Short English brand tagline",
  "lockupType": "Combination | Wordmark | Symbol | Emblem | Monogram",
  "styleTags": ["Geometric", "Minimal", "Modern"],
  "symbolsRecognized": ["icon or visual motif seen in the logo"],
  "legibleText": "Exact text/wordmark visible in the logo or None",
  "spellingCheckTh": "ตรวจคำสะกดในโลโก้ (เช่น ถูกต้องชัดเจน หรือ พบคำสะกดน่าสงสัย)",
  "spellingCheckEn": "Spelling & typography legibility note",
  "misinterpretationNoteTh": "เช็กความเสี่ยงในการตีความผิด/รูปทรงชวนเข้าใจผิด",
  "misinterpretationNoteEn": "Check for any unintended shapes or visual misinterpretations",
  "metrics": [
    { "key": "scalability", "score": 88, "noteTh": "สั้นๆ", "noteEn": "Short note" },
    { "key": "contrast", "score": 86, "noteTh": "สั้นๆ", "noteEn": "Short note" },
    { "key": "harmony", "score": 84, "noteTh": "สั้นๆ", "noteEn": "Short note" },
    { "key": "balance", "score": 85, "noteTh": "สั้นๆ", "noteEn": "Short note" }
  ],
  "preserveTh": ["จุดแข็งที่ควรเก็บไว้ 1", "จุดแข็งที่ควรเก็บไว้ 2"],
  "preserveEn": ["Strength to preserve 1", "Strength to preserve 2"],
  "fixItems": [
    {
      "id": "fix-1",
      "priority": "medium",
      "effort": "low",
      "titleTh": "สิ่งที่ควรปรับ",
      "titleEn": "Suggested refinement",
      "detailTh": "คำอธิบายสั้น",
      "detailEn": "Short detail"
    }
  ]
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: promptText },
              {
                inlineData: {
                  mimeType: match[1],
                  data: match[2],
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.3,
        },
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        mode: "fallback",
        reason: "api_error",
      });
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    return NextResponse.json({
      mode: "gemini",
      data: parsed,
    });
  } catch {
    return NextResponse.json({
      mode: "fallback",
      reason: "api_error",
    });
  }
}
