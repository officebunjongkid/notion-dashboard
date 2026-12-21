import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessBrandTools } from "@/lib/rbac";

export const maxDuration = 60;

interface MockupApiRequest {
  prompt?: string;
  brandName?: string;
  category?: string;
  primaryHex?: string;
  secondaryHex?: string;
  darkHex?: string;
  logoDataUrl?: string;
  apiKey?: string;
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as MockupApiRequest;
    const prompt = (body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    const apiKey = (
      body.apiKey?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_API_KEY?.trim() ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
      ""
    );

    if (!apiKey) {
      return NextResponse.json({
        mode: "fallback",
        reason: "no_api_key",
        detail: "GEMINI_API_KEY is not set in Production environment variables.",
      });
    }

    const preferredModel = process.env.GEMINI_IMAGE_MODEL?.trim();
    const candidateModels = Array.from(
      new Set(
        [
          preferredModel,
          "gemini-2.5-flash-image",
          "gemini-3.1-flash-image-preview",
          "gemini-3-pro-image-preview",
        ].filter((m): m is string => Boolean(m))
      )
    );

    const systemPrompt = [
      `Create a realistic, high-end commercial studio brand mockup photograph for the brand "${body.brandName || "Brand"}"${body.category ? ` in the ${body.category} industry` : ""}.`,
      `Scene request: ${prompt}.`,
      `Use brand colors harmoniously: primary ${body.primaryHex || "#111316"}, secondary ${body.secondaryHex || "#64748B"}, dark ${body.darkHex || "#111316"}.`,
      `Apply the provided brand logo cleanly, accurately, and naturally onto the physical item with realistic printing/embossing texture, soft natural shadows, shallow depth of field, and editorial photography lighting. No random gibberish text artifacts.`,
    ].join(" ");

    const parts: Array<Record<string, unknown>> = [{ text: systemPrompt }];
    if (body.logoDataUrl && body.logoDataUrl.startsWith("data:image/")) {
      const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(
        body.logoDataUrl
      );
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }

    const attemptErrors: string[] = [];

    for (const model of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(55_000),
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"],
          },
        }),
      });

      if (!res.ok) {
        try {
          const errJson = (await res.json()) as {
            error?: { message?: string; status?: string };
          };
          const msg = errJson.error?.message || res.statusText;
          attemptErrors.push(`${model} (${res.status}): ${msg}`);
          // If quota/billing/permission error (429/403/400), stop trying more models and surface it clearly
          if (res.status === 429 || res.status === 403) {
            break;
          }
        } catch {
          attemptErrors.push(`${model} (${res.status}): ${res.statusText}`);
        }
        continue;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
      };

      const imagePart = data.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      );
      if (imagePart?.inlineData?.data) {
        const mimeType = imagePart.inlineData.mimeType || "image/png";
        return NextResponse.json({
          mode: "gemini",
          model,
          imageDataUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
        });
      }

      attemptErrors.push(`${model}: response contained no image data`);
    }

    return NextResponse.json({
      mode: "fallback",
      reason: "api_error",
      detail: attemptErrors[0] || "Unknown Gemini image error",
    });
  } catch (err) {
    return NextResponse.json({
      mode: "fallback",
      reason: "api_error",
      detail: err instanceof Error ? err.message : "Unexpected server error",
    });
  }
}
