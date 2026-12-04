import { hexToRgb, rgbToHsl } from "./color-engine";
import type { FontPairing } from "./types";

export const FONT_PAIRINGS: FontPairing[] = [
  {
    id: "kanit-inter",
    label: "Kanit + Inter",
    category: "Modern Geometric",
    headingFont: "Kanit",
    bodyFont: "Inter",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Kanit:wght@400;500;600;700&display=swap",
    sampleThai: "ออกแบบอัตลักษณ์แบรนด์ให้โดดเด่นและจดจำง่าย",
    sampleLatin: "Crafting memorable visual identities with clarity.",
  },
  {
    id: "prompt-jakarta",
    label: "Prompt + Plus Jakarta Sans",
    category: "Clean Contemporary",
    headingFont: "Prompt",
    bodyFont: "Plus Jakarta Sans",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&family=Prompt:wght@500;600;700&display=swap",
    sampleThai: "ระบบกราฟิกที่ยืดหยุ่นสำหรับทุกแพลตฟอร์ม",
    sampleLatin: "Flexible brand systems built for modern teams.",
  },
  {
    id: "ibm-plex-thai",
    label: "IBM Plex Sans Thai + IBM Plex Sans",
    category: "Corporate & Tech",
    headingFont: "IBM Plex Sans Thai",
    bodyFont: "IBM Plex Sans",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap",
    sampleThai: "ความน่าเชื่อถือและแม่นยำในทุกรายละเอียด",
    sampleLatin: "Precision, structure, and enterprise reliability.",
  },
  {
    id: "noto-serif-playfair",
    label: "Noto Serif Thai + Playfair Display",
    category: "Editorial & Luxury",
    headingFont: "Playfair Display",
    bodyFont: "Noto Serif Thai",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=Noto+Serif+Thai:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap",
    sampleThai: "ความประณีตเหนือกาลเวลาในทุกสัมผัสของแบรนด์",
    sampleLatin: "Timeless elegance crafted for discerning audiences.",
  },
  {
    id: "chakra-space",
    label: "Chakra Petch + Space Grotesk",
    category: "Futuristic & Gaming",
    headingFont: "Chakra Petch",
    bodyFont: "Space Grotesk",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Space+Grotesk:wght@400;500;600&display=swap",
    sampleThai: "พลังงานแห่งอนาคตและความเร็วที่ไม่หยุดนิ่ง",
    sampleLatin: "Bold geometry engineered for next-gen products.",
  },
  {
    id: "sarabun-dm",
    label: "Sarabun + DM Sans",
    category: "Friendly & Readable",
    headingFont: "Sarabun",
    bodyFont: "DM Sans",
    googleFontsUrl:
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Sarabun:wght@400;500;600;700&display=swap",
    sampleThai: "สื่อสารอย่างเป็นมิตร อ่านง่าย และเข้าถึงทุกคน",
    sampleLatin: "Warm, approachable communication across every touchpoint.",
  },
];

export function getFontPairingById(id: string): FontPairing {
  return FONT_PAIRINGS.find((p) => p.id === id) ?? FONT_PAIRINGS[0];
}

export function recommendFontPairing(
  description: string,
  primaryHex: string
): string {
  const text = description.toLowerCase();
  if (
    /luxury|editorial|boutique|fashion|jewelry|hotel|resort|spa|พรีเมียม|หรู|แฟชั่น|โรงแรม|เครื่องประดับ/.test(
      text
    )
  ) {
    return "noto-serif-playfair";
  }
  if (
    /game|gaming|esports|cyber|crypto|web3|ai|robotics|futuristic|เกม|ไซเบอร์|อนาคต/.test(
      text
    )
  ) {
    return "chakra-space";
  }
  if (
    /fintech|enterprise|b2b|saas|finance|bank|legal|medical|สุขภาพ|การเงิน|องค์กร|ซอฟต์แวร์/.test(
      text
    )
  ) {
    return "ibm-plex-thai";
  }
  if (
    /cafe|coffee|bakery|food|organic|education|community|คาเฟ่|อาหาร|กาแฟ|การศึกษา|ชุมชน/.test(
      text
    )
  ) {
    return "sarabun-dm";
  }
  const [h, s] = rgbToHsl(...hexToRgb(primaryHex));
  if (s > 60 && (h >= 260 || h <= 20)) {
    return "prompt-jakarta";
  }
  return "kanit-inter";
}

const loadedFontIds = new Set<string>();

export async function ensureGoogleFontLoaded(pairing: FontPairing): Promise<void> {
  if (typeof document === "undefined") return;
  const linkId = `brand-font-${pairing.id}`;
  if (!loadedFontIds.has(pairing.id) && !document.getElementById(linkId)) {
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href = pairing.googleFontsUrl;
    document.head.appendChild(link);
    loadedFontIds.add(pairing.id);
    await new Promise<void>((resolve) => {
      link.onload = () => resolve();
      link.onerror = () => resolve();
      window.setTimeout(resolve, 900);
    });
  }
  if ("fonts" in document) {
    try {
      await Promise.all([
        document.fonts.load(`600 32px "${pairing.headingFont}"`),
        document.fonts.load(`400 20px "${pairing.bodyFont}"`),
      ]);
      await document.fonts.ready;
    } catch {
      // Ignore font loading timeout
    }
  }
}
