export type CuratedAssetCategory =
  | "logo"
  | "secondary-logo"
  | "graphic-element"
  | "brand-comm"
  | "mockup";

export interface CuratedBrandAsset {
  id: string;
  name: string;
  dataUrl: string;
  category: CuratedAssetCategory;
  keep: boolean;
  source?: string;
}

export interface StagedCiAsset {
  name: string;
  relPath: string;
  category: CuratedAssetCategory;
}

export type LogoAnimStyle = "mask-fill" | "slit-scan" | "chrome";

// ============================================================================
// ADVANCED AFTER-EFFECTS-GRADE MODULAR MOTION FX OPTIONS
// ============================================================================

export type AdvancedLogoFx =
  | "auto"
  | "masked-sheen"
  | "slit-scan"
  | "chrome-3d"
  | "center-strobe"
  | "blueprint-trace"
  | "kinetic-emblem";

export type AdvancedTypoFx =
  | "auto"
  | "masked-rise"
  | "cascade-echo"
  | "bracket-morph"
  | "axis-slider"
  | "typewriter-macro";

export type AdvancedPaletteFx =
  | "auto"
  | "glass-swatch-card"
  | "stagger-bars"
  | "color-block-flash"
  | "swatch-fan";

export type AdvancedMockupFx =
  | "auto"
  | "bento-float"
  | "match-cut-strobe"
  | "editorial-drift"
  | "cursor-stamp"
  | "3d-carousel";

export type AdvancedTransitionFx =
  | "auto"
  | "whip-pan"
  | "iris-mask"
  | "shutter-slice"
  | "flash-cut"
  | "liquid-wipe";

export type AdvancedPacingMode = "auto" | "cinematic" | "snappy" | "hyper";

export interface AdvancedOverlayFlags {
  filmGrain: boolean;
  vignette: boolean;
  scanlines: boolean;
  edgeTickers: boolean;
  hudGuides: boolean;
  chromaticPop: boolean;
  ambientAurora: boolean;
}

export interface AdvancedMotionFx {
  logoFx: AdvancedLogoFx;
  typoFx: AdvancedTypoFx;
  paletteFx: AdvancedPaletteFx;
  mockupFx: AdvancedMockupFx;
  transitionFx: AdvancedTransitionFx;
  pacing: AdvancedPacingMode;
  overlays: AdvancedOverlayFlags;
}

export const DEFAULT_ADVANCED_FX: AdvancedMotionFx = {
  logoFx: "auto",
  typoFx: "auto",
  paletteFx: "auto",
  mockupFx: "auto",
  transitionFx: "auto",
  pacing: "auto",
  overlays: {
    filmGrain: true,
    vignette: false,
    scanlines: false,
    edgeTickers: false,
    hudGuides: false,
    chromaticPop: false,
    ambientAurora: false,
  },
};

export interface FxOptionMeta<T extends string> {
  id: T;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
  badge?: string;
}

export const LOGO_FX_OPTIONS: FxOptionMeta<AdvancedLogoFx>[] = [
  { id: "auto", labelTh: "ตาม Preset", labelEn: "Preset Default", descTh: "ใช้ค่าเริ่มต้นของสไตล์ที่เลือก", descEn: "Use preset default" },
  { id: "center-strobe", labelTh: "Center Match-Cut Strobe", labelEn: "Center Match-Cut Strobe", descTh: "โลโก้ล็อกกลางจอ สลับฉาก 4 โลก + เส้น Grid + ไอคอนแก้ว", descEn: "Center-locked logo cycling 4 worlds + alignment grid + glass app icon", badge: "NEW" },
  { id: "kinetic-emblem", labelTh: "Kinetic Emblem Stack", labelEn: "Kinetic Emblem Stack", descTh: "ตราหมุนเรขาคณิตซ้อน 3 ชั้น + แถบ Micro Metadata", descEn: "Spinning geometric emblem + 3-row kinetic lockup stack", badge: "NEW" },
  { id: "blueprint-trace", labelTh: "Vector Anchor Blueprint", labelEn: "Vector Anchor Blueprint", descTh: "เส้นเวกเตอร์ Bezier + จุด Anchor + ลำแสงสแกน", descEn: "Oversized vector wireframe + Bezier anchor nodes + scan", badge: "NEW" },
  { id: "chrome-3d", labelTh: "3D Iridescent Chrome", labelEn: "3D Iridescent Chrome", descTh: "โลโก้โครเมียม 3 มิติสะท้อนแสงรุ้ง", descEn: "Prismatic 3D extruded chrome silhouette" },
  { id: "slit-scan", labelTh: "Slit-Scan 6 แถบ", labelEn: "6-Strip Slit-Scan", descTh: "แถบภาพ 6 ชั้นวิ่งประกบรวมเป็นโลโก้คมกริบ", descEn: "6 horizontal strips snapping into crisp mark" },
  { id: "masked-sheen", labelTh: "Liquid Mask + Sheen", labelEn: "Liquid Mask + Sheen", descTh: "น้ำสีไหลเติมในรูปทรงโลโก้ + แสงเงาพาดผ่าน", descEn: "Alpha-masked liquid fill + metallic light sheen" },
];

