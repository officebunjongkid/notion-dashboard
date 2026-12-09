export type DealStage = "lead" | "proposal" | "negotiation" | "won" | "lost";

export interface SalesDealConvertedIds {
  kickoffItemId?: string;
  accountingItemId?: string;
  marginId?: string;
}

export interface SalesDealRecord {
  id: string;
  clientName: string;
  dealTitle: string;
  contactName: string;
  contactInfo: string;
  stage: DealStage;
  estimatedValue: number;
  probability: number; // 0..100
  expectedCloseDate: string | null; // YYYY-MM-DD
  ownerName: string;
  serviceScope: string;
  notes: string;
  convertedAt: string | null;
  convertedIds: SalesDealConvertedIds | null;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSalesDealInput {
  clientName: string;
  dealTitle: string;
  contactName?: string;
  contactInfo?: string;
  stage?: DealStage;
  estimatedValue: number;
  probability?: number;
  expectedCloseDate?: string | null;
  ownerName?: string;
  serviceScope?: string;
  notes?: string;
}

export interface UpdateSalesDealInput {
  clientName?: string;
  dealTitle?: string;
  contactName?: string;
  contactInfo?: string;
  stage?: DealStage;
  estimatedValue?: number;
  probability?: number;
  expectedCloseDate?: string | null;
  ownerName?: string;
  serviceScope?: string;
  notes?: string;
}

export type MarginStatus = "on_track" | "at_risk" | "over_scope" | "completed";

export interface ProjectMarginRecord {
  id: string;
  projectTitle: string;
  clientName: string;
  sellingPrice: number;
  estimatedCost: number;
  actualCost: number;
  revisionQuota: number;
  revisionsUsed: number;
  status: MarginStatus;
  notes: string;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectMarginInput {
  projectTitle: string;
  clientName?: string;
  sellingPrice: number;
  estimatedCost: number;
  actualCost?: number;
  revisionQuota?: number;
  revisionsUsed?: number;
  status?: MarginStatus;
  notes?: string;
}

export interface UpdateProjectMarginInput {
  projectTitle?: string;
  clientName?: string;
  sellingPrice?: number;
  estimatedCost?: number;
  actualCost?: number;
  revisionQuota?: number;
  revisionsUsed?: number;
  status?: MarginStatus;
  notes?: string;
}

export type ClientApprovalStatus = "pending" | "approved" | "changes_requested";

export interface ClientApprovalRecord {
  id: string;
  token: string;
  projectTitle: string;
  clientName: string;
  title: string;
  roundNumber: number;
  deliverableUrl: string;
  previewNote: string;
  status: ClientApprovalStatus;
  clientComment: string;
  clientReviewerName: string;
  linkedDepartmentItemId: string | null;
  createdBy: string | null;
  createdByName: string;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicClientApprovalView {
  token: string;
  projectTitle: string;
  clientName: string;
  title: string;
  roundNumber: number;
  deliverableUrl: string;
  previewNote: string;
  status: ClientApprovalStatus;
  clientComment: string;
  clientReviewerName: string;
  createdByName: string;
  respondedAt: string | null;
  createdAt: string;
}

export interface CreateClientApprovalInput {
  projectTitle: string;
  clientName: string;
  title: string;
  roundNumber?: number;
  deliverableUrl: string;
  previewNote?: string;
  linkedDepartmentItemId?: string | null;
}

export type SlideLayout =
  | "cover"
  | "agenda"
  | "big_idea"
  | "two_column"
  | "moodboard"
  | "timeline"
  | "pricing"
  | "thank_you";

export type SlideThemeId =
  | "midnight_cobalt"
  | "warm_editorial"
  | "emerald_sage"
  | "noir_gold"
  | "swiss_crimson"
  | "clean_mono";

export type SlideElementType = "text" | "image" | "shape";

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number; // % (0..100)
  y: number; // % (0..100)
  w: number; // % (1..100)
  h: number; // % (1..100)
  zIndex?: number;
  opacity?: number; // 0..100
  // Text
  text?: string;
  fontFamily?: string;
  fontSize?: number; // px on 960x540 base
  fontWeight?: number;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  color?: string;
  // Image
  imageUrl?: string;
  objectFit?: "cover" | "contain";
  // Frame / Box
  bgColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number; // px on 960x540 base
  padding?: number; // px on 960x540 base
  shadow?: boolean;
}

export interface SlideItem {
  id: string;
  layout: SlideLayout;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  bullets: string[];
  secondaryTitle: string;
  secondaryBullets: string[];
  imageUrls: string[];
  highlightStat: string;
  speakerNotes: string;
  /** Optional free-form canvas mode (every element editable & draggable) */
  bgColor?: string;
  elements?: SlideElement[];
}

export interface PresentationDeckRecord {
  id: string;
  title: string;
  clientName: string;
  projectTitle: string;
  themeId: SlideThemeId;
  accentColor: string;
  slides: SlideItem[];
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePresentationDeckInput {
  title: string;
  clientName?: string;
  projectTitle?: string;
  themeId?: SlideThemeId;
  accentColor?: string;
  slides: SlideItem[];
}

export interface UpdatePresentationDeckInput {
  title?: string;
  clientName?: string;
  projectTitle?: string;
  themeId?: SlideThemeId;
  accentColor?: string;
  slides?: SlideItem[];
}
