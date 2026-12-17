export type BriefType = "strategy" | "identity" | "communication";

export type BriefFieldType =
  | "text"
  | "textarea"
  | "select"
  | "multiselect"
  | "date"
  | "url";

export interface BriefField {
  key: string;
  label: string;
  type: BriefFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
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
      "สำหรับวางรากฐานแบรนด์ ค้นหาจุดยืน กลุ่มเป้าหมาย คู่แข่ง และทิศทางการเติบโตก่อนเข้าสู่ขั้นตอนออกแบบและสื่อสาร",
    accentHex: "#6366F1",
    handoffDepartment: "Creative + AE",
    estimatedMinutes: "8–12 นาที",
    sections: [
      {
        id: "business",
        title: "1. ข้อมูลธุรกิจและผู้ติดต่อ",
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
            label: "ชื่อผู้ติดต่อ & ตำแหน่ง",
            type: "text",
            required: true,
            placeholder: "เช่น คุณต้น (Founder / Brand Director)",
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
            key: "businessStage",
            label: "สถานะของแบรนด์ในปัจจุบัน",
            type: "select",
            required: true,
            options: [
              "แบรนด์ใหม่ ยังไม่เปิดตัว",
              "เปิดขายแล้ว ต้องการวางระบบใหม่ (Rebrand)",
              "ขยายไลน์สินค้า / แบรนด์ลูก (Sub-brand)",
              "ปรับตำแหน่งแบรนด์ให้พรีเมียมขึ้น",
            ],
            halfWidth: true,
          },
          {
            key: "currentLinks",
            label: "เว็บไซต์ / โซเชียลปัจจุบัน (ถ้ามี)",
            type: "url",
            placeholder: "https://...",
            halfWidth: true,
          },
        ],
      },
      {
        id: "origin",
        title: "2. ที่มา ปัญหา และเป้าหมายธุรกิจ",
        fields: [
          {
            key: "brandStory",
            label: "จุดเริ่มต้นและที่มาของแบรนด์ (Origin & Why)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ทำไมถึงสร้างแบรนด์นี้ขึ้นมา? สินค้า/บริการหลักคืออะไร?",
          },
          {
            key: "coreStrength",
            label: "จุดแข็งหรือความพิเศษของสินค้า/บริการ (Unfair Advantage)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "วัตถุดิบ สูตร เทคโนโลยี ประสบการณ์ทีม หรือบริการที่คู่แข่งทำตามยาก...",
          },
          {
            key: "painPoints",
            label: "ปัญหาหรืออุปสรรคที่เจอตอนนี้ (Business / Brand Pain Points)",
            type: "textarea",
            rows: 3,
            placeholder: "เช่น ลูกค้าจำแบรนด์ไม่ได้, ต้องแข่งตัดราคา, ภาพลักษณ์ไม่ตรงกลุ่มเป้าหมาย...",
          },
          {
            key: "businessGoals",
            label: "เป้าหมายธุรกิจใน 1–3 ปีข้างหน้า",
            type: "textarea",
            required: true,
            rows: 2,
            placeholder: "เช่น ยอดขายเป้าหมาย, ขยายสาขา, เข้า Modern Trade, ส่งออกต่างประเทศ...",
          },
        ],
      },
      {
        id: "audience",
        title: "3. กลุ่มเป้าหมาย (Target Audience)",
        fields: [
          {
            key: "primaryAudience",
            label: "กลุ่มเป้าหมายหลัก (Primary Target)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "อายุ เพศ อาชีพ รายได้ ไลฟ์สไตล์ พฤติกรรมการซื้อ...",
          },
          {
            key: "secondaryAudience",
            label: "กลุ่มเป้าหมายรอง (Secondary Target — ถ้ามี)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น กลุ่มซื้อเป็นของฝาก, กลุ่ม B2B, องค์กร...",
          },
          {
            key: "customerInsight",
            label: "ปัญหา / ความต้องการลึกๆ ของลูกค้าที่แบรนด์เราช่วยแก้ได้",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ลูกค้ากำลังกังวลหรือมองหาอะไร? อะไรทำให้เขาตัดสินใจซื้อ?",
          },
        ],
      },
      {
        id: "market",
        title: "4. คู่แข่งและการวางตำแหน่ง (Competition & Positioning)",
        fields: [
          {
            key: "directCompetitors",
            label: "คู่แข่งทางตรง 2–3 แบรนด์ (พร้อมจุดเด่น/จุดด้อยที่เห็น)",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "1. แบรนด์ A — ...\n2. แบรนด์ B — ...",
          },
          {
            key: "benchmarkBrands",
            label: "แบรนด์ต้นแบบ / แบรนด์ที่ชื่นชม (ไทยหรือต่างประเทศ)",
            type: "textarea",
            rows: 2,
            placeholder: "ชื่อแบรนด์ที่ชอบวิธีคิดหรือการวางตัว พร้อมเหตุผลสั้นๆ",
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
            key: "desiredPositioning",
            label: "อยากให้ลูกค้านึกถึงแบรนด์เราในฐานะอะไร (1 ประโยค)",
            type: "text",
            placeholder: "เช่น กาแฟสเปเชียลตี้ที่ดื่มง่ายทุกเช้าสำหรับคนทำงาน",
            halfWidth: true,
          },
        ],
      },
      {
        id: "personality",
        title: "5. ตัวตนแบรนด์ งบประมาณ และไทม์ไลน์",
        fields: [
          {
            key: "brandValues",
            label: "คุณค่าหลักของแบรนด์ (Brand Values — 3–5 คำ)",
            type: "text",
            placeholder: "เช่น จริงใจ, ละเมียดละไม, ทันสมัย, ยั่งยืน",
          },
          {
            key: "brandPersonality",
            label: "ถ้าแบรนด์นี้เป็น \"คน\" จะมีนิสัยและบุคลิกแบบไหน?",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น เพื่อนสนิทที่รสนิยมดี พูดจาสุภาพ ฉลาดแต่ไม่ถือตัว...",
          },
          {
            key: "brandDonts",
            label: "สิ่งที่แบรนด์ \"จะไม่เป็น / ไม่อยากให้คนมอง\"",
            type: "text",
            placeholder: "เช่น ไม่ดูราคาถูก, ไม่ดูวิชาการเกินไป, ไม่ตามกระแสฉาบฉวย",
          },
          {
            key: "deliverables",
            label: "ขอบเขตงานกลยุทธ์ที่ต้องการ",
            type: "multiselect",
            options: [
              "Brand Audit & Research",
              "Brand Positioning & Purpose",
              "Target Persona & Insight",
              "Brand Architecture (โครงสร้างแบรนด์)",
              "Brand Naming & Tagline",
              "Brand Voice & Messaging",
            ],
          },
          {
            key: "budgetNote",
            label: "งบประมาณโดยประมาณ",
            type: "text",
            placeholder: "เช่น 80,000 - 150,000 บาท",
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
      "สำหรับออกแบบโลโก้ ระบบสี ฟอนต์ CI Book แพ็กเกจจิ้ง และองค์ประกอบภาพของแบรนด์ให้ชัดเจนและใช้งานได้จริงทุกช่องทาง",
    accentHex: "#EC4899",
    handoffDepartment: "Graphic + Creative",
    estimatedMinutes: "8–10 นาที",
    sections: [
      {
        id: "brand_info",
        title: "1. ข้อมูลแบรนด์และผู้ติดต่อ",
        fields: [
          {
            key: "clientName",
            label: "ชื่อแบรนด์ที่จะปรากฏบนโลโก้ (สะกดให้ตรงเป๊ะ)",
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
            placeholder: "เช่น ออกแบบ Brand Identity & Packaging",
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
            key: "hasStrategy",
            label: "มีเอกสาร Brand Strategy หรือโลโก้เดิมอยู่แล้วหรือไม่?",
            type: "select",
            options: [
              "ยังไม่มี (ออกแบบใหม่ทั้งหมด)",
              "มี Brand Strategy แล้ว",
              "มีโลโก้เดิม ต้องการ Redesign / Refresh",
              "ทำควบคู่กับ Brand Strategy กับ BUNJONGKID",
            ],
            halfWidth: true,
          },
        ],
      },
      {
        id: "direction",
        title: "2. ทิศทางงานออกแบบ (Visual Direction)",
        fields: [
          {
            key: "brandOverview",
            label: "อธิบายสินค้า/บริการและกลุ่มเป้าหมายสั้นๆ",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "ขายอะไรให้ใคร จุดเด่นที่อยากให้คนรู้สึกตั้งแต่แรกเห็นคืออะไร?",
          },
          {
            key: "moodTone",
            label: "อารมณ์ภาพที่ต้องการ (Mood & Tone — 3–5 คำ)",
            type: "text",
            required: true,
            placeholder: "เช่น มินิมอล อบอุ่น คราฟต์ ร่วมสมัย เรียบหรู",
          },
          {
            key: "logoStyle",
            label: "รูปแบบโลโก้ที่สนใจ",
            type: "multiselect",
            options: [
              "Wordmark (เน้นตัวอักษรชื่อแบรนด์)",
              "Monogram (อักษรย่อ)",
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
            label: "โทนสีที่ชอบ หรือมีสีมงคล/สีประจำแบรนด์",
            type: "text",
            placeholder: "เช่น เขียวมะกอก, ครีม, น้ำตาลเอสเพรสโซ่ หรือให้ทีมแนะนำ",
            halfWidth: true,
          },
          {
            key: "colorAvoid",
            label: "สีหรือสัญลักษณ์ที่ \"ห้ามใช้ / ไม่ชอบ\"",
            type: "text",
            placeholder: "เช่น ไม่เอาสีนีออน, ไม่ใช้รูปเมล็ดกาแฟตรงๆ",
            halfWidth: true,
          },
        ],
      },
      {
        id: "references",
        title: "3. แรงบันดาลใจและข้อจำกัด",
        fields: [
          {
            key: "refUrl",
            label: "ลิงก์ Moodboard / Pinterest / Google Drive (ถ้ามี)",
            type: "url",
            placeholder: "https://pinterest.com/... หรือ https://drive.google.com/...",
          },
          {
            key: "likedReferences",
            label: "แบรนด์หรือดีไซน์ที่ชอบ (พร้อมเหตุผลว่าชอบตรงไหน)",
            type: "textarea",
            rows: 3,
            placeholder: "เช่น ชอบความเรียบและฟอนต์ของ Aesop, ชอบการใช้สีของ Blue Bottle...",
          },
          {
            key: "dislikedReferences",
            label: "สไตล์หรือตัวอย่างที่ \"ไม่ชอบ\" (เพื่อป้องกันการหลงทาง)",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ไม่ชอบโลโก้ที่เส้นเยอะเกินไป หรือดูคล้ายร้านทั่วไป...",
          },
        ],
      },
      {
        id: "deliverables_section",
        title: "4. ชิ้นงานที่ต้องการและการนำไปใช้งานจริง",
        fields: [
          {
            key: "deliverables",
            label: "รายการชิ้นงานที่ต้องการออกแบบ (เลือกได้หลายข้อ)",
            type: "multiselect",
            required: true,
            options: [
              "Logo System (โลโก้หลัก + รอง + ไอคอน)",
              "Color Palette & Typography System",
              "Brand Guideline / CI Book",
              "Packaging / ฉลากสินค้า / กล่อง",
              "Stationery (นามบัตร, หัวจดหมาย, ซอง)",
              "Social Media Templates & Profile Kit",
              "Key Visual / Graphic Pattern",
              "Mascot / Custom Illustration",
              "Signage / ป้ายหน้าร้าน / เมนู",
              "Uniform / ถุง / Merchandise",
            ],
          },
          {
            key: "primaryTouchpoints",
            label: "จุดที่โลโก้และดีไซน์จะถูกใช้งานบ่อยที่สุด",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ซองสินค้าขนาดเล็ก, ปักบนผ้า, ไอคอนโปรไฟล์ IG/TikTok, ป้ายไฟหน้าร้าน...",
          },
          {
            key: "budgetNote",
            label: "งบประมาณโดยประมาณ",
            type: "text",
            placeholder: "เช่น 60,000 - 120,000 บาท",
            halfWidth: true,
          },
          {
            key: "dueDate",
            label: "วันที่ต้องการไฟล์พร้อมใช้งาน / ส่งโรงพิมพ์",
            type: "date",
            halfWidth: true,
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
      "สำหรับวางแผนแคมเปญ คอนเทนต์ โปรดักชัน ภาพ/วิดีโอ และการตลาดดิจิทัลให้ตรงกลุ่มเป้าหมายและวัดผลได้",
    accentHex: "#10B981",
    handoffDepartment: "Creative + AE",
    estimatedMinutes: "8–10 นาที",
    sections: [
      {
        id: "comm_info",
        title: "1. ข้อมูลแบรนด์และผู้ติดต่อ",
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
            placeholder: "เช่น แคมเปญเปิดตัวเซรั่ม Q1 / Retainer คอนเทนต์รายเดือน",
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
            key: "currentChannels",
            label: "ลิงก์เพจ / IG / TikTok / เว็บไซต์ปัจจุบัน",
            type: "text",
            placeholder: "เช่น IG: @..., TikTok: @..., FB: ...",
            halfWidth: true,
          },
          {
            key: "brandCiUrl",
            label: "ลิงก์ Brand CI / โลโก้ / รูปสินค้าที่มีอยู่แล้ว",
            type: "url",
            placeholder: "https://drive.google.com/...",
            halfWidth: true,
          },
        ],
      },
      {
        id: "objective_section",
        title: "2. วัตถุประสงค์แคมเปญและข้อความหลัก",
        fields: [
          {
            key: "campaignObjective",
            label: "เป้าหมายหลักของแคมเปญ (เลือกได้หลายข้อ)",
            type: "multiselect",
            required: true,
            options: [
              "สร้างการรับรู้แบรนด์ (Brand Awareness)",
              "เปิดตัวสินค้า / บริการใหม่ (Product Launch)",
              "เพิ่มยอดขาย / ทักแชท / Lead (Conversion)",
              "ปรับภาพลักษณ์แบรนด์ให้ดูสดใหม่",
              "ดูแลคอนเทนต์รายเดือน (Monthly Retainer)",
              "โปรโมต Event / Pop-up / โปรโมชัน",
            ],
          },
          {
            key: "kpiTarget",
            label: "เป้าหมายตัวเลข / KPI ที่คาดหวัง",
            type: "textarea",
            rows: 2,
            placeholder: "เช่น ยอดวิว 500k, ทักแชท 300 inbox/เดือน, ยอดขายรอบเปิดตัว 1 ล้านบาท...",
          },
          {
            key: "keyMessage",
            label: "Key Message หลักที่อยากให้ลูกค้าจำได้หลังเห็นสื่อ",
            type: "textarea",
            required: true,
            rows: 3,
            placeholder: "1–2 ประโยคสำคัญที่ต้องสื่อสารให้ชัด + จุดขาย (USP) / โปรโมชันถ้ามี",
          },
        ],
      },
      {
        id: "audience_channels",
        title: "3. กลุ่มเป้าหมาย ช่องทาง และโทนภาษา",
        fields: [
          {
            key: "targetAudience",
            label: "กลุ่มเป้าหมายของแคมเปญนี้",
            type: "textarea",
            required: true,
            rows: 2,
            placeholder: "ใครคือคนที่จะเห็นสื่อนี้? ชอบดูคอนเทนต์แบบไหน? ตัดสินใจซื้อจากอะไร?",
          },
          {
            key: "channels",
            label: "ช่องทางการสื่อสารที่ต้องการใช้",
            type: "multiselect",
            required: true,
            options: [
              "Facebook",
              "Instagram (Post / Carousel / Reels)",
              "TikTok",
              "LINE OA / Broadcast",
              "YouTube / Shorts",
              "Website / Landing Page",
              "KOL / Influencer / Review",
              "สื่อออฟไลน์ / Booth / Event",
            ],
          },
          {
            key: "toneOfVoice",
            label: "โทนภาษาและสไตล์การเล่าเรื่อง (Tone of Voice)",
            type: "select",
            options: [
              "เป็นกันเอง สนุก เข้าถึงง่าย",
              "สุภาพ มืออาชีพ น่าเชื่อถือ",
              "เรียบหรู มีรสนิยม (Editorial)",
              "จริงใจ ให้ความรู้ (Educate)",
              "ตรงไปตรงมา เน้นขาย/โปรโมชันชัด",
            ],
            halfWidth: true,
          },
          {
            key: "cta",
            label: "Call to Action (อยากให้คนดูทำอะไรต่อ)",
            type: "text",
            placeholder: "เช่น ทักแชท LINE, กดสั่งใน Shopee/TikTok Shop, ลงทะเบียนรับสิทธิ์",
            halfWidth: true,
          },
        ],
      },
      {
        id: "production",
        title: "4. ขอบเขตชิ้นงาน งบประมาณ และไทม์ไลน์",
        fields: [
          {
            key: "deliverables",
            label: "ชิ้นงานและบริการที่ต้องการ (เลือกได้หลายข้อ)",
            type: "multiselect",
            required: true,
            options: [
              "Communication Strategy & Campaign Idea",
              "Content Plan & Monthly Calendar",
              "Key Visual & Social Artwork",
              "Short-form Video (Reels / TikTok)",
              "Brand Film / Hero Commercial",
              "Product / Lifestyle Photography",
              "Copywriting / Script",
              "Ads Setup & Media Buying",
              "KOL / Influencer Management",
            ],
          },
          {
            key: "mandatoryRestrictions",
            label: "ข้อควรระวัง / กฎหมาย / คำต้องห้าม (เช่น อย., ข้อห้ามโฆษณา)",
            type: "textarea",
            rows: 2,
            placeholder: "ระบุคำเคลมที่ห้ามใช้ หรือเงื่อนไขที่ต้องผ่านการอนุมัติพิเศษ",
          },
          {
            key: "refUrl",
            label: "ลิงก์ตัวอย่างแคมเปญ / คลิป / เพจที่ชอบ",
            type: "url",
            placeholder: "https://...",
          },
          {
            key: "budgetNote",
            label: "งบประมาณ (ระบุแยกงบผลิต + งบยิงแอดถ้ามี)",
            type: "text",
            placeholder: "เช่น งบผลิต 100,000 + งบแอด 50,000/เดือน",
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