export const TYPO_FX_OPTIONS: FxOptionMeta<AdvancedTypoFx>[] = [
  { id: "auto", labelTh: "ตาม Preset", labelEn: "Preset Default", descTh: "ใช้ค่าเริ่มต้นของสไตล์ที่เลือก", descEn: "Use preset default" },
  { id: "cascade-echo", labelTh: "Cascade Echo + Agenda", labelEn: "Cascade Echo + Agenda", descTh: "ข้อความแยกซ้ายขวา + เงาซ้ำแนวตั้ง + ลิสต์เด้งทีละแถว", descEn: "Split lockup + vertical echo cascade + punchy agenda list", badge: "NEW" },
  { id: "bracket-morph", labelTh: "【 】 Bracket + Specimen", labelEn: "【 】 Bracket + Specimen", descTh: "วงเล็บดีดเปิดเผยคำ + ผนังฟอนต์ Specimen ขนาดยักษ์", descEn: "Snapping editorial brackets + giant cropped specimen grid", badge: "NEW" },
  { id: "axis-slider", labelTh: "Font Axis Slider + Marquee", labelEn: "Font Axis Slider + Marquee", descTh: "แถวตัวอักษรวิ่งสลับทิศ + การ์ดสไลเดอร์ Display/Text", descEn: "3-row alternating alphabet marquee + live weight/axis slider", badge: "NEW" },
  { id: "typewriter-macro", labelTh: "Typewriter + 450% Macro", labelEn: "Typewriter + 450% Macro", descTh: "พิมพ์ดีดทีละตัว + ซูมตัวอักษรยักษ์แพนผ่านจอ", descEn: "Letter-by-letter typewriter + 450% macro letterform pan" },
  { id: "masked-rise", labelTh: "Editorial Masked Rise", labelEn: "Editorial Masked Rise", descTh: "ข้อความเลื่อนขึ้นจากกรอบ Clip-Path นุ่มนวล", descEn: "Smooth clip-path masked multi-line typography rise" },
];

export const PALETTE_FX_OPTIONS: FxOptionMeta<AdvancedPaletteFx>[] = [
  { id: "auto", labelTh: "ตาม Preset", labelEn: "Preset Default", descTh: "ใช้ค่าเริ่มต้นของสไตล์ที่เลือก", descEn: "Use preset default" },
  { id: "glass-swatch-card", labelTh: "Frosted Glass Swatch Card", labelEn: "Frosted Glass Swatch Card", descTh: "การ์ดสีกระจกฝ้า + จุด Pagination บนพื้นผิว/ภาพ", descEn: "Botanical frosted-glass swatch card + dot pagination", badge: "NEW" },
  { id: "color-block-flash", labelTh: "Color-Block Flash Cuts", labelEn: "Color-Block Flash Cuts", descTh: "แฟลชคัตสลับคู่สีเต็มจอจังหวะเร็ว + โค้ด HEX ยักษ์", descEn: "High-BPM full-screen color-block flash cuts", badge: "NEW" },
  { id: "stagger-bars", labelTh: "Staggered HEX Bars", labelEn: "Staggered HEX Bars", descTh: "แท่งสีแนวตั้งไร้ช่องว่างกระแทกเข้าสลับบน-ล่าง", descEn: "Zero-gap vertical HEX bars slamming top & bottom" },
  { id: "swatch-fan", labelTh: "3D Fanned Pantone Deck", labelEn: "3D Fanned Pantone Deck", descTh: "พัดการ์ดสี Pantone 3 มิติกางออกพร้อมแสงพาด", descEn: "3D perspective fanned Pantone swatch cards" },
];

