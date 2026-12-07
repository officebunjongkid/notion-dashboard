import type { BrandProject, IndustryPreset } from "./types";

export type DeckChapterId = "00" | "01" | "02" | "03" | "04" | "05" | "06";

export interface DeckChapter {
  id: DeckChapterId;
  shortLabel: string;
  labelTh: string;
  labelEn: string;
}

export interface DeckSlideMeta {
  index: number;
  id: string;
  chapterId: DeckChapterId;
  chapterLabel: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  footnoteTh?: string;
  footnoteEn?: string;
}

export const DECK_CHAPTERS: DeckChapter[] = [
  { id: "00", shortLabel: "Cover", labelTh: "หน้าปก & สารบัญ", labelEn: "Intro" },
  { id: "01", shortLabel: "01 Logo", labelTh: "Brand Logo", labelEn: "Brand Logo" },
  { id: "02", shortLabel: "02 Color", labelTh: "Brand Color", labelEn: "Brand Color" },
  { id: "03", shortLabel: "03 Type", labelTh: "Brand Typeface", labelEn: "Brand Typeface" },
  { id: "04", shortLabel: "04 Element", labelTh: "Brand Element", labelEn: "Brand Element" },
  { id: "05", shortLabel: "05 Asset", labelTh: "Brand Asset", labelEn: "Brand Asset" },
  { id: "06", shortLabel: "06 Social", labelTh: "Communication", labelEn: "Communication" },
];

