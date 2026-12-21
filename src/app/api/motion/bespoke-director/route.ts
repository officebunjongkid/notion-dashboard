import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessBrandTools, canAccessVideoStudio } from "@/lib/rbac";
import {
  ASPECT_DIMENSIONS,
  type MotionAspectRatio,
} from "@/lib/brand/motion-engine";
import type { BrandColor } from "@/lib/brand/types";
import {
  synthesizeLocalBespokeComposition,
  type BespokeAiBeat,
  type BespokeAiComposition,
} from "@/lib/motion/bespoke-compiler";
import type { CuratedAssetCategory, StagedCiAsset } from "@/lib/motion/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface DirectorRequestBody {
  brandName: string;
  tagline?: string;
  palette: BrandColor[];
  values?: string[];
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  headingFont?: string;
  logoDataUrl?: string;
  logoSvgMarkup?: string;
  ciAssets?: Array<{
    name: string;
    dataUrl: string;
    category: CuratedAssetCategory;
  }>;
  creativeBrief?: string;
  editInstruction?: string;
  previousComposition?: BespokeAiComposition;
  clientApiKey?: string;
}

function extractInlineImage(
  dataUrl?: string
): { mimeType: string; data: string } | null {
  if (!dataUrl) return null;
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  // Skip huge images (> 3.5MB base64) to keep Gemini request snappy
  if (match[2].length > 3_500_000) return null;
  return { mimeType: match[1], data: match[2] };
}

