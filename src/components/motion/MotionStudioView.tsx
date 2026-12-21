"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CloudDownload,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Music,
  Play,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import type { Locale } from "@/lib/settings";
import {
  buildBrandPalette,
  extractColorsFromImage,
  updateColorHex,
} from "@/lib/brand/color-engine";
import { createHaksaRoasteryProject } from "@/lib/brand/haksa-preset";
import {
  loadImageElement,
  processUploadedLogo,
} from "@/lib/brand/logo-processor";
import {
  MOTION_FONT_PRESETS,
  ensureGoogleFontLoaded,
  loadCustomBrandFont,
  type MotionAspectRatio,
} from "@/lib/brand/motion-engine";
import {
  MOTION_PRESETS,
  type MotionPresetId,
} from "@/lib/brand/motion-presets";
import type { BrandProject } from "@/lib/brand/types";
import { extractPdfBrandBook } from "@/lib/motion/pdf-extractor";
import {
  DEFAULT_ADVANCED_FX,
  classifyAssetCategory,
  type AdvancedMotionFx,
  type CuratedAssetCategory,
  type CuratedBrandAsset,
} from "@/lib/motion/types";
import { AdvancedMotionFxPanel } from "@/components/motion/AdvancedMotionFxPanel";
import type { BespokeAiComposition } from "@/lib/motion/bespoke-compiler";
import { MotionReelTab } from "@/components/brand/MotionReelTab";

interface MotionStudioViewProps {
  locale: Locale;
}

const CATEGORY_CYCLE: CuratedAssetCategory[] = [
  "mockup",
  "brand-comm",
  "graphic-element",
  "secondary-logo",
  "logo",
];

const CATEGORY_LABELS: Record<CuratedAssetCategory, { th: string; en: string }> = {
  logo: { th: "Logo หลัก", en: "Logo" },
  "secondary-logo": { th: "Logo รอง", en: "Submark" },
  "graphic-element": { th: "Graphic", en: "Graphic" },
  "brand-comm": { th: "Brand Comm", en: "Brand Comm" },
  mockup: { th: "Mockup", en: "Mockup" },
};

const DURATION_OPTIONS = [6, 8, 10, 12, 15, 20, 30];

function isLogoFilename(name: string): boolean {
  return /logo|mark|icon|symbol/i.test(name);
}

async function downscaleDataUrlForAi(
  dataUrl: string | undefined,
  maxDim = 640,
  quality = 0.72
): Promise<string | undefined> {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return dataUrl;
  // Already small enough (< 120 KB)
  if (dataUrl.length < 120_000 && !dataUrl.startsWith("data:image/svg")) {
    return dataUrl;
  }
  try {
    const img = await loadImageElement(dataUrl);
    const natW = img.naturalWidth || img.width || 512;
    const natH = img.naturalHeight || img.height || 512;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return undefined;
  }
}

