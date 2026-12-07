import { getContrastRatio } from "./color-engine";
import { loadImageElement } from "./logo-processor";
import { recommendFontPairing } from "./typography";
import type {
  BrandAnalysisInput,
  BrandAnalysisProvider,
  BrandAnalysisResult,
  BrandFixItem,
  DeliveryCheckItem,
  LogoReviewMetric,
} from "./types";

function clampScore(val: number): number {
  return Math.max(45, Math.min(98, Math.round(val)));
}

async function measureCanvasMetrics(dataUrl: string): Promise<{
  fillRatio: number;
  aspectRatio: number;
  edgeClarity: number;
}> {
  try {
    const img = await loadImageElement(dataUrl);
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { fillRatio: 0.45, aspectRatio: 1, edgeClarity: 0.8 };

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let opaque = 0;
    let transitions = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const a = data[idx + 3] > 64 ? 1 : 0;
        opaque += a;
        if (x > 0) {
          const prevA = data[(y * size + (x - 1)) * 4 + 3] > 64 ? 1 : 0;
          if (a !== prevA) transitions += 1;
        }
      }
    }

    const fillRatio = opaque / (size * size);
    const aspectRatio = (img.width || 1) / (img.height || 1);
    const edgeClarity = Math.min(1, 1 - Math.abs(transitions / (size * size) - 0.12) * 2.2);
    return { fillRatio, aspectRatio, edgeClarity };
  } catch {
    return { fillRatio: 0.45, aspectRatio: 1, edgeClarity: 0.8 };
  }
}

