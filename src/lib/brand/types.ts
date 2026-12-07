export type ColorRole =
  | "primary"
  | "secondary"
  | "accent"
  | "dark"
  | "light"
  | "neutral";

export type IndustryPreset =
  | "universal"
  | "fnb"
  | "wellness"
  | "beauty"
  | "architecture"
  | "fashion"
  | "digital";

export type PresentationTemplateId =
  | "editorial-warm"
  | "nocturne-luxe"
  | "pop-vibrant"
  | "serene-luxury"
  | "heritage-craft"
  | "architectural-minimal"
  | "custom";

export type TemplateLayoutMode =
  | "editorial-rail"
  | "nocturne-rail"
  | "pop-ribbon"
  | "serene-split"
  | "heritage-frame"
  | "architectural-grid";

export type TemplateDividerMode =
  | "gradient"
  | "curved-split"
  | "bold-pop"
  | "organic-wave"
  | "heritage-frame"
  | "dark-studio";

export interface CustomTemplateConfig {
  canvasBg: string;
  railBg: string;
  inkColor: string;
  accentColor?: string;
  layoutMode: TemplateLayoutMode;
  dividerMode: TemplateDividerMode;
  cornerRadius: "sharp" | "medium" | "rounded";
}

export interface SlideContentOverride {
  title?: string;
  description?: string;
  footnote?: string;
  themeOverride?: "auto" | "light" | "dark" | "brand";
  customBg?: string;
}

export interface ChapterDividerOverride {
  label?: string;
  italicWord?: string;
  subitems?: string;
  bgPhoto?: string;
}

export type PatternStyle = "grid" | "diagonal" | "minimal";

export interface MockupSpecOverride {
  title?: string;
  spec?: string;
}

export type MockupItemId =
  | "business-card"
  | "signage"
  | "packaging"
  | "coffee-cup"
  | "food-paper"
  | "apparel"
  | "stickers"
  | "app-icon"
  | "browser-og";

export type MockupSceneKey =
  | "coffee-cup"
  | "takeaway-box"
  | "tote-bag"
  | "serum-bottle"
  | "apparel-tee"
  | "barista-apron"
  | "storefront-sign"
  | "business-card"
  | "menu-standee"
  | "lanyard-badge"
  | "sticker-sheet"
  | "laptop-desk"
  | "smartphone-ui";

export type MockupDesignVariant =
  | "minimal"
  | "signature"
  | "editorial"
  | "pattern"
  | "bold";

export type MockupSceneVariantIndex = 0 | 1 | 2;

export interface CustomGeneratedMockup {
  id: string;
  title?: string;
  spec?: string;
  category?: IndustryPreset;
  sceneKey?: MockupSceneKey;
  variant?: MockupDesignVariant;
  sceneVariantIndex?: MockupSceneVariantIndex;
  prompt: string;
  imageDataUrl: string;
  mode: "gemini" | "instant";
  createdAt: string;
}

export interface LogoVariants {
  full: string;
  white: string;
  black: string;
  svgFull?: string;
  svgWhite?: string;
  svgBlack?: string;
}

export interface LogoAsset {
  name: string;
  mimeType: string;
  isSvg: boolean;
  originalDataUrl: string;
  rawSvg?: string;
  width: number;
  height: number;
  variants: LogoVariants;
}

export interface BrandColor {
  id: string;
  role: ColorRole;
  name: string;
  hex: string;
  rgb: [number, number, number];
  cmyk: [number, number, number, number];
}

export interface FontPairing {
  id: string;
  label: string;
  category: string;
  headingFont: string;
  bodyFont: string;
  googleFontsUrl: string;
  sampleThai: string;
  sampleLatin: string;
}

export interface LogoReviewMetric {
  key: "scalability" | "contrast" | "harmony" | "balance";
  labelTh: string;
  labelEn: string;
  score: number;
  noteTh: string;
  noteEn: string;
}

export interface BrandFixItem {
  id: string;
  priority: "high" | "medium" | "low";
  effort: "low" | "medium";
  titleTh: string;
  titleEn: string;
  detailTh: string;
  detailEn: string;
}

export interface DeliveryCheckItem {
  id: string;
  labelTh: string;
  labelEn: string;
  ready: boolean;
  autoDetected: boolean;
}

export interface BrandAnalysisResult {
  overallScore: number;
  metrics: LogoReviewMetric[];
  summaryTh: string;
  summaryEn: string;
  suggestedTaglineTh: string;
  suggestedTaglineEn: string;
  recommendedFontId: string;
  preserveTh?: string[];
  preserveEn?: string[];
  fixItems?: BrandFixItem[];
  deliveryChecklist?: DeliveryCheckItem[];
  engine?: "gemini-vision" | "client-canvas";
  symbolsRecognized?: string[];
  legibleText?: string;
  spellingCheckTh?: string;
  spellingCheckEn?: string;
  misinterpretationNoteTh?: string;
  misinterpretationNoteEn?: string;
  lockupType?: string;
  styleTags?: string[];
}

export interface BrandProject {
  brandName: string;
  tagline: string;
  description: string;
  studioName: string;
  palette: BrandColor[];
  fontPairingId: string;
  logo: LogoAsset;
  analysis: BrandAnalysisResult;
  createdDate: string;
  industryPreset?: IndustryPreset;
  templateStyle?: PresentationTemplateId;
  customTemplate?: CustomTemplateConfig;
  slideOverrides?: Record<string, SlideContentOverride>;
  chapterOverrides?: Record<string, ChapterDividerOverride>;
  colorRatios?: number[];
  minSizeDigitalPx?: number;
  minSizePrintMm?: number;
  customMockupPhotos?: Record<string, string>;
  selectedMockupIds?: MockupItemId[];
  generatedMockups?: CustomGeneratedMockup[];
  secondaryLogo?: LogoAsset;
  iconLogo?: LogoAsset;
  clearSpaceUnit?: "0.5X" | "1X" | "1.5X";
  patternStyle?: PatternStyle;
  patternOpacity?: number;
  brandElementDataUrl?: string;
  colorMoodPhotos?: Record<string, string>;
  mockupOverrides?: Partial<Record<MockupItemId, MockupSpecOverride>>;
  hiddenSlideIds?: string[];
}

export interface BrandAnalysisInput {
  logo: LogoAsset;
  palette: BrandColor[];
  brandName: string;
  description: string;
}

export interface BrandAnalysisProvider {
  id: string;
  analyze: (input: BrandAnalysisInput) => Promise<BrandAnalysisResult>;
}

export interface ExportOptions {
  includeSvg: boolean;
  includePng: boolean;
  includeJpg: boolean;
  includePdfDeck: boolean;
  includePdfSheet: boolean;
  includeFaviconSocial: boolean;
  includeSpecsJson: boolean;
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  includeSvg: true,
  includePng: true,
  includeJpg: true,
  includePdfDeck: true,
  includePdfSheet: true,
  includeFaviconSocial: true,
  includeSpecsJson: true,
};