export const MOCKUP_FX_OPTIONS: FxOptionMeta<AdvancedMockupFx>[] = [
  { id: "auto", labelTh: "ตาม Preset", labelEn: "Preset Default", descTh: "ใช้ค่าเริ่มต้นของสไตล์ที่เลือก", descEn: "Use preset default" },
  { id: "bento-float", labelTh: "Bento Collage + Pill Badges", labelEn: "Bento Collage + Pill Badges", descTh: "คอลลาจภาพโค้งมน + แท็กแคปซูลเด้งสปริง + ตัวเลขวิ่ง", descEn: "Staggered rounded photo collage + spring pill badges", badge: "NEW" },
  { id: "match-cut-strobe", labelTh: "Rapid Match-Cut Loop", labelEn: "Rapid Match-Cut Loop", descTh: "ตัดสลับหน้า CI/Mockup จังหวะเร็วหลังตราแก้วกลางจอ", descEn: "Rhythmic rapid match-cut cycling all kept CI pages", badge: "NEW" },
  { id: "editorial-drift", labelTh: "Editorial Drift + Spatial Type", labelEn: "Editorial Drift + Spatial Type", descTh: "ภาพเต็มจอซูมนุ่ม + คำกระจายรอบเฟรม + แท็กโปร่งแสง", descEn: "Full-bleed Ken Burns + scattered spatial words & pills", badge: "NEW" },
  { id: "cursor-stamp", labelTh: "Golden Cursor Drag & Stamp", labelEn: "Golden Cursor Drag & Stamp", descTh: "เคอร์เซอร์สีทองลากวางกรอบ Mockup พร้อมเลขพิกเซล", descEn: "Interactive cursor dragging & stamping mockups" },
  { id: "3d-carousel", labelTh: "3D Perspective Deck", labelEn: "3D Perspective Deck", descTh: "แถบภาพ CI เอียง 3 มิติเลื่อนผ่านพร้อมเงาลึก", descEn: "Tilted 3D perspective showcase gliding across stage" },
];

export const TRANSITION_FX_OPTIONS: FxOptionMeta<AdvancedTransitionFx>[] = [
  { id: "auto", labelTh: "ตาม Preset", labelEn: "Preset Default", descTh: "ใช้คัตมาตรฐานของ Preset", descEn: "Preset default cuts" },
  { id: "whip-pan", labelTh: "AE Whip Pan + Blur", labelEn: "AE Whip Pan + Blur", descTh: "แพนกล้องเร็วพร้อม Motion Blur เหมือน After Effects", descEn: "High-velocity directional whip pan + motion blur" },
  { id: "iris-mask", labelTh: "Iris Mask Expand", labelEn: "Iris Mask Expand", descTh: "วงกลม/เพชรเปิดม่านขยายเต็มจอทุกคัต", descEn: "Circular clip-path iris expansion on cuts" },
  { id: "shutter-slice", labelTh: "Shutter Wipe", labelEn: "Shutter Wipe", descTh: "ม่านชัตเตอร์ปาดเปิดภาพคมกริบ", descEn: "Sharp clip-path shutter wipe reveal" },
  { id: "flash-cut", labelTh: "Beat Flash Pop", labelEn: "Beat Flash Pop", descTh: "แฟลชสว่าง 1 เฟรม + Scale Pop ทุกจังหวะตัด", descEn: "1-frame exposure flash pop + micro punch zoom" },
  { id: "liquid-wipe", labelTh: "Brutalist Bar Wipe", labelEn: "Brutalist Bar Wipe", descTh: "แถบสีแบรนด์ปาดข้ามเฟรมแบบกราฟิก", descEn: "Graphic accent bar sweep across cut" },
];

export const PACING_OPTIONS: FxOptionMeta<AdvancedPacingMode>[] = [
  { id: "auto", labelTh: "Auto", labelEn: "Auto", descTh: "ตาม Preset", descEn: "Preset default" },
  { id: "cinematic", labelTh: "Cinematic", labelEn: "Cinematic", descTh: "นุ่มลึก สไตล์ Luxury / Seed", descEn: "Silky expo ease" },
  { id: "snappy", labelTh: "Snappy", labelEn: "Snappy", descTh: "คมกระชับ เด้งสปริง", descEn: "Crisp back-out spring" },
  { id: "hyper", labelTh: "Hyper AE", labelEn: "Hyper AE", descTh: "เร็วจัด จังหวะ Strobe", descEn: "High-BPM strobe cut" },
];

export interface AeStyleRecipe {
  id: string;
  name: string;
  tag: string;
  descTh: string;
  descEn: string;
  fx: AdvancedMotionFx;
}

