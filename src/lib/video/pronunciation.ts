export interface PronunciationEntry {
  from: string;
  to: string;
}

export const DEFAULT_THAI_PRONUNCIATIONS: readonly PronunciationEntry[] = [
  { from: "BUNJONGKID OS", to: "บรรจงคิด โอเอส" },
  { from: "BUNJONGKID", to: "บรรจงคิด" },
  { from: "Video Studio", to: "วิดีโอ สตูดิโอ" },
  { from: "Slide Studio", to: "สไลด์ สตูดิโอ" },
  { from: "Brand Kit", to: "แบรนด์ คิท" },
  { from: "Brand Motion", to: "แบรนด์ โมชั่น" },
  { from: "Auto-Ducking", to: "ออโต้ ดักกิ้ง" },
  { from: "Auto-Sync", to: "ออโต้ ซิงก์" },
  { from: "Export MP4", to: "เอ็กซ์พอร์ต เอ็มพีโฟร์" },
  { from: "Storyboard", to: "สตอรี่บอร์ด" },
  { from: "Export", to: "เอ็กซ์พอร์ต" },
  { from: "MP4", to: "เอ็มพีโฟร์" },
  { from: "TikTok", to: "ติ๊กต็อก" },
  { from: "YouTube", to: "ยูทูบ" },
  { from: "Facebook", to: "เฟซบุ๊ก" },
  { from: "Instagram", to: "อินสตาแกรม" },
  { from: "Reels", to: "รีลส์" },
  { from: "LINE", to: "ไลน์" },
  { from: "Online", to: "ออนไลน์" },
  { from: "Marketing", to: "มาร์เก็ตติ้ง" },
  { from: "Branding", to: "แบรนดิ้ง" },
  { from: "Content", to: "คอนเทนต์" },
  { from: "Creative", to: "ครีเอทีฟ" },
  { from: "Campaign", to: "แคมเปญ" },
  { from: "Website", to: "เว็บไซต์" },
  { from: "Premium", to: "พรีเมียม" },
  { from: "Agency", to: "เอเจนซี่" },
  { from: "Design", to: "ดีไซน์" },
  { from: "Motion", to: "โมชั่น" },
  { from: "Notion", to: "โนชั่น" },
  { from: "Logo", to: "โลโก้" },
  { from: "Prompt", to: "พร้อมพ์" },
  { from: "Hook", to: "ฮุค" },
  { from: "UX/UI", to: "ยูเอ็กซ์ ยูไอ" },
  { from: "UI/UX", to: "ยูไอ ยูเอ็กซ์" },
  { from: "B2B", to: "บีทูบี" },
  { from: "ROI", to: "อาร์โอไอ" },
  { from: "SEO", to: "เอสอีโอ" },
  { from: "CTA", to: "ซีทีเอ" },
  { from: "BGM", to: "บีจีเอ็ม" },
  { from: "AI", to: "เอไอ" },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parses lines like:
 *   BUNJONGKID = บรรจงคิด
 *   HAKSA = ฮักสะ
 */
export function parseCustomPronunciationText(raw: string): PronunciationEntry[] {
  const entries: PronunciationEntry[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const from = trimmed.slice(0, eqIdx).trim();
    const to = trimmed.slice(eqIdx + 1).trim();
    if (from && to) {
      entries.push({ from, to });
    }
  }
  return entries;
}

/**
 * Replaces English brand names / technical words with Thai phonetic spellings
 * for TTS synthesis while preserving square-bracket emotion tags (e.g. [warm]).
 */
export function applyThaiPronunciationMap(
  text: string,
  customEntries: PronunciationEntry[] = []
): string {
  if (!text.trim()) return text;

  // Custom entries take precedence; sort longer phrases first so "BUNJONGKID OS" beats "BUNJONGKID"
  const merged = [...customEntries, ...DEFAULT_THAI_PRONUNCIATIONS].sort(
    (a, b) => b.from.length - a.from.length
  );

  // Split around [...] emotion tags so tags like [warm] or [excited:2] are never altered
  const segments = text.split(/(\[[^\]]+\])/g);
  return segments
    .map((seg) => {
      if (seg.startsWith("[") && seg.endsWith("]")) return seg;
      let out = seg;
      for (const entry of merged) {
        if (!entry.from || !entry.to) continue;
        // Match ASCII word boundaries so we don't replace inside another English word
        const pattern = new RegExp(
          `(?<![A-Za-z0-9])${escapeRegExp(entry.from)}(?![A-Za-z0-9])`,
          "gi"
        );
        out = out.replace(pattern, entry.to);
      }
      return out;
    })
    .join("");
}