export const DECK_SLIDES: DeckSlideMeta[] = [
  {
    index: 0,
    id: "cover",
    chapterId: "00",
    chapterLabel: "INTRODUCTION.",
    titleTh: "หน้าปก",
    titleEn: "Cover",
    descTh: "หน้าปกคู่มืออัตลักษณ์แบรนด์",
    descEn: "Brand Identity Guidelines Cover",
  },
  {
    index: 1,
    id: "contents",
    chapterId: "00",
    chapterLabel: "CONTENTS.",
    titleTh: "สารบัญ",
    titleEn: "Contents",
    descTh: "สารบัญหมวดหมู่คู่มือการใช้งานแบรนด์",
    descEn: "Guidelines Table of Contents",
  },
  {
    index: 2,
    id: "logo-clearspace",
    chapterId: "01",
    chapterLabel: "BRAND LOGO.",
    titleTh: "LOGO CLEAR SPACE",
    titleEn: "LOGO CLEAR SPACE",
    descTh:
      "เว้นระยะห่างรอบโลโก้อย่างน้อย 1X จากทุกด้าน (สัดส่วนพื้นที่ 5X × 3X) เพื่อไม่ให้องค์ประกอบอื่นรบกวนความชัดเจนของสัญลักษณ์",
    descEn:
      "Maintain a minimum clear space of 1X on all four sides (5X × 3X grid) to keep the mark unobstructed.",
    footnoteTh: "*ระยะ X อ้างอิงจากความสูงของแกนสัญลักษณ์หลัก",
    footnoteEn: "*X unit is derived from the primary mark height.",
  },
  {
    index: 3,
    id: "logo-usage",
    chapterId: "01",
    chapterLabel: "BRAND LOGO.",
    titleTh: "LOGO USAGE & MIN SIZE",
    titleEn: "LOGO USAGE & MIN SIZE",
    descTh:
      "รูปแบบโลโก้หลักสำหรับพื้นสว่าง พื้นเข้ม และงานพิมพ์สีเดียว พร้อมขนาดเล็กสุดที่อนุญาตให้ใช้งานทั้งสื่อออนไลน์และสิ่งพิมพ์",
    descEn:
      "Approved full-color, reversed white, and monochrome lockups alongside minimum legible sizes for digital and print.",
    footnoteTh: "*ห้ามย่อขนาดต่ำกว่าเกณฑ์เพื่อป้องกันรายละเอียดขาดหาย",
    footnoteEn: "*Do not scale below minimum thresholds to preserve legibility.",
  },
  {
    index: 4,
    id: "logo-placement",
    chapterId: "01",
    chapterLabel: "BRAND LOGO.",
    titleTh: "LOGO PLACEMENT",
    titleEn: "LOGO PLACEMENT",
    descTh:
      "ตำแหน่งมาตรฐาน 6 จุดบน Artboard (บนซ้าย-กลาง-ขวา และ ล่างซ้าย-กลาง-ขวา) โดยจัดวางภายในแนว Safe Margin เสมอ",
    descEn:
      "Six standard artboard anchor positions (Top/Bottom × Left/Center/Right) aligned within safe margins.",
    footnoteTh: "*เลือกตำแหน่งตามจุดโฟกัสของภาพพื้นหลัง",
    footnoteEn: "*Choose placement based on background composition.",
  },
  {
    index: 5,
    id: "logo-color",
    chapterId: "01",
    chapterLabel: "BRAND LOGO.",
    titleTh: "LOGO COLOR & TINT",
    titleEn: "LOGO COLOR & TINT",
    descTh:
      "การจับคู่โลโก้บนชุดสีแบรนด์และระดับความเข้มพื้นหลัง 0%–100% เพื่อรักษาค่า Contrast ให้คมชัดในทุกสถานการณ์",
    descEn:
      "Logo contrast rules across brand palette surfaces and 0%–100% background tint scale.",
    footnoteTh: "*พื้นหลัง 0–40% ใช้โลโก้เข้ม / 60–100% ใช้โลโก้ขาว",
    footnoteEn: "*Use dark mark on 0–40% tints and white mark on 60–100%.",
  },
  {
    index: 6,
    id: "logo-dont",
    chapterId: "01",
    chapterLabel: "BRAND LOGO.",
    titleTh: "LOGO DON'T",
    titleEn: "LOGO DON'T",
    descTh:
      "ข้อห้ามสำคัญในการใช้งานโลโก้ ห้ามหมุน เปลี่ยนสี ใส่เส้นขอบ ยืดหดผิดสัดส่วน ใส่เงา/เอฟเฟกต์ หรือลดความทึบ",
    descEn:
      "Prohibited treatments: never rotate, recolor, outline, stretch, apply heavy shadows, or reduce opacity.",
    footnoteTh: "*ใช้เฉพาะไฟล์ต้นฉบับจาก Brand Kit เท่านั้น",
    footnoteEn: "*Always use unmodified master artwork.",
  },
  {
    index: 7,
    id: "color-palette",
    chapterId: "02",
    chapterLabel: "BRAND COLOR.",
    titleTh: "COLOR PALETTE",
    titleEn: "COLOR PALETTE",
    descTh:
      "ชุดสีประจำแบรนด์พร้อมรหัส HEX, RGB และ CMYK สำหรับงานดิจิทัลและงานพิมพ์ คลิกที่แถบสีเพื่อปรับค่าได้ทันที",
    descEn:
      "Core brand color system with HEX, RGB, and CMYK specs. Click any swatch to refine live.",
    footnoteTh: "*งานพิมพ์ออฟเซตควรเทียบค่า CMYK จาก Pantone/Proof จริง",
    footnoteEn: "*Verify CMYK print proofs before mass production.",
  },
  {
    index: 8,
    id: "color-ratio",
    chapterId: "02",
    chapterLabel: "BRAND COLOR.",
    titleTh: "COLOR RATIO & USAGE",
    titleEn: "COLOR RATIO & USAGE",
    descTh:
      "สัดส่วนการใช้สีที่แนะนำ (40 / 30 / 15 / 10 / 5%) เพื่อให้องค์ประกอบภาพรวมคุมโทนแบรนด์ได้สม่ำเสมอ",
    descEn:
      "Recommended proportional color hierarchy (40 / 30 / 15 / 10 / 5%) across layouts and touchpoints.",
    footnoteTh: "*ใช้สี Accent ไม่เกิน 5–10% สำหรับจุดดึงสายตา",
    footnoteEn: "*Reserve accent tones (5–10%) for focal highlights.",
  },
  {
    index: 9,
    id: "type-en",
    chapterId: "03",
    chapterLabel: "BRAND TYPEFACE.",
    titleTh: "ENGLISH TYPOGRAPHY",
    titleEn: "ENGLISH TYPOGRAPHY",
    descTh:
      "ระบบฟอนต์ภาษาอังกฤษสำหรับหัวข้อ (Heading) และเนื้อหา (Body) พร้อมชุดอักขระ A–Z และน้ำหนักตัวอักษรมาตรฐาน",
    descEn:
      "Latin typography hierarchy pairing Display Heading and Body fonts with full character set and weights.",
    footnoteTh: "*รองรับ Google Fonts สำหรับเว็บและสิ่งพิมพ์",
    footnoteEn: "*Licensed via Google Fonts for web and print.",
  },
  {
    index: 10,
    id: "type-th",
    chapterId: "03",
    chapterLabel: "BRAND TYPEFACE.",
    titleTh: "THAI TYPOGRAPHY",
    titleEn: "THAI TYPOGRAPHY",
    descTh:
      "ระบบฟอนต์ภาษาไทยที่จับคู่ให้เข้ากับภาษาอังกฤษอย่างลงตัว ทั้งพาดหัวและบทความยาว พร้อมตัวอย่างอักษร ก–ฮ",
    descEn:
      "Paired Thai typeface system engineered for legibility in headlines, UI labels, and long-form copy.",
    footnoteTh: "*ตั้งค่า Line-height 1.45–1.6 สำหรับภาษาไทย",
    footnoteEn: "*Use 1.45–1.6 line-height for Thai body paragraphs.",
  },
  {
    index: 11,
    id: "element-pattern",
    chapterId: "04",
    chapterLabel: "BRAND ELEMENT.",
    titleTh: "BRAND PATTERN SYSTEM",
    titleEn: "BRAND PATTERN SYSTEM",
    descTh:
      "ลายแพทเทิร์นอัตโนมัติจากสัญลักษณ์แบรนด์ แบ่งเป็น Grid Pattern สำหรับงานบรรจุภัณฑ์ และ Diagonal Pattern สำหรับสื่อสิ่งพิมพ์",
    descEn:
      "Seamless brand patterns generated from the mark: Grid tile for packaging and Diagonal tile for stationery.",
    footnoteTh: "*ปรับความทึบ 8–15% เมื่อใช้เป็นพื้นหลังใต้ข้อความ",
    footnoteEn: "*Reduce opacity to 8–15% when placed behind text.",
  },
  {
    index: 12,
    id: "asset-packaging",
    chapterId: "05",
    chapterLabel: "BRAND ASSET.",
    titleTh: "PACKAGING & MERCH",
    titleEn: "PACKAGING & MERCH",
    descTh:
      "แนวทางจัดวางโลโก้บนบรรจุภัณฑ์และของใช้จริง พร้อมแบบ Technical Spec หน้า-หลัง และขนาดมาตรฐานตามประเภทธุรกิจ",
    descEn:
      "Real-world packaging & merchandise presentation paired with front/back flat specifications.",
    footnoteTh: "*อัปโหลดภาพ Mockup ของทีมเพิ่มได้ในแท็บ Mockups",
    footnoteEn: "*Upload custom studio photos in the Mockups tab.",
  },
  {
    index: 13,
    id: "asset-signage",
    chapterId: "05",
    chapterLabel: "BRAND ASSET.",
    titleTh: "SIGNAGE & STICKERS",
    titleEn: "SIGNAGE & STICKERS",
    descTh:
      "ป้ายหน้าร้าน (Lightbox / Storefront) และชุดสติกเกอร์ไดคัท 4 เฉดสีสำหรับติดบรรจุภัณฑ์และของแถมลูกค้า",
    descEn:
      "Storefront lightbox signage and multi-colorway die-cut sticker sheet specifications.",
    footnoteTh: "*สติกเกอร์ไดคัทเว้นขอบขาว 2–3 mm รอบโลโก้",
    footnoteEn: "*Leave 2–3 mm white bleed border on die-cut stickers.",
  },
  {
    index: 14,
    id: "comm-social-grid",
    chapterId: "06",
    chapterLabel: "COMMUNICATION.",
    titleTh: "SOCIAL BANNER & IG",
    titleEn: "SOCIAL BANNER & IG",
    descTh:
      "ตัวอย่างการจัดวางหน้าโปรไฟล์ Instagram, ไอคอน Highlight สีแบรนด์ และตารางคุมโทน 3×3 Grid",
    descEn:
      "Instagram profile header, brand-colored Story Highlight icons, and cohesive 3×3 feed grid.",
    footnoteTh: "*ขนาดแนะนำ Feed 1080×1350 px (4:5) / Avatar 1080×1080 px",
    footnoteEn: "*Recommended Feed 1080×1350 px · Avatar 1080×1080 px.",
  },
  {
    index: 15,
    id: "comm-social-story",
    chapterId: "06",
    chapterLabel: "COMMUNICATION.",
    titleTh: "SOCIAL STORY 9:16",
    titleEn: "SOCIAL STORY 9:16",
    descTh:
      "เทมเพลต Story แนวตั้ง 9:16 จำนวน 3 รูปแบบ: พื้นสีทึบแบรนด์, แบ่งครึ่งภาพ-ข้อความ และภาพเต็มจอพร้อมโลโก้",
    descEn:
      "Three 9:16 vertical Story templates: solid brand tone, split editorial card, and full-bleed overlay.",
    footnoteTh: "*ขนาดมาตรฐาน 1080×1920 px เว้น Safe Zone บน-ล่าง 250 px",
    footnoteEn: "*1080×1920 px with 250 px top/bottom UI safe zones.",
  },
];

