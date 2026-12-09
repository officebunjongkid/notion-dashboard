import { processUploadedLogo } from "./logo-processor";
import type { BrandColor, BrandProject, LogoAsset } from "./types";

export const HAKSA_DRIVE_FOLDER_URL =
  "https://drive.google.com/drive/folders/1AdhEMSLWTYAVUhzIhGgEH0KXVmgbWm2J";

export const HAKSA_PALETTE: BrandColor[] = [
  {
    id: "haksa-primary",
    role: "primary",
    name: "Dark Roast",
    hex: "#3C1B13",
    rgb: [60, 27, 19],
    cmyk: [48, 77, 77, 72],
  },
  {
    id: "haksa-accent",
    role: "accent",
    name: "Salamander Orange",
    hex: "#F97126",
    rgb: [249, 113, 38],
    cmyk: [0, 69, 94, 0],
  },
  {
    id: "haksa-light",
    role: "light",
    name: "Milk Foam",
    hex: "#D3CBBE",
    rgb: [211, 203, 190],
    cmyk: [17, 16, 23, 0],
  },
  {
    id: "haksa-dark",
    role: "dark",
    name: "River Stone",
    hex: "#2D2A2A",
    rgb: [45, 42, 42],
    cmyk: [69, 65, 64, 66],
  },
  {
    id: "haksa-secondary",
    role: "secondary",
    name: "Leaf Green",
    hex: "#364936",
    rgb: [54, 73, 54],
    cmyk: [73, 49, 76, 47],
  },
];

export const HAKSA_MOTION_PRESET = {
  values: ["Craft", "Mountain", "Wild", "Roast", "Warmth"],
  headline: "Crafted Wild, Roasted Warm, Mountain Soul.",
  statementLines: [
    "This is HAKSA",
    "Mountain Roastery",
    "Crafted by Nature.",
  ] as [string, string, string],
  cards: [
    { title: "House Blend", subtitle: "Dark Roast · Chiang Mai", badge: "35%" },
    { title: "Salamander Lot", subtitle: "Washed Process · 1,450m", badge: "NEW" },
    { title: "Milk Foam Latte", subtitle: "Signature Craft Cup", badge: "฿120" },
  ],
  mockupUrls: [
    "/samples/haksa/cover-bar.jpg",
    "/samples/haksa/logo-grid.jpg",
  ],
};

async function fetchPublicAssetAsLogo(
  url: string,
  filename: string
): Promise<LogoAsset> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load sample logo: ${url}`);
  }
  const blob = await res.blob();
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  return processUploadedLogo(file);
}

export async function createHaksaRoasteryProject(): Promise<BrandProject> {
  const [primaryLogo, stickerLogo] = await Promise.all([
    fetchPublicAssetAsLogo(
      "/samples/haksa/logo-primary.png",
      "haksa-roastery-primary.png"
    ),
    fetchPublicAssetAsLogo(
      "/samples/haksa/logo-sticker.png",
      "haksa-roastery-sticker.png"
    ),
  ]);

  return {
    brandName: "HAKSA ROASTERY",
    tagline: "Mountain Craft Coffee & Sanctuary",
    description:
      "Mountain coffee roastery inspired by handcrafted typography, mountain camp tents, and the Tylototriton verrucosus salamander.",
    studioName: "Bunjongkid",
    palette: HAKSA_PALETTE,
    fontPairingId: "editorial-serif",
    logo: primaryLogo,
    secondaryLogo: stickerLogo,
    createdDate: "2026-12-07",
    industryPreset: "fnb",
    templateStyle: "heritage-craft",
    colorRatios: [35, 10, 30, 20, 5],
    clearSpaceUnit: "1X",
    customMockupPhotos: {
      "storefront-bar": "/samples/haksa/cover-bar.jpg",
      "logo-system": "/samples/haksa/logo-grid.jpg",
    },
    analysis: {
      overallScore: 94,
      engine: "client-canvas",
      recommendedFontId: "editorial-serif",
      summaryTh:
        "อัตลักษณ์ HAKSA ROASTERY โดดเด่นด้วยโทน Dark Roast และ Salamander Orange ที่ตัดกับ Milk Foam อย่างลงตัว พร้อมระบบโลโก้ 5 รูปแบบที่ใช้งานได้ครบทุกสื่อ",
      summaryEn:
        "HAKSA ROASTERY balances deep Dark Roast & Salamander Orange with warm Milk Foam, backed by a versatile 5-lockup craft identity system.",
      suggestedTaglineTh: "กาแฟคราฟต์แห่งขุนเขา รสชาติที่อบอุ่นและเป็นธรรมชาติ",
      suggestedTaglineEn: "Mountain Craft Coffee & Sanctuary",
      styleTags: ["Craft", "Mountain", "Roastery", "Editorial"],
      metrics: [
        {
          key: "scalability",
          labelTh: "ความคมชัดเมื่อย่อขยาย",
          labelEn: "Scalability",
          score: 93,
          noteTh: "มีทั้ง Primary, Secondary และ Icon Logo สำหรับพื้นที่เล็ก",
          noteEn: "Dedicated primary, secondary, and icon lockups scale cleanly.",
        },
        {
          key: "contrast",
          labelTh: "ความต่างสีและอ่านง่าย",
          labelEn: "Contrast",
          score: 96,
          noteTh: "คู่สี Dark Roast + Salamander Orange และ Milk Foam อ่านชัดเจน",
          noteEn: "High legibility across dark roast and milk foam surfaces.",
        },
        {
          key: "harmony",
          labelTh: "ความกลมกลืนของสี",
          labelEn: "Color Harmony",
          score: 95,
          noteTh: "สัดส่วนสี 35/30/20/10/5 สมดุลแบบธรรมชาติ",
          noteEn: "Well-proportioned earthy 35/30/20/10/5 color distribution.",
        },
        {
          key: "balance",
          labelTh: "สมดุลองค์ประกอบ",
          labelEn: "Visual Balance",
          score: 92,
          noteTh: "สัญลักษณ์ซาลาแมนเดอร์และตัวอักษร A ทรงกระโจมมีเอกลักษณ์สูง",
          noteEn: "Distinctive salamander mark and camp-tent letterform balance.",
        },
      ],
    },
  };
}