async function readFileAsDataUrl(file: File): Promise<string> {
  if (file.name.toLowerCase().endsWith(".svgz")) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
    let svgText: string;
    if (isGzip && typeof DecompressionStream !== "undefined") {
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"));
      svgText = await new Response(stream).text();
    } else {
      svgText = new TextDecoder("utf-8").decode(bytes);
    }
    const enc = new TextEncoder().encode(svgText);
    let bin = "";
    for (let i = 0; i < enc.length; i += 0x8000) {
      bin += String.fromCharCode(...enc.subarray(i, i + 0x8000));
    }
    return `data:image/svg+xml;base64,${btoa(bin)}`;
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function buildStandaloneShowreelProject(params: {
  brandName: string;
  tagline: string;
  logo: BrandProject["logo"];
  palette: BrandProject["palette"];
  mockups: CuratedBrandAsset[];
  styleTags?: string[];
}): BrandProject {
  const customMockupPhotos: Record<string, string> = {};
  params.mockups
    .filter((m) => m.keep)
    .forEach((m, idx) => {
      customMockupPhotos[`asset-${idx + 1}`] = m.dataUrl;
    });

  return {
    brandName: params.brandName,
    tagline: params.tagline,
    description: "",
    studioName: "Bunjongkid",
    palette: params.palette,
    fontPairingId: "editorial-serif",
    logo: params.logo,
    customMockupPhotos,
    createdDate: new Date().toISOString().slice(0, 10),
    analysis: {
      overallScore: 95,
      metrics: [],
      summaryTh: "",
      summaryEn: "",
      suggestedTaglineTh: params.tagline,
      suggestedTaglineEn: params.tagline,
      recommendedFontId: "editorial-serif",
      styleTags:
        params.styleTags && params.styleTags.length >= 3
          ? params.styleTags
          : ["Craft", "Identity", "Modern", "Bold", "Timeless"],
    },
  };
}

export function MotionStudioView({ locale }: MotionStudioViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 2-stage workflow: "setup" (Import CI + Choose Preset & Duration) -> "result" (Showreel Preview & Export)
  const [stage, setStage] = useState<"setup" | "result">("setup");
  const [generationKey, setGenerationKey] = useState(0);

  // Imported Brand CI state (100% independent from Brand Kit)
  const [project, setProject] = useState<BrandProject | null>(null);
  const [mockups, setMockups] = useState<CuratedBrandAsset[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [brandKeywordsInput, setBrandKeywordsInput] = useState<string>(
    "Craft, Identity, Modern, Bold, Timeless"
  );

  // Selected Creation Mode (Bespoke AI Director vs Studio Preset), Aspect Ratio, Duration, Font, Advanced AE FX & BGM
  const [creationMode, setCreationMode] = useState<"bespoke" | "preset">("bespoke");
  const [creativeBrief, setCreativeBrief] = useState<string>("");
  const [clientGeminiKey, setClientGeminiKey] = useState<string>("");
  const [showKeyInput, setShowKeyInput] = useState<boolean>(false);
  const [bespokeComposition, setBespokeComposition] = useState<BespokeAiComposition | null>(null);
  const [generatingBespoke, setGeneratingBespoke] = useState<boolean>(false);
  const [presetId, setPresetId] = useState<MotionPresetId>("bento-swiss");
  const [advancedFx, setAdvancedFx] = useState<AdvancedMotionFx>(DEFAULT_ADVANCED_FX);
  const [aspectRatio, setAspectRatio] = useState<MotionAspectRatio>("4:5");
  const [durationSec, setDurationSec] = useState<number>(10);
  const [fontFamily, setFontFamily] = useState<string>("Kanit");
  const [customFontLabel, setCustomFontLabel] = useState<string | null>(null);
  const [customFontDataUrl, setCustomFontDataUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl && audioUrl.startsWith("blob:")) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  // Drive & Upload states
  const [driveUrl, setDriveUrl] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncMockupsToProject = useCallback(
    (nextMockups: CuratedBrandAsset[]) => {
      setMockups(nextMockups);
      setProject((prev) => {
        if (!prev) return prev;
        const customMockupPhotos: Record<string, string> = {};
        nextMockups
          .filter((m) => m.keep)
          .forEach((m, idx) => {
            customMockupPhotos[`asset-${idx + 1}`] = m.dataUrl;
          });
        return { ...prev, customMockupPhotos };
      });
    },
    []
  );

  function toggleKeepAsset(id: string) {
    syncMockupsToProject(
      mockups.map((m) => (m.id === id ? { ...m, keep: !m.keep } : m))
    );
  }

  function cycleAssetCategory(id: string) {
    syncMockupsToProject(
      mockups.map((m) => {
        if (m.id !== id) return m;
        const nextIdx = (CATEGORY_CYCLE.indexOf(m.category) + 1) % CATEGORY_CYCLE.length;
        return { ...m, category: CATEGORY_CYCLE[nextIdx] };
      })
    );
  }

  // Load HAKSA ROASTERY sample from Google Drive CI
  async function handleLoadHaksaSample() {
    setErrorMsg(null);
    setNotice(null);
    setLoading(true);
    try {
      const haksa = await createHaksaRoasteryProject();
      const haksaMockups: CuratedBrandAsset[] = Object.entries(
        haksa.customMockupPhotos ?? {}
      ).map(([id, dataUrl]) => ({
        id,
        name: id,
        dataUrl,
        category: classifyAssetCategory(id),
        keep: true,
        source: "HAKSA CI",
      }));
      setProject(haksa);
      setMockups(haksaMockups);
      setBrandKeywordsInput("Craft, Mountain, Wild, Roast, Warmth");
      setSourceLabel("Google Drive · HAKSA ROASTERY");
      setNotice(
        locale === "th"
          ? "โหลดไฟล์ Brand CI ของ HAKSA ROASTERY เรียบร้อย — คัดเลือกภาพ/สไตล์แล้วกดสร้างวิดีโอได้เลย"
          : "Loaded HAKSA ROASTERY Brand CI — curate assets, pick a preset and click Generate"
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load HAKSA ROASTERY"
      );
    } finally {
      setLoading(false);
    }
  }

  // Handle Multi-File Local Upload (Logo + Mockup Images + Optional Font & BGM)
  async function handleFilesUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const allFiles = Array.from(fileList);

    // Auto-handle dropped font files (.ttf/.otf/.woff/.woff2)
    const fontFile = allFiles.find((f) => /\.(ttf|otf|woff2?)$/i.test(f.name));
    if (fontFile) {
      try {
        const [loaded, dataUrl] = await Promise.all([
          loadCustomBrandFont(fontFile),
          readFileAsDataUrl(fontFile),
        ]);
        setFontFamily(loaded.family);
        setCustomFontLabel(loaded.label);
        setCustomFontDataUrl(dataUrl);
      } catch {
        // Ignore font load error
      }
    }

    // Auto-handle dropped audio files (.mp3/.wav/.m4a/.ogg)
    const audioFile = allFiles.find(
      (f) => f.type.startsWith("audio/") || /\.(mp3|wav|m4a|ogg)$/i.test(f.name)
    );
    if (audioFile) {
      setAudioUrl(URL.createObjectURL(audioFile));
      setAudioName(audioFile.name);
      void readFileAsDataUrl(audioFile).then(setAudioDataUrl).catch(() => {});
    }

    // Auto-handle dropped PDF Brand Book files (.pdf)
    const pdfFile = allFiles.find(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
    );
    let extractedPdfAssets: CuratedBrandAsset[] = [];
    let pdfTagline: string | undefined;
    let pdfKeywords: string[] = [];
    if (pdfFile) {
      setLoading(true);
      try {
        const extracted = await extractPdfBrandBook(pdfFile, pdfFile.name, 60);
        extractedPdfAssets = extracted.pages;
        pdfTagline = extracted.extractedTagline;
        pdfKeywords = extracted.extractedKeywords;
      } catch {
        // Non-fatal if PDF fails
      } finally {
        setLoading(false);
      }
    }

    const files = allFiles.filter(
      (f) => f.type.startsWith("image/") || /\.(svgz?|png|jpe?g|webp)$/i.test(f.name)
    );
    if (files.length === 0) {
      if (extractedPdfAssets.length > 0) {
        if (project) {
          const next = [...mockups, ...extractedPdfAssets].slice(0, 60);
          syncMockupsToProject(next);
        } else {
          // Promote first PDF page as cover/logo fallback until user uploads a logo
          const firstBlob = await (await fetch(extractedPdfAssets[0].dataUrl)).blob();
          const coverFile = new File([firstBlob], "brand-cover.jpg", { type: "image/jpeg" });
          const logo = await processUploadedLogo(coverFile);
          const img = await loadImageElement(logo.variants.full);
          const palette = buildBrandPalette(extractColorsFromImage(img, 5));
          const brandTitle =
            pdfFile?.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim() ||
            "Brand Showcase";
          setMockups(extractedPdfAssets);
          if (pdfKeywords.length >= 3) setBrandKeywordsInput(pdfKeywords.join(", "));
          setProject(
            buildStandaloneShowreelProject({
              brandName: brandTitle,
              tagline: pdfTagline || "Visual Identity Showreel",
              logo,
              palette,
              mockups: extractedPdfAssets,
              styleTags: pdfKeywords,
            })
          );
          setSourceLabel(`PDF Brand Book · ${extractedPdfAssets.length} หน้า`);
        }
        setNotice(
          locale === "th"
            ? `แตกหน้า PDF Brand Book สำเร็จ (${extractedPdfAssets.length} หน้า) — ติ๊กเลือกหน้าที่ต้องการเก็บได้เลย`
            : `Extracted ${extractedPdfAssets.length} pages from PDF Brand Book`
        );
        return;
      }
      if (fontFile || audioFile) {
        setNotice(
          locale === "th"
            ? `เพิ่ม${fontFile ? `ฟอนต์ "${fontFile.name}"` : ""}${fontFile && audioFile ? " และ" : ""}${audioFile ? `เพลง "${audioFile.name}"` : ""} เรียบร้อย`
            : "Added font / audio asset"
        );
        return;
      }
      setErrorMsg(
        locale === "th"
          ? "กรุณาเลือกไฟล์รูปภาพ, โลโก้, PDF Brand Book, ฟอนต์ หรือเพลง"
          : "Please upload logo, image, PDF Brand Book, font, or audio files"
      );
      return;
    }

    setErrorMsg(null);
    setNotice(null);
    setLoading(true);

    try {
      // Pick best logo candidate among uploaded files if no project exists yet (or if a file clearly looks like a logo)
      const explicitLogo =
        files.find((f) => isLogoFilename(f.name) && /\.(svgz?|png)$/i.test(f.name)) ||
        files.find((f) => isLogoFilename(f.name)) ||
        (!project ? files.find((f) => /\.(svgz?|png)$/i.test(f.name)) || files[0] : undefined);

      const remainingFiles = files.filter((f) => f !== explicitLogo);
      const addedMockups: CuratedBrandAsset[] = [
        ...(await Promise.all(
          remainingFiles.slice(0, 48).map(async (f, i) => ({
            id: `upload-${Date.now()}-${i}`,
            name: f.name,
            dataUrl: await readFileAsDataUrl(f),
            category: classifyAssetCategory(f.name),
            keep: true,
            source: "Local Upload",
          }))
        )),
        ...extractedPdfAssets,
      ];

      if (explicitLogo) {
        const logo = await processUploadedLogo(explicitLogo);
        const img = await loadImageElement(logo.variants.full);
        const extracted = extractColorsFromImage(img, 5);
        const palette = buildBrandPalette(extracted);
        const guessedName =
          explicitLogo.name
            .replace(/\.[^.]+$/, "")
            .replace(/logo|primary|final|ci|brand/gi, "")
            .replace(/[-_]+/g, " ")
            .trim()
            .replace(/\b\w/g, (c) => c.toUpperCase()) ||
          project?.brandName ||
          "Brand Showcase";

        const nextMockups = [...addedMockups, ...mockups].slice(0, 60);
        setMockups(nextMockups);
        if (pdfKeywords.length >= 3) setBrandKeywordsInput(pdfKeywords.join(", "));
        setProject(
          buildStandaloneShowreelProject({
            brandName: guessedName,
            tagline: pdfTagline || project?.tagline || "Visual Identity Showreel",
            logo,
            palette,
            mockups: nextMockups,
            styleTags: pdfKeywords,
          })
        );
        setSourceLabel(
          locale === "th"
            ? `ไฟล์จากเครื่อง (${files.length} ไฟล์)`
            : `Local files (${files.length})`
        );
        setNotice(
          locale === "th"
            ? `นำเข้าสำเร็จ · โลโก้ "${explicitLogo.name}" + ภาพประกอบ ${nextMockups.length} ภาพ (สกัดคู่สีให้อัตโนมัติ)`
            : `Imported logo "${explicitLogo.name}" + ${nextMockups.length} mockup assets`
        );
      } else if (project) {
        // Append uploaded images as mockups to existing brand
        const nextMockups = [...mockups, ...addedMockups].slice(0, 60);
        syncMockupsToProject(nextMockups);
        setNotice(
          locale === "th"
            ? `เพิ่มภาพ Mockup ${addedMockups.length} ภาพเข้าโปรเจกต์เรียบร้อย`
            : `Added ${addedMockups.length} mockup photos`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "th"
          ? "ไม่สามารถอ่านไฟล์ที่อัปโหลดได้"
          : "Could not process uploaded files"
      );
    } finally {
      setLoading(false);
    }
  }

  // Promote any uploaded mockup image to be the Logo
  async function handleSetMockupAsLogo(item: CuratedBrandAsset) {
    if (!project) return;
    setLoading(true);
    try {
      const res = await fetch(item.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], item.name || "logo.png", {
        type: blob.type || "image/png",
      });
      const logo = await processUploadedLogo(file);
      const img = await loadImageElement(logo.variants.full);
      const palette = buildBrandPalette(extractColorsFromImage(img, 5));
      setProject((prev) => (prev ? { ...prev, logo, palette } : prev));
    } finally {
      setLoading(false);
    }
  }

  // Handle Google Drive Folder / File URL Import
  async function handleImportFromDrive(e: React.FormEvent) {
    e.preventDefault();
    if (!driveUrl.trim()) return;
    setErrorMsg(null);
    setNotice(null);
    setLoading(true);

    try {
      const res = await fetch("/api/motion/drive-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: driveUrl.trim() }),
      });
      const json = (await res.json()) as {
        error?: string;
        kind?: "haksa-preset" | "brandkit" | "assets" | "pdf-only";
        project?: BrandProject;
        brandName?: string;
        logoDataUrl?: string;
        logoName?: string;
        secondaryLogoDataUrl?: string;
        secondaryLogoName?: string;
        fontDataUrl?: string;
        fontName?: string;
        pdfDataUrl?: string;
        pdfName?: string;
        mockupDataUrls?: string[];
        mockupNames?: string[];
        mockupCategories?: CuratedAssetCategory[];
        scannedCount?: number;
        scannedFolders?: number;
      };

      if (!res.ok) {
        throw new Error(json.error || "Failed to import from Google Drive");
      }

      if (json.kind === "haksa-preset") {
        await handleLoadHaksaSample();
        return;
      }

      if (json.kind === "brandkit" && json.project) {
        const importedMockups: CuratedBrandAsset[] = Object.entries(
          json.project.customMockupPhotos ?? {}
        ).map(([id, dataUrl]) => ({
          id,
          name: id,
          dataUrl,
          category: classifyAssetCategory(id),
          keep: true,
          source: "BrandKit",
        }));
        setProject(json.project);
        setMockups(importedMockups);
        setSourceLabel(`Google Drive · ${json.project.brandName}`);
        setNotice(
          locale === "th"
            ? `ดึงข้อมูล "${json.project.brandName}" จาก Google Drive สำเร็จ`
            : `Imported "${json.project.brandName}" from Google Drive`
        );
        return;
      }

      if (json.kind === "pdf-only" && json.pdfDataUrl) {
        const pdfRes = await extractPdfBrandBook(
          json.pdfDataUrl,
          json.pdfName || "Brand-Guideline.pdf",
          60
        );
        if (pdfRes.pages.length === 0) {
          throw new Error("ไม่สามารถแตกหน้าไฟล์ PDF จาก Google Drive ได้");
        }
        const firstBlob = await (await fetch(pdfRes.pages[0].dataUrl)).blob();
        const coverFile = new File([firstBlob], "brand-cover.jpg", { type: "image/jpeg" });
        const logo = await processUploadedLogo(coverFile);
        const img = await loadImageElement(logo.variants.full);
        const palette = buildBrandPalette(extractColorsFromImage(img, 5));
        const effectiveName = (
          json.brandName ||
          json.pdfName?.replace(/\.pdf$/i, "") ||
          "Brand Showcase"
        ).trim();
        setMockups(pdfRes.pages);
        if (pdfRes.extractedKeywords.length >= 3) {
          setBrandKeywordsInput(pdfRes.extractedKeywords.join(", "));
        }
        setProject(
          buildStandaloneShowreelProject({
            brandName: effectiveName,
            tagline: pdfRes.extractedTagline || "Visual Identity Showreel",
            logo,
            palette,
            mockups: pdfRes.pages,
            styleTags: pdfRes.extractedKeywords,
          })
        );
        setSourceLabel(`Google Drive PDF · ${pdfRes.pages.length}/${pdfRes.totalPages} หน้า`);
        setNotice(
          locale === "th"
            ? `แตกหน้า PDF Brand Guideline ครบทุกหน้า (${pdfRes.pages.length}/${pdfRes.totalPages} หน้า) — เลือกหน้าที่ต้องการเก็บหรือตั้งโลโก้ได้เลย`
            : `Extracted all ${pdfRes.pages.length}/${pdfRes.totalPages} pages from Google Drive PDF`
        );
        return;
      }

      if (json.kind === "assets" && json.logoDataUrl) {
        const blobRes = await fetch(json.logoDataUrl);
        const blob = await blobRes.blob();
        const logoFile = new File([blob], json.logoName || "drive-logo.png", {
          type: blob.type || "image/png",
        });
        const logo = await processUploadedLogo(logoFile);
        const img = await loadImageElement(logo.variants.full);
        const palette = buildBrandPalette(extractColorsFromImage(img, 5));
        const effectiveName = (json.brandName || "Brand Showcase").trim();

        let secondaryLogo: BrandProject["secondaryLogo"];
        if (json.secondaryLogoDataUrl) {
          try {
            const secBlob = await (await fetch(json.secondaryLogoDataUrl)).blob();
            const secFile = new File(
              [secBlob],
              json.secondaryLogoName || "drive-secondary.png",
              { type: secBlob.type || "image/png" }
            );
            secondaryLogo = await processUploadedLogo(secFile);
          } catch {
            // Optional secondary logo
          }
        }

        if (json.fontDataUrl && json.fontName) {
          try {
            const fontBlob = await (await fetch(json.fontDataUrl)).blob();
            const fontFile = new File([fontBlob], json.fontName, {
              type: fontBlob.type || "font/ttf",
            });
            const loaded = await loadCustomBrandFont(fontFile);
            setFontFamily(loaded.family);
            setCustomFontLabel(loaded.label);
            setCustomFontDataUrl(json.fontDataUrl);
          } catch {
            // Optional font
          }
        }

        let drivePdfAssets: CuratedBrandAsset[] = [];
        let drivePdfTotal = 0;
        let drivePdfTagline: string | undefined;
        let drivePdfKeywords: string[] = [];
        if (json.pdfDataUrl) {
          try {
            const pdfRes = await extractPdfBrandBook(
              json.pdfDataUrl,
              json.pdfName || "Brand-Book.pdf",
              60
            );
            drivePdfAssets = pdfRes.pages;
            drivePdfTotal = pdfRes.totalPages;
            drivePdfTagline = pdfRes.extractedTagline;
            drivePdfKeywords = pdfRes.extractedKeywords;
          } catch {
            // Optional PDF extraction
          }
        }

        const driveMockups: CuratedBrandAsset[] = [
          ...(json.mockupDataUrls ?? []).map((dataUrl, idx) => ({
            id: `drive-${idx + 1}`,
            name: json.mockupNames?.[idx] || `CI Page ${idx + 1}`,
            dataUrl,
            category:
              json.mockupCategories?.[idx] ||
              classifyAssetCategory(json.mockupNames?.[idx] || ""),
            keep: true,
            source: "Google Drive",
          })),
          ...drivePdfAssets,
        ].slice(0, 60);

        const builtProject = buildStandaloneShowreelProject({
          brandName: effectiveName,
          tagline: drivePdfTagline || "Visual Identity Showreel",
          logo,
          palette,
          mockups: driveMockups,
          styleTags: drivePdfKeywords,
        });
        if (secondaryLogo) builtProject.secondaryLogo = secondaryLogo;
        if (drivePdfKeywords.length >= 3) {
          setBrandKeywordsInput(drivePdfKeywords.join(", "));
        }

        setMockups(driveMockups);
        setProject(builtProject);
        setSourceLabel(`Google Drive · ${effectiveName}`);
        setNotice(
          locale === "th"
            ? `ดึงไฟล์ CI จาก Google Drive สำเร็จ · "${effectiveName}" (โลโก้ + ${driveMockups.length} หน้า/Mockup${drivePdfTotal > 0 ? ` · PDF ครบ ${drivePdfAssets.length}/${drivePdfTotal} หน้า` : ""}${json.fontName ? ` + ฟอนต์ ${json.fontName}` : ""}${json.scannedFolders ? ` จาก ${json.scannedFolders} โฟลเดอร์` : ""})`
            : `Imported "${effectiveName}" from Google Drive (Logo + ${driveMockups.length} CI pages/mockups)`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "th"
          ? "ไม่สามารถดึงไฟล์จาก Google Drive ได้"
          : "Could not import from Google Drive"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateMotion() {
    if (!project) return;
    setErrorMsg(null);
    const parsedTags = brandKeywordsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    if (parsedTags.length >= 3) {
      setProject((prev) =>
        prev
          ? {
              ...prev,
              analysis: prev.analysis
                ? { ...prev.analysis, styleTags: parsedTags }
                : prev.analysis,
            }
          : prev
      );
    }

    if (creationMode === "bespoke") {
      setGeneratingBespoke(true);
      try {
        const keptAssets = mockups.filter((m) => m.keep).slice(0, 10);
        const [compactLogoUrl, compactAssets] = await Promise.all([
          downscaleDataUrlForAi(project.logo?.variants?.full, 512, 0.78),
          Promise.all(
            keptAssets.map(async (a) => ({
              name: a.name,
              dataUrl:
                (await downscaleDataUrlForAi(a.dataUrl, 512, 0.7)) || "",
              category: a.category,
            }))
          ),
        ]);
        const rawSvg = project.logo?.isSvg
          ? project.logo.rawSvg || project.logo.variants?.svgFull
          : undefined;
        // Skip oversized raw SVG markup (>120KB) so Vercel 4.5MB body limit is never exceeded
        const safeSvgMarkup =
          rawSvg && rawSvg.length <= 120_000 ? rawSvg : undefined;

        const res = await fetch("/api/motion/bespoke-director", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brandName: project.brandName,
            tagline: project.tagline,
            palette: project.palette,
            values: parsedTags.length >= 3 ? parsedTags : project.analysis?.styleTags ?? [],
            aspectRatio,
            durationSec,
            headingFont: fontFamily,
            logoDataUrl: compactLogoUrl,
            logoSvgMarkup: safeSvgMarkup,
            ciAssets: compactAssets.filter((a) => Boolean(a.dataUrl)),
            creativeBrief: creativeBrief.trim() || undefined,
            clientApiKey: clientGeminiKey.trim() || undefined,
          }),
        });
        const rawText = await res.text();
        let json: { composition?: BespokeAiComposition; error?: string } = {};
        try {
          json = JSON.parse(rawText) as {
            composition?: BespokeAiComposition;
            error?: string;
          };
        } catch {
          throw new Error(
            res.status === 413
              ? "ขนาดไฟล์ที่ส่งให้ AI ใหญ่เกินไป กรุณาลดจำนวนภาพหรือใช้ไฟล์ที่เล็กลง"
              : `เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`
          );
        }
        if (!res.ok || !json.composition) {
          throw new Error(json.error || "ไม่สามารถสร้าง Bespoke AI Showreel ได้");
        }
        setBespokeComposition(json.composition);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างให้ AI ออกแบบวิดีโอ"
        );
        setGeneratingBespoke(false);
        return;
      } finally {
        setGeneratingBespoke(false);
      }
    } else {
      setBespokeComposition(null);
    }

    setGenerationKey((k) => k + 1);
    setStage("result");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      const mainEl = document.querySelector("main");
      if (mainEl) mainEl.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // --- RESULT STAGE: Live Showreel Player & HD Export ---
  if (stage === "result" && project) {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setStage("setup")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#E2E4E9] dark:hover:bg-white/[0.06]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {locale === "th" ? "เปลี่ยนไฟล์ / ตั้งค่าใหม่" : "Change CI / Setup"}
              </span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white/80 p-1 dark:border-white/10 dark:bg-white/[0.06]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.full}
                  alt={project.brandName}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  {project.brandName}
                </p>
                <p className="truncate font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                  {sourceLabel || "Brand CI Showreel"} · {durationSec}s · {aspectRatio}
                </p>
              </div>
            </div>
          </div>

          <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            {locale === "th" ? "SHOWREEL READY" : "SHOWREEL READY"}
          </span>
        </div>

        <MotionReelTab
          project={project}
          locale={locale}
          curatedAssets={mockups.filter((m) => m.keep)}
          initialPresetId={presetId}
          initialAdvancedFx={advancedFx}
          initialBespokeComposition={bespokeComposition}
          initialClientApiKey={clientGeminiKey}
          initialAspectRatio={aspectRatio}
          initialDurationSec={durationSec}
          initialFontFamily={fontFamily}
          initialFontLabel={customFontLabel ?? undefined}
          initialFontDataUrl={customFontDataUrl}
          initialAudioUrl={audioUrl}
          initialAudioDataUrl={audioDataUrl}
          initialAudioName={audioName}
          generationKey={generationKey}
          onBackToSetup={() => setStage("setup")}
        />
      </section>
    );
  }

  // --- SETUP STAGE: 1. Import Existing Brand CI -> 2. Choose Preset & Duration -> 3. Generate ---
  return (
    <section className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,.svgz,.png,.jpg,.jpeg,.webp,.pdf,.ttf,.otf,.woff,.woff2,.mp3,.wav,.m4a,.ogg,image/*,audio/*,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFilesUpload(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const [loaded, dataUrl] = await Promise.all([
              loadCustomBrandFont(f),
              readFileAsDataUrl(f),
            ]);
            setFontFamily(loaded.family);
            setCustomFontLabel(loaded.label);
            setCustomFontDataUrl(dataUrl);
          } catch {
            setErrorMsg("Could not load font file");
          }
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setAudioUrl(URL.createObjectURL(f));
          setAudioName(f.name);
          void readFileAsDataUrl(f).then(setAudioDataUrl).catch(() => {});
        }}
      />

      {/* Intro Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bento-card px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111316] text-white dark:bg-white dark:text-[#111316]">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              {locale === "th"
                ? "Brand Motion Showreel Generator"
                : "Brand Motion Showreel Generator"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? "นำเข้าไฟล์ Brand CI ที่ทำเสร็จแล้ว (จากเครื่องหรือ Google Drive) → เลือกสไตล์และความยาวคลิป → กดสร้างวิดีโอพรีเซนต์ผลงาน"
                : "Import finished Brand CI files or a Google Drive folder → pick a motion preset & duration → generate your showreel"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleLoadHaksaSample()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-500/10 px-3.5 py-2 text-xs font-medium text-orange-700 transition hover:bg-orange-500/15 disabled:opacity-50 dark:text-orange-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            {locale === "th"
              ? "ลองโหลดตัวอย่าง HAKSA ROASTERY"
              : "Try HAKSA ROASTERY Sample"}
          </span>
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <p className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* STEP 1: IMPORT BRAND CI FILES OR GOOGLE DRIVE LINK */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bento-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-[#9DA2AE]">
                {locale === "th"
                  ? "STEP 01 · นำเข้าไฟล์งาน Brand CI"
                  : "STEP 01 · IMPORT BRAND CI"}
              </p>
              {sourceLabel && (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                  {sourceLabel}
                </span>
              )}
            </div>

            {/* 1A. Google Drive URL Form */}
            <form onSubmit={handleImportFromDrive} className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                {locale === "th"
                  ? "ก. ดึงจากลิงก์ Google Drive (โฟลเดอร์งาน CI หรือไฟล์โลโก้)"
                  : "A. Load from Google Drive Folder or File URL"}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="url"
                    value={driveUrl}
                    onChange={(e) => setDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full rounded-xl border border-slate-900/10 bg-white/60 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:placeholder:text-[#6B707B] dark:focus:border-white/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !driveUrl.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#111316] px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#111316]"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CloudDownload className="h-3.5 w-3.5" />
                  )}
                  <span>{locale === "th" ? "ดึงจาก Drive" : "Import Drive"}</span>
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-slate-400">
              <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
              <span>{locale === "th" ? "หรือ" : "OR"}</span>
              <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
            </div>

            {/* 1B. Local Multi-File Drag & Drop */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-[#E2E4E9]">
                {locale === "th"
                  ? "ข. โยนไฟล์งาน Brand CI จากเครื่อง (เลือกได้หลายไฟล์พร้อมกัน)"
                  : "B. Drop or Upload Local Brand CI Files (Multiple files supported)"}
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleFilesUpload(e.dataTransfer.files);
                }}
                className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-7 text-center transition ${
                  dragOver
                    ? "border-slate-900 bg-slate-900/[0.04] dark:border-white dark:bg-white/[0.06]"
                    : "border-slate-900/15 hover:border-slate-900/35 dark:border-white/15 dark:hover:border-white/35"
                }`}
              >
                {loading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                ) : (
                  <>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-900/10 bg-slate-900/[0.03] text-slate-700 transition group-hover:scale-105 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8]">
                      <Upload className="h-4 w-4" />
                    </div>
                    <p className="mt-2.5 text-xs font-medium text-slate-800 dark:text-[#F5F6F8]">
                      {locale === "th"
                        ? "ลากไฟล์โลโก้ + ภาพ Mockup / Brand Guidelines มาวางที่นี่"
                        : "Drop Logo + Mockup / Brand Guideline images here"}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-400 dark:text-[#787D87]">
                      SVG · PNG · JPG · WEBP · PDF Brand Book · TTF/OTF · MP3/WAV
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* 1C. Detected Brand CI Summary (Editable before generating) */}
            {project && (
              <div className="space-y-3 rounded-2xl bento-subcard p-4">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-900/10 bg-white p-2 dark:border-white/10 dark:bg-[#111316]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.logo.variants.full}
                        alt={project.brandName}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[8px] font-bold ${
                        project.logo.isSvg
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.08] dark:text-[#9DA2AE]"
                      }`}
                    >
                      {project.logo.isSvg ? "SVG VECTOR" : "PNG 3D"}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400">
                        Brand Name
                      </label>
                      <input
                        type="text"
                        value={project.brandName}
                        onChange={(e) =>
                          setProject((prev) =>
                            prev ? { ...prev, brandName: e.target.value } : prev
                          )
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-900/10 bg-white/70 px-2.5 py-1 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400">
                        Tagline
                      </label>
                      <input
                        type="text"
                        value={project.tagline}
                        onChange={(e) =>
                          setProject((prev) =>
                            prev ? { ...prev, tagline: e.target.value } : prev
                          )
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-900/10 bg-white/70 px-2.5 py-1 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Editable Color Palette Swatches */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-mono uppercase text-slate-400">
                    {locale === "th"
                      ? "คู่สีแบรนด์ที่สกัดได้ (คลิกเพื่อปรับสี)"
                      : "EXTRACTED BRAND PALETTE (CLICK TO EDIT)"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {project.palette.map((c) => (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white/60 px-2 py-1 text-[10px] font-mono dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <input
                          type="color"
                          value={c.hex}
                          onChange={(e) => {
                            const updated = updateColorHex(c, e.target.value);
                            setProject((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    palette: prev.palette.map((p) =>
                                      p.id === c.id ? updated : p
                                    ),
                                  }
                                : prev
                            );
                          }}
                          className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="text-slate-700 dark:text-[#E2E4E9]">
                          {c.hex.toUpperCase()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Brand Communication Keywords (Editable before generating) */}
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400">
                    {locale === "th"
                      ? "คีย์เวิร์ด Brand Communication (คั่นด้วย ,)"
                      : "BRAND COMMUNICATION KEYWORDS (COMMA-SEPARATED)"}
                  </label>
                  <input
                    type="text"
                    value={brandKeywordsInput}
                    onChange={(e) => setBrandKeywordsInput(e.target.value)}
                    placeholder="Craft, Mountain, Wild, Roast, Warmth"
                    className="mt-1 w-full rounded-lg border border-slate-900/10 bg-white/70 px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </div>

                {/* Curated Asset Picker Grid (Keep / Cut / Category Switcher) */}
                {mockups.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-mono uppercase text-slate-400">
                        {locale === "th"
                          ? `คัดเลือกไฟล์ CI ที่จะนำเข้าวิดีโอ (เก็บ ${mockups.filter((m) => m.keep).length} / ${mockups.length} ชิ้น)`
                          : `CURATE CI ASSETS (KEEPING ${mockups.filter((m) => m.keep).length} / ${mockups.length})`}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            syncMockupsToProject(mockups.map((m) => ({ ...m, keep: true })))
                          }
                          className="text-[10px] font-medium text-slate-500 underline hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                        >
                          {locale === "th" ? "เก็บทั้งหมด" : "Keep All"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            syncMockupsToProject(mockups.map((m) => ({ ...m, keep: false })))
                          }
                          className="text-[10px] font-medium text-slate-400 underline hover:text-rose-500 dark:text-[#787D87] dark:hover:text-rose-400"
                        >
                          {locale === "th" ? "ตัดออกทั้งหมด" : "Cut All"}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {mockups.map((item) => (
                        <div
                          key={item.id}
                          className={`group relative overflow-hidden rounded-xl border transition ${
                            item.keep
                              ? "border-emerald-500/45 bg-white dark:bg-[#111316]"
                              : "border-slate-900/10 opacity-45 grayscale dark:border-white/10"
                          }`}
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-white/[0.04]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.dataUrl}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                            {/* Keep / Cut Toggle Pill */}
                            <button
                              type="button"
                              onClick={() => toggleKeepAsset(item.id)}
                              className={`absolute top-1.5 right-1.5 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold shadow-xs transition ${
                                item.keep
                                  ? "bg-emerald-600 text-white"
                                  : "bg-black/75 text-white/80"
                              }`}
                            >
                              {item.keep
                                ? locale === "th"
                                  ? "✓ เก็บ"
                                  : "✓ Keep"
                                : locale === "th"
                                ? "✕ ตัดออก"
                                : "✕ Cut"}
                            </button>
                            <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => void handleSetMockupAsLogo(item)}
                                className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-white hover:bg-black"
                              >
                                {locale === "th" ? "ตั้งเป็นโลโก้" : "Set Logo"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  syncMockupsToProject(
                                    mockups.filter((m) => m.id !== item.id)
                                  )
                                }
                                title="Remove"
                                className="rounded bg-rose-600/90 p-1 text-white hover:bg-rose-600"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                            <span className="truncate text-[10px] text-slate-600 dark:text-[#B4B8C2]">
                              {item.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => cycleAssetCategory(item.id)}
                              title={
                                locale === "th"
                                  ? "คลิกเพื่อเปลี่ยนหมวดหมู่"
                                  : "Click to change category"
                              }
                              className="shrink-0 rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[8px] font-semibold text-slate-600 hover:bg-slate-900/15 dark:bg-white/[0.08] dark:text-[#C8CCD4]"
                            >
                              {locale === "th"
                                ? CATEGORY_LABELS[item.category].th
                                : CATEGORY_LABELS[item.category].en}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* STEP 2 & 3: CHOOSE PRESET, RATIO, DURATION & GENERATE */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bento-card p-5 space-y-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-[#9DA2AE]">
              {locale === "th"
                ? "STEP 02 · เลือกสไตล์ Motion & ความยาวคลิป"
                : "STEP 02 · PRESET & VIDEO SETTINGS"}
            </p>

            {/* Creation Mode Switcher: Bespoke AI Brand-by-Brand vs Studio Presets */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/[0.05] p-1 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setCreationMode("bespoke")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  creationMode === "bespoke"
                    ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {locale === "th" ? "Bespoke AI เฉพาะแบรนด์" : "Bespoke AI Director"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCreationMode("preset")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  creationMode === "preset"
                    ? "bg-[#111316] text-white shadow-xs dark:bg-white dark:text-[#111316]"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>
                  {locale === "th" ? "Studio Presets + FX" : "Studio Presets"}
                </span>
              </button>
            </div>

            {creationMode === "bespoke" ? (
              <div className="space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-3.5 dark:border-emerald-400/25 dark:bg-emerald-400/[0.05]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {locale === "th"
                        ? "✨ AI Director ออกแบบใหม่แบรนด์ต่อแบรนด์ (ไม่ใช่เทมเพลต)"
                        : "✨ Bespoke AI Motion Director (Brand-by-Brand)"}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-slate-600 dark:text-[#A0A5B1]">
                      {locale === "th"
                        ? "วิเคราะห์ตัวตน โทนสี โลโก้ หน้า Brand Book และ Mockup จริง แล้วสร้าง Storyboard + โค้ด GSAP ใหม่ให้เข้ากับแบรนด์นี้โดยเฉพาะ พร้อมพิมพ์สั่งแก้เป็นภาษาไทยต่อได้"
                        : "Reads your real logo, Brand Book & mockups to design a bespoke storyboard & GSAP composition tailored to this brand, with live Chat-to-Edit."}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 dark:text-[#9DA2AE]">
                    {locale === "th"
                      ? "บรีฟเพิ่มเติมให้ AI (ไม่บังคับ — พิมพ์ภาษาไทยได้เลย)"
                      : "CREATIVE BRIEF FOR AI DIRECTOR (OPTIONAL)"}
                  </label>
                  <textarea
                    rows={2}
                    value={creativeBrief}
                    onChange={(e) => setCreativeBrief(e.target.value)}
                    placeholder={
                      locale === "th"
                        ? "เช่น อยากได้ฟีลอบอุ่นสไตล์ร้านกาแฟคราฟต์ จังหวะนุ่มๆ เน้นโชว์บรรยากาศร้านและหน้า CI ชัดๆ..."
                        : "e.g. Warm artisanal craft mood, slow editorial pacing, spotlight storefront mockups..."
                    }
                    className="mt-1 w-full rounded-xl border border-slate-900/10 bg-white/80 px-3 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowKeyInput((v) => !v)}
                    className="text-[10px] font-medium text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-400"
                  >
                    {showKeyInput
                      ? locale === "th"
                        ? "ซ่อนช่องใส่ Gemini API Key"
                        : "Hide Gemini API Key"
                      : locale === "th"
                      ? "ใส่ Gemini API Key (สำหรับโหมด Full Gemini Vision)"
                      : "Optional: Add Gemini API Key for Full Vision Codegen"}
                  </button>
                  <span className="font-mono text-[9px] text-slate-400">
                    {clientGeminiKey.trim() ? "✓ Key Ready" : "Smart Local DNA Fallback"}
                  </span>
                </div>

                {showKeyInput && (
                  <input
                    type="password"
                    value={clientGeminiKey}
                    onChange={(e) => setClientGeminiKey(e.target.value)}
                    placeholder="AIza... (ไม่ถูกบันทึกลงเซิร์ฟเวอร์ หรือใส่ GEMINI_API_KEY ใน .env.local)"
                    className="w-full rounded-lg border border-slate-900/10 bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-900 outline-none dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  />
                )}
              </div>
            ) : (
              <>
                {/* 5 Motion Style Presets with Live Video Previews */}
                <div className="space-y-2">
                  {MOTION_PRESETS.map((preset) => {
                    const active = presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setPresetId(preset.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition ${
                          active
                            ? "border-[#111316] bg-[#111316] text-white shadow-xs dark:border-white dark:bg-white dark:text-[#111316]"
                            : "border-slate-900/[0.08] text-slate-700 hover:bg-slate-900/[0.04] dark:border-white/[0.08] dark:text-[#E2E4E9] dark:hover:bg-white/[0.05]"
                        }`}
                      >
                        {/* Miniature Live Looping MP4 Preview */}
                        <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#0E1013] ring-1 ring-black/15 dark:ring-white/15">
                          <video
                            src={`/samples/previews/${preset.id}.mp4`}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold">
                              {locale === "th" ? preset.nameTh : preset.name}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] ${
                                active
                                  ? "bg-white/15 text-white dark:bg-black/10 dark:text-[#111316]"
                                  : "bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.08] dark:text-[#9DA2AE]"
                              }`}
                            >
                              {preset.reference}
                            </span>
                          </div>
                          <p
                            className={`mt-0.5 text-[10px] leading-snug line-clamp-2 ${
                              active
                                ? "text-white/75 dark:text-[#111316]/70"
                                : "text-slate-500 dark:text-[#8E929B]"
                            }`}
                          >
                            {locale === "th" ? preset.descTh : preset.descEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Advanced Custom After Effects FX Panel */}
                <AdvancedMotionFxPanel
                  value={advancedFx}
                  onChange={setAdvancedFx}
                  locale={locale}
                />
              </>
            )}

            {/* Aspect Ratio & Duration */}
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#9DA2AE]">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{locale === "th" ? "สัดส่วนวิดีโอ" : "Aspect Ratio"}</span>
                </label>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/[0.04] p-1 dark:bg-white/[0.05]">
                  {(["4:5", "9:16", "16:9"] as MotionAspectRatio[]).map(
                    (ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`rounded-lg py-1.5 font-mono text-[11px] font-medium transition ${
                          aspectRatio === ratio
                            ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                            : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                        }`}
                      >
                        {ratio}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#9DA2AE]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    {locale === "th" ? "ความยาวคลิป" : "Clip Duration"}
                  </span>
                </label>
                <div className="flex flex-wrap gap-1">
                  {DURATION_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDurationSec(sec)}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] font-medium transition ${
                        durationSec === sec
                          ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                          : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Brand Font & BGM Quick Selectors */}
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#9DA2AE]">
                    <Type className="h-3.5 w-3.5" />
                    <span>{locale === "th" ? "ฟอนต์แบรนด์" : "Brand Font"}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="text-[10px] font-medium text-slate-500 underline hover:text-slate-900 dark:text-[#9DA2AE] dark:hover:text-white"
                  >
                    + .TTF/.OTF
                  </button>
                </div>
                <select
                  value={customFontLabel ? "__custom__" : fontFamily}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "__custom__") return;
                    setCustomFontLabel(null);
                    setCustomFontDataUrl(null);
                    setFontFamily(val);
                    const opt = MOTION_FONT_PRESETS.find((f) => f.family === val);
                    if (opt) void ensureGoogleFontLoaded(opt);
                  }}
                  className="w-full rounded-xl border border-slate-900/10 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 outline-none dark:border-white/10 dark:text-white dark:[&>option]:bg-[#16181C]"
                >
                  {customFontLabel && (
                    <option value="__custom__">{customFontLabel}</option>
                  )}
                  {MOTION_FONT_PRESETS.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#9DA2AE]">
                  <Music className="h-3.5 w-3.5" />
                  <span>{locale === "th" ? "เพลงประกอบ (BGM)" : "Audio / BGM"}</span>
                </label>
                {audioName ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 px-2.5 py-1.5 text-xs dark:border-white/10">
                    <span className="truncate text-slate-700 dark:text-[#E2E4E9]">
                      {audioName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAudioUrl(null);
                        setAudioDataUrl(null);
                        setAudioName(null);
                      }}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-900/15 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-900/35 hover:text-slate-900 dark:border-white/15 dark:text-[#9DA2AE] dark:hover:border-white/35 dark:hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {locale === "th" ? "ใส่ไฟล์เสียง .MP3/.WAV" : "Upload .MP3/.WAV"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* STEP 3: GENERATE SHOWREEL CTA */}
            <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08] space-y-2">
              {project && mockups.filter((m) => m.keep).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-500/[0.07] px-3 py-2 text-[10px] text-emerald-700 dark:text-emerald-300">
                  <span className="font-mono font-bold uppercase">CI Director:</span>
                  <span>
                    {locale === "th"
                      ? `จะนำเนื้อหา CI จริงเข้าวิดีโอครบ ${mockups.filter((m) => m.keep).length} ชิ้น (Mockup ${mockups.filter((m) => m.keep && m.category === "mockup").length} · Brand Book ${mockups.filter((m) => m.keep && m.category === "brand-comm").length} · Graphic/Logo ${mockups.filter((m) => m.keep && (m.category === "graphic-element" || m.category === "secondary-logo" || m.category === "logo")).length})`
                      : `Weaving all ${mockups.filter((m) => m.keep).length} kept CI assets into your video`}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => void handleGenerateMotion()}
                disabled={!project || loading || generatingBespoke}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111316] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-[#111316]"
              >
                {generatingBespoke ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                <span>
                  {generatingBespoke
                    ? locale === "th"
                      ? "AI Director กำลังวิเคราะห์ CI และออกแบบวิดีโอเฉพาะแบรนด์..."
                      : "AI Director is designing bespoke motion..."
                    : creationMode === "bespoke"
                    ? locale === "th"
                      ? `สร้างวิดีโอ Bespoke AI เฉพาะแบรนด์ (${durationSec}s)`
                      : `Generate Bespoke AI Showreel (${durationSec}s)`
                    : locale === "th"
                    ? `สร้างวิดีโอ Motion Showreel (${durationSec}s)`
                    : `Generate Motion Showreel (${durationSec}s)`}
                </span>
              </button>
              {!project && (
                <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-[#787D87]">
                  {locale === "th"
                    ? "กรุณานำเข้าไฟล์ Brand CI หรือวางลิงก์ Google Drive ใน Step 01 ก่อน"
                    : "Import Brand CI files or a Google Drive link in Step 01 first"}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
