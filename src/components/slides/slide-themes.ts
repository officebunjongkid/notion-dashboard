import type {
  SlideItem,
  SlideLayout,
  SlideThemeId,
} from "@/types/phase5";

export interface SlideThemeSpec {
  id: SlideThemeId;
  label: string;
  bg: string;
  altBg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  defaultAccent: string;
  isDark: boolean;
}

export const SLIDE_THEMES: Record<SlideThemeId, SlideThemeSpec> = {
  warm_editorial: {
    id: "warm_editorial",
    label: "Warm Paper (Editorial)",
    bg: "#F8F6F1",
    altBg: "#EFECE4",
    surface: "#FFFFFF",
    text: "#151413",
    muted: "#5C5852",
    border: "rgba(21,20,19,0.14)",
    defaultAccent: "#C2591A",
    isDark: false,
  },
  swiss_crimson: {
    id: "swiss_crimson",
    label: "Swiss Signal (Bone & Red)",
    bg: "#F5F4F0",
    altBg: "#EAE8E1",
    surface: "#FFFFFF",
    text: "#111214",
    muted: "#585A60",
    border: "rgba(17,18,20,0.15)",
    defaultAccent: "#D9381E",
    isDark: false,
  },
  clean_mono: {
    id: "clean_mono",
    label: "Gallery White (Minimal)",
    bg: "#FFFFFF",
    altBg: "#F4F5F7",
    surface: "#F8F9FA",
    text: "#101114",
    muted: "#5B606B",
    border: "rgba(16,17,20,0.12)",
    defaultAccent: "#18181B",
    isDark: false,
  },
  midnight_cobalt: {
    id: "midnight_cobalt",
    label: "Midnight Cobalt (Tech)",
    bg: "#0B0E14",
    altBg: "#121722",
    surface: "#151B27",
    text: "#F4F6FA",
    muted: "#96A0B5",
    border: "rgba(244,246,250,0.14)",
    defaultAccent: "#3B82F6",
    isDark: true,
  },
  noir_gold: {
    id: "noir_gold",
    label: "Carbon & Ochre (Executive)",
    bg: "#101012",
    altBg: "#18181B",
    surface: "#1B1B1F",
    text: "#F5F4F0",
    muted: "#A09E97",
    border: "rgba(245,244,240,0.14)",
    defaultAccent: "#D4A017",
    isDark: true,
  },
  emerald_sage: {
    id: "emerald_sage",
    label: "Deep Pine (Studio)",
    bg: "#091A15",
    altBg: "#0F261F",
    surface: "#132E26",
    text: "#F2F7F5",
    muted: "#99B8AE",
    border: "rgba(242,247,245,0.14)",
    defaultAccent: "#10B981",
    isDark: true,
  },
};

export function resolveSlideTheme(themeId: string | undefined): SlideThemeSpec {
  if (themeId && themeId in SLIDE_THEMES) {
    return SLIDE_THEMES[themeId as SlideThemeId];
  }
  return SLIDE_THEMES.warm_editorial;
}

export const SLIDE_LAYOUT_META: Record<
  SlideLayout,
  {
    label: string;
    desc: string;
    defaultEyebrow: string;
    defaultTitle: string;
    defaultSubtitle: string;
  }