export const clientSideBrandAnalyzer: BrandAnalysisProvider = {
  id: "client-canvas-v1",
  async analyze(input: BrandAnalysisInput): Promise<BrandAnalysisResult> {
    const { logo, palette, brandName, description } = input;
    const primary = palette[0]?.hex ?? "#4B8BF5";
    const secondary = palette[1]?.hex ?? "#8B5CF6";
    const dark = palette.find((c) => c.role === "dark")?.hex ?? "#111316";
    const light = palette.find((c) => c.role === "light")?.hex ?? "#F8FAFC";

    const { fillRatio, aspectRatio, edgeClarity } = await measureCanvasMetrics(
      logo.variants.full
    );

    const scalabilityScore = clampScore(
      (logo.isSvg ? 92 : 76) -
        (fillRatio < 0.08 ? 14 : 0) +
        edgeClarity * 6
    );

    const contrastOnLight = getContrastRatio(primary, light);
    const contrastOnDark = getContrastRatio(primary, dark);
    const bestContrast = Math.max(contrastOnLight, contrastOnDark);
    const contrastScore = clampScore(
      58 + Math.min(36, bestContrast * 5.2)
    );

    const harmonyScore = clampScore(
      primary !== secondary ? 88 : 74
    );

    const aspectDeviation = Math.abs(Math.log(Math.max(0.25, Math.min(4, aspectRatio))));
    const balanceScore = clampScore(93 - aspectDeviation * 18);

    const overallScore = Math.round(
      (scalabilityScore + contrastScore + harmonyScore + balanceScore) / 4
    );

    const metrics: LogoReviewMetric[] = [
      {
        key: "scalability",
        labelTh: "ความคมชัดเมื่อย่อขนาด (Scalability)",
        labelEn: "Scalability & Favicon Readiness",
        score: scalabilityScore,
        noteTh: logo.isSvg
          ? "ไฟล์ Vector SVG คมชัดทุกระดับ ตั้งแต่ Favicon 16px จนถึงป้ายบิลบอร์ด"
          : "ไฟล์ Raster PNG แนะนำใช้ความละเอียด 1024px+ สำหรับงานพิมพ์ขนาดใหญ่",
        noteEn: logo.isSvg
          ? "Vector SVG scales cleanly from 16px favicons to large-format print."
          : "Raster source detected; 1024px+ exports are generated for crisp delivery.",
      },
      {
        key: "contrast",
        labelTh: "ความต่างสีและจุดเด่น (Contrast)",
        labelEn: "Contrast & Legibility",
        score: contrastScore,
        noteTh: `ค่า Contrast สูงสุดของสีหลักอยู่ที่ ${bestContrast.toFixed(1)}:1 พร้อมใช้งานบนพื้นขาวและพื้นเข้ม`,
        noteEn: `Primary color reaches ${bestContrast.toFixed(1)}:1 peak contrast across light/dark surfaces.`,
      },
      {
        key: "harmony",
        labelTh: "ความกลมกลืนของชุดสี (Color Harmony)",
        labelEn: "Palette Harmony",
        score: harmonyScore,
        noteTh: "ชุดสี 6 เฉดสมดุลทั้งสีหลัก สีเสริม และสีพื้นสำหรับ UI และสิ่งพิมพ์",
        noteEn: "6-swatch system balances brand anchor tones with usable UI neutrals.",
      },
      {
        key: "balance",
        labelTh: "สัดส่วนและองค์ประกอบ (Visual Balance)",
        labelEn: "Proportion & Composition",
        score: balanceScore,
        noteTh:
          aspectRatio > 1.8 || aspectRatio < 0.55
            ? "สัดส่วนแนวยาว แนะนำใช้เวอร์ชันไอคอนสี่เหลี่ยมจัตุรัสสำหรับ App Icon"
            : "สัดส่วนสมดุล จัดวางกึ่งกลางได้ดีทั้ง Avatar, Favicon และหัวกระดาษ",
        noteEn:
          aspectRatio > 1.8 || aspectRatio < 0.55
            ? "Wide/tall mark; square safe-padding is applied for app icons & avatars."
            : "Well-proportioned mark that centers cleanly in avatars and app icons.",
      },
    ];

    const recommendedFontId = recommendFontPairing(description, primary);
    const cleanName = brandName.trim() || "Brand";

    const preserveTh: string[] = [];
    const preserveEn: string[] = [];
    if (logo.isSvg) {
      preserveTh.push("โครงสร้างไฟล์ Vector (SVG) คมชัดทุกขนาด ไม่แตกเมื่อขยายใหญ่");
      preserveEn.push("Clean vector SVG geometry scales sharply to any print or digital size.");
    }
    if (bestContrast >= 4.5) {
      preserveTh.push(`ค่า Contrast สีหลัก ${bestContrast.toFixed(1)}:1 ผ่านเกณฑ์ WCAG AA ชัดเจน`);
      preserveEn.push(`Primary color hits ${bestContrast.toFixed(1)}:1 WCAG AA contrast.`);
    }
    if (aspectRatio >= 0.65 && aspectRatio <= 1.65) {
      preserveTh.push("สัดส่วนโลโก้สมดุล จัดวางในกรอบสี่เหลี่ยมจัตุรัส/วงกลมได้พอดี");
      preserveEn.push("Balanced aspect ratio fits cleanly inside square avatars and favicons.");
    }
    if (preserveTh.length === 0) {
      preserveTh.push("โทนสีหลักมีความเป็นเอกลักษณ์และแยกตัวตนแบรนด์ได้ชัดเจน");
      preserveEn.push("Distinct primary color anchor gives clear visual recognition.");
    }

    const fixItems: BrandFixItem[] = [];
    if (!logo.isSvg) {
      fixItems.push({
        id: "vector-svg",
        priority: "high",
        effort: "medium",
        titleTh: "ควรมีไฟล์ต้นฉบับ Vector (SVG)",
        titleEn: "Provide vector SVG master",
        detailTh: "ไฟล์ปัจจุบันเป็นภาพ Raster — แนะนำอัปโหลด SVG เพื่อให้ Export งานพิมพ์และ Favicon คมที่สุด",
        detailEn: "Source is raster; upload an SVG master for crisp large-format print and favicons.",
      });
    }
    if (bestContrast < 4.5) {
      fixItems.push({
        id: "contrast-boost",
        priority: "high",
        effort: "low",
        titleTh: "เพิ่มความต่างสีหลัก (Contrast < 4.5:1)",
        titleEn: "Increase primary contrast (< 4.5:1)",
        detailTh: "ปรับเฉดสีหลักให้เข้มขึ้นหรือสว่างขึ้นเล็กน้อยเพื่อให้ตัวอักษรและไอคอนอ่านชัดบนพื้นหลัง",
        detailEn: "Adjust primary tint/shade to meet 4.5:1 WCAG contrast on light or dark backgrounds.",
      });
    }
    if (aspectRatio > 1.8 || aspectRatio < 0.55) {
      fixItems.push({
        id: "monogram-lockup",
        priority: "medium",
        effort: "low",
        titleTh: "ควรแยก Icon / Monogram สำหรับ Favicon 16px",
        titleEn: "Create compact icon for 16px favicon",
        detailTh: "โลโก้ทรงกว้าง/สูงเกิน 1.8:1 เมื่อย่อ 16px จะดูเล็ก — ควรใช้เฉพาะสัญลักษณ์ย่อในแท็บเบราว์เซอร์",
        detailEn: "Wide/tall lockup loses presence at 16px; pair with a square monogram mark.",
      });
    }
    if (fillRatio < 0.14) {
      fixItems.push({
        id: "stroke-weight",
        priority: "medium",
        effort: "medium",
        titleTh: "เส้นสายค่อนข้างบางเมื่อย่อเล็ก",
        titleEn: "Thin stroke weight at small sizes",
        detailTh: "ทดสอบดูใน Squint / Blur Test ด้านล่าง หากเส้นจางหายควรเพิ่มความหนาเส้น 15–20%",
        detailEn: "Check the 16px–24px & blur stress tests below; thicken thin strokes if they fade.",
      });
    }
    if (fixItems.length === 0) {
      fixItems.push({
        id: "secondary-lockup",
        priority: "low",
        effort: "low",
        titleTh: "เตรียมเวอร์ชัน Stacked / Icon-only เพิ่มความยืดหยุ่น",
        titleEn: "Prepare stacked & icon-only lockups",
        detailTh: "โครงสร้างหลักผ่านเกณฑ์ดีแล้ว แนะนำเช็กการวางใน IG Profile และ Favicon ด้านล่างเพิ่มเติม",
        detailEn: "Core mark is solid; verify framing in IG Profile and 16px Favicon previews below.",
      });
    }

    const deliveryChecklist: DeliveryCheckItem[] = [
      {
        id: "chk-full",
        labelTh: "โลโก้สีหลัก (Full Color)",
        labelEn: "Primary Full Color",
        ready: Boolean(logo.variants.full),
        autoDetected: true,
      },
      {
        id: "chk-white",
        labelTh: "โลโก้สีขาว (White Reversed)",
        labelEn: "White Reversed",
        ready: Boolean(logo.variants.white),
        autoDetected: true,
      },
      {
        id: "chk-black",
        labelTh: "โลโก้สีดำ (Mono Black)",
        labelEn: "Monochrome Black",
        ready: Boolean(logo.variants.black),
        autoDetected: true,
      },
      {
        id: "chk-svg",
        labelTh: "ไฟล์ Vector SVG ต้นฉบับ",
        labelEn: "Vector SVG Master",
        ready: logo.isSvg,
        autoDetected: true,
      },
      {
        id: "chk-favicon",
        labelTh: "ชุด Favicon & App Icon",
        labelEn: "Favicon & App Icons",
        ready: true,
        autoDetected: true,
      },
      {
        id: "chk-cmyk",
        labelTh: "ชุดสี RGB / HEX / CMYK",
        labelEn: "RGB / HEX / CMYK Specs",
        ready: palette.length >= 4,
        autoDetected: true,
      },
      {
        id: "chk-secondary",
        labelTh: "เวอร์ชันรอง / แนวตั้ง (Secondary Lockup)",
        labelEn: "Secondary / Stacked Lockup",
        ready: false,
        autoDetected: false,
      },
      {
        id: "chk-icon",
        labelTh: "สัญลักษณ์เดี่ยว (Standalone Icon)",
        labelEn: "Standalone Monogram / Icon",
        ready: aspectRatio >= 0.75 && aspectRatio <= 1.35,
        autoDetected: false,
      },
    ];

    return {
      overallScore,
      metrics,
      summaryTh: `${cleanName} มีโครงสร้างโลโก้ที่${
        overallScore >= 85 ? "แข็งแรงมาก" : "สมดุลดี"
      } (คะแนนรวม ${overallScore}/100) พร้อมชุดสีหลัก ${primary} และคู่ฟอนต์ไทย-อังกฤษที่เข้ากัน`,
      summaryEn: `${cleanName} achieves a ${overallScore}/100 brand readiness score with a cohesive ${primary} palette and paired Thai-Latin typography.`,
      suggestedTaglineTh: `อัตลักษณ์${cleanName}ที่เรียบง่าย ชัดเจน และพร้อมใช้งานทุกแพลตฟอร์ม`,
      suggestedTaglineEn: `${cleanName} — Distinct visual identity built for every touchpoint.`,
      recommendedFontId,
      preserveTh,
      preserveEn,
      fixItems,
      deliveryChecklist,
      engine: "client-canvas",
    };
  },
};

