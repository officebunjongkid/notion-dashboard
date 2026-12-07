import { NextRequest, NextResponse } from "next/server";

interface MockupApiRequest {
  prompt?: string;
  brandName?: string;
  category?: string;
  primaryHex?: string;
  secondaryHex?: string;
  darkHex?: string;
  logoDataUrl?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as MockupApiRequest;
    const prompt = (body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        mode: "fallback",
        reason: "no_api_key",
      });
    }

    const model =
      process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";

    const systemPrompt = [
      `Create a realistic, clean commercial studio brand mockup photograph for the brand "${body.brandName || "Brand"}"${body.category ? ` in the ${body.category} industry` : ""}.`,
      `Scene request: ${prompt}.`,
      `Use brand colors: primary ${body.primaryHex || "#111316"}, secondary ${body.secondaryHex || "#64748B"}, dark ${body.darkHex || "#111316"}.`,
      `Apply the provided brand logo cleanly and naturally onto the physical item in crisp editorial photography lighting, realistic material texture and shadows, no random gibberish text artifacts.`,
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

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseModalities: ["IMAGE"],
        },
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        mode: "fallback",
        reason: "api_error",
      });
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
    if (!imagePart?.inlineData?.data) {
      return NextResponse.json({
        mode: "fallback",
        reason: "api_error",
      });
    }

    const mimeType = imagePart.inlineData.mimeType || "image/png";
    return NextResponse.json({
      mode: "gemini",
      imageDataUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
    });
  } catch {
    return NextResponse.json({
      mode: "fallback",
      reason: "api_error",
    });
  }
}
