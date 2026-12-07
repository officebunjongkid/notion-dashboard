import type {
  BrandProject,
  CustomTemplateConfig,
  IndustryPreset,
  PresentationTemplateId,
} from "./types";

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

export interface PresentationTemplateMeta {
  id: PresentationTemplateId;
  nameTh: string;
  nameEn: string;
  refTag: string;
  descTh: string;
  descEn: string;
  canvasBg: string;
  surfaceBg: string;
  inkColor: string;
  previewSwatches: [string, string, string];
  defaultConfig: CustomTemplateConfig;
}

export const PRESENTATION_TEMPLATES: PresentationTemplateMeta[] = [
  {
    id: "editorial-warm",
    nameTh: "Warm Editorial",
    nameEn: "Warm Editorial",
    refTag: "Mola Mola",
    descTh: "กระดาษครีมอุ่น คั่นบทเต็มจอไล่เฉดสี คอลัมน์จัดวางแบบนิตยสาร",
    descEn: "Warm linen paper, full-bleed textured dividers, classic editorial grid",
    canvasBg: "#FAF9F6",
    surfaceBg: "#F3EEE7",
    inkColor: "#141619",
    previewSwatches: ["#572814", "#EBE1CC", "#FAF9F6"],
    defaultConfig: {
      canvasBg: "#FAF9F6",
      railBg: "#FAF9F6",
      inkColor: "#141619",
      layoutMode: "editorial-rail",
      dividerMode: "gradient",
      cornerRadius: "rounded",
    },
  },
  {
    id: "nocturne-luxe",
    nameTh: "Nocturne Lounge",
    nameEn: "Nocturne Lounge",
    refTag: "NOVA",
    descTh: "แถบซ้ายสีทรายอุ่น คู่พื้นเข้มหรู + คั่นบทโค้งแบ่งครึ่งภาพ & ดาว 4 แฉก",
    descEn: "Warm sand rail with moody umber/charcoal canvas, curved split dividers & 4-point star motif",
    canvasBg: "#E6E3DB",
    surfaceBg: "#CCBFA5",
    inkColor: "#20201E",
    previewSwatches: ["#73441F", "#20201E", "#CCBFA5"],
    defaultConfig: {
      canvasBg: "#E6E3DB",
      railBg: "#CCBFA5",
      inkColor: "#20201E",
      layoutMode: "nocturne-rail",
      dividerMode: "curved-split",
      cornerRadius: "medium",
    },
  },
  {
    id: "pop-vibrant",
    nameTh: "Pop Street",
    nameEn: "Pop Street",
    refTag: "KorEekChin",
    descTh: "บล็อกสีสดจัดจ้าน การ์ดขาวมุมมน + แถบริบบิ้นสีแบรนด์ด้านล่างทุกหน้า",
    descEn: "High-energy bold color blocks, rounded white artboard cards & bottom brand ribbon bar",
    canvasBg: "#F4E9F1",
    surfaceBg: "#FFFFFF",
    inkColor: "#1F1218",
    previewSwatches: ["#E11979", "#FFBE3B", "#5D0326"],
    defaultConfig: {
      canvasBg: "#F4E9F1",
      railBg: "#F4E9F1",
      inkColor: "#1F1218",
      layoutMode: "pop-ribbon",
      dividerMode: "bold-pop",
      cornerRadius: "rounded",
    },
  },
  {
    id: "serene-luxury",
    nameTh: "Serene Split",
    nameEn: "Serene Split",
    refTag: "Sukhara",
    descTh: "หัวกระดาษขาวสะอาดตัดแถบสีอ่อนละมุน คั่นบททรงคลื่นออร์แกนิก",
    descEn: "Crisp white top header band over serene tinted canvas with organic wave dividers",
    canvasBg: "#F3EFE7",
    surfaceBg: "#FFFFFF",
    inkColor: "#1E293B",
    previewSwatches: ["#314768", "#F3EFE7", "#CBBCA0"],
    defaultConfig: {
      canvasBg: "#F3EFE7",
      railBg: "#FFFFFF",
      inkColor: "#1E293B",
      layoutMode: "serene-split",
      dividerMode: "organic-wave",
      cornerRadius: "rounded",
    },
  },
  {
    id: "heritage-craft",
    nameTh: "Heritage Frame",
    nameEn: "Heritage Frame",
    refTag: "Jinling",
    descTh: "พื้นครีมลินินกรอบเส้นคู่ คลาสสิกอบอุ่น โชว์บล็อกสีเด่นชัดเจน",
    descEn: "Warm linen canvas with refined double-line frames and bold color-block showcases",
    canvasBg: "#FDF5E6",
    surfaceBg: "#FAF0DC",
    inkColor: "#241914",
    previewSwatches: ["#912020", "#FDF2DE", "#C99747"],
    defaultConfig: {
      canvasBg: "#FDF5E6",
      railBg: "#FDF5E6",
      inkColor: "#241914",
      layoutMode: "heritage-frame",
      dividerMode: "heritage-frame",
      cornerRadius: "rounded",
    },
  },
  {
    id: "architectural-minimal",
    nameTh: "Architectural Grid",
    nameEn: "Architectural Grid",
    refTag: "Ginggaanbai",
    descTh: "ขาว-ดำคอนทราสต์สูง เส้นกริดสถาปัตย์คมชัด เรียบหรูสไตล์สตูดิโอ",
    descEn: "High-contrast monochrome studio grid with sharp hairline rules and dark slate dividers",
    canvasBg: "#FFFFFF",
    surfaceBg: "#F4F4F2",
    inkColor: "#1D1D1D",
    previewSwatches: ["#1D1D1D", "#FFFFFF", "#A29983"],
    defaultConfig: {
      canvasBg: "#FFFFFF",
      railBg: "#FFFFFF",
      inkColor: "#1D1D1D",
      layoutMode: "architectural-grid",
      dividerMode: "dark-studio",
      cornerRadius: "sharp",
    },
  },
  {
    id: "custom",
    nameTh: "Custom Studio",
    nameEn: "Custom Studio",
    refTag: "คัสตอมเอง",
    descTh: "ปรับสีพื้นหลัง แถบข้าง โครงเลย์เอาต์ ความโค้งมุม และหน้าคั่นบทเองได้ทุกจุด",
    descEn: "Fully customizable canvas, rail color, layout structure, corners & divider style",
    canvasBg: "#FAF9F6",
    surfaceBg: "#FFFFFF",
    inkColor: "#141619",
    previewSwatches: ["#111316", "#6366F1", "#F8FAFC"],
    defaultConfig: {
      canvasBg: "#FAF9F6",
      railBg: "#F4F4F6",
      inkColor: "#141619",
      layoutMode: "editorial-rail",
      dividerMode: "gradient",
      cornerRadius: "medium",
    },
  },
];