export const AE_STYLE_RECIPES: AeStyleRecipe[] = [
  {
    id: "holographik-acid",
    name: "Holographik Acid Kinetic",
    tag: "Ref 01 · Brutalist Type",
    descTh: "ตราหมุน + ข้อความ Cascade Echo + แถบขอบ 90° + ม่านบาร์",
    descEn: "Spinning emblem + cascade echo type + 90° edge tickers + bar wipe",
    fx: {
      logoFx: "kinetic-emblem",
      typoFx: "cascade-echo",
      paletteFx: "color-block-flash",
      mockupFx: "match-cut-strobe",
      transitionFx: "liquid-wipe",
      pacing: "hyper",
      overlays: {
        filmGrain: true,
        vignette: false,
        scanlines: false,
        edgeTickers: true,
        hudGuides: false,
        chromaticPop: true,
        ambientAurora: false,
      },
    },
  },
  {
    id: "seed-botanical",
    name: "Seed Editorial Glass",
    tag: "Ref 02 · Organic Luxury",
    descTh: "วงเล็บ【 】+ การ์ดสีกระจกฝ้า + ภาพลอย Spatial Type + นุ่มลึก",
    descEn: "Bracket morph + frosted glass swatch cards + spatial editorial drift",
    fx: {
      logoFx: "masked-sheen",
      typoFx: "bracket-morph",
      paletteFx: "glass-swatch-card",
      mockupFx: "editorial-drift",
      transitionFx: "iris-mask",
      pacing: "cinematic",
      overlays: {
        filmGrain: true,
        vignette: true,
        scanlines: false,
        edgeTickers: false,
        hudGuides: false,
        chromaticPop: false,
        ambientAurora: true,
      },
    },
  },
  {
    id: "tabby-fintech",
    name: "Tabby Kinetic System",
    tag: "Ref 03 · Playful Bold",
    descTh: "เวกเตอร์ Blueprint + สไลเดอร์ฟอนต์ + แฟลชคู่สี + คอลลาจ Bento",
    descEn: "Vector blueprint + live font axis slider + color-block flash + Bento collage",
    fx: {
      logoFx: "blueprint-trace",
      typoFx: "axis-slider",
      paletteFx: "color-block-flash",
      mockupFx: "bento-float",
      transitionFx: "whip-pan",
      pacing: "snappy",
      overlays: {
        filmGrain: true,
        vignette: false,
        scanlines: false,
        edgeTickers: false,
        hudGuides: false,
        chromaticPop: false,
        ambientAurora: false,
      },
    },
  },
  {
    id: "match-cut-strobe",
    name: "Match-Cut Strobe Pro",
    tag: "Ref 04 · High-BPM Loop",
    descTh: "โลโก้ล็อกกลางจอสลับ 4 โลก + แอปไอคอนแก้ว + แฟลชคัต + HUD",
    descEn: "Center-locked logo cycling 4 worlds + glass app icon + beat flash + HUD",
    fx: {
      logoFx: "center-strobe",
      typoFx: "typewriter-macro",
      paletteFx: "stagger-bars",
      mockupFx: "match-cut-strobe",
      transitionFx: "flash-cut",
      pacing: "hyper",
      overlays: {
        filmGrain: true,
        vignette: false,
        scanlines: false,
        edgeTickers: false,
        hudGuides: true,
        chromaticPop: true,
        ambientAurora: false,
      },
    },
  },
];

export function countCustomAdvancedFx(fx?: AdvancedMotionFx): number {
  if (!fx) return 0;
  let count = 0;
  if (fx.logoFx !== "auto") count++;
  if (fx.typoFx !== "auto") count++;
  if (fx.paletteFx !== "auto") count++;
  if (fx.mockupFx !== "auto") count++;
  if (fx.transitionFx !== "auto") count++;
  if (fx.pacing !== "auto") count++;
  if (fx.overlays.vignette) count++;
  if (fx.overlays.scanlines) count++;
  if (fx.overlays.edgeTickers) count++;
  if (fx.overlays.hudGuides) count++;
  if (fx.overlays.chromaticPop) count++;
  if (fx.overlays.ambientAurora) count++;
  return count;
}

export interface ShotOverride {
  enabled?: boolean;
  headline?: string;
  subtext?: string;
  bgColor?: string;
  accentColor?: string;
  mockupIndex?: number;
  logoStyle?: LogoAnimStyle;
}

export interface ShotMeta {
  index: number;
  id: string;
  label: string;
  labelTh: string;
  start: number;
  duration: number;
}

export function classifyAssetCategory(
  fileName: string,
  folderPath = ""
): CuratedAssetCategory {
  const combined = `${folderPath} ${fileName}`.toLowerCase();
  if (/(secondary|sticker|submark|monogram|badge|icon)/.test(combined)) {
    return "secondary-logo";
  }
  if (/(logo|mark|symbol|wordmark)/.test(combined)) {
    return "logo";
  }
  if (/(graphic|element|pattern|illustration|ornament|shape|texture)/.test(combined)) {
    return "graphic-element";
  }
  if (/(guideline|brand.?book|ci|manual|comm|voice|story|palette|typo|slide|page|cover)/.test(combined)) {
    return "brand-comm";
  }
  return "mockup";
}
