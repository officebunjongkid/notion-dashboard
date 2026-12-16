import {
  type MotionStyle,
  type VideoAspectRatio,
  type VideoScriptResponse,
  type VideoScriptSceneDraft,
} from "@/types/video";

export type ScriptPacing = "fast" | "standard" | "cinematic";
export type ScriptTone =
  | "energetic"
  | "professional"
  | "luxury"
  | "storytelling"
  | "minimal";

const SEC_PER_SHOT: Record<ScriptPacing, number> = {
  fast: 2.6,
  standard: 3.4,
  cinematic: 4.8,
};

export function computeTargetShotCount(
  durationSec: number,
  pacing: ScriptPacing,
  explicitCount?: number
): number {
  if (typeof explicitCount === "number" && Number.isFinite(explicitCount)) {
    return Math.max(4, Math.min(18, Math.round(explicitCount)));
  }
  const raw = Math.ceil(durationSec / (SEC_PER_SHOT[pacing] ?? 3.4));
  return Math.max(4, Math.min(16, raw));
}

/**
 * Truncates Thai/English text cleanly on word boundaries using Intl.Segmenter
 * so Thai words are never sliced mid-word or mid-syllable.
 */
export function truncateThaiClean(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const seg = new Intl.Segmenter("th", { granularity: "word" });
      let acc = "";
      for (const part of seg.segment(clean)) {
        if (acc.length + part.segment.length > maxChars) {
          break;
        }
        acc += part.segment;
      }
      const trimmed = acc.trim();
      if (trimmed.length >= 6) return trimmed;
    } catch {
      // Fallback below
    }
  }

  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 8 ? cut.slice(0, lastSpace) : cut).trim();
}

interface ParsedBrief {
  coreTopic: string;
  shortHeadline: string;
  audience: string | null;
  highlights: string[];
}

function stripLeadingConnectors(s: string): string {
  return s
    .replace(
      /^(?:เน้นจุดเด่น|เน้นเรื่อง|เน้น|จุดเด่นคือ|จุดเด่น|และ|พร้อม|รวมถึง|โดย|ให้|เพื่อ|ที่|ช่วย)\s*/i,
      ""
    )
    .trim();
}

function parseBriefClauses(
  brief: string,
  brand: string,
  language: "th" | "en"
): ParsedBrief {
  const clean = brief.replace(/\s+/g, " ").trim();

  // Split Thai & English briefs into meaningful clauses (punctuation + spaces)
  const rawParts = clean
    .split(/(?:[.!?\n|·,;]+|\s{2,}|\s+(?=(?:เน้น|พร้อม|และ|โดย|เพื่อ|รวมถึง|จุดเด่น|such as|with|and|plus)\b)|\s+)/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3);

  const firstClause = rawParts[0] || clean || brand;

  // Extract audience after "สำหรับ" / "for" if present inside the first clause
  let coreRaw = firstClause;
  let audience: string | null = null;
  if (language === "th") {
    const audMatch = /^(.*?)สำหรับ(.+)$/.exec(firstClause);
    if (audMatch && audMatch[1].trim().length >= 6 && audMatch[2].trim().length >= 3) {
      coreRaw = audMatch[1].trim();
      audience = truncateThaiClean(audMatch[2].trim(), 28);
    }
  } else {
    const audMatch = /^(.*?)\bfor\b(.+)$/i.exec(firstClause);
    if (audMatch && audMatch[1].trim().length >= 6 && audMatch[2].trim().length >= 3) {
      coreRaw = audMatch[1].trim();
      audience = truncateThaiClean(audMatch[2].trim(), 32);
    }
  }

  // Clean verbose prefixes like "เปิดตัวแคมเปญบริการ" for crisp headlines
  const conciseCore = coreRaw
    .replace(/^(?:เปิดตัวแคมเปญ|แคมเปญ|โปรโมท|แนะนำบริการ|แนะนำ)\s*/i, "")
    .replace(/^บริการ\s*/i, "")
    .trim();

  const coreTopic = truncateThaiClean(conciseCore || coreRaw, 46);
  const shortHeadline = truncateThaiClean(
    (conciseCore || coreRaw).replace(/ครบวงจร$/, "").trim(),
    32
  ).replace(/(?:และ|หรือ|กับ|ที่|ของ|ใน|เพื่อ|สำหรับ)$/, "").trim();

  // Extract distinct highlights from remaining clauses
  const highlights: string[] = [];
  for (let i = 1; i < rawParts.length; i++) {
    const cleaned = stripLeadingConnectors(rawParts[i]);
    if (cleaned.length >= 4 && !highlights.includes(cleaned)) {
      highlights.push(truncateThaiClean(cleaned, 44));
    }
  }

  return { coreTopic, shortHeadline, audience, highlights };
}

