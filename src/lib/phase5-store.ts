import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { toBangkokDateIso } from "@/lib/date";
import {
  createDepartmentItem,
  updateDepartmentItem,
} from "@/lib/phase2-store";
import {
  canAccessApprovals,
  canAccessCrm,
  canAccessMargins,
  canAccessSlideStudio,
} from "@/lib/rbac";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { AppUser } from "@/types/auth";
import type {
  ClientApprovalRecord,
  ClientApprovalStatus,
  CreateClientApprovalInput,
  CreatePresentationDeckInput,
  CreateProjectMarginInput,
  CreateSalesDealInput,
  DealStage,
  MarginStatus,
  PresentationDeckRecord,
  ProjectMarginRecord,
  PublicClientApprovalView,
  SalesDealConvertedIds,
  SalesDealRecord,
  SlideElement,
  SlideItem,
  SlideThemeId,
  UpdatePresentationDeckInput,
  UpdateProjectMarginInput,
  UpdateSalesDealInput,
} from "@/types/phase5";

interface LocalPhase5Store {
  salesDeals: SalesDealRecord[];
  projectMargins: ProjectMarginRecord[];
  clientApprovals: ClientApprovalRecord[];
  presentationDecks: PresentationDeckRecord[];
}

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "phase5.local.json")
  : path.join(process.cwd(), "data", "phase5.local.json");

export const STAGE_DEFAULT_PROBABILITY: Record<DealStage, number> = {
  lead: 20,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

function useLiveSupabase(user: AppUser): boolean {
  return isSupabaseConfigured() && !user.isDemo;
}

export function sanitizeHttpUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Allow relative or non-url? Reject invalid/unsafe protocols
  }
  return "";
}

function offsetDateIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return toBangkokDateIso(d.toISOString());
}