export async function GET() {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessVideoStudio(user) && !canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const hasServerKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model =
    process.env.GEMINI_MOTION_MODEL?.trim() ||
    process.env.GEMINI_VISION_MODEL?.trim() ||
    "gemini-2.5-flash";
  return NextResponse.json({ hasServerKey, model });
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessVideoStudio(user) && !canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as DirectorRequestBody;
    if (!body?.brandName) {
      return NextResponse.json(
        { error: "Missing brandName" },
        { status: 400 }
      );
    }

    const aspectRatio: MotionAspectRatio =
      body.aspectRatio in ASPECT_DIMENSIONS ? body.aspectRatio : "4:5";
    const { width: W, height: H } = ASPECT_DIMENSIONS[aspectRatio];
    const durationSec = Math.max(6, Math.min(30, Number(body.durationSec) || 10));
    const palette = Array.isArray(body.palette) ? body.palette : [];
    const values = Array.isArray(body.values) ? body.values : [];
    const rawAssets = Array.isArray(body.ciAssets) ? body.ciAssets : [];

    const stagedFallbackAssets: StagedCiAsset[] = rawAssets.map((a, i) => ({
      name: a.name || `CI Asset ${i + 1}`,
      relPath: a.dataUrl,
      category: a.category || "mockup",
    }));

    const apiKey =
      process.env.GEMINI_API_KEY?.trim() || body.clientApiKey?.trim() || "";
    const model =
      process.env.GEMINI_MOTION_MODEL?.trim() ||
      process.env.GEMINI_VISION_MODEL?.trim() ||
      "gemini-2.5-flash";

    if (!apiKey) {
      const composition = synthesizeLocalBespokeComposition({
        brandName: body.brandName,
        tagline: body.tagline || "",
        palette,
        values,
        aspectRatio,
        durationSec,
        ciAssets: stagedFallbackAssets,
        logoSvgMarkup: body.logoSvgMarkup,
        creativeBrief: body.creativeBrief || body.editInstruction,
      });
      return NextResponse.json({
        composition,
        hasApiKey: false,
        fallbackReason: "no_api_key",
      });
    }

    const assetManifest = rawAssets
      .slice(0, 16)
      .map(
        (a, i) =>
          `- {{ASSET_${i}}}: "${a.name}" (category: ${a.category})`
      )
      .join("\n");

    const paletteManifest = palette
      .map((p) => `${p.name || p.role}: ${p.hex}`)
      .join(", ");

    const isTall = H / W > 1.35;
    const isWide = W / H > 1.35;

    const editSection =
      body.editInstruction && body.previousComposition
        ? `
ITERATIVE EDIT REQUEST FROM USER:
"${body.editInstruction}"

PREVIOUS COMPOSITION TO MODIFY (preserve untouched beats, upgrade/change what the user requested):
${JSON.stringify({
  brandDna: body.previousComposition.brandDna,
  bg: body.previousComposition.bg,
  beats: body.previousComposition.beats,
})}
`
        : "";

    const prompt = `You are a world-class After Effects & HyperFrames Creative Director designing a 100% BESPOKE brand identity showreel tailored exclusively to this specific brand (NOT a generic template).

BRAND INPUT:
- Brand Name: "${body.brandName}"
- Tagline: "${body.tagline || "Visual Identity"}"
- Palette: ${paletteManifest || "#111316, #F97126, #F5F4F0"}
- Brand Keywords / Values: ${values.join(", ") || "Identity, Craft, Modern"}
- Font Family: "${body.headingFont || "Outfit"}" (use var(--font-head), var(--font-body), var(--font-mono))
- Canvas Size: ${W}x${H}px (${aspectRatio} — ${isTall ? "VERTICAL 9:16: keep safe margins >= 70px X and 140px Y, stack vertically!" : isWide ? "LANDSCAPE 16:9: wide horizontal choreography!" : "PORTRAIT 4:5: balanced editorial framing!"})
- Total Duration: ${durationSec} seconds
${body.creativeBrief ? `- User Creative Brief: "${body.creativeBrief}"` : ""}

AVAILABLE REAL BRAND ASSETS (YOU MUST FEATURE THESE REAL ASSETS PROMINENTLY ACROSS THE BEATS!):
- {{LOGO_FULL}}, {{LOGO_LIGHT}}, {{LOGO_DARK}}, {{SECONDARY_LOGO}}
${assetManifest || "- (No mockup assets uploaded; focus on bespoke typography, SVG motifs, and color choreography)"}

${editSection}

STRICT TECHNICAL CONTRACT (HyperFrames + GSAP 3.15):
1. Return ONLY valid JSON (no markdown fences) matching this schema:
{
  "brandDna": {
    "archetype": "2-4 word bespoke archetype e.g. Warm Artisanal Coffee Craft",
    "moodTh": "สรุปมู้ดแอนด์โทนภาษาไทย 1 ประโยค",
    "moodEn": "1 sentence English mood description",
    "pacing": "cinematic" | "snappy" | "hyper",
    "visualDirectionTh": "อธิบายแนวทางภาพและการจัดวางเฉพาะแบรนด์นี้เป็นภาษาไทย 1-2 ประโยค",
    "visualDirectionEn": "1-2 sentence bespoke visual direction in English",
    "keyTakeaways": ["keyword1", "keyword2", "keyword3"]
  },
  "bg": "#hex",
  "extraCss": "optional CSS rules",
  "beats": [
    {
      "id": "b1",
      "label": "Short English Shot Title",
      "labelTh": "ชื่อช็อตภาษาไทยสั้นๆ",
      "duration": 2.0,
      "html": "<div class='abs-fill' style='...'>...</div>",
      "js": "tl.fromTo('#b1-el', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: d * 0.5, ease: 'expo.out' }, s);"
    }
  ]
}
2. Create 5 to 7 distinct, high-craft After-Effects-grade beats whose durations sum to ${durationSec}s.
3. Design bespoke inline SVGs (custom geometric shapes, organic contours, architectural grids, decorative seals, kinetic frames) that match THIS brand's exact personality from the attached images!
4. For EVERY beat's "js":
   - Variables ALREADY in scope: \`tl\` (master GSAP timeline), \`s\` (this beat's start time in seconds), \`d\` (this beat's duration in seconds).
   - ALWAYS position every tween using \`s\` and fractions of \`d\` (e.g., \`s\`, \`s + d * 0.15\`, \`duration: d * 0.5\`) — NEVER use hardcoded absolute seconds!
   - Use UNIQUE element IDs prefixed with the beat id (e.g. \`#b1-logo\`, \`#b2-card0\`).
   - NEVER use \`<script>\` tags or inline \`on*=\` attributes in \`html\`.
5. For layout safety:
   - Never let text overflow ${W}px horizontally! Use sensible font sizes, \`max-width: 88%\`, and \`object-fit: contain\` for Brand Book/Guideline document pages (category \`brand-comm\`/\`logo\`) vs \`object-fit: cover\` for photography/mockups.
   - Make sure at least 50% of beats showcase the real \`{{ASSET_i}}\` images + \`{{LOGO_*}}\`!`;

    // Attach logo + up to 3 sampled CI images for Gemini Vision
    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [{ text: prompt }];

    const logoImg = extractInlineImage(body.logoDataUrl);
    if (logoImg) parts.push({ inlineData: logoImg });

    let attachedCount = 0;
    for (const asset of rawAssets) {
      if (attachedCount >= 3) break;
      const parsed = extractInlineImage(asset.dataUrl);
      if (parsed) {
        parts.push({ inlineData: parsed });
        attachedCount++;
      }
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const gemRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.72,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!gemRes.ok) {
      const errText = await gemRes.text().catch(() => "");
      const fallback = synthesizeLocalBespokeComposition({
        brandName: body.brandName,
        tagline: body.tagline || "",
        palette,
        values,
        aspectRatio,
        durationSec,
        ciAssets: stagedFallbackAssets,
        logoSvgMarkup: body.logoSvgMarkup,
        creativeBrief: body.creativeBrief || body.editInstruction,
      });
      return NextResponse.json({
        composition: fallback,
        hasApiKey: true,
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

    const parsed = JSON.parse(cleaned) as Partial<BespokeAiComposition>;
    if (!Array.isArray(parsed.beats) || parsed.beats.length < 2) {
      throw new Error("Gemini returned fewer than 2 valid beats");
    }

    const validatedBeats: BespokeAiBeat[] = parsed.beats.map((b, idx) => ({
      id: (b.id || `b${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, ""),
      label: b.label || `Scene ${idx + 1}`,
      labelTh: b.labelTh || `ฉากที่ ${idx + 1}`,
      start: 0,
      duration: Math.max(0.6, Number(b.duration) || durationSec / parsed.beats!.length),
      html: String(b.html || ""),
      js: String(b.js || ""),
    }));

    const composition: BespokeAiComposition = {
      mode: "gemini-vision",
      modelUsed: model,
      brandDna: {
        archetype: parsed.brandDna?.archetype || "Bespoke Brand Identity",
        moodTh: parsed.brandDna?.moodTh || "ออกแบบเฉพาะตัวตามอัตลักษณ์แบรนด์",
        moodEn: parsed.brandDna?.moodEn || "Tailored bespoke brand identity motion",
        pacing:
          parsed.brandDna?.pacing === "cinematic" ||
          parsed.brandDna?.pacing === "hyper"
            ? parsed.brandDna.pacing
            : "snappy",
        visualDirectionTh:
          parsed.brandDna?.visualDirectionTh ||
          "สร้างจังหวะและการจัดวางใหม่เฉพาะแบรนด์นี้จากไฟล์ CI จริง",
        visualDirectionEn:
          parsed.brandDna?.visualDirectionEn ||
          "Custom choreography generated directly from the brand's real CI assets",
        keyTakeaways: Array.isArray(parsed.brandDna?.keyTakeaways)
          ? parsed.brandDna!.keyTakeaways.slice(0, 5)
          : values.slice(0, 4),
      },
      bg: parsed.bg || "#0E1013",
      extraCss: parsed.extraCss || "",
      beats: validatedBeats,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({
      composition,
      hasApiKey: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Bespoke AI Motion Director error",
      },
      { status: 500 }
    );
  }
}