interface ShotTemplate {
  label: string;
  headline: string;
  voiceover: string;
  subtitle: string;
  framing: string;
  motion: MotionStyle;
  bg: string;
  accent: string;
}

function buildThaiBodyShots(
  brand: string,
  parsed: ParsedBrief
): ShotTemplate[] {
  const h1 = parsed.highlights[0];
  const h2 = parsed.highlights[1];
  const h3 = parsed.highlights[2];
  const audiencePhrase = parsed.audience ? `สำหรับ${parsed.audience}` : "สำหรับธุรกิจยุคใหม่";

  return [
    {
      label: "ปัญหาที่เจอ",
      headline: "ทำไมหลายคนยังติดขัด",
      voiceover: `หลายแบรนด์เสียเวลาลองผิดลองถูกเอง แต่ภาพรวมยังไม่ชัดและไม่ดึงดูดลูกค้า`,
      subtitle: "เสียเวลาลองผิดลองถูก แต่ภาพรวมยังไม่ชัด",
      framing: "Wide establishing shot of a cluttered creative desk, cool moody studio light",
      motion: "ken-burns-in",
      bg: "#10131B",
      accent: "#F87171",
    },
    {
      label: "ทางออกที่ครบจบ",
      headline: `จบครบที่ ${brand}`,
      voiceover: `${brand} ดูแล${parsed.coreTopic}${
        parsed.coreTopic.includes("ครบวงจร") ? "" : "แบบครบวงจร"
      } ${audiencePhrase}โดยเฉพาะ`,
      subtitle: `${brand} ดูแลครบวงจร ${audiencePhrase}`,
      framing: "Medium hero shot reveal with warm key light sweeping across the brand work",
      motion: "ken-burns-out",
      bg: "#0F1620",
      accent: "#38BDF8",
    },
    {
      label: "จุดเด่นที่ 1",
      headline: h1 ? truncateThaiClean(h1, 24) : "ทำงานไว ทันทุกแคมเปญ",
      voiceover: h1
        ? `จุดเด่นแรกคือ${h1} ช่วยให้คุณเดินหน้าแคมเปญได้เร็วกว่าเดิมแบบไม่สะดุด`
        : "วางระบบการทำงานให้ไว กระชับ และส่งงานตรงเวลาทุกแคมเปญ",
      subtitle: h1 ? `${h1} เดินหน้าแคมเปญได้ไว` : "ทำงานไว ส่งตรงเวลาทุกแคมเปญ",
      framing: "Dynamic tracking shot of fast, organized creative workflow on screen, crisp light",
      motion: "pan-right",
      bg: "#131722",
      accent: "#A78BFA",
    },
    {
      label: "จุดเด่นที่ 2",
      headline: h2 ? truncateThaiClean(h2, 24) : "งานสวยมีเอกลักษณ์",
      voiceover: h2
        ? `เรื่องคุณภาพเราเน้น${h2} เก็บทุกรายละเอียดให้แบรนด์ดูโดดเด่นและน่าเชื่อถือ`
        : "เก็บทุกรายละเอียดดีไซน์ให้ภาพลักษณ์แบรนด์ดูแพงและแตกต่างจากคู่แข่ง",
      subtitle: h2 ? `${h2} เก็บครบทุกรายละเอียด` : "ดีไซน์โดดเด่น สร้างความน่าเชื่อถือ",
      framing: "Macro close-up of refined brand textures and typography, shallow depth of field",
      motion: "pan-left",
      bg: "#0E131D",
      accent: "#10B981",
    },
    {
      label: "จุดเด่นที่ 3",
      headline: h3 ? truncateThaiClean(h3, 24) : "ต่อยอดยอดขายได้จริง",
      voiceover: h3
        ? `ไม่ใช่แค่สวย แต่คิดมาเพื่อ${h3} เห็นผลลัพธ์ชัดเจนในทุกช่องทาง`
        : "ไม่ใช่แค่สวย แต่สื่อสารตรงกลุ่มเป้าหมายเพื่อสร้างยอดขายได้จริง",
      subtitle: h3 ? `คิดมาเพื่อ${h3}` : "สื่อสารตรงกลุ่ม สร้างยอดขายได้จริง",
      framing: "Clean product and campaign showcase on modern devices, bright studio lighting",
      motion: "static",
      bg: "#121620",
      accent: "#FBBF24",
    },
    {
      label: "ขั้นตอนการทำงาน",
      headline: "วางแผนชัดทุกขั้น",
      voiceover: "ตั้งแต่รับบรีฟ วางคอนเซปต์ จนถึงส่งมอบไฟล์พร้อมใช้งาน ทีมดูแลครบทุกจุด",
      subtitle: "รับบรีฟ วางคอนเซปต์ ส่งมอบพร้อมใช้",
      framing: "Over-the-shoulder shot of creative team reviewing storyboard and brand kit",
      motion: "ken-burns-in",
      bg: "#0F1419",
      accent: "#22D3EE",
    },
    {
      label: "ภาพรวมผลงาน",
      headline: "มาตรฐานระดับเอเจนซี่",
      voiceover: `ทุกชิ้นงานคุมโทนเดียวกันทั้งแบรนด์ ทำให้ลูกค้าจดจำ ${brand} และธุรกิจของคุณได้ทันที`,
      subtitle: "คุมโทนเดียวกันทั้งแบรนด์ จดจำได้ทันที",
      framing: "Editorial wide shot displaying cohesive brand assets across print and digital",
      motion: "pan-right",
      bg: "#131A22",
      accent: "#34D399",
    },
    {
      label: "ใช้งานจริง",
      headline: "พร้อมลงทุกแพลตฟอร์ม",
      voiceover: "ไม่ว่าจะเป็นโซเชียลมีเดีย เว็บไซต์ หรือสื่อหน้าร้าน ก็หยิบไปใช้งานต่อได้ทันที",
      subtitle: "พร้อมใช้ทั้งโซเชียล เว็บ และหน้าร้าน",
      framing: "Lifestyle B-roll showing real customers interacting with the brand in daylight",
      motion: "ken-burns-out",
      bg: "#11151C",
      accent: "#60A5FA",
    },
    {
      label: "ความแตกต่าง",
      headline: "ยกระดับภาพลักษณ์แบรนด์",
      voiceover: "เปลี่ยนภาพจำเดิมให้ดูทันสมัย น่าเชื่อถือ และพร้อมแข่งขันในตลาดได้ทันที",
      subtitle: "ยกระดับภาพลักษณ์ให้พร้อมแข่งขัน",
      framing: "Split before-and-after visual comparison with clean framing and warm contrast",
      motion: "pan-left",
      bg: "#0F131B",
      accent: "#F472B6",
    },
    {
      label: "เอกลักษณ์แบรนด์",
      headline: `มาตรฐานจาก ${brand}`,
      voiceover: "ให้ทีมมืออาชีพช่วยดูแลเรื่องแบรนด์และคอนเทนต์ เพื่อให้คุณโฟกัสกับการเติบโตของธุรกิจ",
      subtitle: "ให้ทีมมืออาชีพดูแล คุณโฟกัสการเติบโต",
      framing: "Minimal luxury still life representing brand craft, controlled rim lighting",
      motion: "static",
      bg: "#14110F",
      accent: "#D4AF37",
    },
  ];
}