async function rasterizeLogoForVision(dataUrl: string): Promise<string> {
  const img = await loadImageElement(dataUrl);
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);
  const pad = 48;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min((size - pad * 2) / iw, (size - pad * 2) / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
  return canvas.toDataURL("image/png");
}

export async function analyzeBrandWithFallback(
  input: BrandAnalysisInput
): Promise<BrandAnalysisResult> {
  const baseline = await clientSideBrandAnalyzer.analyze(input);

  try {
    const logoPngDataUrl = await rasterizeLogoForVision(input.logo.variants.full);
    const res = await fetch("/api/brand/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandName: input.brandName,
        description: input.description,
        primaryHex: input.palette[0]?.hex ?? "#111316",
        paletteHexes: input.palette.map((c) => c.hex),
        logoPngDataUrl,
        isSvg: input.logo.isSvg,
      }),
    });
    if (!res.ok) return baseline;

    const json = (await res.json()) as {
      mode?: "gemini" | "fallback";
      data?: Partial<BrandAnalysisResult> & {
        metrics?: Array<{
          key?: LogoReviewMetric["key"];
          score?: number;
          noteTh?: string;
          noteEn?: string;
        }>;
      };
    };

    if (json.mode !== "gemini" || !json.data) return baseline;
    const d = json.data;

    const mergedMetrics: LogoReviewMetric[] = baseline.metrics.map((m) => {
      const hit = d.metrics?.find((vm) => vm.key === m.key);
      if (!hit) return m;
      return {
        ...m,
        score:
          typeof hit.score === "number" ? clampScore(hit.score) : m.score,
        noteTh: hit.noteTh || m.noteTh,
        noteEn: hit.noteEn || m.noteEn,
      };
    });

    return {
      ...baseline,
      engine: "gemini-vision",
      overallScore:
        typeof d.overallScore === "number"
          ? clampScore(d.overallScore)
          : baseline.overallScore,
      metrics: mergedMetrics,
      summaryTh: d.summaryTh || baseline.summaryTh,
      summaryEn: d.summaryEn || baseline.summaryEn,
      suggestedTaglineTh: d.suggestedTaglineTh || baseline.suggestedTaglineTh,
      suggestedTaglineEn: d.suggestedTaglineEn || baseline.suggestedTaglineEn,
      preserveTh:
        Array.isArray(d.preserveTh) && d.preserveTh.length > 0
          ? d.preserveTh
          : baseline.preserveTh,
      preserveEn:
        Array.isArray(d.preserveEn) && d.preserveEn.length > 0
          ? d.preserveEn
          : baseline.preserveEn,
      fixItems:
        Array.isArray(d.fixItems) && d.fixItems.length > 0
          ? d.fixItems
          : baseline.fixItems,
      lockupType: d.lockupType,
      styleTags: Array.isArray(d.styleTags) ? d.styleTags : undefined,
      symbolsRecognized: Array.isArray(d.symbolsRecognized)
        ? d.symbolsRecognized
        : undefined,
      legibleText: d.legibleText,
      spellingCheckTh: d.spellingCheckTh,
      spellingCheckEn: d.spellingCheckEn,
      misinterpretationNoteTh: d.misinterpretationNoteTh,
      misinterpretationNoteEn: d.misinterpretationNoteEn,
    };
  } catch {
    return baseline;
  }
}
