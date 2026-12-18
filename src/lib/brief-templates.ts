export type BriefType = "strategy" | "identity" | "communication";

export type BriefFieldType =
  | "text"
  | "textarea"
  | "select"
  | "multiselect"
  | "slider"
  | "date"
  | "url";

export interface BriefField {
  key: string;
  label: string;
  type: BriefFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  leftLabel?: string;
  rightLabel?: string;
  rows?: number;
  halfWidth?: boolean;
}

export interface BriefSection {
  id: string;
  title: string;
  subtitle?: string;
  fields: BriefField[];
}

export interface BriefTemplate {
  type: BriefType;
  badge: string;
  title: string;
  subtitle: string;
  accentHex: string;
  handoffDepartment: string;
  estimatedMinutes: string;
  sections: BriefSection[];
}

export const BRIEF_TEMPLATES: Record<BriefType, BriefTemplate> = {
  strategy: {
    type: "strategy",
    badge: "01 · Brand Strategy",
    title: "ฟอร์มรับบรีฟกลยุทธ์แบรนด์ (Brand Strategy Brief)",
    subtitle:
      "เจาะลึกรากฐานธุรกิจ, Purpose, กลุ่มเป้าหมาย, Anti-Target, คู่แข่ง, จุดยืน (Positioning), บุคลิก (Archetype) และโครงสร้างแบรนด์ (Architecture)",
    accentHex: "#111316",
    handoffDepartment: "Creative + AE",
    estimatedMinutes: "12–15 นาที",
    sections: [
      {
        id: "business",
        title: "1. ข้อมูลธุรกิจ ผู้มีอำนาจตัดสินใจ & สถานะแบรนด์",
        subtitle: "ระบุข้อมูลพื้นฐานและผู้ตัดสินใจหลักเพื่อให้การทำงานราบรื่นและตรงเป้าหมาย",
        fields: [
          {
            key: "clientName",
            label: "ชื่อแบรนด์ / ชื่อบริษัท",
            type: "text",
            required: true,
            placeholder: "เช่น Haksa Coffee Co., Ltd.",
            halfWidth: true,
          },
          {
            key: "projectTitle",
            label: "ชื่อโปรเจกต์",
            type: "text",
            required: true,
            placeholder: "เช่น วางกลยุทธ์เปิดตัวแบรนด์ใหม่ / Rebrand 2027",
            halfWidth: true,
          },
          {
            key: "contactName",
            label: "ชื่อผู้ติดต่อประสานงาน & ตำแหน่ง",
            type: "text",
            required: true,
            placeholder: "เช่น คุณต้น (Brand Director)",
            halfWidth: true,
          },
          {
            key: "contactChannel",
            label: "เบอร์โทร / อีเมล / LINE ID",
            type: "text",
            required: true,
            placeholder: "เช่น 08x-xxx-xxxx / email / LINE: @...",
            halfWidth: true,
          },
          {
            key: "decisionMaker",
            label: "ผู้มีอำนาจตัดสินใจสูงสุด (Final Decision Maker)",
            type: "text",
            required: true,
            placeholder: "เช่น เจ้าของแบรนด์ / CEO / กรรมการ 2 ท่าน (ระบุชื่อและบทบาท)",
            halfWidth: true,
          },
          {
            key: "businessStage",
            label: "สถานะของแบรนด์ในปัจจุบัน",
            type: "select",
            required: true,
            options: [
              "แบรนด์ใหม่ ยังไม่เปิดตัว",
              "เปิดขายแล้ว ต้องการวางระบบใหม่ (Rebrand)",
              "ขยายไลน์สินค้า / แตกแบรนด์ลูก (Sub-brand)",
              "ปรับตำแหน่งแบรนด์ให้พรีเมียมขึ้น (Repositioning)",
              "ควบรวมกิจการ / ขยายไปตลาดต่างประเทศ",
            ],
            halfWidth: true,
          },
          {
            key: "currentLinks",
            label: "เว็บไซต์ / โซเชียล / Company Profile ปัจจุบัน (ถ้ามี)",
            type: "url",
            placeholder: "https://...",
          },
        ],
      },
      {
        id: "origin_vision",
        title: "2. ที่มา, Brand Purpose & วิสัยทัศน์ (The \"Why\")",
        subtitle: "เหตุผลของการมีอยู่ของแบรนด์และเป้าหมายทางธุรกิจในระยะสั้น–ยาว",
        fields: [
          {
            key: "brandStory",
            label: "จุดเริ่มต้นและที่มาของแบรนด์ (Origin Story)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "แรงบันดาลใจที่ทำให้เริ่มธุรกิจนี้คืออะไร? สินค้า/บริการหลักคืออะไร?",
          },
          {
            key: "projectTrigger",
            label: "อะไรคือเหตุผลสำคัญที่ทำให้ตัดสินใจทำแบรนด์/Rebrand ในตอนนี้? (Trigger)",
            type: "textarea",
            required: true,
            rows: 2,
            placeholder: "เช่น กำลังจะออกสินค้าใหม่, ยอดขายตัน, ลูกค้าสับสนภาพลักษณ์, คู่แข่งเริ่มเยอะ...",
          },
          {
            key: "brandPurpose",
            label: "Brand Purpose — นอกจากกำไร แบรนด์นี้อยากสร้างความเปลี่ยนแปลงอะไรให้ลูกค้าหรือสังคม?",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ทำให้คนไทยเข้าถึงกาแฟคุณภาพสูงในราคาที่ดื่มได้ทุกวัน...",
          },
          {
            key: "businessGoals",
            label: "เป้าหมายธุรกิจใน 1–3 ปี และวิสัยทัศน์ 5–10 ปีข้างหน้า",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "เช่น ปีที่ 1 ยอดขาย XX ล้าน / ขยายเข้า Modern Trade / ปีที่ 5 เป็นผู้นำตลาดในกลุ่ม...",
          },
        ],
      },
      {
        id: "audience",
        title: "3. กลุ่มเป้าหมาย, Anti-Target & Customer Journey (The \"Who\")",
        subtitle: "ยิ่งเข้าใจลูกค้าตัวจริงและกลุ่มที่ไม่ใช่ ยิ่งวางกลยุทธ์ได้แม่นยำ",
        fields: [
          {
            key: "primaryAudience",
            label: "กลุ่มเป้าหมายหลัก (Ideal Customer Profile — Demographics + Psychographics)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "อายุ เพศ รายได้ อาชีพ ไลฟ์สไตล์ ความสนใจ พฤติกรรมการเสพสื่อและการซื้อ...",
          },
          {
            key: "secondaryAudience",
            label: "กลุ่มเป้าหมายรอง (Secondary Target — ถ้ามี)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น กลุ่มซื้อเป็นของขวัญ, กลุ่มองค์กร B2B, ตัวแทนจำหน่าย...",
          },
          {
            key: "antiTarget",
            label: "Anti-Target — ลูกค้ากลุ่มไหนที่แบรนด์ \"ไม่ได้\" ตั้งใจเจาะ?",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น กลุ่มที่เน้นของถูกที่สุดอย่างเดียว, กลุ่มที่ไม่สนใจเรื่องคุณภาพ/ดีไซน์...",
          },
          {
            key: "customerInsight",
            label: "ปัญหา / ความกังวลลึกๆ ของลูกค้า และทางเลือกเดิมที่เขาใช้ก่อนมารู้จักเรา",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ก่อนเจอแบรนด์เรา ลูกค้าแก้ปัญหานี้ยังไง? (ซื้อคู่แข่ง / ทำเอง / ทนใช้แบบเดิม) อะไรทำให้เขาหงุดหงิด?",
          },
        ],
      },
      {
        id: "competition_positioning",
        title: "4. คู่แข่ง ช่องว่างตลาด & จุดยืน (Competition & Positioning)",
        subtitle: "วิเคราะห์สนามรบเพื่อหาพื้นที่ว่างที่แบรนด์จะชนะได้อย่างยั่งยืน",
        fields: [
          {
            key: "directCompetitors",
            label: "คู่แข่งทางตรง 3–5 แบรนด์ (พร้อมจุดแข็ง/จุดอ่อนของแต่ละเจ้า)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "1. แบรนด์ A — เด่นเรื่อง..., อ่อนเรื่อง...\n2. แบรนด์ B — ...",
          },
          {
            key: "marketGap",
            label: "ช่องว่างในตลาด (Market Gap) — อะไรที่คู่แข่งยังทำไม่ดีพอ แต่เราทำได้?",
            type: "textarea",
            rows: 2,
            placeholder: "สิ่งที่อุตสาหกรรมนี้ยังขาดหรือทำให้ลูกค้าผิดหวังซ้ำๆ...",
          },
          {
            key: "coreStrength",
            label: "จุดแข็งและหลักฐานที่ทำให้ลูกค้าเชื่อ (Right to Win / Reasons to Believe)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "สูตรเฉพาะ, วัตถุดิบ, โรงงานเอง, ใบรับรอง, รางวัล, ประสบการณ์ทีม, รีวิวจริง...",
          },
          {
            key: "priceTier",
            label: "ระดับราคาที่ต้องการวางตำแหน่ง (Price Positioning)",
            type: "select",
            required: true,
            options: [
              "Mass (เข้าถึงง่าย เน้นปริมาณ)",
              "Mid-Market (คุ้มค่า คุณภาพดี)",
              "Mid-High / Masstige (กึ่งพรีเมียม มีดีไซน์)",
              "Premium / Luxury (เน้นคุณค่าและประสบการณ์สูง)",
            ],
            halfWidth: true,
          },
          {
            key: "brandPromise",
            label: "Brand Promise — คำมั่นสัญญาหลัก 1 ข้อที่ลูกค้าจะได้รับเสมอจากเรา",
            type: "text",
            placeholder: "เช่น ส่งมอบรสชาติมาตรฐานบาริสต้าใน 30 วินาที",
            halfWidth: true,
          },
          {
            key: "benchmarkBrands",
            label: "แบรนด์ต้นแบบที่ชื่นชม (ในหรือนอกอุตสาหกรรม) พร้อมเหตุผล",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ชอบการวางตัวของ Aesop, ชอบวิธีสร้างคอมมูนิตี้ของ Patagonia...",
          },
        ],
      },
      {
        id: "personality_archetype",
        title: "5. ตัวตน บุคลิก & Brand Archetype (The \"Who We Are\")",
        subtitle: "กำหนดคาแรคเตอร์ให้แบรนด์มีชีวิตและพูดคุยกับลูกค้าเป็นเสียงเดียวกัน",
        fields: [
          {
            key: "archetype",
            label: "Brand Archetype ที่ใกล้เคียงกับตัวตนแบรนด์ (เลือกได้สูงสุด 2)",
            type: "multiselect",
            options: [
              "The Creator (นักสร้างสรรค์ มีดีไซน์)",
              "The Sage (ผู้รอบรู้ น่าเชื่อถือ มีข้อมูล)",
              "The Caregiver (ผู้ดูแล อบอุ่น ใส่ใจ)",
              "The Ruler (ผู้นำ พรีเมียม มีมาตรฐานสูง)",
              "The Hero (นักสู้ ท้าทาย เปี่ยมพลัง)",
              "The Explorer (นักสำรวจ อิสระ ค้นหาสิ่งใหม่)",
              "The Everyman (เพื่อนสนิท เข้าถึงง่าย จริงใจ)",
              "The Jester (ขี้เล่น สนุก มีอารมณ์ขัน)",
              "The Lover (ละเมียดละไม เสน่ห์ ประสบการณ์)",
              "The Magician (นวัตกรรม เปลี่ยนแปลงมหัศจรรย์)",
              "The Innocent (บริสุทธิ์ เรียบง่าย มองโลกในแง่ดี)",
              "The Outlaw (กบฏ แหวกแนว ไม่ตามกรอบเดิม)",
            ],
          },
          {
            key: "sliderVoiceFormal",
            label: "โทนการสื่อสาร: เป็นกันเอง ⟷ ทางการ",
            type: "slider",
            leftLabel: "เป็นกันเอง สบายๆ",
            rightLabel: "ทางการ มืออาชีพ",
          },
          {
            key: "sliderVoiceBold",
            label: "บุคลิกภาพ: สุขุมเรียบง่าย ⟷ กล้าท้าทายโดดเด่น",
            type: "slider",
            leftLabel: "สุขุม เรียบง่าย",
            rightLabel: "กล้าท้าทาย โดดเด่น",
          },
          {
            key: "sliderVoicePlayful",
            label: "น้ำเสียง: สนุกขี้เล่น ⟷ จริงจังให้ความรู้",
            type: "slider",
            leftLabel: "สนุก ขี้เล่น",
            rightLabel: "จริงจัง ให้ความรู้",
          },
          {
            key: "brandValues",
            label: "คุณค่าหลัก 3–5 คำ และคำที่อยากให้ลูกค้าเอาไปพูดต่อถึงเรา",
            type: "text",
            placeholder: "เช่น จริงใจ, ละเมียดละไม, ไว้ใจได้, ทันสมัย",
            halfWidth: true,
          },
          {
            key: "brandDonts",
            label: "สิ่งที่แบรนด์ \"จะไม่เป็น / ห้ามทำ\" (Guardrails)",
            type: "text",
            placeholder: "เช่น ไม่ดูราคาถูก, ไม่เคลมเกินจริง, ไม่ใช้มุกตลกหยาบคาย",
            halfWidth: true,
          },
          {
            key: "brandPersonality",
            label: "ถ้าแบรนด์เดินเข้ามาในห้องในฐานะ \"คน\" เขาแต่งตัว พูดจา และปฏิบัติกับคนอื่นยังไง?",
            type: "textarea",
            rows: 2,
            placeholder: "อธิบายสั้นๆ เพื่อให้ทีมเห็นภาพคาแรคเตอร์ตรงกัน...",
          },
        ],
      },
      {
        id: "architecture",
        title: "6. โครงสร้างแบรนด์ & แผนขยายธุรกิจ (Brand Architecture)",
        subtitle: "วางโครงสร้างเผื่ออนาคตไม่ให้แบรนด์ลูกและสินค้าใหม่ตีกันเอง",
        fields: [
          {
            key: "architectureModel",
            label: "โครงสร้างสินค้า/แบรนด์ในปัจจุบันและอนาคต",
            type: "select",
            options: [
              "Single Brand (มีแบรนด์เดียว สินค้า/บริการกลุ่มเดียว)",
              "Branded House (ใช้ชื่อแบรนด์แม่คุมทุกสินค้า เช่น Apple / FedEx)",
              "House of Brands (แยกชื่อแบรนด์ลูกชัดเจนแต่ละกลุ่มตลาด)",
              "Hybrid / Endorsed (แบรนด์ลูกมีชื่อเองแต่มีแบรนด์แม่รับรอง)",
              "ยังไม่แน่ใจ อยากให้ทีมช่วยวางโครงสร้างให้",
            ],
          },
          {
            key: "portfolioExpansion",
            label: "รายชื่อสินค้า/บริการที่มีตอนนี้ และแผนแตกไลน์/ขยายตลาดใน 2–3 ปี",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ตอนนี้มีกาแฟคั่ว 3 สูตร ปีหน้าจะแตกไลน์ชา/เบเกอรี่ และเปิดคาเฟ่...",
          },
        ],
      },
      {
        id: "scope_budget",
        title: "7. ขอบเขตงาน งบประมาณ & เกณฑ์วัดความสำเร็จ",
        fields: [
          {
            key: "deliverables",
            label: "ขอบเขตงาน Brand Strategy ที่ต้องการ",
            type: "multiselect",
            required: true,
            options: [
              "Brand Audit & Competitor Analysis",
              "Target Persona & Customer Insight",
              "Brand Purpose, Vision, Mission & Values",
              "Brand Positioning & Core Messaging",
              "Brand Archetype & Tone of Voice",
              "Brand Architecture (โครงสร้างแบรนด์)",
              "Brand Naming & Tagline / Slogan",
              "Strategy Workshop ร่วมกับทีมผู้บริหาร",
            ],
          },
          {
            key: "successCriteria",
            label: "จบโปรเจกต์นี้แล้ว อะไรที่จะทำให้คุณรู้สึกว่า \"คุ้มค่าและสำเร็จมาก\"?",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ทีมภายในเห็นภาพแบรนด์ตรงกัน, พร้อมส่งต่อทีมดีไซน์/การตลาดได้ทันที...",
          },
          {
            key: "budgetNote",
            label: "งบประมาณโดยประมาณ",
            type: "text",
            placeholder: "เช่น 80,000 - 180,000 บาท",
            halfWidth: true,
          },
          {
            key: "dueDate",
            label: "วันที่ต้องการเริ่ม / กำหนดการสำคัญ",
            type: "date",
            halfWidth: true,
          },
        ],
      },
    ],
  },

  identity: {
    type: "identity",
    badge: "02 · Brand Design (Identity)",
    title: "ฟอร์มรับบรีฟออกแบบอัตลักษณ์แบรนด์ (Brand Identity Brief)",
    subtitle:
      "ครบตั้งแต่ Brand Sliders, ทิศทางโลโก้/สี/ฟอนต์/ภาพถ่าย, แผนจดเครื่องหมายการค้า ไปจนถึงสเปกงานพิมพ์และแพ็กเกจจิ้ง",
    accentHex: "#2563EB",
    handoffDepartment: "Graphic + Creative",
    estimatedMinutes: "10–15 นาที",
    sections: [
      {
        id: "brand_info",
        title: "1. ข้อมูลแบรนด์ ผู้ตัดสินใจ & สินทรัพย์เดิม",
        fields: [
          {
            key: "clientName",
            label: "ชื่อแบรนด์ที่จะปรากฏบนโลโก้ (สะกดตัวพิมพ์ใหญ่/เล็กให้ตรงเป๊ะ)",
            type: "text",
            required: true,
            placeholder: "เช่น HAKSA COFFEE / หักษา คอฟฟี่",
            halfWidth: true,
          },
          {
            key: "tagline",
            label: "Tagline / Slogan ใต้โลโก้ (ถ้ามี)",
            type: "text",
            placeholder: "เช่น Craft Morning Ritual",
            halfWidth: true,
          },
          {
            key: "projectTitle",
            label: "ชื่อโปรเจกต์",
            type: "text",
            required: true,
            placeholder: "เช่น ออกแบบ Brand Identity, CI Book & Packaging",
            halfWidth: true,
          },
          {
            key: "contactName",
            label: "ชื่อผู้ติดต่อ & ตำแหน่ง",
            type: "text",
            required: true,
            placeholder: "เช่น คุณแนน (Brand Manager)",
            halfWidth: true,
          },
          {
            key: "contactChannel",
            label: "เบอร์โทร / อีเมล / LINE ID",
            type: "text",
            required: true,
            placeholder: "เช่น 08x-xxx-xxxx / LINE: @...",
            halfWidth: true,
          },
          {
            key: "decisionMaker",
            label: "ผู้มีอำนาจอนุมัติแบบดีไซน์ (Final Approval)",
            type: "text",
            required: true,
            placeholder: "ระบุชื่อ/ตำแหน่งผู้ตัดสินใจหลัก",
            halfWidth: true,
          },
          {
            key: "hasStrategy",
            label: "สถานะเอกสาร Brand Strategy และโลโก้เดิม",
            type: "select",
            options: [
              "ออกแบบใหม่ทั้งหมด (ยังไม่มี Strategy)",
              "มีเอกสาร Brand Strategy พร้อมแล้ว",
              "มีโลโก้เดิม ต้องการ Redesign / Refresh",
              "ทำควบคู่กับ Brand Strategy กับ BUNJONGKID",
            ],
            halfWidth: true,
          },
          {
            key: "brandEquityKeep",
            label: "องค์ประกอบเดิมที่ \"ต้องเก็บไว้\" (ถ้ามี Rebrand)",
            type: "text",
            placeholder: "เช่น ต้องเก็บสีน้ำเงินเดิม, เก็บสัญลักษณ์รูปใบไม้ หรือเปลี่ยนใหม่หมดได้",
            halfWidth: true,
          },
        ],
      },
      {
        id: "sliders",
        title: "2. Brand Identity Sliders (กำหนดสเปกตรัมภาพลักษณ์)",
        subtitle: "เลือกระดับ 1–5 ในแต่ละแกน เพื่อให้ทีมดีไซน์จับรสนิยมและทิศทางภาพได้แม่นยำที่สุด",
        fields: [
          {
            key: "sliderPlayfulSerious",
            label: "อารมณ์ภาพ: สนุกขี้เล่น ⟷ สุขุมจริงจัง",
            type: "slider",
            leftLabel: "สนุก ขี้เล่น (Playful)",
            rightLabel: "สุขุม จริงจัง (Serious)",
          },
          {
            key: "sliderModernClassic",
            label: "ยุคสมัย: ทันสมัย/เทรนดี้ ⟷ คลาสสิกเหนือกาลเวลา",
            type: "slider",
            leftLabel: "ทันสมัย (Modern)",
            rightLabel: "คลาสสิก (Timeless)",
          },
          {
            key: "sliderMinimalDetailed",
            label: "ความซับซ้อน: มินิมอลเรียบคลีน ⟷ รายละเอียดจัดเต็ม",
            type: "slider",
            leftLabel: "มินิมอล คลีน (Minimal)",
            rightLabel: "รายละเอียดเยอะ (Detailed)",
          },
          {
            key: "sliderMassLuxury",
            label: "ระดับความพรีเมียม: เข้าถึงง่าย ⟷ หรูหราเฉพาะกลุ่ม",
            type: "slider",
            leftLabel: "เข้าถึงง่าย (Accessible)",
            rightLabel: "หรูหรา (Luxury)",
          },
          {
            key: "sliderBoldSubtle",
            label: "ความจัดจ้าน: โดดเด่นสะดุดตา ⟷ นุ่มนวลเรียบง่าย",
            type: "slider",
            leftLabel: "โดดเด่น จัดจ้าน (Bold)",
            rightLabel: "นุ่มนวล เรียบง่าย (Subtle)",
          },
        ],
      },
      {
        id: "visual_direction",
        title: "3. ทิศทางโลโก้ สี ฟอนต์ & ภาพถ่าย (Visual Direction)",
        fields: [
          {
            key: "brandOverview",
            label: "สรุปสินค้า/บริการ กลุ่มเป้าหมาย และความรู้สึกแรกที่อยากให้คนเห็น",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ขายอะไรให้ใคร และอยากให้เขารู้สึกอย่างไรภายใน 3 วินาทีแรกที่เห็นแบรนด์?",
          },
          {
            key: "moodTone",
            label: "3 คำที่ต้องสื่อให้ได้ & 3 คำที่ห้ามดูเป็นแบบนั้นเด็ดขาด",
            type: "text",
            required: true,
            placeholder: "ต้องดู: อบอุ่น คราฟต์ เชื่อถือได้ / ห้ามดู: โบราณ ตลาดนัด หวือหวาเกินไป",
          },
          {
            key: "logoStyle",
            label: "รูปแบบโลโก้ที่สนใจ",
            type: "multiselect",
            options: [
              "Wordmark (เน้นตัวอักษรชื่อแบรนด์)",
              "Monogram / Lettermark (อักษรย่อ)",
              "Pictorial / Symbol (สัญลักษณ์ + ชื่อ)",
              "Abstract Mark (รูปทรงนามธรรม)",
              "Emblem / Badge (ตราสัญลักษณ์)",
              "Mascot / Character",
              "ให้ทีมดีไซน์แนะนำ",
            ],
          },
          {
            key: "visualStyle",
            label: "สไตล์งานออกแบบที่ชอบ",
            type: "multiselect",
            options: [
              "Minimal / Clean",
              "Luxury / Editorial",
              "Bold / Street / Energetic",
              "Playful / Friendly",
              "Craft / Organic / Handmade",
              "Modern Thai / Cultural",
              "Tech / Futuristic",
              "Corporate / Trustworthy",
            ],
          },
          {
            key: "colorPreference",
            label: "โทนสีที่ชอบ หรือมีสีมงคล/ข้อกำหนดสีประจำแบรนด์",
            type: "text",
            placeholder: "เช่น เขียวมะกอก, ครีม, น้ำตาลเอสเพรสโซ่ หรือให้ทีมแนะนำ",
            halfWidth: true,
          },
          {
            key: "colorAvoid",
            label: "สี รูปทรง หรือสัญลักษณ์ที่ \"ห้ามใช้ / ไม่ชอบ\"",
            type: "text",
            placeholder: "เช่น ไม่เอาสีนีออน, ไม่ใช้รูปเมล็ดกาแฟตรงๆ, ห้ามสีดำล้วน",
            halfWidth: true,
          },
          {
            key: "typographyNeeds",
            label: "ความต้องการด้านฟอนต์ (Typography) และภาษาที่ใช้",
            type: "select",
            options: [
              "ใช้ทั้งภาษาไทย + อังกฤษ (เน้นฟอนต์ไลเซนส์ฟรี/Google Fonts)",
              "ใช้ทั้งภาษาไทย + อังกฤษ (พร้อมซื้อฟอนต์ Commercial License)",
              "เน้นภาษาอังกฤษเป็นหลัก / ตลาดสากล",
              "ต้องการออกแบบ Custom Typeface / Lettering เฉพาะแบรนด์",
            ],
            halfWidth: true,
          },
          {
            key: "photoDirection",
            label: "แนวภาพถ่าย/วิดีโอที่เข้ากับแบรนด์ (ถ้ามี)",
            type: "text",
            placeholder: "เช่น แสงธรรมชาติ อบอุ่น ไลฟ์สไตล์จริง / สตูดิโอคลีนคมชัด...",
            halfWidth: true,
          },
        ],
      },
      {
        id: "references_ip",
        title: "4. แรงบันดาลใจ คู่แข่ง & การจดทะเบียนเครื่องหมายการค้า",
        fields: [
          {
            key: "refUrl",
            label: "ลิงก์ Moodboard / Pinterest / Google Drive (ถ้ามี)",
            type: "url",
            placeholder: "https://pinterest.com/... หรือ https://drive.google.com/...",
          },
          {
            key: "likedReferences",
            label: "แบรนด์หรือดีไซน์ที่ชอบ 2–3 ตัวอย่าง (พร้อมเหตุผลว่าชอบตรงไหน)",
            type: "textarea",
            rows: 3,
            placeholder: "เช่น ชอบความเรียบและฟอนต์ของ Aesop, ชอบการใช้สีของ Blue Bottle...",
          },
          {
            key: "dislikedReferences",
            label: "สไตล์หรือตัวอย่างที่ \"ไม่ชอบ\" และคู่แข่งที่ต้องออกแบบให้ฉีกหนี",
            type: "textarea",
            rows: 2,
            placeholder: "ระบุสไตล์ที่ไม่อยากได้ หรือคู่แข่งที่ภาพลักษณ์ซ้ำกันในตลาด...",
          },
          {
            key: "trademarkPlan",
            label: "แผนการจดทะเบียนเครื่องหมายการค้า (Trademark)",
            type: "select",
            options: [
              "ต้องการจดทะเบียนเครื่องหมายการค้า (ต้องเน้นเอกลักษณ์เฉพาะตัวสูง)",
              "จดเฉพาะชื่อแบรนด์แล้ว เหลือส่วนโลโก้",
              "ยังไม่มีแผนจดในตอนนี้",
            ],
          },
        ],
      },
      {
        id: "deliverables_production",
        title: "5. ชิ้นงานที่ต้องการ & สเปกงานพิมพ์ / แพ็กเกจจิ้ง",
        subtitle: "ช่วยให้ทีมออกแบบเผื่อข้อจำกัดโรงพิมพ์ วัสดุ และการใช้งานดิจิทัลตั้งแต่วันแรก",
        fields: [
          {
            key: "deliverables",
            label: "รายการชิ้นงานที่ต้องการออกแบบ (เลือกได้หลายข้อ)",
            type: "multiselect",
            required: true,
            options: [
              "Logo System (หลัก + รอง + Sub-mark + Favicon)",
              "Color Palette (HEX/RGB/CMYK/Pantone) & Typography",
              "Brand Guideline / CI Book ฉบับสมบูรณ์",
              "Packaging / ฉลากสินค้า / กล่อง (ระบุจำนวน SKU ด้านล่าง)",
              "Stationery (นามบัตร, หัวจดหมาย, ซอง, แฟ้ม)",
              "Social Media Templates & Profile Kit",
              "Key Visual / Graphic Pattern / Icon Set",
              "Mascot / Custom Illustration",
              "Signage / ป้ายหน้าร้าน / เมนู / บูธ",
              "Uniform / ถุงช้อปปิ้ง / Merchandise",
            ],
          },
          {
            key: "packagingTypes",
            label: "รูปแบบบรรจุภัณฑ์และจำนวน SKU (ถ้ามีงาน Packaging)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ซองกาแฟ 250g จำนวน 3 รสชาติ + กล่องของขวัญ 1 แบบ (มีไฟล์ Dieline จากโรงพิมพ์แล้ว/ยังไม่มี)",
          },
          {
            key: "printFinishes",
            label: "เทคนิคการพิมพ์/วัสดุที่สนใจ (ถ้ามีงานสิ่งพิมพ์/แพ็กเกจจิ้ง)",
            type: "multiselect",
            options: [
              "พิมพ์มาตรฐานประหยัดต้นทุน (CMYK / Digital)",
              "สีพิเศษ Pantone",
              "ปั๊มฟอยล์ทอง/เงิน/สีพิเศษ (Foil Stamping)",
              "ปั๊มนูน / ปั๊มจม (Emboss / Deboss)",
              "Spot UV เคลือบเงาเฉพาะจุด / เคลือบด้าน Soft-touch",
              "กระดาษคราฟต์ / วัสดุรักษ์โลก (Eco-friendly)",
              "ยังไม่มีงานพิมพ์ (เน้นออนไลน์/ดิจิทัล)",
            ],
          },
          {
            key: "regulatoryRequirements",
            label: "ข้อมูลบังคับทางกฎหมายที่ต้องใส่บนฉลาก/บรรจุภัณฑ์ (ถ้ามี)",
            type: "text",
            placeholder: "เช่น เลข อย., บาร์โค้ด, ตารางโภชนาการ, น้ำหนักสุทธิ, เครื่องหมายฮาลาล/รีไซเคิล",
          },
          {
            key: "primaryTouchpoints",
            label: "ช่องทางที่โลโก้จะถูกใช้งานบ่อยที่สุด (และต้องรองรับ Dark/Light Mode หรือไม่)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ไอคอนโปรไฟล์ IG/TikTok, ปักบนผ้า, สกรีนแก้ว, กล่องส่งพัสดุ, เว็บไซต์/แอป...",
          },
        ],
      },
      {
        id: "budget_timeline",
        title: "6. งบประมาณ ไทม์ไลน์ & หมายเหตุเพิ่มเติม",
        fields: [
          {
            key: "budgetNote",
            label: "งบประมาณโดยประมาณ",
            type: "text",
            placeholder: "เช่น 60,000 - 150,000 บาท",
            halfWidth: true,
          },
          {
            key: "dueDate",
            label: "วันที่ต้องการไฟล์พร้อมใช้งาน / ส่งโรงพิมพ์",
            type: "date",
            halfWidth: true,
          },
          {
            key: "additionalNotes",
            label: "ข้อมูลหรือเงื่อนไขเพิ่มเติมอื่นๆ",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ต้องการไฟล์ต้นฉบับ .AI/.SVG, มีวันเปิดตัวสินค้าที่เลื่อนไม่ได้...",
          },
        ],
      },
    ],
  },

  communication: {
    type: "communication",
    badge: "03 · Brand Communication & Marketing",
    title: "ฟอร์มรับบรีฟสื่อสารแบรนด์และการตลาด (Communication & Marketing Brief)",
    subtitle:
      "ครบทั้งประวัติการตลาดเดิม, Marketing Funnel, Single-Minded Proposition, RTB, Content Pillars, สัดส่วนงบสื่อ และการวัดผล KPI",
    accentHex: "#0F766E",
    handoffDepartment: "Creative + AE",
    estimatedMinutes: "10–15 นาที",
    sections: [
      {
        id: "comm_info",
        title: "1. ข้อมูลแบรนด์ ผู้ตัดสินใจ & สินทรัพย์ที่มี",
        fields: [
          {
            key: "clientName",
            label: "ชื่อแบรนด์ / บริษัท",
            type: "text",
            required: true,
            placeholder: "เช่น Mola Beauty Thailand",
            halfWidth: true,
          },
          {
            key: "projectTitle",
            label: "ชื่อแคมเปญ / โปรเจกต์สื่อสาร",
            type: "text",
            required: true,
            placeholder: "เช่น แคมเปญเปิดตัวเซรั่ม Q1 / ดูแลคอนเทนต์รายเดือน",
            halfWidth: true,
          },
          {
            key: "contactName",
            label: "ชื่อผู้ติดต่อ & ตำแหน่ง",
            type: "text",
            required: true,
            placeholder: "เช่น คุณมิ้นท์ (Marketing Lead)",
            halfWidth: true,
          },
          {
            key: "contactChannel",
            label: "เบอร์โทร / อีเมล / LINE ID",
            type: "text",
            required: true,
            placeholder: "เช่น 08x-xxx-xxxx / LINE: @...",
            halfWidth: true,
          },
          {
            key: "decisionMaker",
            label: "ผู้มีอำนาจอนุมัติคอนเทนต์และแคมเปญ",
            type: "text",
            required: true,
            placeholder: "ระบุชื่อผู้ตรวจอนุมัติงานและระยะเวลาตรวจโดยเฉลี่ย",
            halfWidth: true,
          },
          {
            key: "currentChannels",
            label: "ลิงก์เพจ / IG / TikTok / เว็บไซต์ / ร้านค้าปัจจุบัน",
            type: "text",
            placeholder: "เช่น IG: @..., TikTok: @..., Shopee: ...",
            halfWidth: true,
          },
          {
            key: "brandCiUrl",
            label: "ลิงก์ Brand CI / โลโก้ / คลังรูปสินค้าที่มีอยู่แล้ว",
            type: "url",
            placeholder: "https://drive.google.com/...",
          },
        ],
      },
      {
        id: "context_funnel",
        title: "2. ผลงานที่ผ่านมา, Marketing Funnel & KPI",
        subtitle: "เรียนรู้จากสิ่งที่เคยทำมาแล้วและกำหนดเป้าหมายที่วัดผลได้จริง",
        fields: [
          {
            key: "pastPerformance",
            label: "การตลาดที่เคยทำมาแล้ว: อะไรที่ \"เวิร์ก\" และอะไรที่ \"ไม่เวิร์ก\"?",
            type: "textarea",
            rows: 3,
            placeholder: "เช่น คลิปรีวิวจากผู้ใช้จริงขายดีมาก แต่โพสต์ภาพนิ่งคนไม่ค่อยทัก / เคยยิงแอดแล้วค่าทักแพง...",
          },
          {
            key: "funnelStage",
            label: "ระดับ Marketing Funnel ที่ต้องการโฟกัสในแคมเปญนี้",
            type: "multiselect",
            required: true,
            options: [
              "Top of Funnel (TOFU — สร้างการรับรู้ / Reach / ทำให้คนรู้จักแบรนด์)",
              "Middle of Funnel (MOFU — สร้างความเชื่อมั่น / ให้ความรู้ / เปรียบเทียบ)",
              "Bottom of Funnel (BOFU — ปิดการขาย / ทักแชท / Lead / Retargeting)",
              "Retention / CRM (กระตุ้นลูกค้าเก่าซื้อซ้ำผ่าน LINE OA / Community)",
            ],
          },
          {
            key: "campaignObjective",
            label: "ประเภทแคมเปญ / รูปแบบการทำงาน",
            type: "multiselect",
            required: true,
            options: [
              "เปิดตัวสินค้า / บริการใหม่ (Product Launch)",
              "สร้าง Brand Awareness / Brand Film",
              "เพิ่มยอดขาย / ทักแชท / Lead (Performance)",
              "ดูแลคอนเทนต์รายเดือน (Monthly Retainer)",
              "โปรโมต Event / Pop-up / แคมเปญเทศกาล",
              "Rebrand Announcement (ประกาศโฉมใหม่)",
            ],
          },
          {
            key: "kpiTarget",
            label: "North Star Metric & ตัวเลข KPI ที่คาดหวัง",
            type: "textarea",
            required: true,
            rows: 2,
            placeholder: "เช่น ROAS ≥ 3x, Cost per Lead < 150 บาท, ยอดวิว 1M, ยอดขายแคมเปญ 1.5 ล้านบาท...",
          },
        ],
      },
      {
        id: "smp_rtb",
        title: "3. กลุ่มเป้าหมาย, ข้อโต้แย้ง, SMP & เหตุผลที่ลูกค้าเชื่อ (RTB)",
        subtitle: "หัวใจของงานครีเอทีฟที่ทำให้คนหยุดดูและตัดสินใจเชื่อ",
        fields: [
          {
            key: "targetAudience",
            label: "กลุ่มเป้าหมายของแคมเปญนี้ (พฤติกรรม + สื่อที่เขาดูบ่อย)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ใครคือคนดูหลัก? ชอบดูคอนเทนต์แนวไหนบน TikTok/IG/FB?",
          },
          {
            key: "customerObjections",
            label: "ข้อลังเลหรือเหตุผลที่ทำให้ลูกค้า \"ยังไม่กล้าซื้อ\" (Barriers / Objections)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ราคาสูงกว่าคู่แข่ง, กลัวแพ้/ไม่ได้ผล, ยังไม่รู้จักแบรนด์, ไม่รู้วิธีใช้...",
          },
          {
            key: "keyMessage",
            label: "Single-Minded Proposition (SMP) — ถ้าคนดูจำได้แค่ 1 อย่าง อยากให้จำอะไร?",
            type: "textarea",
            required: true,
            rows: 2,
            placeholder: "1 ประโยคหลักที่คมชัดที่สุดของแคมเปญนี้...",
          },
          {
            key: "reasonToBelieve",
            label: "Reasons to Believe (RTB) — หลักฐานที่พิสูจน์ว่าสิ่งที่เราพูดเป็นความจริง",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ผลทดสอบทางคลินิก, ยอดขาย 100,000 ชิ้น, รีวิวจริง 4.9 ดาว, สารสกัดนำเข้า, รับประกันคืนเงิน...",
          },
          {
            key: "offerAndCta",
            label: "โปรโมชัน / ข้อเสนอพิเศษ (Offer) & Call to Action (CTA)",
            type: "text",
            placeholder: "เช่น ซื้อ 1 แถม 1 เฉพาะเปิดตัว → กดสั่งใน TikTok Shop / ทัก LINE OA",
          },
        ],
      },
      {
        id: "pillars_channels",
        title: "4. Content Pillars, ช่องทางสื่อสาร & โทนภาษา",
        fields: [
          {
            key: "contentPillars",
            label: "แนวคอนเทนต์หลักที่ต้องการ (Content Pillars)",
            type: "multiselect",
            options: [
              "Hero / Brand Storytelling (เล่าเรื่องแบรนด์และคุณค่า)",
              "Product Benefit & How-to (จุดเด่นสินค้า / สาธิตวิธีใช้)",
              "Education / Tips (ให้ความรู้ที่แก้ปัญหาลูกค้า)",
              "Social Proof / Review / UGC (รีวิวผู้ใช้จริง / Case Study)",
              "Behind the Scenes / Craft (เบื้องหลังการผลิต / ทีมงาน)",
              "Promotion & Hard Sell (โปรโมชัน / กระตุ้นปิดการขาย)",
              "Trend / Entertainment (จับกระแส / ไวรัล)",
            ],
          },
          {
            key: "channels",
            label: "ช่องทางการสื่อสารที่ต้องการลงสื่อ",
            type: "multiselect",
            required: true,
            options: [
              "Facebook",
              "Instagram (Post / Carousel / Reels)",
              "TikTok (Organic / TikTok Shop)",
              "LINE OA / Broadcast / Rich Menu",
              "YouTube / YouTube Shorts",
              "Website / Landing Page / SEO",
              "Shopee / Lazada",
              "KOL / Influencer / Seeding",
              "สื่อออฟไลน์ / OOH / Event / PR",
            ],
          },
          {
            key: "sliderCommTone",
            label: "โทนภาษา: เป็นกันเองสนุกสนาน ⟷ สุภาพทางการ",
            type: "slider",
            leftLabel: "เป็นกันเอง สนุก",
            rightLabel: "สุภาพ ทางการ",
          },
          {
            key: "sliderCommStyle",
            label: "สไตล์คอนเทนต์: เล่าเรื่องอารมณ์/ภาพลักษณ์ ⟷ เน้นขาย/ข้อมูลชัด",
            type: "slider",
            leftLabel: "เล่าเรื่อง/ภาพลักษณ์",
            rightLabel: "เน้นขาย/ข้อมูลชัด",
          },
          {
            key: "conversionPath",
            label: "ปลายทางปิดการขาย (Conversion Path) — ลูกค้าคลิกแล้วไปจบที่ไหน?",
            type: "select",
            options: [
              "ทักแชท Inbox (FB / IG) หรือ LINE OA มีแอดมินปิดการขาย",
              "กดซื้อเองบน Marketplace (TikTok Shop / Shopee / Lazada)",
              "กรอกฟอร์ม Lead บน Website / Landing Page",
              "มาที่หน้าร้าน / คลินิก / สาขา (O2O)",
              "หลายช่องทางรวมกัน",
            ],
          },
        ],
      },
      {
        id: "production_media",
        title: "5. ขอบเขตโปรดักชัน สัดส่วนงบสื่อ & ระบบวัดผล",
        fields: [
          {
            key: "deliverables",
            label: "ชิ้นงานและบริการที่ต้องการ (เลือกได้หลายข้อ)",
            type: "multiselect",
            required: true,
            options: [
              "Communication Strategy & Big Idea",
              "Content Plan & Monthly Calendar",
              "Key Visual & Social Media Artwork",
              "Short-form Video (Reels / TikTok / Shorts)",
              "Brand Film / Hero Commercial",
              "Product / Lifestyle Photography",
              "Copywriting / Video Script",
              "Ads Setup & Media Buying (Meta / TikTok / Google)",
              "KOL / Influencer Casting & Management",
              "Monthly Performance Report & Optimization",
            ],
          },
          {
            key: "trackingTools",
            label: "ระบบ Tracking / วัดผลที่ติดตั้งไว้แล้ว",
            type: "multiselect",
            options: [
              "Meta Pixel / Conversions API",
              "TikTok Pixel",
              "Google Analytics (GA4) / Google Tag Manager",
              "LINE Tag / LINE OA CRM",
              "Shopee / TikTok Shop Seller Center",
              "ยังไม่มี (อยากให้ทีมช่วยแนะนำ/ติดตั้ง)",
            ],
          },
          {
            key: "budgetNote",
            label: "งบประมาณรวม (โปรดระบุแยก งบผลิต / งบยิงแอด / งบ KOL ถ้ามี)",
            type: "text",
            required: true,
            placeholder: "เช่น งบผลิต 100,000 + งบแอด 80,000 + งบ KOL 50,000",
            halfWidth: true,
          },
          {
            key: "dueDate",
            label: "วันเริ่มแคมเปญ / วัน Launch",
            type: "date",
            halfWidth: true,
          },
        ],
      },
      {
        id: "restrictions_refs",
        title: "6. ข้อบังคับทางกฎหมาย ไทม์ไลน์ & ตัวอย่างอ้างอิง",
        fields: [
          {
            key: "mandatoryRestrictions",
            label: "ข้อห้าม / กฎหมาย / คำต้องห้าม (เช่น อย., โฆษณาอาหาร/ยา/คลินิก, คำห้ามเคลม)",
            type: "textarea",
            rows: 2,
            placeholder: "ระบุคำต้องห้าม เงื่อนไข อย. หรือข้อห้ามเฉพาะของแบรนด์",
          },
          {
            key: "refUrl",
            label: "ลิงก์ตัวอย่างแคมเปญ / คลิป / เพจที่ชอบ",
            type: "url",
            placeholder: "https://...",
          },
          {
            key: "additionalNotes",
            label: "ข้อมูลหรือรายละเอียดเพิ่มเติมอื่นๆ",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น มีวันจัดอีเวนต์, มีพรีเซนเตอร์อยู่แล้ว, ต้องการทำหลายภาษา...",
          },
        ],
      },
    ],
  },
};

export const BRIEF_TEMPLATE_LIST: BriefTemplate[] = [
  BRIEF_TEMPLATES.strategy,
  BRIEF_TEMPLATES.identity,
  BRIEF_TEMPLATES.communication,
];

export function isBriefType(value: string | undefined | null): value is BriefType {
  return value === "strategy" || value === "identity" || value === "communication";
}