function buildEnglishBodyShots(
  brand: string,
  parsed: ParsedBrief
): ShotTemplate[] {
  const h1 = parsed.highlights[0];
  const h2 = parsed.highlights[1];
  const h3 = parsed.highlights[2];

  return [
    {
      label: "The Challenge",
      headline: "Why Most Brands Stall",
      voiceover:
        "Too many teams lose weeks guessing on design and content that still fails to stand out.",
      subtitle: "Weeks spent guessing, still not standing out",
      framing: "Wide establishing shot of a cluttered desk, cool desaturated studio lighting",
      motion: "ken-burns-in",
      bg: "#10131B",
      accent: "#F87171",
    },
    {
      label: "The Solution",
      headline: `Built By ${brand}`,
      voiceover: `${brand} brings ${parsed.coreTopic} together in one cohesive system.`,
      subtitle: `${brand} brings it together in one system`,
      framing: "Medium hero shot reveal with warm key light sweeping across the work",
      motion: "ken-burns-out",
      bg: "#0F1620",
      accent: "#38BDF8",
    },
    {
      label: "Highlight 1",
      headline: h1 ? truncateThaiClean(h1, 24) : "Fast Execution",
      voiceover: h1
        ? `First, we focus on ${h1} so your campaign launches without bottlenecks.`
        : "Streamlined production keeps every campaign moving on schedule.",
      subtitle: h1 || "Fast execution without bottlenecks",
      framing: "Dynamic tracking shot of a focused studio workflow, crisp lighting",
      motion: "pan-right",
      bg: "#131722",
      accent: "#A78BFA",
    },
    {
      label: "Highlight 2",
      headline: h2 ? truncateThaiClean(h2, 24) : "Premium Craft",
      voiceover: h2
        ? `Every detail is shaped around ${h2} for an unmistakable look.`
        : "Every detail is refined to earn instant trust from your audience.",
      subtitle: h2 || "Refined craft that earns instant trust",
      framing: "Macro close-up of typography and textures, shallow depth of field",
      motion: "pan-left",
      bg: "#0E131D",
      accent: "#10B981",
    },
    {
      label: "Highlight 3",
      headline: h3 ? truncateThaiClean(h3, 24) : "Real Conversion",
      voiceover: h3
        ? `Designed not just to look good, but to deliver ${h3}.`
        : "Built not just to look good, but to turn attention into real revenue.",
      subtitle: h3 || "Built to turn attention into results",
      framing: "Clean campaign showcase across modern screens, bright studio lighting",
      motion: "static",
      bg: "#121620",
      accent: "#FBBF24",
    },
    {
      label: "Process",
      headline: "Clear From Day One",
      voiceover: "From brief and concept to final handoff, every milestone stays transparent.",
      subtitle: "Brief, concept, final handoff — all clear",
      framing: "Over-the-shoulder shot of team reviewing storyboard and assets",
      motion: "ken-burns-in",
      bg: "#0F1419",
      accent: "#22D3EE",
    },
    {
      label: "Consistency",
      headline: "Cohesive Across Channels",
      voiceover: "Every asset speaks the same visual language across social, web, and print.",
      subtitle: "One visual language across every channel",
      framing: "Editorial wide shot of cohesive brand collateral",
      motion: "pan-right",
      bg: "#131A22",
      accent: "#34D399",
    },
    {
      label: "Real Impact",
      headline: "Ready To Launch",
      voiceover: "Walk away with production-ready files you can publish right away.",
      subtitle: "Production-ready files, publish right away",
      framing: "Lifestyle B-roll in natural daylight, warm modern aesthetic",
      motion: "ken-burns-out",
      bg: "#11151C",
      accent: "#60A5FA",
    },
  ];
}