> = {
  cover: {
    label: "Cover (ปกเปิด)",
    desc: "ปก Editorial อสมมาตร พาดหัวคม + เมตาโปรเจกต์",
    defaultEyebrow: "Campaign Proposal · 2026",
    defaultTitle: "ชื่อแคมเปญ / โปรเจกต์หลัก",
    defaultSubtitle: "คำโปรยสั้นชัด สรุปโจทย์และผลลัพธ์ที่ส่งมอบ",
  },
  agenda: {
    label: "Agenda (สารบัญ)",
    desc: "สารบัญเรียงเลขคั่นเส้น 1px + กรอบเป้าหมาย",
    defaultEyebrow: "01 · Agenda",
    defaultTitle: "หัวข้อการนำเสนอวันนี้",
    defaultSubtitle: "ลำดับเนื้อหาและกรอบเวลาการประชุม",
  },
  big_idea: {
    label: "Big Idea (แกนหลัก)",
    desc: "Manifesto พาดหัวใหญ่ + ตัวเลขหลัก + 3 เสาหลักไร้กรอบซ้อน",
    defaultEyebrow: "02 · The Big Idea",
    defaultTitle: "“ประโยค Core Idea ที่ชัดและจำง่ายที่สุด”",
    defaultSubtitle: "เหตุผลเชิงกลยุทธ์ที่รองรับแนวคิดนี้",
  },
  two_column: {
    label: "2-Column (เปรียบเทียบ 2 ฝั่ง)",
    desc: "แบ่งซ้าย-ขวาด้วยเส้น 1px (Strategy vs Deliverables)",
    defaultEyebrow: "03 · Strategy & Execution",
    defaultTitle: "แนวทางเชิงกลยุทธ์และการผลิตจริง",
    defaultSubtitle: "เชื่อมโจทย์ธุรกิจเข้ากับชิ้นงานที่ส่งมอบ",
  },
  moodboard: {
    label: "Moodboard (ภาพอ้างอิง & โทนสี)",
    desc: "Contact sheet 4 กรอบเต็มพื้นที่ + ชุดสี HEX",
    defaultEyebrow: "04 · Visual Direction",
    defaultTitle: "Moodboard & Look & Feel",
    defaultSubtitle: "ทิศทางภาพ แสง วัสดุ และคู่สีหลัก",
  },
  timeline: {
    label: "Timeline (แผนงาน)",
    desc: "เส้นไทม์ไลน์แนวนอนเชื่อม 4 เฟสพร้อม Milestone",
    defaultEyebrow: "05 · Project Timeline",
    defaultTitle: "แผนการดำเนินงานและวันส่งมอบ",
    defaultSubtitle: "แบ่งรอบตรวจงานชัดเจนเพื่อให้เปิดตัวทันกำหนด",
  },
  pricing: {
    label: "Pricing (แพ็กเกจ & ราคา)",
    desc: "คอลัมน์ราคา 3 ตัวเลือก + แพ็กเกจแนะนำ + เงื่อนไข",
    defaultEyebrow: "06 · Scope & Investment",
    defaultTitle: "ข้อเสนอแพ็กเกจและงบประมาณ",
    defaultSubtitle: "เลือกขอบเขตงานที่เหมาะกับเป้าหมายในไตรมาสนี้",
  },
  thank_you: {
    label: "Thank You (หน้าปิด)",
    desc: "หน้าปิดนิ่งคม + ขั้นตอนถัดไปและช่องทางติดต่อ",
    defaultEyebrow: "Next Steps",
    defaultTitle: "พร้อมเริ่มสร้างโปรเจกต์ไปด้วยกัน",
    defaultSubtitle: "BUNJONGKID STUDIO — Creative, Design & Production",
  },
};

