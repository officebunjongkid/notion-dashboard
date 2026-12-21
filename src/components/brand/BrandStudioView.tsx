"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FileArchive,
  FolderOpen,
  Loader2,
  RefreshCw,
  Save,
  Share2,
  Upload,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getPublicAppOrigin } from "@/lib/public-url";
import { analyzeBrandWithFallback } from "@/lib/brand/analyzer";
import {
  buildBrandPalette,
  extractColorsFromImage,
  updateColorHex,
} from "@/lib/brand/color-engine";
import {
  generateBrandKitZip,
  generateLogoSheetPdf,
  generatePresentationPdf,
  triggerDownload,
} from "@/lib/brand/export-engine";
import {
  createDemoLogoAsset,
  loadImageElement,
  processUploadedLogo,
} from "@/lib/brand/logo-processor";
import {
  DEFAULT_COLOR_RATIOS,
  INDUSTRY_PRESETS,
  PRESENTATION_TEMPLATES,
} from "@/lib/brand/deck-slides";
import { getFontPairingById } from "@/lib/brand/typography";
import {
  DEFAULT_EXPORT_OPTIONS,
  type BrandColor,
  type BrandProject,
  type ExportOptions,
  type IndustryPreset,
  type LogoAsset,
  type PresentationTemplateId,
} from "@/lib/brand/types";
import { ExportPanel } from "./ExportPanel";
import { LogoCompareView } from "./LogoCompareView";
import { LogoLockupsCard } from "./LogoLockupsCard";
import { LogoStressTests } from "./LogoStressTests";
import {
  MolaBookChapterView,
  type BookChapterKey,
} from "./MolaBookChapterView";
import { TypographySpecCard } from "./TypographySpecCard";

interface BrandStudioViewProps {
  locale: Locale;
  accentColor: string;
  isDark: boolean;
  isActive?: boolean;
}

type StudioTab = BookChapterKey | "review" | "compare" | "export";

const BOOK_CHAPTERS: Array<{
  id: BookChapterKey;
  num: string;
  label: string;
}> = [
  { id: "cover", num: "00", label: "Cover" },
  { id: "ch01", num: "01", label: "Brand Logo" },
  { id: "ch02", num: "02", label: "Brand Color" },
  { id: "ch03", num: "03", label: "Brand Typeface" },
  { id: "ch04", num: "04", label: "Brand Element" },
  { id: "ch05", num: "05", label: "Brand Asset" },
  { id: "ch06", num: "06", label: "Communication" },
];

function isBookChapter(tab: StudioTab): tab is BookChapterKey {
  return BOOK_CHAPTERS.some((c) => c.id === tab);
}

const DRAFT_STORAGE_KEY = "bunjongkid_brand_draft_v1";

function slugifyName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9ก-๙]+/g, "-")
      .replace(/^-+|-+$/g, "") || "brand-kit"
  );
}