function distributeDurations(count: number, totalSec: number): number[] {
  const weights = Array.from({ length: count }, (_, i) =>
    i === 0 ? 0.9 : i === count - 1 ? 1.1 : 1
  );
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const durations = weights.map((w) => {
    const raw = (w / weightSum) * totalSec;
    return Math.max(2, Math.round(raw * 2) / 2);
  });
  const sum = durations.reduce((a, b) => a + b, 0);
  const diff = Math.round((totalSec - sum) * 2) / 2;
  const adjustIdx = Math.max(1, count - 2);
  durations[adjustIdx] = Math.max(2, durations[adjustIdx] + diff);
  return durations;
}

export function synthesizeOfflineStoryboard(params: {
  brief: string;
  aspectRatio: VideoAspectRatio;
  durationSec: number;
  tone: ScriptTone;
  language: "th" | "en";
  brandName: string;
  projectTitle: string;
  pacing?: ScriptPacing;
  shotCount?: number;
}): VideoScriptResponse {
  const {
    brief,
    aspectRatio,
    durationSec,
    tone,
    language,
    brandName,
    projectTitle,
    pacing = "standard",
    shotCount,
  } = params;

  const cleanBrief = brief.trim().replace(/\s+/g, " ");
  const brand = brandName.trim() || projectTitle.trim() || "BUNJONGKID";
  const parsed = parseBriefClauses(cleanBrief, brand, language);

  const total = computeTargetShotCount(durationSec, pacing, shotCount);
  const durations = distributeDurations(total, durationSec);
  const templates =
    language === "en"
      ? buildEnglishBodyShots(brand, parsed)
      : buildThaiBodyShots(brand, parsed);

  const toneColors: Record<ScriptTone, { bg: string; accent: string }> = {
    energetic: { bg: "#0D111A", accent: "#4B8BF5" },
    professional: { bg: "#0F172A", accent: "#38BDF8" },
    luxury: { bg: "#141210", accent: "#D4AF37" },
    storytelling: { bg: "#12131C", accent: "#10B981" },
    minimal: { bg: "#111316", accent: "#A855F7" },
  };
  const colors = toneColors[tone] ?? toneColors.energetic;

  const scenes: VideoScriptSceneDraft[] = [];

  // Shot 1: Hook
  scenes.push(
    language === "en"
      ? {
          id: "scene-1",
          sectionType: "hook",
          label: "Hook · Opener",
          durationSec: durations[0],
          headline: parsed.shortHeadline,
          voiceover: `Looking to elevate ${parsed.coreTopic}? Start smarter with ${brand}.`,
          subtitle: `Elevate ${parsed.shortHeadline} with ${brand}`,
          visualPrompt: `Cinematic ${aspectRatio} opening hook for ${brand}, ${cleanBrief}, bold lighting, fast camera push-in, 4k commercial quality`,
          motionPreset: "ken-burns-in",
          bgColor: colors.bg,
          accentColor: colors.accent,
        }
      : {
          id: "scene-1",
          sectionType: "hook",
          label: "Hook · เปิดคลิปดึงสายตา",
          durationSec: durations[0],
          headline: parsed.shortHeadline,
          voiceover: parsed.audience
            ? `กำลังมองหาทีม${parsed.coreTopic}สำหรับ${parsed.audience}อยู่ใช่ไหม`
            : `กำลังมองหาทีม${parsed.coreTopic}ที่ไว้ใจได้อยู่ใช่ไหม`,
          subtitle: `${parsed.shortHeadline} ให้แบรนด์โดดเด่น`,
          visualPrompt: `Cinematic ${aspectRatio} opening hook for ${brand}, ${cleanBrief}, dramatic studio rim light, fast visual energy, 4k commercial`,
          motionPreset: "ken-burns-in",
          bgColor: colors.bg,
          accentColor: colors.accent,
        }
  );

  // Body shots
  for (let i = 1; i < total - 1; i++) {
    const tpl = templates[(i - 1) % templates.length];
    scenes.push({
      id: `scene-${i + 1}`,
      sectionType: "body",
      label: `Body ${i} · ${tpl.label}`,
      durationSec: durations[i],
      headline: tpl.headline,
      voiceover: tpl.voiceover,
      subtitle: tpl.subtitle,
      visualPrompt: `${tpl.framing}. Subject: ${brand}, ${cleanBrief}. ${aspectRatio} frame, commercial quality, 4k`,
      motionPreset: tpl.motion,
      bgColor: tpl.bg,
      accentColor: tpl.accent,
    });
  }

  // Final shot: CTA
  scenes.push(
    language === "en"
      ? {
          id: `scene-${total}`,
          sectionType: "cta",
          label: "CTA · Call To Action",
          durationSec: durations[total - 1],
          headline: `Start With ${brand}`,
          voiceover: `Ready to start? Connect with ${brand} today.`,
          subtitle: `Connect with ${brand} today`,
          visualPrompt: `Minimal brand end card for ${brand}, dark backdrop with subtle glowing accent lines, centered lockup`,
          motionPreset: "ken-burns-out",
          bgColor: colors.bg,
          accentColor: colors.accent,
        }
      : {
          id: `scene-${total}`,
          sectionType: "cta",
          label: "CTA · ปิดท้ายชวนลงมือ",
          durationSec: durations[total - 1],
          headline: `เริ่มต้นกับ ${brand} วันนี้`,
          voiceover: `สนใจเริ่มโปรเจกต์ ทักมาคุยกับทีม ${brand} ได้เลยวันนี้`,
          subtitle: `ทักคุยกับทีม ${brand} ได้เลยวันนี้`,
          visualPrompt: `Clean outro card for ${brand}, dark charcoal canvas with subtle accent glow, minimalist brand lockup`,
          motionPreset: "ken-burns-out",
          bgColor: colors.bg,
          accentColor: colors.accent,
        }
  );

  const cleanTitle =
    projectTitle.trim() ||
    `${brand} — ${truncateThaiClean(parsed.shortHeadline, 28)}`;

  return {
    title: cleanTitle,
    aspectRatio,
    mode: "offline-fallback",
    scenes,
  };
}