export function resolveTemplateConfig(
  project: BrandProject
): CustomTemplateConfig {
  const id = project.templateStyle ?? "editorial-warm";
  const meta =
    PRESENTATION_TEMPLATES.find((t) => t.id === id) ??
    PRESENTATION_TEMPLATES[0];
  if (project.customTemplate) {
    return {
      ...meta.defaultConfig,
      ...project.customTemplate,
    };
  }
  return meta.defaultConfig;
}

export interface AiMockupPresetItem {
  id: string;
  titleTh: string;
  titleEn: string;
  spec: string;
  prompt: string;
}

export const INDUSTRY_AI_MOCKUP_SETS: Record<IndustryPreset, AiMockupPresetItem[]> = {
  fnb: [
    {
      id: "fnb-cup",
      titleTh: "แก้วกาแฟ 8oz & ที่รองแก้ว",
      titleEn: "8oz Coffee Cup & Coaster",
      spec: "8oz / 240ml · 90×90 mm Coaster",
      prompt:
        "Takeaway paper coffee cup 8oz with branded sleeve and matching die-cut paper coaster on warm wooden cafe counter, soft morning sunlight",
    },
    {
      id: "fnb-takeaway",
      titleTh: "กล่องอาหาร Takeaway & สายคาด",
      titleEn: "Takeaway Box & Belly-Band",
      spec: "180×130×65 mm · Kraft & Brand Sleeve",
      prompt:
        "Artisan restaurant takeaway kraft food box and paper bowl wrapped with branded belly-band and paper chopstick sleeve, warm editorial food styling",
    },
    {
      id: "fnb-menu-qr",
      titleTh: "เมนูอาหาร & ป้าย QR อะคริลิก",
      titleEn: "Print Menu & Acrylic QR Standee",
      spec: "A4 Menu · 100×150 mm Acrylic Standee",
      prompt:
        "Textured matte print restaurant menu book next to a minimalist frosted acrylic QR code table standee on stone dining table, natural daylight",
    },
    {
      id: "fnb-apron",
      titleTh: "ผ้ากันเปื้อน & ถุงกระดาษหน้าร้าน",
      titleEn: "Staff Apron & Takeaway Bag",
      spec: "Canvas Apron · 240×310 mm Kraft Bag",
      prompt:
        "Heavyweight cotton barista apron with embroidered chest logo next to a flat-bottom takeaway paper bag in warm cafe interior lighting",
    },
  ],
  wellness: [
    {
      id: "well-bottles",
      titleTh: "ขวดน้ำมันหอมแก้วสีชา & เทียนหอม",
      titleEn: "Amber Dropper Bottle & Aroma Candle",
      spec: "30ml Dropper · 200g Glass Candle",
      prompt:
        "Spa aromatherapy amber glass dropper bottle, pump bottle, and clear glass scented candle with grained matte ivory paper labels on travertine stone, soft natural spa daylight",
    },
    {
      id: "well-giftbox",
      titleTh: "กล่องกิ๊ฟเซ็ตลิ้นชัก & ถุงริบบิ้น",
      titleEn: "Drawer Gift Box & Ribbon Bag",
      spec: "220×160×80 mm Box · Ribbon Handle Bag",
      prompt:
        "Luxury spa ivory textured drawer gift box with branded ribbon and matching boutique paper bag with ribbon handles on warm sand surface, serene studio lighting",
    },
    {
      id: "well-uniform",
      titleTh: "ชุดยูนิฟอร์มลินิน & เซ็ตผ้าขนหนู",
      titleEn: "Linen Uniform & Welcome Towel Set",
      spec: "Linen Blend · Embroidered Bathrobe & Towels",
      prompt:
        "Folded cream ribbed cotton bathrobe, embroidered spa towels, linen staff tunic, and wooden welcome tray with ceramic teacup in calm sunlit Thai wellness spa",
    },
    {
      id: "well-signage",
      titleTh: "ป้ายทางเดินอะคริลิก & ป้ายหน้าห้อง",
      titleEn: "Wayfinding Blade Sign & Room Tag",
      spec: "Frosted Acrylic · Die-cut Door Tag",
      prompt:
        "Frosted acrylic projecting wayfinding blade sign mounted on warm plaster spa wall with dappled sunlight and minimalist architectural shadow",
    },
  ],
  beauty: [
    {
      id: "bty-serum",
      titleTh: "ขวดเซรั่ม 30ml & กล่องสกินแคร์",
      titleEn: "30ml Serum Bottle & Outer Box",
      spec: "30ml Frosted Glass · 45×45×115 mm Box",
      prompt:
        "Minimalist skincare frosted glass serum dropper bottle standing beside its matte embossed outer packaging box on travertine plinth, crisp editorial studio light",
    },
    {
      id: "bty-bag",
      titleTh: "ถุงช้อปปิ้งบูติกพร้อมริบบิ้น",
      titleEn: "Boutique Paper Bag",
      spec: "220×260×100 mm · Matte Laminated",
      prompt:
        "Luxury cosmetics matte paper shopping bag with woven ribbon handles and foil-stamped logo on clean marble studio surface",
    },
    {
      id: "bty-card",
      titleTh: "การ์ดขอบคุณ & สติกเกอร์ซีล",
      titleEn: "Thank You Card & Seal Stickers",
      spec: "105×148 mm Card · 35 mm Round Seal",
      prompt:
        "Flat-lay of embossed skincare thank-you card, tissue paper wrapped box sealed with round branded logo sticker on soft neutral linen backdrop",
    },
    {
      id: "bty-plinth",
      titleTh: "แท่นโชว์สินค้าหน้าร้าน",
      titleEn: "Retail Display Plinth",
      spec: "Countertop Display · Cream & Brand Accent",
      prompt:
        "Beauty cream jar and cleanser tube arranged on geometric stone podium with branded backdrop card, soft diffused luxury photography",
    },
  ],
  architecture: [
    {
      id: "arch-sign",
      titleTh: "ป้ายออฟฟิศ 3D & ป้ายสแตนเลส",
      titleEn: "3D Office Sign & Stainless Plaque",
      spec: "180×48 mm Brushed Steel · Frosted Glass",
      prompt:
        "Architectural studio 3D matte metal logo mounted on frosted glass entrance wall and brushed stainless steel site plaque on raw concrete, warm gallery lighting",
    },
    {
      id: "arch-stationery",
      titleTh: "นามบัตร & แฟ้มใบเสนอราคา",
      titleEn: "Name Card & Quotation Binder",
      spec: "90×55 mm Card · A4 Textured Binder",
      prompt:
        "Minimalist flat-lay of matte charcoal name cards stacked on curved white stone next to a black textured leatherette A4 quotation binder and embossed letterhead",
    },
    {
      id: "arch-uniform",
      titleTh: "บัตรพนักงานสายคล้อง & โปโล/หมวก",
      titleEn: "Lanyard Badge, Polo & Cap",
      spec: "50×75 mm Badge · Heavyweight Polo",
      prompt:
        "Black piqué polo shirt with clean chest logo, matching twill cap, and minimalist matte PVC staff name tag with black lanyard on concrete slab with palm shadows",
    },
    {
      id: "arch-jflag",
      titleTh: "ธง J-Flag & หน้าจอสไลด์แล็ปท็อป",
      titleEn: "J-Flags & Laptop Presentation",
      spec: "800×2000 mm J-Flag · 16:9 Deck",
      prompt:
        "Silver laptop resting on rough architectural concrete block displaying sleek dark editorial brand presentation slides, studio daylight",
    },
  ],
  fashion: [
    {
      id: "fash-bag",
      titleTh: "ถุงช้อปปิ้ง & ป้ายแท็ก Hangtag",
      titleEn: "Shopping Bag & Woven Hangtag",
      spec: "320×260×110 mm Bag · 50×90 mm Tag",
      prompt:
        "Fashion retail heavy matte paper shopping bag beside thick cotton swing hangtag with woven string and embossed logo on concrete studio floor",
    },
    {
      id: "fash-tee",
      titleTh: "เสื้อยืด Heavyweight Cotton",
      titleEn: "Heavyweight Cotton T-Shirt",
      spec: "260gsm Oversized Tee · Chest & Back Print",
      prompt:
        "Folded heavyweight oversized cotton t-shirt with crisp screen-printed brand logo on textured slate stone background, editorial fashion flat-lay",
    },
    {
      id: "fash-store",
      titleTh: "ป้ายหน้าร้านบูติก",
      titleEn: "Boutique Storefront Signage",
      spec: "600 mm Circular Lightbox · Facade",
      prompt:
        "Minimalist fashion boutique storefront with circular matte projecting lightbox sign and clean glass window display, soft afternoon architectural light",
    },
    {
      id: "fash-mailer",
      titleTh: "กล่องพัสดุ & สติกเกอร์ไดคัท",
      titleEn: "E-Commerce Mailer Box & Stickers",
      spec: "300×220×80 mm Mailer · Die-cut Sheet",
      prompt:
        "Custom corrugated fashion e-commerce mailer box printed with brand logo inside lid, tissue wrap, and die-cut brand stickers on clean studio table",
    },
  ],
  digital: [
    {
      id: "dig-laptop",
      titleTh: "หน้าเว็บ Landing Page บนแล็ปท็อป",
      titleEn: "Laptop Website Hero",
      spec: "1440×900 Desktop Web · Dark/Light",
      prompt:
        "Modern silver laptop on minimalist desk displaying clean SaaS brand website hero screen with bold typography and brand logo, crisp studio lighting",
    },
    {
      id: "dig-mobile",
      titleTh: "ไอคอนแอป & หน้าจอมือถือ",
      titleEn: "Mobile App Icon & UI Screen",
      spec: "1024×1024 App Icon · iOS Screen",
      prompt:
        "Hand-held modern smartphone showcasing sleek mobile app splash screen and home screen app icon with brand logo, soft blurred tech studio background",
    },
    {
      id: "dig-merch",
      titleTh: "เสื้อทีม Merch & สายคล้องคอ",
      titleEn: "Team Merch Hoodie & Lanyard",
      spec: "Merch Apparel · Event Lanyard",
      prompt:
        "Dark heavyweight tech startup hoodie and woven event lanyard badge featuring crisp white brand logo on minimal concrete backdrop",
    },
    {
      id: "dig-stickers",
      titleTh: "ชุดสติกเกอร์ติดแล็ปท็อป",
      titleEn: "Die-cut Laptop Sticker Pack",
      spec: "60–80 mm Vinyl Die-cut Pack",
      prompt:
        "Collection of matte vinyl die-cut brand logo stickers arranged neatly next to an aluminum laptop and notebook on clean light studio desk",
    },
  ],
  universal: [
    {
      id: "uni-card",
      titleTh: "นามบัตร & ชุดเครื่องเขียน",
      titleEn: "Business Card & Stationery",
      spec: "90×55 mm · 350gsm Matte + Envelope",
      prompt:
        "Premium minimalist business cards, matching letterhead, and envelope arranged in clean isometric flat-lay on warm stone studio surface",
    },
    {
      id: "uni-sign",
      titleTh: "ป้ายหน้าร้าน Lightbox",
      titleEn: "Storefront Lightbox Sign",
      spec: "600×600 mm · Matte Metal Frame",
      prompt:
        "Clean circular illuminated storefront lightbox sign with brand logo mounted on minimalist architectural facade wall, soft daylight",
    },
    {
      id: "uni-bag",
      titleTh: "ถุงผ้าแคนวาส / ถุงกระดาษ",
      titleEn: "Canvas Tote / Brand Bag",
      spec: "350×400 mm · 14oz Cotton Canvas",
      prompt:
        "Heavyweight natural cotton canvas tote bag with crisp screen-printed brand logo hanging against clean textured plaster wall, studio light",
    },
    {
      id: "uni-stickers",
      titleTh: "ชุดสติกเกอร์ไดคัท 4 เฉดสี",
      titleEn: "4-Colorway Die-cut Stickers",
      spec: "60×60 mm · 3mm White Bleed",
      prompt:
        "Set of four die-cut vinyl brand logo stickers in brand colorways arranged cleanly on matte neutral paper, top-down studio photography",
    },
  ],
};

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
    descTh: "นามบัตร, ป้ายหน้าร้าน, ถุงผ้า, สติกเกอร์, App Icon",
    descEn: "Business card, signage, tote bag, stickers, app icon",
  },
  {
    id: "fnb",
    labelTh: "ร้านอาหาร & คาเฟ่ (F&B)",
    labelEn: "Restaurant & Cafe",
    descTh: "แก้วกาแฟ 8oz, กล่อง Takeaway, เมนู/QR อะคริลิก, ผ้ากันเปื้อน",
    descEn: "Coffee cup, takeaway box, menu/QR standee, apron",
  },
  {
    id: "wellness",
    labelTh: "สปา & เวลเนส (Wellness)",
    labelEn: "Spa & Wellness",
    descTh: "ขวดน้ำมันหอมสีชา, กล่องกิ๊ฟเซ็ต, ยูนิฟอร์มลินิน, ป้ายทางเดิน",
    descEn: "Amber dropper & candle, gift box, linen uniform, wayfinding",
  },
  {
    id: "beauty",
    labelTh: "ความงาม & สกินแคร์ (Beauty)",
    labelEn: "Beauty & Skincare",
    descTh: "ขวดเซรั่ม 30ml, กล่องสกินแคร์, ถุงบูติก, การ์ด & สติกเกอร์ซีล",
    descEn: "Serum bottle/box, boutique bag, thank-you card, seals",
  },
  {
    id: "architecture",
    labelTh: "สถาปัตย์ & องค์กร (Studio)",
    labelEn: "Architecture & Corp",
    descTh: "ป้ายออฟฟิศ 3D, แฟ้มใบเสนอราคา, สายคล้องบัตร/โปโล, J-Flag",
    descEn: "3D office sign, quotation binder, lanyard/polo, J-flag",
  },
  {
    id: "fashion",
    labelTh: "แฟชั่น & รีเทล (Fashion)",
    labelEn: "Fashion & Retail",
    descTh: "ถุงช้อปปิ้ง, เสื้อ Heavyweight, ป้ายหน้าร้าน, กล่องพัสดุ",
    descEn: "Shopping bag, heavyweight tee, storefront sign, mailer box",
  },
  {
    id: "digital",
    labelTh: "ดิจิทัล & เทค (Digital)",
    labelEn: "Digital & Tech",
    descTh: "หน้าเว็บแล็ปท็อป, App Icon มือถือ, เสื้อ Merch, สติกเกอร์",
    descEn: "Laptop hero, mobile app icon, merch hoodie, stickers",
  },
];