export function BrandStudioView({
  locale,
  accentColor,
  isActive = true,
}: BrandStudioViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const [brandName, setBrandName] = useState("Bunjongkid Studio");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState(
    "Modern creative design & digital product agency in Bangkok"
  );
  const [studioName, setStudioName] = useState("Bunjongkid");

  const [project, setProject] = useState<BrandProject | null>(null);
  const [selectedIndustry, setSelectedIndustry] =
    useState<IndustryPreset>("fnb");
  const [selectedTemplate, setSelectedTemplate] =
    useState<PresentationTemplateId>("editorial-warm");
  const [studioTab, setStudioTab] = useState<StudioTab>("cover");
  const [dragOver, setDragOver] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [exportOptions, setExportOptions] = useState<ExportOptions>(
    DEFAULT_EXPORT_OPTIONS
  );
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    percent: number;
    label: string;
  } | null>(null);

  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [savedKitId, setSavedKitId] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [recentKits, setRecentKits] = useState<
    Array<{ id: string; brandName: string; createdDate: string; primaryHex: string }>
  >([]);
  const draftHydratedRef = useRef(false);

  // Restore draft on mount (client-only to avoid SSR hydration mismatch)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          project?: BrandProject | null;
          studioTab?: StudioTab;
          shareUrl?: string | null;
          savedKitId?: string | null;
        };
        if (parsed.project && parsed.project.logo?.variants?.full) {
          setProject(parsed.project);
          setBrandName(parsed.project.brandName);
          setTagline(parsed.project.tagline);
          setDescription(parsed.project.description);
          setStudioName(parsed.project.studioName);
        }
        if (parsed.studioTab) {
          const validTabs: StudioTab[] = [
            "cover",
            "ch01",
            "ch02",
            "ch03",
            "ch04",
            "ch05",
            "ch06",
            "review",
            "compare",
            "export",
          ];
          setStudioTab(
            validTabs.includes(parsed.studioTab) ? parsed.studioTab : "cover"
          );
        }
        if (parsed.shareUrl !== undefined) setShareUrl(parsed.shareUrl);
        if (parsed.savedKitId !== undefined) setSavedKitId(parsed.savedKitId);
      }
    } catch {
      // Ignore malformed or inaccessible draft
    } finally {
      draftHydratedRef.current = true;
    }
  }, []);

  // Auto-save draft whenever project, studioTab, or shareUrl changes
  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      if (!project) {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } else {
        window.localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ project, studioTab, shareUrl, savedKitId })
        );
      }
    } catch {
      // Ignore quota errors for very large raster logos (in-memory state still persists)
    }
  }, [project, studioTab, shareUrl, savedKitId]);

  const fetchRecentKits = useCallback(async () => {
    try {
      const res = await fetch("/api/brand", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        kits?: Array<{
          id: string;
          brandName: string;
          createdDate: string;
          primaryHex: string;
        }>;
      };
      if (json.kits) setRecentKits(json.kits);
    } catch {
      // Ignore recent kits fetch errors
    }
  }, []);

  useEffect(() => {
    void fetchRecentKits();
  }, [fetchRecentKits]);

  const buildProjectFromLogo = useCallback(
    async (logo: LogoAsset, nameOverride?: string) => {
      const img = await loadImageElement(logo.variants.full);
      const extracted = extractColorsFromImage(img, 5);
      const palette = buildBrandPalette(extracted);
      const effectiveName = nameOverride ?? brandName;

      const analysis = await analyzeBrandWithFallback({
        logo,
        palette,
        brandName: effectiveName,
        description,
      });

      const nextTagline =
        tagline.trim() ||
        (locale === "th"
          ? analysis.suggestedTaglineTh
          : analysis.suggestedTaglineEn);

      setTagline(nextTagline);
      setProject({
        brandName: effectiveName,
        tagline: nextTagline,
        description,
        studioName,
        palette,
        fontPairingId: analysis.recommendedFontId,
        logo,
        analysis,
        createdDate: new Date().toISOString().slice(0, 10),
        industryPreset: selectedIndustry,
        templateStyle: selectedTemplate,
        colorRatios: DEFAULT_COLOR_RATIOS,
      });
    },
    [brandName, description, locale, selectedIndustry, selectedTemplate, studioName, tagline]
  );

  async function handleImportJsonFile(file: File) {
    setErrorMsg(null);
    setProcessing(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as
        | { id?: string; project?: BrandProject }
        | BrandProject;
      const loaded =
        "project" in parsed && parsed.project ? parsed.project : (parsed as BrandProject);
      if (!loaded?.brandName || !loaded?.logo?.variants?.full) {
        throw new Error(
          locale === "th"
            ? "ไฟล์โปรเจกต์ไม่ถูกต้อง (.brandkit.json)"
            : "Invalid brand kit project file"
        );
      }
      setBrandName(loaded.brandName);
      setTagline(loaded.tagline ?? "");
      setDescription(loaded.description ?? "");
      setStudioName(loaded.studioName ?? "Bunjongkid");
      setProject(loaded);
      setSavedKitId("id" in parsed && typeof parsed.id === "string" ? parsed.id : null);
      setShareUrl(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not open project file"
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    if (file.name.toLowerCase().endsWith(".json") || file.type === "application/json") {
      await handleImportJsonFile(file);
      return;
    }
    setErrorMsg(null);
    setProcessing(true);
    try {
      const baseName = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const guessedName =
        brandName === "Bunjongkid Studio" && baseName
          ? baseName.replace(/\b\w/g, (c) => c.toUpperCase())
          : brandName;
      if (guessedName !== brandName) {
        setBrandName(guessedName);
      }
      const logo = await processUploadedLogo(file);
      await buildProjectFromLogo(logo, guessedName);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "th"
          ? "ไม่สามารถอ่านไฟล์โลโก้ได้ (รองรับ SVG, PNG, WEBP, JPG)"
          : "Could not process logo file (SVG, PNG, WEBP, JPG supported)"
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleTryDemo() {
    setErrorMsg(null);
    setProcessing(true);
    try {
      const demoLogo = await createDemoLogoAsset();
      await buildProjectFromLogo(demoLogo, brandName);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load demo logo"
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleReanalyze() {
    if (!project) return;
    setProcessing(true);
    try {
      const analysis = await analyzeBrandWithFallback({
        logo: project.logo,
        palette: project.palette,
        brandName: project.brandName,
        description: project.description,
      });
      setProject((prev) => (prev ? { ...prev, analysis } : prev));
    } finally {
      setProcessing(false);
    }
  }

  function handleUpdateProject(patch: Partial<BrandProject>) {
    if (patch.brandName !== undefined) setBrandName(patch.brandName);
    if (patch.tagline !== undefined) setTagline(patch.tagline);
    if (patch.description !== undefined) setDescription(patch.description);
    if (patch.studioName !== undefined) setStudioName(patch.studioName);
    setProject((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  // Clipboard paste support (Ctrl+V logo image on home screen, only when tab is active)
  useEffect(() => {
    if (!isActive || project) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            void handleFileSelect(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, project]);

  function handleUpdateLockup(
    slot: "secondaryLogo" | "iconLogo",
    asset: LogoAsset | undefined
  ) {
    setProject((prev) => {
      if (!prev) return prev;
      const checklistId = slot === "secondaryLogo" ? "chk-secondary" : "chk-icon";
      const nextChecklist = (prev.analysis.deliveryChecklist ?? []).map((item) =>
        item.id === checklistId ? { ...item, ready: Boolean(asset) } : item
      );
      return {
        ...prev,
        [slot]: asset,
        analysis: {
          ...prev.analysis,
          deliveryChecklist: nextChecklist,
        },
      };
    });
  }

  function handleUpdatePalette(palette: BrandColor[]) {
    setProject((prev) => (prev ? { ...prev, palette } : prev));
  }

  function handleUpdateColor(colorId: string, hex: string) {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        palette: prev.palette.map((c) =>
          c.id === colorId ? updateColorHex(c, hex) : c
        ),
      };
    });
  }

  async function handleExportPdfDeck() {
    if (!project) return;
    setExporting(true);
    setExportProgress({
      percent: 35,
      label:
        locale === "th"
          ? "กำลังสร้างสไลด์ PDF Presentation..."
          : "Rendering PDF Presentation...",
    });
    try {
      const blob = await generatePresentationPdf(project, locale);
      triggerDownload(
        blob,
        `${slugifyName(project.brandName)}-brand-presentation.pdf`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "สร้างไฟล์ PDF Presentation ไม่สำเร็จ"
      );
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  }

  async function handleExportPdfSheet() {
    if (!project) return;
    setExporting(true);
    setExportProgress({
      percent: 45,
      label:
        locale === "th"
          ? "กำลังสร้าง Print Logo Sheet..."
          : "Rendering Print Logo Sheet...",
    });
    try {
      const blob = await generateLogoSheetPdf(project);
      triggerDownload(
        blob,
        `${slugifyName(project.brandName)}-logo-print-sheet.pdf`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "สร้างไฟล์ Print Logo Sheet ไม่สำเร็จ"
      );
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  }

  async function handleExportZip() {
    if (!project) return;
    setExporting(true);
    setExportProgress({ percent: 5, label: "Preparing assets..." });
    try {
      const zipBlob = await generateBrandKitZip(
        project,
        exportOptions,
        locale,
        (percent, label) => setExportProgress({ percent, label })
      );
      triggerDownload(
        zipBlob,
        `${slugifyName(project.brandName)}-brand-kit.zip`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "สร้างไฟล์ Brand Kit ZIP ไม่สำเร็จ"
      );
    } finally {
      setExporting(false);
      window.setTimeout(() => setExportProgress(null), 900);
    }
  }

  async function handleShareClientLink() {
    if (!project) return;
    setErrorMsg(null);
    setSharing(true);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project, id: savedKitId ?? undefined }),
      });
      const json = (await res.json()) as { id?: string; url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Failed to create share link");
      }
      if (json.id) setSavedKitId(json.id);
      const fullUrl = `${getPublicAppOrigin()}${json.url}`;
      setShareUrl(fullUrl);
      await navigator.clipboard?.writeText(fullUrl).catch(() => undefined);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      void fetchRecentKits();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to share brand link"
      );
    } finally {
      setSharing(false);
    }
  }

  async function handleSaveProject() {
    if (!project) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project, id: savedKitId ?? undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        url?: string;
        error?: string;
      };
      if (res.ok && json.id) {
        setSavedKitId(json.id);
        if (json.url) setShareUrl(`${getPublicAppOrigin()}${json.url}`);
        void fetchRecentKits();
      } else {
        setErrorMsg(
          json.error ||
            "บันทึกขึ้นเซิร์ฟเวอร์ไม่สำเร็จ (ดาวน์โหลดไฟล์ .brandkit.json เก็บไว้ในเครื่องให้แล้ว)"
        );
      }

      const filePayload = JSON.stringify(
        { version: 1, id: json.id ?? savedKitId ?? undefined, project },
        null,
        2
      );
      triggerDownload(
        new Blob([filePayload], { type: "application/json" }),
        `${slugifyName(project.brandName)}.brandkit.json`
      );
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save project"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadSavedKit(id: string) {
    setErrorMsg(null);
    setProcessing(true);
    try {
      const res = await fetch(`/api/brand/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load saved kit");
      const json = (await res.json()) as { project?: BrandProject };
      if (!json.project) throw new Error("Invalid saved kit");
      setBrandName(json.project.brandName);
      setTagline(json.project.tagline);
      setDescription(json.project.description);
      setStudioName(json.project.studioName);
      setProject(json.project);
      setSavedKitId(id);
      setShareUrl(`${getPublicAppOrigin()}/brand/${id}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load saved kit"
      );
    } finally {
      setProcessing(false);
    }
  }

  function handleCloseProject() {
    setShowCloseModal(false);
    setProject(null);
    setSavedKitId(null);
    setShareUrl(null);
    setErrorMsg(null);
    setStudioTab("cover");
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    void fetchRecentKits();
  }

  async function handleSaveAndClose() {
    await handleSaveProject();
    handleCloseProject();
  }

  const hiddenFileInput = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,.png,.webp,.jpg,.jpeg,.json,image/svg+xml,image/png,image/webp,image/jpeg,application/json"
        onChange={(e) => {
          void handleFileSelect(e.target.files?.[0]);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
        className="hidden"
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,.brandkit.json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportJsonFile(f);
          if (jsonInputRef.current) jsonInputRef.current.value = "";
        }}
        className="hidden"
      />
    </>
  );

  // --- EMPTY STATE: 3-STEP LAUNCHPAD (INDUSTRY + TEMPLATE + LOGO UPLOAD) ---
  if (!project) {
    const activeIndustryMeta =
      INDUSTRY_PRESETS.find((p) => p.id === selectedIndustry) ??
      INDUSTRY_PRESETS[0];

    return (
      <section className="flex min-h-[calc(100vh-9rem)] flex-col items-center justify-center px-2 py-6">
        {hiddenFileInput}

        <div className="w-full max-w-4xl space-y-6">
          <div className="space-y-2 text-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-slate-400 dark:text-[#787D87]">
              BRAND STUDIO
            </p>
            <h2 className="text-2xl font-medium tracking-tight text-slate-900 dark:text-[#F5F6F8] sm:text-3xl">
              {locale === "th"
                ? "สร้าง Brand Guidelines & ชุด Mockup ในไม่กี่คลิก"
                : "Build a Brand Kit & AI Mockup Set in Seconds"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "เลือกประเภทธุรกิจ · เลือกสไตล์พรีเซนเทชัน (หรือคัสตอมเอง) · อัปโหลดโลโก้ แล้วปรับแก้ทุกหน้าได้อิสระ"
                : "Pick industry · Choose presentation template (or custom) · Drop logo & edit every slide live"}
            </p>
          </div>

          {/* Step 1: Business Category */}
          <div className="rounded-2xl bento-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#111316]">
                  1
                </span>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-[#F5F6F8]">
                  {locale === "th" ? "เลือกประเภทธุรกิจ (สำหรับชุด Mockup)" : "Business Category (Mockup Preset)"}
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                {locale === "th" ? activeIndustryMeta.descTh : activeIndustryMeta.descEn}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INDUSTRY_PRESETS.map((preset) => {
                const active = selectedIndustry === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedIndustry(preset.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                        : "border-slate-900/10 bg-white/60 text-slate-600 hover:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#B4B8C2] dark:hover:border-white/25"
                    }`}
                  >
                    {locale === "th" ? preset.labelTh : preset.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Presentation Template Style (6 Reference PDFs + Custom) */}
          <div className="rounded-2xl bento-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#111316]">
                  2
                </span>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-[#F5F6F8]">
                  {locale === "th"
                    ? "เลือกเทมเพลตพรีเซนเทชัน (ปรับแก้และคัสตอมเพิ่มได้ทุกจุด)"
                    : "Presentation Template (Fully Editable & Customizable)"}
                </h3>
              </div>
              <span className="font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                {PRESENTATION_TEMPLATES.length} STYLES
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {PRESENTATION_TEMPLATES.map((tpl) => {
                const active = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplate(tpl.id)}
                    className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#111316] bg-slate-900/[0.05] ring-1 ring-[#111316] dark:border-white dark:bg-white/[0.08] dark:ring-white"
                        : "border-slate-900/10 bg-white/50 hover:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-white/30"
                    }`}
                  >
                    {/* Mini visual preview bar */}
                    <div
                      className="mb-2.5 flex h-12 w-full overflow-hidden rounded-lg border border-black/10"
                      style={{ backgroundColor: tpl.canvasBg }}
                    >
                      <div
                        className="h-full w-1/3 border-r border-black/10 p-1.5 flex flex-col justify-between"
                        style={{ backgroundColor: tpl.previewSwatches[0] }}
                      >
                        <span className="h-1 w-5 rounded-full bg-white/75" />
                        <span className="h-1 w-3 rounded-full bg-white/45" />
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-1.5">
                        <div className="flex items-center justify-between">
                          <span
                            className="h-1.5 w-8 rounded-full opacity-70"
                            style={{ backgroundColor: tpl.inkColor }}
                          />
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: tpl.previewSwatches[1] }}
                          />
                        </div>
                        <div className="flex gap-1">
                          {tpl.previewSwatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-2 flex-1 rounded-xs border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                          {locale === "th" ? tpl.nameTh : tpl.nameEn}
                        </span>
                        {active && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-white" />
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                        {tpl.refTag}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Logo Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFileSelect(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed bento-card p-8 sm:p-10 text-center transition ${
              dragOver
                ? "border-slate-900 dark:border-white"
                : "border-slate-900/15 hover:border-slate-900/35 dark:border-white/15 dark:hover:border-white/35"
            }`}
          >
            {processing ? (
              <Loader2 className="h-7 w-7 animate-spin text-slate-400" />
            ) : (
              <>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-900/10 bg-slate-900/[0.03] text-slate-700 transition group-hover:scale-105 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3.5 text-sm font-medium text-slate-800 dark:text-[#F5F6F8]">
                  {locale === "th"
                    ? "3. ลากไฟล์โลโก้มาวาง, กด Ctrl+V หรือคลิกเลือกไฟล์"
                    : "3. Drop, paste (Ctrl+V), or click to upload your logo"}
                </p>
                <p className="mt-1 font-mono text-[11px] tracking-wider text-slate-400 dark:text-[#787D87]">
                  SVG · PNG · WEBP · JPG · .brandkit.json
                </p>
                <span className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#111316] px-4 py-2 text-xs font-medium text-white shadow-sm dark:bg-white dark:text-[#111316]">
                  {locale === "th" ? "เลือกไฟล์โลโก้" : "Choose Logo File"}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleTryDemo}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-xl bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50 dark:text-[#B4B8C2] dark:hover:text-white"
            >
              <span>
                {locale === "th"
                  ? "เปิดโปรเจกต์ตัวอย่าง"
                  : "Open sample project"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-xl bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50 dark:text-[#B4B8C2] dark:hover:text-white"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>
                {locale === "th"
                  ? "เปิดไฟล์ .brandkit.json"
                  : "Open .brandkit.json"}
              </span>
            </button>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          {/* Always-visible History / Recent Projects */}
          <div className="pt-5 border-t border-slate-900/[0.06] dark:border-white/[0.08] text-left">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-[#6B707B]">
                {locale === "th"
                  ? "ประวัติโปรเจกต์ล่าสุด (History)"
                  : "RECENT PROJECTS / HISTORY"}
              </p>
              <span className="font-mono text-[10px] text-slate-400 dark:text-[#6B707B]">
                {recentKits.length}
              </span>
            </div>

            {recentKits.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {recentKits.slice(0, 9).map((kit) => (
                  <button
                    key={kit.id}
                    type="button"
                    onClick={() => handleLoadSavedKit(kit.id)}
                    className="group flex items-center justify-between gap-2 rounded-xl bento-subcard px-3 py-2.5 text-left transition hover:opacity-90"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/15"
                        style={{ backgroundColor: kit.primaryHex }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-800 dark:text-[#F5F6F8]">
                          {kit.brandName}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                          {kit.createdDate || "Saved"}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-900/10 px-4 py-4 text-center text-xs text-slate-400 dark:border-white/10 dark:text-[#787D87]">
                {locale === "th"
                  ? "ยังไม่มีประวัติโปรเจกต์ — กดปุ่ม \"เซฟ\" ในหน้าทำงานเพื่อบันทึกไว้กลับมาเปิดที่นี่"
                  : "No saved history yet — click Save in the studio to store projects here."}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  const activeStepIdx = Math.max(
    0,
    BOOK_CHAPTERS.findIndex((s) => s.id === studioTab)
  );

  // --- ACTIVE WORKSPACE: FULL-WIDTH 7-STEP BENTO STUDIO ---
  return (
    <section className="space-y-4">
      {hiddenFileInput}

      {/* Top Studio Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={locale === "th" ? "เปลี่ยนโลโก้" : "Replace logo"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white/80 p-1.5 transition hover:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.06] dark:hover:border-white/25"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.logo.variants.full}
              alt={project.brandName}
              className="max-h-full max-w-full object-contain"
            />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={project.brandName}
                onChange={(e) => handleUpdateProject({ brandName: e.target.value })}
                aria-label="Brand Name"
                className="w-40 sm:w-56 bg-transparent text-sm font-medium text-slate-900 outline-none focus:rounded focus:ring-1 focus:ring-slate-900/20 px-1 -mx-1 dark:text-[#F5F6F8] dark:focus:ring-white/25"
              />
              <span className="hidden sm:inline-block rounded-md border border-slate-900/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                {project.logo.isSvg ? "SVG" : "PNG"}
              </span>
            </div>
            <input
              type="text"
              value={project.tagline}
              onChange={(e) => handleUpdateProject({ tagline: e.target.value })}
              placeholder={
                locale === "th" ? "เพิ่ม Tagline สั้นๆ..." : "Add brand tagline..."
              }
              className="w-52 sm:w-80 bg-transparent text-[11px] text-slate-500 outline-none focus:rounded focus:ring-1 focus:ring-slate-900/20 px-1 -mx-1 dark:text-[#8E929B] dark:focus:ring-white/25"
            />
          </div>
        </div>

        {/* Right Actions: Re-scan + Close + Save + Share + Primary Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReanalyze}
            disabled={processing}
            title={locale === "th" ? "สแกนวิเคราะห์ใหม่" : "Re-scan"}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-900/10 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">
              {locale === "th" ? "สแกนใหม่" : "Re-scan"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowCloseModal(true)}
            title={locale === "th" ? "ปิดงานปัจจุบัน" : "Close current project"}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-900/10 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
          >
            <X className="h-3.5 w-3.5" />
            <span>{locale === "th" ? "ปิดงาน" : "Close"}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            disabled={saving}
            title={
              locale === "th"
                ? "เซฟลงเครื่อง (.brandkit.json) และเก็บในประวัติ"
                : "Save project file & history"
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : savedNotice ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>
              {savedNotice
                ? locale === "th"
                  ? "เซฟแล้ว"
                  : "Saved"
                : locale === "th"
                ? "เซฟ"
                : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShareClientLink}
            disabled={sharing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
          >
            {sharing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span>{locale === "th" ? "ส่งลิงก์" : "Share"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportZip}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111316] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#111316]"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileArchive className="h-3.5 w-3.5" />
            )}
            <span>Export ZIP</span>
          </button>
        </div>
      </div>

      {/* 6-Chapter Mola Mola Brand Book Stepper + Utility Views */}
      <nav
        aria-label="Brand guidelines chapters"
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bento-card p-1.5"
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {BOOK_CHAPTERS.map((ch) => {
            const active = studioTab === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setStudioTab(ch.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#111316] text-white shadow-sm dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                <span className={`font-mono text-[10px] ${active ? "opacity-75" : "opacity-55"}`}>
                  {ch.num}
                </span>
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 border-l border-slate-900/10 pl-2 dark:border-white/10">
          {(
            [
              { id: "review", label: `Review · ${project.analysis.overallScore}` },
              { id: "compare", label: "Compare" },
              { id: "export", label: "Export" },
            ] as Array<{ id: StudioTab; label: string }>
          ).map((util) => {
            const active = studioTab === util.id;
            return (
              <button
                key={util.id}
                type="button"
                onClick={() => setStudioTab(util.id)}
                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                  active
                    ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                    : "text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                {util.label}
              </button>
            );
          })}
        </div>
      </nav>

      {errorMsg && (
        <p className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      )}

      {/* Full-Width Book Chapter or Utility View */}
      <div className="min-w-0">
          {isBookChapter(studioTab) && (
            <MolaBookChapterView
              chapter={studioTab}
              project={project}
              locale={locale}
              onJumpChapter={(ch) => setStudioTab(ch)}
              onUpdateProject={handleUpdateProject}
              onUpdateColor={handleUpdateColor}
              onUpdatePalette={handleUpdatePalette}
              onReplacePrimary={() => fileInputRef.current?.click()}
              onUpdateLockup={handleUpdateLockup}
            />
          )}

          {studioTab === "review" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-4 rounded-2xl bento-card p-6 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 dark:text-[#787D87]">
                        OVERALL SCORE
                      </p>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium ${
                          project.analysis.engine === "gemini-vision"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.08] dark:text-[#8E929B]"
                        }`}
                      >
                        {project.analysis.engine === "gemini-vision"
                          ? "Gemini Vision"
                          : "Local Engine"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-6xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {project.analysis.overallScore}
                      </span>
                      <span className="text-base font-medium text-slate-400">
                        / 100
                      </span>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-[#B4B8C2]">
                      {locale === "th"
                        ? project.analysis.summaryTh
                        : project.analysis.summaryEn}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-900/[0.08] p-3 text-xs dark:border-white/[0.08]">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      Recommended Font
                    </p>
                    <p className="mt-1 font-medium text-slate-800 dark:text-[#F5F6F8]">
                      {getFontPairingById(project.analysis.recommendedFontId).label}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-8 space-y-3">
                  {project.analysis.metrics.map((m) => (
                    <div
                      key={m.key}
                      className="rounded-2xl bento-card p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                        <span>{locale === "th" ? m.labelTh : m.labelEn}</span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-[#B4B8C2]">
                          {m.score}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#111316] dark:bg-white transition-all"
                          style={{ width: `${m.score}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#8E929B]">
                        {locale === "th" ? m.noteTh : m.noteEn}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="md:col-span-12 rounded-2xl bento-card p-5">
                  {project.analysis.engine === "gemini-vision" ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                          Lockup & Style
                        </p>
                        <p className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                          {project.analysis.lockupType || "Brand Mark"}
                        </p>
                        {project.analysis.styleTags && project.analysis.styleTags.length > 0 && (
                          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                            {project.analysis.styleTags.join(" · ")}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                          Symbols & Text
                        </p>
                        <p className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                          {project.analysis.legibleText || "Symbol-only"}
                        </p>
                        {project.analysis.symbolsRecognized && project.analysis.symbolsRecognized.length > 0 && (
                          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                            {project.analysis.symbolsRecognized.join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                          Spelling & Grammar
                        </p>
                        <p className="text-slate-700 dark:text-[#E2E4E9]">
                          {(locale === "th"
                            ? project.analysis.spellingCheckTh
                            : project.analysis.spellingCheckEn) || "OK"}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                          Misinterpretation Check
                        </p>
                        <p className="text-slate-700 dark:text-[#E2E4E9]">
                          {(locale === "th"
                            ? project.analysis.misinterpretationNoteTh
                            : project.analysis.misinterpretationNoteEn) || "No visual risk detected"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#8E929B]">
                      <span>
                        {locale === "th"
                          ? "เพิ่ม GEMINI_API_KEY ใน .env.local (หรือ Vercel Env) แล้วกด \"สแกนใหม่\" เพื่อเปิด Vision AI ตรวจคำสะกด สัญลักษณ์ และความเสี่ยงในการตีความ"
                          : "Add GEMINI_API_KEY to .env.local (or Vercel Env) and click Re-scan to enable Vision AI spelling, symbol & misinterpretation checks."}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        VISION READY
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Logo Lockups: Primary / Secondary / Icon */}
              <LogoLockupsCard
                project={project}
                locale={locale}
                onReplacePrimary={() => fileInputRef.current?.click()}
                onUpdateProject={handleUpdateProject}
                onUpdateLockup={handleUpdateLockup}
              />

              {/* What to Preserve + What to Fix First + Delivery Checklist */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-4 rounded-2xl bento-card p-5 space-y-3">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {locale === "th"
                      ? "จุดแข็งที่ควรเก็บไว้ (Preserve)"
                      : "What to Preserve"}
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-[#B4B8C2]">
                    {(
                      (locale === "th"
                        ? project.analysis.preserveTh
                        : project.analysis.preserveEn) ?? [
                        locale === "th"
                          ? "โครงสร้างหลักชัดเจน กดสแกนใหม่เพื่ออัปเดตบทวิเคราะห์"
                          : "Solid core structure; re-scan to generate detailed preserve notes.",
                      ]
                    ).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-4 rounded-2xl bento-card p-5 space-y-3">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {locale === "th"
                      ? "สิ่งที่ควรปรับก่อน (Fix First)"
                      : "What to Fix First"}
                  </h3>
                  <div className="space-y-2.5">
                    {(project.analysis.fixItems ?? []).map((fix) => (
                      <div
                        key={fix.id}
                        className="rounded-xl border border-slate-900/[0.08] bg-white/50 p-3 dark:border-white/[0.08] dark:bg-white/[0.02]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-900 dark:text-[#F5F6F8]">
                            {locale === "th" ? fix.titleTh : fix.titleEn}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                              fix.priority === "high"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : fix.priority === "medium"
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {fix.priority}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-[#8E929B]">
                          {locale === "th" ? fix.detailTh : fix.detailEn}
                        </p>
                      </div>
                    ))}
                    {(!project.analysis.fixItems ||
                      project.analysis.fixItems.length === 0) && (
                      <p className="text-xs text-slate-400">
                        {locale === "th"
                          ? "กด \"สแกนใหม่\" ด้านขวาเพื่อวิเคราะห์รายการปรับปรุง"
                          : "Click Re-scan in the inspector to populate fix priorities."}
                      </p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 rounded-2xl bento-card p-5 space-y-3">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                    {locale === "th"
                      ? "เช็กลิสต์ส่งงาน (Delivery Checklist)"
                      : "Logo Delivery Checklist"}
                  </h3>
                  <div className="space-y-2">
                    {(project.analysis.deliveryChecklist ?? []).map((chk) => (
                      <button
                        key={chk.id}
                        type="button"
                        onClick={() => {
                          const next = (
                            project.analysis.deliveryChecklist ?? []
                          ).map((item) =>
                            item.id === chk.id
                              ? { ...item, ready: !item.ready }
                              : item
                          );
                          handleUpdateProject({
                            analysis: {
                              ...project.analysis,
                              deliveryChecklist: next,
                            },
                          });
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-900/[0.06] px-2.5 py-1.5 text-left text-xs transition hover:border-slate-900/20 dark:border-white/[0.06] dark:hover:border-white/20"
                      >
                        <span
                          className={
                            chk.ready
                              ? "text-slate-800 dark:text-[#F5F6F8]"
                              : "text-slate-400 dark:text-[#787D87]"
                          }
                        >
                          {locale === "th" ? chk.labelTh : chk.labelEn}
                        </span>
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                            chk.ready
                              ? "bg-emerald-500 text-white"
                              : "border border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {chk.ready && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <LogoStressTests project={project} locale={locale} />
              <TypographySpecCard project={project} locale={locale} />
            </div>
          )}

          {studioTab === "compare" && (
            <LogoCompareView
              project={project}
              locale={locale}
              onPromoteLogo={async (logo) => {
                await buildProjectFromLogo(logo, project.brandName);
                setStudioTab("cover");
              }}
            />
          )}

          {studioTab === "export" && (
            <div className="space-y-4">
              {/* Project Delivery Info + Client Link */}
              <div className="grid grid-cols-1 gap-4 rounded-2xl bento-card p-5 md:grid-cols-12">
                <div className="md:col-span-4 space-y-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    Studio Credit
                  </label>
                  <input
                    type="text"
                    value={project.studioName}
                    onChange={(e) =>
                      handleUpdateProject({ studioName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-900/10 bg-white/60 px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:focus:border-white/30"
                  />
                  <label className="block pt-1 text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    {locale === "th" ? "กลุ่มธุรกิจ (Mockups)" : "Industry Preset"}
                  </label>
                  <select
                    value={project.industryPreset ?? "universal"}
                    onChange={(e) =>
                      handleUpdateProject({
                        industryPreset: e.target.value as IndustryPreset,
                      })
                    }
                    className="w-full rounded-lg border border-slate-900/10 bg-white/60 px-3 py-2 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    {INDUSTRY_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {locale === "th" ? p.labelTh : p.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4 space-y-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                    Description
                  </label>
                  <textarea
                    rows={4}
                    value={project.description}
                    onChange={(e) =>
                      handleUpdateProject({ description: e.target.value })
                    }
                    className="w-full resize-none rounded-lg border border-slate-900/10 bg-white/60 px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:focus:border-white/30"
                  />
                </div>

                <div className="md:col-span-4 flex flex-col justify-between rounded-xl bento-subcard p-4 space-y-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                      CLIENT PORTAL LINK
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-[#B4B8C2] break-all">
                      {shareUrl
                        ? shareUrl
                        : locale === "th"
                        ? "กดปุ่ม \"ส่งลิงก์\" เพื่อสร้างหน้าเว็บส่งให้ลูกค้าเปิดดูและโหลดไฟล์"
                        : "Generate a private client portal link."}
                    </p>
                  </div>
                  {shareUrl ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(shareUrl);
                          setCopiedLink(true);
                          window.setTimeout(() => setCopiedLink(false), 1800);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-900/10 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9]"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedLink ? "Copied" : "Copy Link"}</span>
                      </button>
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#111316] py-1.5 text-xs font-medium text-white dark:bg-white dark:text-[#111316]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Portal</span>
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleShareClientLink}
                      disabled={sharing}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#111316] py-2 text-xs font-medium text-white dark:bg-white dark:text-[#111316]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{locale === "th" ? "สร้างลิงก์ส่งลูกค้า" : "Create Client Link"}</span>
                    </button>
                  )}
                </div>
              </div>

              <ExportPanel
                options={exportOptions}
                locale={locale}
                accentColor={accentColor}
                exporting={exporting}
                progress={exportProgress}
                onChangeOptions={(patch) =>
                  setExportOptions((prev) => ({ ...prev, ...patch }))
                }
                onExportZip={handleExportZip}
                onExportPdfDeck={handleExportPdfDeck}
                onExportPdfSheet={handleExportPdfSheet}
              />
            </div>
          )}
      </div>

      {/* Chapter Footer Navigation */}
      {isBookChapter(studioTab) && (
        <div className="flex items-center justify-between rounded-2xl bento-card px-4 py-3">
          <button
            type="button"
            disabled={activeStepIdx <= 0}
            onClick={() =>
              activeStepIdx > 0 &&
              setStudioTab(BOOK_CHAPTERS[activeStepIdx - 1].id)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-4 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] disabled:opacity-40 dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{locale === "th" ? "หมวดก่อนหน้า" : "Previous"}</span>
          </button>

          <span className="font-mono text-[11px] text-slate-400 dark:text-[#787D87]">
            {BOOK_CHAPTERS[activeStepIdx]?.num} / 06 · {BOOK_CHAPTERS[activeStepIdx]?.label}
          </span>

          <button
            type="button"
            onClick={() =>
              activeStepIdx < BOOK_CHAPTERS.length - 1
                ? setStudioTab(BOOK_CHAPTERS[activeStepIdx + 1].id)
                : setStudioTab("export")
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111316] px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-[#111316]"
          >
            <span>
              {activeStepIdx < BOOK_CHAPTERS.length - 1
                ? `${locale === "th" ? "หมวดถัดไป:" : "Next:"} ${
                    BOOK_CHAPTERS[activeStepIdx + 1].label
                  }`
                : locale === "th"
                ? "ไปหน้า Export & ส่งลูกค้า"
                : "Go to Export"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Save-before-close confirmation modal */}
      {showCloseModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => !saving && setShowCloseModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-900/10 bg-white p-5 shadow-2xl dark:border-white/12 dark:bg-[#16181D] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
                {locale === "th"
                  ? "บันทึกงานก่อนปิดหรือไม่?"
                  : "Save project before closing?"}
              </h3>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-[#8E929B]">
                {locale === "th"
                  ? `คุณกำลังจะปิดงาน "${project.brandName}" หากไม่บันทึก การแก้ไขล่าสุดจะไม่ถูกเก็บใน History`
                  : `You are about to close "${project.brandName}". Save to keep your latest edits in History and on your device.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowCloseModal(false)}
                className="rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
              >
                {locale === "th" ? "ยกเลิก" : "Cancel"}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleCloseProject}
                className="rounded-xl border border-rose-500/25 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-400"
              >
                {locale === "th" ? "ปิดโดยไม่เซฟ" : "Discard & Close"}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAndClose()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111316] px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#111316]"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{locale === "th" ? "เซฟแล้วปิดงาน" : "Save & Close"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