function buildSeedStore(): LocalPhase5Store {
  const nowIso = new Date().toISOString();

  const salesDeals: SalesDealRecord[] = [
    {
      id: "seed-deal-1",
      clientName: "Aroma Living Studio",
      dealTitle: "Rebrand & Packaging System 2027",
      contactName: "คุณมายด์ (Brand Manager)",
      contactInfo: "089-456-7788 · mind@aromaliving.co.th",
      stage: "negotiation",
      estimatedValue: 240000,
      probability: 75,
      expectedCloseDate: offsetDateIso(5),
      ownerName: "พี่เทพ (AE)",
      serviceScope: "Brand Identity + 6 SKU Packaging + Brand Book",
      notes: "ต่อรองแพ็กเกจถ่ายภาพสินค้าเพิ่ม รอคอนเฟิร์มใบเสนอราคา V2",
      convertedAt: null,
      convertedIds: null,
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-deal-2",
      clientName: "Lumina Aesthetic Clinic",
      dealTitle: "Q1 Launching Campaign + Short Video 12 Clips",
      contactName: "คุณแพท (Marketing)",
      contactInfo: "LINE: @luminaclinic",
      stage: "proposal",
      estimatedValue: 165000,
      probability: 50,
      expectedCloseDate: offsetDateIso(12),
      ownerName: "พี่เทพ (AE)",
      serviceScope: "Creative Concept + Key Visual + TikTok/Reels 12 คลิป",
      notes: "ส่ง Pitch Deck วันพฤหัสนี้ ทีมครีเอทีฟกำลังเตรียม Big Idea",
      convertedAt: null,
      convertedIds: null,
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-deal-3",
      clientName: "Khao Hom Bakery Group",
      dealTitle: "Seasonal Gift Box + Brand Motion Reel",
      contactName: "คุณก้อง (Founder)",
      contactInfo: "082-119-0023",
      stage: "lead",
      estimatedValue: 95000,
      probability: 25,
      expectedCloseDate: offsetDateIso(21),
      ownerName: "พี่โจ (Executive)",
      serviceScope: "Festive Packaging + Motion Bumper",
      notes: "ทักมาจาก LINE OA สนใจงานช่วงเทศกาล",
      convertedAt: null,
      convertedIds: null,
      createdBy: "demo-exec-1",
      createdByName: "พี่โจ (Executive)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-deal-4",
      clientName: "Mola Beauty Thailand",
      dealTitle: "Mola Skincare Q4 Launch Campaign",
      contactName: "คุณแนน (Marketing Lead)",
      contactInfo: "nan@molabeauty.com",
      stage: "won",
      estimatedValue: 185000,
      probability: 100,
      expectedCloseDate: offsetDateIso(-3),
      ownerName: "พี่เทพ (AE)",
      serviceScope: "Key Visual + Reels 4 คลิป + Packaging",
      notes: "เซ็นสัญญาและมัดจำ 50% เรียบร้อย",
      convertedAt: nowIso,
      convertedIds: {
        kickoffItemId: "seed-ae-4",
      },
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const projectMargins: ProjectMarginRecord[] = [
    {
      id: "seed-margin-1",
      projectTitle: "ถังถัง — Brand & Packaging",
      clientName: "Thang Thang Foods",
      sellingPrice: 145000,
      estimatedCost: 65000,
      actualCost: 79000,
      revisionQuota: 2,
      revisionsUsed: 3,
      status: "over_scope",
      notes: "เกินงบค่าถ่ายภาพสตูดิโอ + แก้ดีไซน์ซองเกินโควต้า 1 รอบ (แจ้งเพิ่มค่าบริการรอบถัดไป)",
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-margin-2",
      projectTitle: "Haksa Coffee Rebrand",
      clientName: "Haksa Coffee Co., Ltd.",
      sellingPrice: 180000,
      estimatedCost: 75000,
      actualCost: 62000,
      revisionQuota: 2,
      revisionsUsed: 2,
      status: "at_risk",
      notes: "ถึงรอบแก้สุดท้ายแล้ว (2/2) กำลังรอลูกค้าตรวจไฟล์รอบ 2",
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-margin-3",
      projectTitle: "norm. content - May 2026",
      clientName: "norm. Studio",
      sellingPrice: 95000,
      estimatedCost: 42000,
      actualCost: 34000,
      revisionQuota: 3,
      revisionsUsed: 1,
      status: "on_track",
      notes: "บริหารต้นทุนได้ดี เหลือโควต้าแก้อีก 2 รอบ",
      createdBy: "demo-exec-1",
      createdByName: "พี่โจ (Executive)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-margin-4",
      projectTitle: "BJK Internal Guidelines 2026",
      clientName: "BUNJONGKID",
      sellingPrice: 110000,
      estimatedCost: 45000,
      actualCost: 41000,
      revisionQuota: 2,
      revisionsUsed: 1,
      status: "completed",
      notes: "ส่งมอบครบและปิดงานเรียบร้อย",
      createdBy: "demo-exec-1",
      createdByName: "พี่โจ (Executive)",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const clientApprovals: ClientApprovalRecord[] = [
    {
      id: "seed-appr-1",
      token: "demo-haksa-round2",
      projectTitle: "Haksa Coffee Rebrand",
      clientName: "Haksa Coffee Co., Ltd.",
      title: "Packaging ซองกาแฟดริป & Key Visual รอบ 2",
      roundNumber: 2,
      deliverableUrl: "https://drive.google.com",
      previewNote:
        "ปรับขนาดโลโก้ด้านหน้าใหญ่ขึ้น 10% และเพิ่มไอคอนระดับการคั่วตามฟีดแบ็กรอบแรกเรียบร้อยครับ",
      status: "pending",
      clientComment: "",
      clientReviewerName: "",
      linkedDepartmentItemId: "seed-ae-2",
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      respondedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-appr-2",
      token: "demo-mola-kv1",
      projectTitle: "Mola Beauty Thailand",
      clientName: "Mola Beauty Thailand",
      title: "Hero Key Visual แคมเปญ Q4",
      roundNumber: 1,
      deliverableUrl: "https://www.figma.com",
      previewNote: "ส่งตรวจภาพ Hero Banner สำหรับ Facebook / IG และหน้าเว็บ",
      status: "approved",
      clientComment: "โทนแสงและฟอนต์สวยมากค่ะ ใช้เวอร์ชันนี้ผลิตต่อได้เลย",
      clientReviewerName: "คุณแนน (Marketing Lead)",
      linkedDepartmentItemId: null,
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      respondedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const presentationDecks: PresentationDeckRecord[] = [
    {
      id: "seed-deck-1",
      title: "Haksa Coffee — Brand Launch Pitch 2026",
      clientName: "Haksa Coffee Co., Ltd.",
      projectTitle: "Haksa Coffee Rebrand",
      themeId: "warm_editorial",
      accentColor: "#D97706",
      createdBy: "demo-creative-1",
      createdByName: "พี่เต้ (Creative)",
      createdAt: nowIso,
      updatedAt: nowIso,
      slides: [
        {
          id: "s1",
          layout: "cover",
          eyebrow: "BRAND CAMPAIGN PITCH • 2026",
          title: "Craft Morning Ritual",
          subtitle:
            "ยกระดับแบรนด์กาแฟคั่วสดสู่ Everyday Design Experience ที่คนรุ่นใหม่จดจำ",
          body: "Prepared by BUNJONGKID Creative & Strategy Team",
          bullets: ["Brand Positioning", "Packaging System", "Launch Film"],
          secondaryTitle: "",
          secondaryBullets: [],
          imageUrls: [],
          highlightStat: "Q4 / 2026",
          speakerNotes: "เปิดด้วย insight พฤติกรรมคนดื่มกาแฟตอนเช้าที่ต้องการความสงบและคุณภาพ",
        },
        {
          id: "s2",
          layout: "agenda",
          eyebrow: "01 / AGENDA",
          title: "หัวข้อการนำเสนอวันนี้",
          subtitle: "ภาพรวมกลยุทธ์ แนวคิดสร้างสรรค์ แผนงาน และงบประมาณ",
          body: "",
          bullets: [
            "01 · Brand Insight & โจทย์ตลาดกาแฟ Specialty",
            "02 · Big Idea: Craft Morning Ritual",
            "03 · Visual Direction & Moodboard System",
            "04 · Deliverables: Packaging + Launch Content",
            "05 · Project Timeline (6 สัปดาห์)",
            "06 · Scope & Investment Package",
          ],
          secondaryTitle: "เป้าหมายแคมเปญ",
          secondaryBullets: [
            "สร้างการจดจำแบรนด์ใหม่ภายใน 30 วันแรก",
            "เพิ่มยอดสั่งซื้อออนไลน์ +40%",
          ],
          imageUrls: [],
          highlightStat: "6 Modules",
          speakerNotes: "สรุปกรอบเวลา 45 นาทีในการประชุมวันนี้",
        },
        {
          id: "s3",
          layout: "big_idea",
          eyebrow: "02 / THE BIG IDEA",
          title: "“กาแฟแก้วแรก ไม่ใช่แค่คาเฟอีน แต่คือ 5 นาทีที่เป็นของตัวเอง”",
          subtitle:
            "เปลี่ยนภาพจำจากสินค้าคั่วบดทั่วไป เป็นไลฟ์สไตล์พิธีกรรมยามเช้า (Morning Ritual)",
          body: "สื่อสารผ่านงานภาพโทนแสงเช้าที่อบอุ่น เสียง ASMR การชงดริป และ Typography ที่เรียบนิ่งแต่มีเอกลักษณ์",
          bullets: [
            "Warm Minimalism — ตัดสิ่งรบกวน ให้จุดโฟกัสอยู่ที่เมล็ดกาแฟ",
            "Sensory Storytelling — เล่าเรื่องกลิ่น เสียง และจังหวะเวลา",
            "Collectible Packaging — ซองและกล่องที่ตั้งโชว์บนโต๊ะทำงานได้",
          ],
          secondaryTitle: "",
          secondaryBullets: [],
          imageUrls: [],
          highlightStat: "3x Recall",
          speakerNotes: "เน้นประโยค Big Idea ช้าๆ แล้วเชื่อมเข้า Moodboard สไลด์ถัดไป",
        },
        {
          id: "s4",
          layout: "two_column",
          eyebrow: "03 / STRATEGY VS EXECUTION",
          title: "แกนกลางแบรนด์ & การลงมือผลิตจริง",
          subtitle: "เชื่อม Brand Strategy เข้ากับชิ้นงานสื่อสารทุกช่องทาง",
          body: "",
          bullets: [
            "กลุ่มเป้าหมายหลัก: คนทำงาน 25-38 ปี สายคราฟต์",
            "Key Message: ใส่ใจตั้งแต่ไร่จนถึงแก้วแรกของคุณ",
            "Tone of Voice: อบอุ่น จริงใจ ชัดเจน ไม่ซับซ้อน",
          ],
          secondaryTitle: "ชิ้นงานส่งมอบ (Deliverables)",
          secondaryBullets: [
            "CI & Packaging 4 รสชาติ + Die-cut พร้อมส่งพิมพ์",
            "Hero Key Visual 4 ชุด + Social Templates",
            "Launch Brand Film 45 วินาที + 4 Short Reels",
          ],
          imageUrls: [],
          highlightStat: "Omnichannel",
          speakerNotes: "ชี้ให้เห็นว่าทุกชิ้นงานลิงก์กับ Positioning เดียวกัน",
        },
        {
          id: "s5",
          layout: "moodboard",
          eyebrow: "04 / VISUAL DIRECTION",
          title: "Moodboard & Color Atmosphere",
          subtitle: "แสงธรรมชาติยามเช้า • กระดาษคราฟต์เนื้อด้าน • ฟอนต์ Editorial",
          body: "จับคู่สี Warm Ivory, Roasted Espresso และ Terracotta Amber เพื่อสร้างความรู้สึกคราฟต์ที่เข้าถึงง่าย",
          bullets: [
            "Natural Morning Sunlight",
            "Matte Tactile Paper & Emboss",
            "Editorial Serif + Clean Thai Sans",
            "Close-up Pour Over Texture",
          ],
          secondaryTitle: "Color Direction",
          secondaryBullets: ["#FAF7F2", "#2C1E16", "#D97706", "#78716C"],
          imageUrls: [],
          highlightStat: "Warm Craft",
          speakerNotes: "อธิบายเรื่องวัสดุกระดาษและฟินิชชิ่งงานพิมพ์",
        },
        {
          id: "s6",
          layout: "timeline",
          eyebrow: "05 / ROADMAP",
          title: "แผนดำเนินงาน 6 สัปดาห์",
          subtitle: "แบ่งรอบตรวจงานชัดเจน พร้อมโควต้าปรับแก้ 2 รอบต่อชิ้นงาน",
          body: "",
          bullets: [
            "Week 1–2 · Kickoff & Concept — รับบรีฟ ถ่าย Moodboard และสรุปทิศทางหลัก",
            "Week 3–4 · Design & Production — ออกแบบ Packaging, Key Visual และถ่ายทำคลิป",
            "Week 5 · Client Review — ส่งตรวจผ่าน Approval Link และปรับแก้ตามรอบ",
            "Week 6 · Final Delivery — ส่งมอบไฟล์ Master Print & Motion พร้อมปล่อยแคมเปญ",
          ],
          secondaryTitle: "",
          secondaryBullets: ["Kickoff", "Design", "Review", "Launch"],
          imageUrls: [],
          highlightStat: "6 Weeks",
          speakerNotes: "ย้ำวันส่งตรวจเพื่อให้ทันกำหนดเปิดตัวหน้าร้าน",
        },
        {
          id: "s7",
          layout: "pricing",
          eyebrow: "06 / INVESTMENT",
          title: "ข้อเสนอแพ็กเกจ & งบประมาณ",
          subtitle: "เลือกได้ตามขอบเขตงานที่ต้องการในไตรมาสนี้",
          body: "เงื่อนไขชำระเงิน: มัดจำ 50% ก่อนเริ่มงาน และ 50% เมื่อส่งมอบไฟล์ Final",
          bullets: [
            "Starter Brand · ฿95,000 | CI Refresh + Packaging 2 SKU + Key Visual 2 ชิ้น",
            "Full Launch (แนะนำ) · ฿180,000 | Packaging 4 SKU + Brand Book + Launch Film + 4 Reels",
            "Retainer Add-on · ฿45,000/ด. | ดูแลคอนเทนต์และ Artwork รายเดือนต่อเนื่อง",
          ],
          secondaryTitle: "รวมในแพ็กเกจ",
          secondaryBullets: [
            "รวมโควต้าปรับแก้ 2 รอบหลัก",
            "ไฟล์ต้นฉบับ AI / Figma / 4K Master",
            "ทีม AE + Creative ดูแลตลอดโปรเจกต์",
          ],
          imageUrls: [],
          highlightStat: "฿180,000",
          speakerNotes: "แนะนำแพ็กเกจ Full Launch ที่คุ้มค่าต่อชิ้นงานมากที่สุด",
        },
        {
          id: "s8",
          layout: "thank_you",
          eyebrow: "THANK YOU",
          title: "พร้อมเริ่มสร้างโปรเจกต์ไปด้วยกัน",
          subtitle: "BUNJONGKID STUDIO — Creative, Brand Design & Production",
          body: "ติดต่อประสานงาน: พี่เทพ (AE) · ae@bunjongkid.com · LINE OA @bunjongkid",
          bullets: [
            "ขั้นตอนถัดไป: คอนเฟิร์มแพ็กเกจที่ต้องการ",
            "นัดวัน Kickoff Meeting กับทีมผลิต",
          ],
          secondaryTitle: "",
          secondaryBullets: [],
          imageUrls: [],
          highlightStat: "Next Step",
          speakerNotes: "เปิดโอกาสให้ลูกค้าถามคำถามและเลือกแพ็กเกจ",
        },
      ],
    },
    {
      id: "seed-deck-2",
      title: "Mola Skincare — Creative Concept Q4",
      clientName: "Mola Beauty Thailand",
      projectTitle: "Mola Skincare Q4",
      themeId: "midnight_cobalt",
      accentColor: "#4B8BF5",
      createdBy: "demo-ae-1",
      createdByName: "พี่เทพ (AE)",
      createdAt: nowIso,
      updatedAt: nowIso,
      slides: [
        {
          id: "m1",
          layout: "cover",
          eyebrow: "CREATIVE CONCEPT • Q4",
          title: "Glass Skin Science",
          subtitle: "เซรั่มสูตรใหม่ที่ผสานงานวิจัยผิวกับความใสอย่างเป็นธรรมชาติ",
          body: "BUNJONGKID Creative & AE Team",
          bullets: ["Key Visual", "TikTok Campaign", "Pre-Order"],
          secondaryTitle: "",
          secondaryBullets: [],
          imageUrls: [],
          highlightStat: "Q4 Launch",
          speakerNotes: "",
        },
        {
          id: "m2",
          layout: "big_idea",
          eyebrow: "CORE IDEA",
          title: "“ผิวใสที่พิสูจน์ได้ใน 14 วัน ไม่ต้องพึ่งฟิลเตอร์”",
          subtitle: "Real Skin, Real Light — ถ่ายทอดความฉ่ำวาวด้วยแสงธรรมชาติจริง",
          body: "เน้น Before/After แบบน่าเชื่อถือและคลิปสั้นอธิบายสารสกัดเข้าใจง่าย",
          bullets: [
            "No-Filter Close-up Photography",
            "15-sec Hook Explaining Active Ingredients",
            "Pre-order Countdown Urgency",
          ],
          secondaryTitle: "",
          secondaryBullets: [],
          imageUrls: [],
          highlightStat: "14 Days",
          speakerNotes: "",
        },
      ],
    },
  ];

  return {
    salesDeals,
    projectMargins,
    clientApprovals,
    presentationDecks,
  };
}

async function readLocalStore(): Promise<LocalPhase5Store> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPhase5Store>;
    if (
      parsed &&
      Array.isArray(parsed.salesDeals) &&
      Array.isArray(parsed.projectMargins) &&
      Array.isArray(parsed.clientApprovals) &&
      Array.isArray(parsed.presentationDecks)
    ) {
      return {
        salesDeals: parsed.salesDeals,
        projectMargins: parsed.projectMargins,
        clientApprovals: parsed.clientApprovals,
        presentationDecks: parsed.presentationDecks,
      };
    }
  } catch {
    // Initialize seed store if missing/corrupt
  }

  const seed = buildSeedStore();
  await writeLocalStore(seed);
  return seed;
}

async function writeLocalStore(store: LocalPhase5Store): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

// ============================================================================
// 1. SALES PIPELINE (CRM DEALS)
// ============================================================================

function mapSupabaseDeal(row: Record<string, unknown>): SalesDealRecord {
  return {
    id: String(row.id),
    clientName: String(row.client_name ?? ""),
    dealTitle: String(row.deal_title ?? ""),
    contactName: String(row.contact_name ?? ""),
    contactInfo: String(row.contact_info ?? ""),
    stage: (row.stage as DealStage) || "lead",
    estimatedValue: Number(row.estimated_value ?? 0) || 0,
    probability: Number(row.probability ?? 20) || 0,
    expectedCloseDate: row.expected_close_date
      ? String(row.expected_close_date).slice(0, 10)
      : null,
    ownerName: String(row.owner_name ?? ""),
    serviceScope: String(row.service_scope ?? ""),
    notes: String(row.notes ?? ""),
    convertedAt: row.converted_at ? String(row.converted_at) : null,
    convertedIds:
      row.converted_ids && typeof row.converted_ids === "object"
        ? (row.converted_ids as SalesDealConvertedIds)
        : null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function listSalesDeals(user: AppUser): Promise<SalesDealRecord[]> {
  if (!canAccessCrm(user)) {
    throw new Error("FORBIDDEN_CRM");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("sales_deals")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => mapSupabaseDeal(r as Record<string, unknown>));
  }

  const store = await readLocalStore();
  return [...store.salesDeals].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function createSalesDeal(
  user: AppUser,
  input: CreateSalesDealInput
): Promise<SalesDealRecord> {
  if (!canAccessCrm(user)) {
    throw new Error("FORBIDDEN_CRM");
  }

  const nowIso = new Date().toISOString();
  const stage: DealStage = input.stage ?? "lead";
  const probability =
    typeof input.probability === "number" && !Number.isNaN(input.probability)
      ? Math.max(0, Math.min(100, Math.round(input.probability)))
      : STAGE_DEFAULT_PROBABILITY[stage];
  const estimatedValue = Math.max(0, Number(input.estimatedValue) || 0);

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("sales_deals")
      .insert({
        client_name: input.clientName.trim(),
        deal_title: input.dealTitle.trim(),
        contact_name: input.contactName?.trim() || "",
        contact_info: input.contactInfo?.trim() || "",
        stage,
        estimated_value: estimatedValue,
        probability,
        expected_close_date: input.expectedCloseDate || null,
        owner_name: input.ownerName?.trim() || user.fullName || user.email,
        service_scope: input.serviceScope?.trim() || "",
        notes: input.notes?.trim() || "",
        created_by: user.id,
        created_by_name: user.fullName || user.email,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseDeal(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: SalesDealRecord = {
    id: crypto.randomUUID(),
    clientName: input.clientName.trim(),
    dealTitle: input.dealTitle.trim(),
    contactName: input.contactName?.trim() || "",
    contactInfo: input.contactInfo?.trim() || "",
    stage,
    estimatedValue,
    probability,
    expectedCloseDate: input.expectedCloseDate || null,
    ownerName: input.ownerName?.trim() || user.fullName || user.email,
    serviceScope: input.serviceScope?.trim() || "",
    notes: input.notes?.trim() || "",
    convertedAt: null,
    convertedIds: null,
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.salesDeals = [created, ...store.salesDeals];
  await writeLocalStore(store);
  return created;
}

export async function updateSalesDeal(
  user: AppUser,
  id: string,
  input: UpdateSalesDealInput
): Promise<SalesDealRecord | null> {
  if (!canAccessCrm(user)) {
    throw new Error("FORBIDDEN_CRM");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = { updated_at: nowIso };
    if (input.clientName !== undefined) patch.client_name = input.clientName.trim();
    if (input.dealTitle !== undefined) patch.deal_title = input.dealTitle.trim();
    if (input.contactName !== undefined) patch.contact_name = input.contactName.trim();
    if (input.contactInfo !== undefined) patch.contact_info = input.contactInfo.trim();
    if (input.stage !== undefined) {
      patch.stage = input.stage;
      if (input.probability === undefined) {
        patch.probability = STAGE_DEFAULT_PROBABILITY[input.stage];
      }
    }
    if (input.estimatedValue !== undefined) {
      patch.estimated_value = Math.max(0, Number(input.estimatedValue) || 0);
    }
    if (input.probability !== undefined) {
      patch.probability = Math.max(0, Math.min(100, Math.round(input.probability)));
    }
    if (input.expectedCloseDate !== undefined) {
      patch.expected_close_date = input.expectedCloseDate || null;
    }
    if (input.ownerName !== undefined) patch.owner_name = input.ownerName.trim();
    if (input.serviceScope !== undefined) patch.service_scope = input.serviceScope.trim();
    if (input.notes !== undefined) patch.notes = input.notes.trim();

    const { data, error } = await supabase
      .from("sales_deals")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSupabaseDeal(data as Record<string, unknown>) : null;
  }

  const store = await readLocalStore();
  const idx = store.salesDeals.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  const prev = store.salesDeals[idx];
  const nextStage = input.stage ?? prev.stage;
  const nextProb =
    input.probability !== undefined
      ? Math.max(0, Math.min(100, Math.round(input.probability)))
      : input.stage !== undefined
      ? STAGE_DEFAULT_PROBABILITY[input.stage]
      : prev.probability;

  const updated: SalesDealRecord = {
    ...prev,
    clientName:
      input.clientName !== undefined ? input.clientName.trim() : prev.clientName,
    dealTitle:
      input.dealTitle !== undefined ? input.dealTitle.trim() : prev.dealTitle,
    contactName:
      input.contactName !== undefined ? input.contactName.trim() : prev.contactName,
    contactInfo:
      input.contactInfo !== undefined ? input.contactInfo.trim() : prev.contactInfo,
    stage: nextStage,
    estimatedValue:
      input.estimatedValue !== undefined
        ? Math.max(0, Number(input.estimatedValue) || 0)
        : prev.estimatedValue,
    probability: nextProb,
    expectedCloseDate:
      input.expectedCloseDate !== undefined
        ? input.expectedCloseDate || null
        : prev.expectedCloseDate,
    ownerName:
      input.ownerName !== undefined ? input.ownerName.trim() : prev.ownerName,
    serviceScope:
      input.serviceScope !== undefined
        ? input.serviceScope.trim()
        : prev.serviceScope,
    notes: input.notes !== undefined ? input.notes.trim() : prev.notes,
    updatedAt: nowIso,
  };
  store.salesDeals[idx] = updated;
  await writeLocalStore(store);
  return updated;
}

export async function deleteSalesDeal(
  user: AppUser,
  id: string
): Promise<boolean> {
  if (!canAccessCrm(user)) {
    throw new Error("FORBIDDEN_CRM");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("sales_deals")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  }

  const store = await readLocalStore();
  const before = store.salesDeals.length;
  store.salesDeals = store.salesDeals.filter((d) => d.id !== id);
  if (store.salesDeals.length === before) return false;
  await writeLocalStore(store);
  return true;
}

export async function convertSalesDealToProject(
  user: AppUser,
  id: string
): Promise<{
  deal: SalesDealRecord;
  kickoffItemId: string;
  accountingItemId: string;
  marginRecord: ProjectMarginRecord;
} | null> {
  if (!canAccessCrm(user)) {
    throw new Error("FORBIDDEN_CRM");
  }

  const deals = await listSalesDeals(user);
  const existing = deals.find((d) => d.id === id);
  if (!existing) return null;
  if (existing.convertedAt) {
    throw new Error("ALREADY_CONVERTED");
  }

  const nowIso = new Date().toISOString();
  const today = toBangkokDateIso(nowIso);
  const depositAmount = Math.round(existing.estimatedValue * 0.5);
  const estimatedCost = Math.round(existing.estimatedValue * 0.45);

  // Create AE Kickoff Checklist + Accounting 50% Deposit Billing Item
  // Note: AE user may not have direct department access to 'accounting' in RLS,
  // so we pass bypassDepartmentRls: true ONLY after verifying canAccessCrm(user) above.
  const kickoffItem = await createDepartmentItem(
    user,
    {
      department: "ae",
      module: "ae_kickoffs",
      projectTitle: existing.dealTitle,
      title: `[CRM Won] เปิดโปรเจกต์ ${existing.dealTitle}`,
      status: "in_progress",
      dueDate: today,
      payload: {
        clientName: existing.clientName,
        checklist: {
          quotationApproved: true,
          depositReceived: false,
          lineGroupCreated: false,
          notionBoardReady: false,
          teamBriefed: false,
        },
        note: `ปิดดีลจาก Sales Pipeline โดย ${user.fullName} · มูลค่า ฿${existing.estimatedValue.toLocaleString("th-TH")}${existing.serviceScope ? ` · ขอบเขต: ${existing.serviceScope}` : ""}`,
      },
    },
    { bypassDepartmentRls: true }
  );

  const accountingItem = await createDepartmentItem(
    user,
    {
      department: "accounting",
      module: "accounting_docs",
      projectTitle: existing.dealTitle,
      title: `[ปิดดีลใหม่] ใบวางบิลมัดจำ 50% — ${existing.dealTitle}`,
      status: "pending",
      dueDate: today,
      payload: {
        docType: "ใบวางบิล",
        counterparty: existing.clientName,
        amount: String(depositAmount),
        referenceNo: "",
        docUrl: "",
        checklist: {
          receipt: false,
          taxInvoice: false,
          wht: false,
          paid: false,
          flowAccount: false,
        },
        note: `ส่งต่ออัตโนมัติจาก CRM (มูลค่ารวม ฿${existing.estimatedValue.toLocaleString("th-TH")}) โดย ${user.fullName}`,
      },
    },
    { bypassDepartmentRls: true }
  );

  const marginRecord = await createProjectMargin(user, {
    projectTitle: existing.dealTitle,
    clientName: existing.clientName,
    sellingPrice: existing.estimatedValue,
    estimatedCost,
    actualCost: 0,
    revisionQuota: 2,
    revisionsUsed: 0,
    status: "on_track",
    notes: existing.serviceScope
      ? `Scope จาก CRM: ${existing.serviceScope}`
      : "สร้างอัตโนมัติจากการปิดดีล CRM",
  });

  const convertedIds: SalesDealConvertedIds = {
    kickoffItemId: kickoffItem.id,
    accountingItemId: accountingItem.id,
    marginId: marginRecord.id,
  };

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("sales_deals")
      .update({
        stage: "won",
        probability: 100,
        converted_at: nowIso,
        converted_ids: convertedIds,
        updated_at: nowIso,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return {
      deal: mapSupabaseDeal(data as Record<string, unknown>),
      kickoffItemId: kickoffItem.id,
      accountingItemId: accountingItem.id,
      marginRecord,
    };
  }

  const store = await readLocalStore();
  const idx = store.salesDeals.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  store.salesDeals[idx] = {
    ...store.salesDeals[idx],
    stage: "won",
    probability: 100,
    convertedAt: nowIso,
    convertedIds,
    updatedAt: nowIso,
  };
  await writeLocalStore(store);

  return {
    deal: store.salesDeals[idx],
    kickoffItemId: kickoffItem.id,
    accountingItemId: accountingItem.id,
    marginRecord,
  };
}

// ============================================================================
// 2. PROJECT MARGINS & SCOPE GUARD
// ============================================================================

function computeDerivedMarginStatus(
  sellingPrice: number,
  estimatedCost: number,
  actualCost: number,
  revisionQuota: number,
  revisionsUsed: number,
  explicitStatus?: MarginStatus
): MarginStatus {
  if (explicitStatus === "completed") return "completed";
  if (
    actualCost > estimatedCost ||
    actualCost > sellingPrice ||
    revisionsUsed > revisionQuota
  ) {
    return "over_scope";
  }
  if (
    revisionsUsed >= revisionQuota ||
    (estimatedCost > 0 && actualCost >= estimatedCost * 0.85)
  ) {
    return explicitStatus === "at_risk" ? "at_risk" : "at_risk";
  }
  return explicitStatus ?? "on_track";
}

function mapSupabaseMargin(row: Record<string, unknown>): ProjectMarginRecord {
  return {
    id: String(row.id),
    projectTitle: String(row.project_title ?? ""),
    clientName: String(row.client_name ?? ""),
    sellingPrice: Number(row.selling_price ?? 0) || 0,
    estimatedCost: Number(row.estimated_cost ?? 0) || 0,
    actualCost: Number(row.actual_cost ?? 0) || 0,
    revisionQuota: Number(row.revision_quota ?? 2) || 0,
    revisionsUsed: Number(row.revisions_used ?? 0) || 0,
    status: (row.status as MarginStatus) || "on_track",
    notes: String(row.notes ?? ""),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function listProjectMargins(
  user: AppUser
): Promise<ProjectMarginRecord[]> {
  if (!canAccessMargins(user)) {
    throw new Error("FORBIDDEN_MARGINS");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("project_margins")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) =>
      mapSupabaseMargin(r as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  return [...store.projectMargins].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function createProjectMargin(
  user: AppUser,
  input: CreateProjectMarginInput
): Promise<ProjectMarginRecord> {
  if (!canAccessMargins(user)) {
    throw new Error("FORBIDDEN_MARGINS");
  }

  const nowIso = new Date().toISOString();
  const sellingPrice = Math.max(0, Number(input.sellingPrice) || 0);
  const estimatedCost = Math.max(0, Number(input.estimatedCost) || 0);
  const actualCost = Math.max(0, Number(input.actualCost) || 0);
  const revisionQuota = Math.max(0, Math.round(Number(input.revisionQuota ?? 2) || 0));
  const revisionsUsed = Math.max(0, Math.round(Number(input.revisionsUsed ?? 0) || 0));
  const status = computeDerivedMarginStatus(
    sellingPrice,
    estimatedCost,
    actualCost,
    revisionQuota,
    revisionsUsed,
    input.status
  );

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("project_margins")
      .insert({
        project_title: input.projectTitle.trim(),
        client_name: input.clientName?.trim() || "",
        selling_price: sellingPrice,
        estimated_cost: estimatedCost,
        actual_cost: actualCost,
        revision_quota: revisionQuota,
        revisions_used: revisionsUsed,
        status,
        notes: input.notes?.trim() || "",
        created_by: user.id,
        created_by_name: user.fullName || user.email,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseMargin(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: ProjectMarginRecord = {
    id: crypto.randomUUID(),
    projectTitle: input.projectTitle.trim(),
    clientName: input.clientName?.trim() || "",
    sellingPrice,
    estimatedCost,
    actualCost,
    revisionQuota,
    revisionsUsed,
    status,
    notes: input.notes?.trim() || "",
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.projectMargins = [created, ...store.projectMargins];
  await writeLocalStore(store);
  return created;
}

export async function updateProjectMargin(
  user: AppUser,
  id: string,
  input: UpdateProjectMarginInput
): Promise<ProjectMarginRecord | null> {
  if (!canAccessMargins(user)) {
    throw new Error("FORBIDDEN_MARGINS");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data: existingRow, error: fetchErr } = await supabase
      .from("project_margins")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!existingRow) return null;

    const prev = mapSupabaseMargin(existingRow as Record<string, unknown>);
    const sellingPrice =
      input.sellingPrice !== undefined
        ? Math.max(0, Number(input.sellingPrice) || 0)
        : prev.sellingPrice;
    const estimatedCost =
      input.estimatedCost !== undefined
        ? Math.max(0, Number(input.estimatedCost) || 0)
        : prev.estimatedCost;
    const actualCost =
      input.actualCost !== undefined
        ? Math.max(0, Number(input.actualCost) || 0)
        : prev.actualCost;
    const revisionQuota =
      input.revisionQuota !== undefined
        ? Math.max(0, Math.round(Number(input.revisionQuota) || 0))
        : prev.revisionQuota;
    const revisionsUsed =
      input.revisionsUsed !== undefined
        ? Math.max(0, Math.round(Number(input.revisionsUsed) || 0))
        : prev.revisionsUsed;

    const status = computeDerivedMarginStatus(
      sellingPrice,
      estimatedCost,
      actualCost,
      revisionQuota,
      revisionsUsed,
      input.status ?? (prev.status === "completed" ? "completed" : undefined)
    );

    const { data, error } = await supabase
      .from("project_margins")
      .update({
        project_title:
          input.projectTitle !== undefined
            ? input.projectTitle.trim()
            : prev.projectTitle,
        client_name:
          input.clientName !== undefined
            ? input.clientName.trim()
            : prev.clientName,
        selling_price: sellingPrice,
        estimated_cost: estimatedCost,
        actual_cost: actualCost,
        revision_quota: revisionQuota,
        revisions_used: revisionsUsed,
        status,
        notes: input.notes !== undefined ? input.notes.trim() : prev.notes,
        updated_at: nowIso,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseMargin(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const idx = store.projectMargins.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  const prev = store.projectMargins[idx];

  const sellingPrice =
    input.sellingPrice !== undefined
      ? Math.max(0, Number(input.sellingPrice) || 0)
      : prev.sellingPrice;
  const estimatedCost =
    input.estimatedCost !== undefined
      ? Math.max(0, Number(input.estimatedCost) || 0)
      : prev.estimatedCost;
  const actualCost =
    input.actualCost !== undefined
      ? Math.max(0, Number(input.actualCost) || 0)
      : prev.actualCost;
  const revisionQuota =
    input.revisionQuota !== undefined
      ? Math.max(0, Math.round(Number(input.revisionQuota) || 0))
      : prev.revisionQuota;
  const revisionsUsed =
    input.revisionsUsed !== undefined
      ? Math.max(0, Math.round(Number(input.revisionsUsed) || 0))
      : prev.revisionsUsed;

  const status = computeDerivedMarginStatus(
    sellingPrice,
    estimatedCost,
    actualCost,
    revisionQuota,
    revisionsUsed,
    input.status ?? (prev.status === "completed" ? "completed" : undefined)
  );

  const updated: ProjectMarginRecord = {
    ...prev,
    projectTitle:
      input.projectTitle !== undefined
        ? input.projectTitle.trim()
        : prev.projectTitle,
    clientName:
      input.clientName !== undefined ? input.clientName.trim() : prev.clientName,
    sellingPrice,
    estimatedCost,
    actualCost,
    revisionQuota,
    revisionsUsed,
    status,
    notes: input.notes !== undefined ? input.notes.trim() : prev.notes,
    updatedAt: nowIso,
  };
  store.projectMargins[idx] = updated;
  await writeLocalStore(store);
  return updated;
}

export async function deleteProjectMargin(
  user: AppUser,
  id: string
): Promise<boolean> {
  if (!canAccessMargins(user)) {
    throw new Error("FORBIDDEN_MARGINS");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("project_margins")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  }

  const store = await readLocalStore();
  const before = store.projectMargins.length;
  store.projectMargins = store.projectMargins.filter((m) => m.id !== id);
  if (store.projectMargins.length === before) return false;
  await writeLocalStore(store);
  return true;
}

// ============================================================================
// 3. CLIENT APPROVAL LINKS (AE/EXEC MANAGEMENT + PUBLIC TOKEN PORTAL)
// ============================================================================

function mapSupabaseApproval(row: Record<string, unknown>): ClientApprovalRecord {
  return {
    id: String(row.id),
    token: String(row.token),
    projectTitle: String(row.project_title ?? ""),
    clientName: String(row.client_name ?? ""),
    title: String(row.title ?? ""),
    roundNumber: Number(row.round_number ?? 1) || 1,
    deliverableUrl: String(row.deliverable_url ?? ""),
    previewNote: String(row.preview_note ?? ""),
    status: (row.status as ClientApprovalStatus) || "pending",
    clientComment: String(row.client_comment ?? ""),
    clientReviewerName: String(row.client_reviewer_name ?? ""),
    linkedDepartmentItemId: row.linked_department_item_id
      ? String(row.linked_department_item_id)
      : null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    respondedAt: row.responded_at ? String(row.responded_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function toPublicApprovalView(
  rec: ClientApprovalRecord
): PublicClientApprovalView {
  return {
    token: rec.token,
    projectTitle: rec.projectTitle,
    clientName: rec.clientName,
    title: rec.title,
    roundNumber: rec.roundNumber,
    deliverableUrl: rec.deliverableUrl,
    previewNote: rec.previewNote,
    status: rec.status,
    clientComment: rec.clientComment,
    clientReviewerName: rec.clientReviewerName,
    createdByName: rec.createdByName,
    respondedAt: rec.respondedAt,
    createdAt: rec.createdAt,
  };
}

export async function listClientApprovals(
  user: AppUser
): Promise<ClientApprovalRecord[]> {
  if (!canAccessApprovals(user)) {
    throw new Error("FORBIDDEN_APPROVALS");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("client_approvals")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) =>
      mapSupabaseApproval(r as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  return [...store.clientApprovals].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function createClientApproval(
  user: AppUser,
  input: CreateClientApprovalInput
): Promise<ClientApprovalRecord> {
  if (!canAccessApprovals(user)) {
    throw new Error("FORBIDDEN_APPROVALS");
  }

  const nowIso = new Date().toISOString();
  const token = crypto.randomBytes(12).toString("hex");
  const safeUrl = sanitizeHttpUrl(input.deliverableUrl);
  if (!safeUrl) {
    throw new Error("INVALID_URL");
  }
  const roundNumber = Math.max(1, Math.round(Number(input.roundNumber ?? 1) || 1));

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("client_approvals")
      .insert({
        token,
        project_title: input.projectTitle.trim(),
        client_name: input.clientName.trim(),
        title: input.title.trim(),
        round_number: roundNumber,
        deliverable_url: safeUrl,
        preview_note: input.previewNote?.trim() || "",
        status: "pending",
        linked_department_item_id: input.linkedDepartmentItemId || null,
        created_by: user.id,
        created_by_name: user.fullName || user.email,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseApproval(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: ClientApprovalRecord = {
    id: crypto.randomUUID(),
    token,
    projectTitle: input.projectTitle.trim(),
    clientName: input.clientName.trim(),
    title: input.title.trim(),
    roundNumber,
    deliverableUrl: safeUrl,
    previewNote: input.previewNote?.trim() || "",
    status: "pending",
    clientComment: "",
    clientReviewerName: "",
    linkedDepartmentItemId: input.linkedDepartmentItemId || null,
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    respondedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.clientApprovals = [created, ...store.clientApprovals];
  await writeLocalStore(store);
  return created;
}

export async function deleteClientApproval(
  user: AppUser,
  id: string
): Promise<boolean> {
  if (!canAccessApprovals(user)) {
    throw new Error("FORBIDDEN_APPROVALS");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("client_approvals")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  }

  const store = await readLocalStore();
  const before = store.clientApprovals.length;
  store.clientApprovals = store.clientApprovals.filter((a) => a.id !== id);
  if (store.clientApprovals.length === before) return false;
  await writeLocalStore(store);
  return true;
}

export async function resetClientApprovalToPending(
  user: AppUser,
  id: string,
  nextRound?: number,
  updates?: { deliverableUrl?: string; previewNote?: string }
): Promise<ClientApprovalRecord | null> {
  if (!canAccessApprovals(user)) {
    throw new Error("FORBIDDEN_APPROVALS");
  }

  const nowIso = new Date().toISOString();
  const nextUrl =
    updates?.deliverableUrl !== undefined
      ? sanitizeHttpUrl(updates.deliverableUrl)
      : undefined;
  const nextNote =
    updates?.previewNote !== undefined
      ? updates.previewNote.trim()
      : undefined;

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = {
      status: "pending",
      responded_at: null,
      updated_at: nowIso,
    };
    if (typeof nextRound === "number" && nextRound >= 1) {
      patch.round_number = Math.round(nextRound);
    }
    if (nextUrl !== undefined) {
      patch.deliverable_url = nextUrl;
    }
    if (nextNote !== undefined) {
      patch.preview_note = nextNote;
    }
    const { data, error } = await supabase
      .from("client_approvals")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSupabaseApproval(data as Record<string, unknown>) : null;
  }

  const store = await readLocalStore();
  const idx = store.clientApprovals.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  store.clientApprovals[idx] = {
    ...store.clientApprovals[idx],
    status: "pending",
    respondedAt: null,
    roundNumber:
      typeof nextRound === "number" && nextRound >= 1
        ? Math.round(nextRound)
        : store.clientApprovals[idx].roundNumber,
    deliverableUrl:
      nextUrl !== undefined ? nextUrl : store.clientApprovals[idx].deliverableUrl,
    previewNote:
      nextNote !== undefined ? nextNote : store.clientApprovals[idx].previewNote,
    updatedAt: nowIso,
  };
  await writeLocalStore(store);
  return store.clientApprovals[idx];
}

export async function getPublicClientApproval(
  token: string
): Promise<PublicClientApprovalView | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_client_approval", {
      p_token: cleanToken,
    });
    if (error || !data) return null;
    return data as PublicClientApprovalView;
  }

  const store = await readLocalStore();
  const found = store.clientApprovals.find((a) => a.token === cleanToken);
  return found ? toPublicApprovalView(found) : null;
}

export async function submitPublicClientApproval(
  token: string,
  input: {
    decision: "approved" | "changes_requested";
    comment?: string;
    reviewerName?: string;
  }
): Promise<PublicClientApprovalView | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("submit_public_client_approval", {
      p_token: cleanToken,
      p_decision: input.decision,
      p_comment: (input.comment ?? "").trim(),
      p_reviewer_name: (input.reviewerName ?? "").trim(),
    });
    if (error) throw new Error(error.message);
    if (!data) return null;
    return data as PublicClientApprovalView;
  }

  const store = await readLocalStore();
  const idx = store.clientApprovals.findIndex((a) => a.token === cleanToken);
  if (idx === -1) return null;

  const nowIso = new Date().toISOString();
  const prev = store.clientApprovals[idx];
  if (prev.status !== "pending") {
    throw new Error("ALREADY_RESPONDED");
  }
  const comment = (input.comment ?? "").trim();
  const reviewerName = (input.reviewerName ?? "").trim();

  const updated: ClientApprovalRecord = {
    ...prev,
    status: input.decision,
    clientComment: comment || prev.clientComment,
    clientReviewerName: reviewerName || prev.clientReviewerName,
    respondedAt: nowIso,
    updatedAt: nowIso,
  };
  store.clientApprovals[idx] = updated;

  // Auto-update matching ProjectMargin revisionsUsed if client requests changes
  if (
    input.decision === "changes_requested" &&
    prev.projectTitle.trim()
  ) {
    const mIdx = store.projectMargins.findIndex(
      (m) =>
        m.projectTitle.trim().toLowerCase() ===
        prev.projectTitle.trim().toLowerCase()
    );
    if (mIdx !== -1) {
      const m = store.projectMargins[mIdx];
      const nextUsed = m.revisionsUsed + 1;
      store.projectMargins[mIdx] = {
        ...m,
        revisionsUsed: nextUsed,
        status: computeDerivedMarginStatus(
          m.sellingPrice,
          m.estimatedCost,
          m.actualCost,
          m.revisionQuota,
          nextUsed,
          m.status === "completed" ? "completed" : undefined
        ),
        updatedAt: nowIso,
      };
    }
  }

  await writeLocalStore(store);

  // Auto-update linked department_items (ae_revisions) in Phase 2 local store
  if (prev.linkedDepartmentItemId) {
    try {
      const localSystemUser: AppUser = {
        id: "system-client-approval",
        email: "client-portal@bunjongkid.com",
        fullName: reviewerName || prev.clientName || "Client",
        notionName: null,
        role: "executive",
        department: "executive",
        isDemo: true,
      };
      await updateDepartmentItem(localSystemUser, prev.linkedDepartmentItemId, {
        status: input.decision === "approved" ? "approved" : "revising",
        payload: {
          clientFeedback: comment || undefined,
          approvalStatus: input.decision,
          approvalToken: prev.token,
        },
      });
    } catch {
      // Do not fail public approval if linked item was deleted
    }
  }

  return toPublicApprovalView(updated);
}

// ============================================================================
// 4. SLIDE STUDIO (PRESENTATION DECKS)
// ============================================================================

function normalizeSlideElements(raw: unknown): SlideElement[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const e = item as Record<string, unknown>;
      const type =
        e.type === "text" || e.type === "image" || e.type === "shape"
          ? e.type
          : "text";
      const out: SlideElement = {
        id: typeof e.id === "string" && e.id ? e.id : `el-${idx + 1}`,
        type,
        x: Number.isFinite(Number(e.x)) ? Number(e.x) : 0,
        y: Number.isFinite(Number(e.y)) ? Number(e.y) : 0,
        w: Number.isFinite(Number(e.w)) ? Number(e.w) : 20,
        h: Number.isFinite(Number(e.h)) ? Number(e.h) : 20,
      };
      if (e.zIndex !== undefined && Number.isFinite(Number(e.zIndex))) {
        out.zIndex = Number(e.zIndex);
      }
      if (e.opacity !== undefined && Number.isFinite(Number(e.opacity))) {
        out.opacity = Number(e.opacity);
      }
      if (typeof e.text === "string") out.text = e.text;
      if (typeof e.fontFamily === "string") out.fontFamily = e.fontFamily;
      if (e.fontSize !== undefined && Number.isFinite(Number(e.fontSize))) {
        out.fontSize = Number(e.fontSize);
      }
      if (e.fontWeight !== undefined && Number.isFinite(Number(e.fontWeight))) {
        out.fontWeight = Number(e.fontWeight);
      }
      if (
        e.textAlign === "left" ||
        e.textAlign === "center" ||
        e.textAlign === "right"
      ) {
        out.textAlign = e.textAlign;
      }
      if (e.lineHeight !== undefined && Number.isFinite(Number(e.lineHeight))) {
        out.lineHeight = Number(e.lineHeight);
      }
      if (
        e.letterSpacing !== undefined &&
        Number.isFinite(Number(e.letterSpacing))
      ) {
        out.letterSpacing = Number(e.letterSpacing);
      }
      if (typeof e.color === "string") out.color = e.color;
      if (typeof e.imageUrl === "string") out.imageUrl = e.imageUrl;
      if (e.objectFit === "cover" || e.objectFit === "contain") {
        out.objectFit = e.objectFit;
      }
      if (typeof e.bgColor === "string") out.bgColor = e.bgColor;
      if (typeof e.borderColor === "string") out.borderColor = e.borderColor;
      if (
        e.borderWidth !== undefined &&
        Number.isFinite(Number(e.borderWidth))
      ) {
        out.borderWidth = Number(e.borderWidth);
      }
      if (
        e.borderRadius !== undefined &&
        Number.isFinite(Number(e.borderRadius))
      ) {
        out.borderRadius = Number(e.borderRadius);
      }
      if (e.padding !== undefined && Number.isFinite(Number(e.padding))) {
        out.padding = Number(e.padding);
      }
      if (typeof e.shadow === "boolean") out.shadow = e.shadow;
      return out;
    });
}

function normalizeSlides(raw: unknown): SlideItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const s = (item && typeof item === "object" ? item : {}) as Record<
      string,
      unknown
    >;
    const elements = normalizeSlideElements(s.elements);
    return {
      id: typeof s.id === "string" && s.id ? s.id : `slide-${idx + 1}`,
      layout: (typeof s.layout === "string"
        ? s.layout
        : "big_idea") as SlideItem["layout"],
      eyebrow: String(s.eyebrow ?? ""),
      title: String(s.title ?? ""),
      subtitle: String(s.subtitle ?? ""),
      body: String(s.body ?? ""),
      bullets: Array.isArray(s.bullets)
        ? s.bullets.map((b) => String(b))
        : [],
      secondaryTitle: String(s.secondaryTitle ?? ""),
      secondaryBullets: Array.isArray(s.secondaryBullets)
        ? s.secondaryBullets.map((b) => String(b))
        : [],
      imageUrls: Array.isArray(s.imageUrls)
        ? s.imageUrls.map((u) => String(u)).filter(Boolean)
        : [],
      highlightStat: String(s.highlightStat ?? ""),
      speakerNotes: String(s.speakerNotes ?? ""),
      ...(typeof s.bgColor === "string" && s.bgColor
        ? { bgColor: s.bgColor }
        : {}),
      ...(elements ? { elements } : {}),
    };
  });
}

function mapSupabaseDeck(row: Record<string, unknown>): PresentationDeckRecord {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    clientName: String(row.client_name ?? ""),
    projectTitle: String(row.project_title ?? ""),
    themeId: (row.theme_id as SlideThemeId) || "midnight_cobalt",
    accentColor: String(row.accent_color ?? "#4B8BF5"),
    slides: normalizeSlides(row.slides),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdByName: String(row.created_by_name ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function listPresentationDecks(
  user: AppUser
): Promise<PresentationDeckRecord[]> {
  if (!canAccessSlideStudio(user)) {
    throw new Error("FORBIDDEN_SLIDES");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("presentation_decks")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) =>
      mapSupabaseDeck(r as Record<string, unknown>)
    );
  }

  const store = await readLocalStore();
  return [...store.presentationDecks].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function createPresentationDeck(
  user: AppUser,
  input: CreatePresentationDeckInput
): Promise<PresentationDeckRecord> {
  if (!canAccessSlideStudio(user)) {
    throw new Error("FORBIDDEN_SLIDES");
  }

  const nowIso = new Date().toISOString();
  const slides = normalizeSlides(input.slides);

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("presentation_decks")
      .insert({
        title: input.title.trim(),
        client_name: input.clientName?.trim() || "",
        project_title: input.projectTitle?.trim() || "",
        theme_id: input.themeId ?? "midnight_cobalt",
        accent_color: input.accentColor?.trim() || "#4B8BF5",
        slides,
        created_by: user.id,
        created_by_name: user.fullName || user.email,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseDeck(data as Record<string, unknown>);
  }

  const store = await readLocalStore();
  const created: PresentationDeckRecord = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    clientName: input.clientName?.trim() || "",
    projectTitle: input.projectTitle?.trim() || "",
    themeId: input.themeId ?? "midnight_cobalt",
    accentColor: input.accentColor?.trim() || "#4B8BF5",
    slides,
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.presentationDecks = [created, ...store.presentationDecks];
  await writeLocalStore(store);
  return created;
}

export async function updatePresentationDeck(
  user: AppUser,
  id: string,
  input: UpdatePresentationDeckInput
): Promise<PresentationDeckRecord | null> {
  if (!canAccessSlideStudio(user)) {
    throw new Error("FORBIDDEN_SLIDES");
  }

  const nowIso = new Date().toISOString();

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = { updated_at: nowIso };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.clientName !== undefined) patch.client_name = input.clientName.trim();
    if (input.projectTitle !== undefined) patch.project_title = input.projectTitle.trim();
    if (input.themeId !== undefined) patch.theme_id = input.themeId;
    if (input.accentColor !== undefined) patch.accent_color = input.accentColor.trim();
    if (input.slides !== undefined) patch.slides = normalizeSlides(input.slides);

    const { data, error } = await supabase
      .from("presentation_decks")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSupabaseDeck(data as Record<string, unknown>) : null;
  }

  const store = await readLocalStore();
  const idx = store.presentationDecks.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  const prev = store.presentationDecks[idx];

  const updated: PresentationDeckRecord = {
    ...prev,
    title: input.title !== undefined ? input.title.trim() : prev.title,
    clientName:
      input.clientName !== undefined ? input.clientName.trim() : prev.clientName,
    projectTitle:
      input.projectTitle !== undefined
        ? input.projectTitle.trim()
        : prev.projectTitle,
    themeId: input.themeId ?? prev.themeId,
    accentColor:
      input.accentColor !== undefined
        ? input.accentColor.trim()
        : prev.accentColor,
    slides: input.slides !== undefined ? normalizeSlides(input.slides) : prev.slides,
    updatedAt: nowIso,
  };
  store.presentationDecks[idx] = updated;
  await writeLocalStore(store);
  return updated;
}

export async function deletePresentationDeck(
  user: AppUser,
  id: string
): Promise<boolean> {
  if (!canAccessSlideStudio(user)) {
    throw new Error("FORBIDDEN_SLIDES");
  }

  if (useLiveSupabase(user)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("presentation_decks")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  }

  const store = await readLocalStore();
  const before = store.presentationDecks.length;
  store.presentationDecks = store.presentationDecks.filter((d) => d.id !== id);
  if (store.presentationDecks.length === before) return false;
  await writeLocalStore(store);
  return true;
}