export const DEFAULT_COLOR_RATIOS = [40, 30, 15, 10, 5];

export function getEffectiveColorRatios(project: BrandProject): number[] {
  const count = Math.min(5, Math.max(1, project.palette.length));
  const raw =
    project.colorRatios && project.colorRatios.length >= count
      ? project.colorRatios.slice(0, count)
      : DEFAULT_COLOR_RATIOS.slice(0, count);
  const sum = raw.reduce((acc, v) => acc + Math.max(0, v), 0) || 100;
  return raw.map((v) => Math.round((Math.max(0, v) / sum) * 100));
}

export const INDUSTRY_PRESETS: Array<{
  id: IndustryPreset;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
}> = [
  {
    id: "universal",
    labelTh: "ทั่วไป (Universal)",
    labelEn: "Universal",
    descTh: "นามบัตร, ป้ายหน้าร้าน, ถุง, สติกเกอร์, App Icon",
    descEn: "Business card, signage, bag, stickers, app icon",
  },
  {
    id: "fnb",
    labelTh: "อาหาร & คาเฟ่ (F&B)",
    labelEn: "F&B / Cafe",
    descTh: "แก้วร้อน/เย็น, ที่รองแก้ว, กล่องอาหาร, ผ้ากันเปื้อน, กระดาษรอง",
    descEn: "Cups, coasters, food box, apron, greaseproof pattern",
  },
  {
    id: "beauty",
    labelTh: "ความงาม & สกินแคร์ (Beauty)",
    labelEn: "Beauty / Skincare",
    descTh: "กล่องเซรั่ม/ขวด, สติกเกอร์ซีล, ถุงกระดาษ, นามบัตร, IG Grid",
    descEn: "Serum bottle/box, seal stickers, boutique bag, card",
  },
  {
    id: "fashion",
    labelTh: "แฟชั่น & รีเทล (Fashion)",
    labelEn: "Fashion / Retail",
    descTh: "ถุงช้อปปิ้ง, เสื้อ/ป้ายแท็ก, ป้ายหน้าร้าน, สติกเกอร์, นามบัตร",
    descEn: "Shopping bag, apparel/tag, storefront sign, stickers",
  },
  {
    id: "digital",
    labelTh: "ดิจิทัล & เทค (Digital)",
    labelEn: "Digital / Tech",
    descTh: "App Icon, Browser Tab, IG Grid/Story, เสื้อ Merch",
    descEn: "App icon, browser tab, IG grid/story, merch tee",
  },
];