export function createDefaultSlide(
  layout: SlideLayout,
  index = 1
): SlideItem {
  const meta = SLIDE_LAYOUT_META[layout];
  const id = `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (layout === "cover") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "Prepared by BUNJONGKID Team",
      bullets: ["Brand Strategy", "Visual Identity", "Production"],
      secondaryTitle: "",
      secondaryBullets: [],
      imageUrls: [],
      highlightStat: "2026",
      speakerNotes: "",
    };
  }

  if (layout === "agenda") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "",
      bullets: [
        "Market Insight & โจทย์ของแบรนด์",
        "Big Idea & Creative Direction",
        "Visual Moodboard & Deliverables",
        "Project Timeline & Scope",
      ],
      secondaryTitle: "เป้าหมายหลัก",
      secondaryBullets: [
        "สร้างภาพจำใหม่ที่ต่างจากคู่แข่งในตลาด",
        "ส่งมอบชุดชิ้นงานพร้อมเปิดตัวทุกช่องทาง",
      ],
      imageUrls: [],
      highlightStat: "45 min",
      speakerNotes: "",
    };
  }

  if (layout === "two_column") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "",
      bullets: [
        "กลุ่มเป้าหมายหลัก: คนทำงานรุ่นใหม่สายไลฟ์สไตล์",
        "Core Message: ใช้งานง่าย เห็นผลจริงในชีวิตประจำวัน",
        "โทนการสื่อสาร: จริงใจ กระชับ ตรงประเด็น",
      ],
      secondaryTitle: "Deliverables ที่จะได้รับ",
      secondaryBullets: [
        "Hero Key Visual 3 ชุดหลัก",
        "Short Video / Reels 6 คลิป",
        "Social & Ad Templates พร้อมใช้งาน",
      ],
      imageUrls: [],
      highlightStat: "2 Pillars",
      speakerNotes: "",
    };
  }

  if (layout === "moodboard") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "ทิศทางภาพเน้นแสงธรรมชาติ วัสดุสัมผัสจริง และการจัดวางแบบ Editorial สะอาดตา",
      bullets: [
        "Editorial Typography",
        "Natural Daylight",
        "Tactile Packaging",
        "High-Contrast Framing",
      ],
      secondaryTitle: "Color Direction",
      secondaryBullets: ["#151413", "#F8F6F1", "#C2591A", "#78716C"],
      imageUrls: [],
      highlightStat: "Visual Mood",
      speakerNotes: "",
    };
  }

  if (layout === "timeline") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "",
      bullets: [
        "Week 1 · Kickoff & Brief — สรุปทิศทางและ Moodboard",
        "Week 2–3 · Production — ออกแบบ Key Visual และถ่ายทำ",
        "Week 4 · Client Review — ส่งตรวจผ่าน Approval Link (2 รอบ)",
        "Week 5 · Final Delivery — ส่งไฟล์ Master พร้อม Launch",
      ],
      secondaryTitle: "",
      secondaryBullets: ["Kickoff", "Produce", "Review", "Launch"],
      imageUrls: [],
      highlightStat: "5 Weeks",
      speakerNotes: "",
    };
  }

  if (layout === "pricing") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "เงื่อนไขชำระเงิน: มัดจำ 50% ก่อนเริ่มงาน และ 50% เมื่ออนุมัติไฟล์ Final",
      bullets: [
        "Starter · ฿65,000 | Key Visual 2 ชิ้น + Artwork 5 ชิ้น + แก้ไขได้ 2 รอบ",
        "Standard (แนะนำ) · ฿120,000 | CI + Key Visual 4 ชิ้น + Reels 4 คลิป + Master Files",
        "Full Campaign · ฿195,000 | Brand System + Launch Film + คอนเทนต์เปิดตัวครบชุด",
      ],
      secondaryTitle: "รวมอยู่ในแพ็กเกจ",
      secondaryBullets: [
        "โควต้าปรับแก้ 2 รอบหลัก",
        "ไฟล์ต้นฉบับ Master พร้อมพิมพ์และออนไลน์",
      ],
      imageUrls: [],
      highlightStat: "฿120,000",
      speakerNotes: "",
    };
  }

  if (layout === "thank_you") {
    return {
      id,
      layout,
      eyebrow: meta.defaultEyebrow,
      title: meta.defaultTitle,
      subtitle: meta.defaultSubtitle,
      body: "ติดต่อ AE ประจำโปรเจกต์ · LINE OA @bunjongkid · hello@bunjongkid.com",
      bullets: [
        "คอนเฟิร์มแพ็กเกจและขอบเขตงานที่เลือก",
        "นัด Kickoff Meeting กับทีม Creative ภายในสัปดาห์นี้",
      ],
      secondaryTitle: "",
      secondaryBullets: [],
      imageUrls: [],
      highlightStat: "Let's Start",
      speakerNotes: "",
    };
  }

  return {
    id,
    layout: "big_idea",
    eyebrow: `${String(index).padStart(2, "0")} · Big Idea`,
    title: meta.defaultTitle,
    subtitle: meta.defaultSubtitle,
    body: "อธิบายแนวคิดสำคัญและผลลัพธ์ทางธุรกิจที่คาดว่าจะเกิดขึ้นกับแบรนด์ของลูกค้า",
    bullets: [
      "Insight จุดที่ผู้บริโภคสัมผัสได้จริง",
      "Creative Angle ที่แตกต่างจากคู่แข่งในหมวดเดียวกัน",
      "Impact ที่วัดผลได้ทั้งการจดจำและยอดขาย",
    ],
    secondaryTitle: "",
    secondaryBullets: [],
    imageUrls: [],
    highlightStat: "3x Recall",
    speakerNotes: "",
  };
}

export interface DeckStarterTemplate {
  id: string;
  label: string;
  description: string;
  themeId: SlideThemeId;
  slides: SlideLayout[];
}

export const DECK_STARTER_TEMPLATES: DeckStarterTemplate[] = [
  {
    id: "pitch_full",
    label: "Brand Pitch Deck ครบสูตร (8 สไลด์)",
    description:
      "Cover → Agenda → Big Idea → 2-Column → Moodboard → Timeline → Pricing → Thank You",
    themeId: "warm_editorial",
    slides: [
      "cover",
      "agenda",
      "big_idea",
      "two_column",
      "moodboard",
      "timeline",
      "pricing",
      "thank_you",
    ],
  },
  {
    id: "creative_concept",
    label: "Creative Concept & Moodboard (5 สไลด์)",
    description: "โทน Swiss Editorial สำหรับทีมครีเอทีฟพรีเซนต์ไอเดีย + ภาพอ้างอิง",
    themeId: "swiss_crimson",
    slides: ["cover", "big_idea", "moodboard", "two_column", "thank_you"],
  },
  {
    id: "ae_proposal",
    label: "AE Proposal & Pricing (4 สไลด์)",
    description: "โทนผู้บริหาร Carbon & Ochre กระชับสำหรับปิดดีลลูกค้า",
    themeId: "noir_gold",
    slides: ["cover", "two_column", "timeline", "pricing"],
  },
  {
    id: "monthly_report",
    label: "Monthly Performance Report (5 สไลด์)",
    description: "สรุปผลแคมเปญรายเดือน + ตัวเลข KPI + แผนเดือนถัดไป",
    themeId: "midnight_cobalt",
    slides: ["cover", "agenda", "big_idea", "two_column", "timeline"],
  },
  {
    id: "case_study",
    label: "Case Study & Portfolio (5 สไลด์)",
    description: "โทน Gallery White โชว์ผลงานจริงแบบสตูดิโอดีไซน์",
    themeId: "clean_mono",
    slides: ["cover", "big_idea", "moodboard", "moodboard", "thank_you"],
  },
];
