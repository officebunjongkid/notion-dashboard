"use client";

import { useRef, useState } from "react";
import { Check, Download, Loader2, RotateCcw, Trash2, Upload, Wand2 } from "lucide-react";
import type { Locale } from "@/lib/settings";
import { getReadableTextColor } from "@/lib/brand/color-engine";
import {
  INDUSTRY_AI_MOCKUP_SETS,
  INDUSTRY_PRESETS,
  type AiMockupPresetItem,
} from "@/lib/brand/deck-slides";
import { triggerDownload } from "@/lib/brand/export-engine";
import {
  detectPhotoScene,
  getDefaultSceneVariantIndex,
  getSceneVariantsForKey,
  rasterizeLogoToPngDataUrl,
  renderInstantPromptMockup,
} from "@/lib/brand/mockup-generator";
import { getFontPairingById } from "@/lib/brand/typography";
import type {
  BrandProject,
  CustomGeneratedMockup,
  IndustryPreset,
  MockupDesignVariant,
  MockupItemId,
  MockupSceneKey,
  MockupSceneVariantIndex,
} from "@/lib/brand/types";

interface MockupsGridProps {
  project: BrandProject;
  locale: Locale;
  onUpdateProject?: (patch: Partial<BrandProject>) => void;
}

const MOCKUP_CATALOG: Array<{
  id: MockupItemId;
  labelTh: string;
  labelEn: string;
}> = [
  { id: "business-card", labelTh: "นามบัตร", labelEn: "Business Card" },
  { id: "signage", labelTh: "ป้ายหน้าร้าน", labelEn: "Signage" },
  { id: "packaging", labelTh: "ถุง / กล่อง", labelEn: "Bag / Box" },
  { id: "coffee-cup", labelTh: "แก้วกาแฟ 8oz", labelEn: "Coffee Cup" },
  { id: "food-paper", labelTh: "กระดาษรองลาย", labelEn: "Food Paper" },
  { id: "apparel", labelTh: "เสื้อ / ผ้ากันเปื้อน", labelEn: "Apparel" },
  { id: "stickers", labelTh: "สติกเกอร์ไดคัท", labelEn: "Stickers" },
  { id: "app-icon", labelTh: "App Icon", labelEn: "App Icon" },
  { id: "browser-og", labelTh: "Browser & OG", labelEn: "Browser & OG" },
];

const PRESET_DEFAULT_MOCKUPS: Record<IndustryPreset, MockupItemId[]> = {
  universal: ["business-card", "signage", "packaging", "stickers", "app-icon"],
  fnb: ["coffee-cup", "packaging", "signage", "food-paper", "apparel", "stickers"],
  wellness: ["packaging", "signage", "apparel", "business-card", "stickers"],
  beauty: ["packaging", "coffee-cup", "stickers", "business-card", "app-icon"],
  architecture: ["signage", "business-card", "apparel", "browser-og", "stickers"],
  fashion: ["packaging", "apparel", "signage", "stickers", "business-card"],
  digital: ["app-icon", "browser-og", "apparel", "business-card"],
};

const QUICK_PROMPTS_TH: Array<{ label: string; sceneKey: MockupSceneKey }> = [
  { label: "แก้วกาแฟ 8oz โทนคาเฟ่อบอุ่น", sceneKey: "coffee-cup" },
  { label: "ถุงกระดาษบูติกพร้อมริบบิ้น", sceneKey: "tote-bag" },
  { label: "กล่อง Takeaway คาดสายสีแบรนด์", sceneKey: "takeaway-box" },
  { label: "เมนูอาหาร A4 & ป้าย QR อะคริลิก", sceneKey: "menu-standee" },
  { label: "ผ้ากันเปื้อนบาริสต้าแคนวาส", sceneKey: "barista-apron" },
  { label: "ขวดเซรั่มแก้วสีชา 30ml", sceneKey: "serum-bottle" },
  { label: "ป้ายไฟกลมหน้าร้านมินิมอล", sceneKey: "storefront-sign" },
  { label: "เสื้อยืด Heavyweight Cotton", sceneKey: "apparel-tee" },
  { label: "บัตรพนักงานพร้อมสายคล้องคอ", sceneKey: "lanyard-badge" },
  { label: "หน้าเว็บไซต์บนแล็ปท็อป", sceneKey: "laptop-desk" },
  { label: "หน้าแอป & โปรไฟล์มือถือ", sceneKey: "smartphone-ui" },
  { label: "ชุดสติกเกอร์ไดคัท 4 เฉดสี", sceneKey: "sticker-sheet" },
];

const MOCKUP_STYLE_VARIANTS: Array<{
  id: MockupDesignVariant;
  label: string;
}> = [
  { id: "minimal", label: "Swiss Clean" },
  { id: "signature", label: "Editorial" },
  { id: "editorial", label: "Bold Type" },
  { id: "pattern", label: "Framed Grid" },
  { id: "bold", label: "Monogram" },
];

async function compressPhotoToDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read photo"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image"));
    el.src = dataUrl;
  });

  const maxSide = 960;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.78);
}

export function MockupsGrid({
  project,
  locale,
  onUpdateProject,
}: MockupsGridProps) {
  const [localPreset, setLocalPreset] = useState<IndustryPreset>(
    project.industryPreset ?? "universal"
  );
  const activePreset = onUpdateProject
    ? project.industryPreset ?? "universal"
    : localPreset;

  const [localSelectedIds, setLocalSelectedIds] = useState<MockupItemId[]>(
    project.selectedMockupIds ?? PRESET_DEFAULT_MOCKUPS[activePreset]
  );
  const selectedIds = onUpdateProject
    ? project.selectedMockupIds ?? PRESET_DEFAULT_MOCKUPS[activePreset]
    : localSelectedIds;

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadSlot, setUploadSlot] = useState<string | null>(null);
  const [logoScale, setLogoScale] = useState<number>(100);
  const [surfaceMode, setSurfaceMode] = useState<"auto" | "light" | "dark" | "brand">("auto");

  const [promptInput, setPromptInput] = useState("");
  const [generatingMockup, setGeneratingMockup] = useState(false);
  const [aiStatusNotice, setAiStatusNotice] = useState<string | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [localGeminiKey, setLocalGeminiKey] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem("bunjongkid_gemini_key") || "";
    } catch {
      return "";
    }
  });
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [checkedPresetIds, setCheckedPresetIds] = useState<Record<string, boolean>>({});

  const activeAiPresets = INDUSTRY_AI_MOCKUP_SETS[activePreset] ?? INDUSTRY_AI_MOCKUP_SETS.universal;
  const isAiPresetChecked = (id: string) => checkedPresetIds[id] !== false;
  const selectedAiPresets = activeAiPresets.filter((item) => isAiPresetChecked(item.id));

  const pairing = getFontPairingById(project.fontPairingId);
  const primary = project.palette[0]?.hex ?? "#4B8BF5";
  const secondary = project.palette[1]?.hex ?? "#8B5CF6";
  const dark = project.palette.find((c) => c.role === "dark")?.hex ?? "#141619";
  const light = project.palette.find((c) => c.role === "light")?.hex ?? "#FAF9F6";
  const photos = project.customMockupPhotos ?? {};
  const generatedMockups = project.generatedMockups ?? [];

  function pickLogo(bg: string): string {
    return getReadableTextColor(bg) === "#FFFFFF"
      ? project.logo.variants.white
      : project.logo.variants.black;
  }

  const iconLogo = project.iconLogo ?? project.logo;
  function pickIcon(bg: string): string {
    return getReadableTextColor(bg) === "#FFFFFF"
      ? iconLogo.variants.white
      : iconLogo.variants.black;
  }

  function handlePresetChange(preset: IndustryPreset) {
    const defaults = PRESET_DEFAULT_MOCKUPS[preset];
    if (onUpdateProject) {
      onUpdateProject({ industryPreset: preset, selectedMockupIds: defaults });
    } else {
      setLocalPreset(preset);
      setLocalSelectedIds(defaults);
    }
  }

  function toggleMockupId(id: MockupItemId) {
    const exists = selectedIds.includes(id);
    const next = exists
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    if (onUpdateProject) {
      onUpdateProject({ selectedMockupIds: next });
    } else {
      setLocalSelectedIds(next);
    }
  }

  async function generateSingleMockupItem(opts: {
    prompt: string;
    title?: string;
    spec?: string;
    category?: IndustryPreset;
    sceneKey?: MockupSceneKey;
    variant?: MockupDesignVariant;
    pngLogoDataUrl?: string;
  }): Promise<CustomGeneratedMockup> {
    let imageDataUrl = "";
    let mode: "gemini" | "instant" = "instant";
    const resolvedScene = opts.sceneKey ?? detectPhotoScene(opts.prompt);
    const resolvedVariant: MockupDesignVariant = opts.variant ?? "minimal";
    const resolvedSceneIndex: MockupSceneVariantIndex =
      getDefaultSceneVariantIndex(resolvedScene);
    const logoPayload =
      opts.pngLogoDataUrl ??
      (await rasterizeLogoToPngDataUrl(project.logo.variants.full));

    try {
      const res = await fetch("/api/brand/mockup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: opts.prompt,
          brandName: project.brandName,
          category: opts.category ?? activePreset,
          primaryHex: primary,
          secondaryHex: secondary,
          darkHex: dark,
          logoDataUrl: logoPayload,
          apiKey: localGeminiKey.trim() || undefined,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          mode?: "gemini" | "fallback";
          reason?: string;
          detail?: string;
          imageDataUrl?: string;
        };
        if (json.mode === "gemini" && json.imageDataUrl) {
          imageDataUrl = json.imageDataUrl;
          mode = "gemini";
          setAiStatusNotice(null);
        } else if (json.reason === "no_api_key") {
          // Silently use Smart Studio Photo compositing when no API key is configured
          if (localGeminiKey.trim()) {
            setAiStatusNotice(
              locale === "th"
                ? "กำลังใช้โหมด Smart Studio Photo (ฟรี)"
                : "Using Smart Studio Photo mode (Free)"
            );
          }
        } else if (json.detail && localGeminiKey.trim()) {
          setAiStatusNotice(`Gemini API: ${json.detail} — สลับใช้ Smart Studio Photo (ฟรี) ให้อัตโนมัติ`);
        }
      }
    } catch {
      // Fallback to local instant studio canvas
    }

    if (!imageDataUrl) {
      imageDataUrl = await renderInstantPromptMockup(project, opts.prompt, {
        sceneKey: resolvedScene,
        variant: resolvedVariant,
        sceneVariantIndex: resolvedSceneIndex,
      });
      mode = "instant";
    }

    return {
      id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: opts.title,
      spec: opts.spec,
      category: opts.category ?? activePreset,
      sceneKey: resolvedScene,
      variant: resolvedVariant,
      sceneVariantIndex: resolvedSceneIndex,
      prompt: opts.prompt,
      imageDataUrl,
      mode,
      createdAt: new Date().toISOString().slice(0, 10),
    };
  }

  async function handleSwitchMockupVariant(
    item: CustomGeneratedMockup,
    nextVariant: MockupDesignVariant,
    nextSceneVariantIndex?: MockupSceneVariantIndex
  ) {
    if (!onUpdateProject) return;
    const resolvedScene = item.sceneKey ?? detectPhotoScene(item.prompt);
    const resolvedIndex: MockupSceneVariantIndex =
      nextSceneVariantIndex ??
      item.sceneVariantIndex ??
      getDefaultSceneVariantIndex(resolvedScene);
    const nextUrl = await renderInstantPromptMockup(project, item.prompt, {
      sceneKey: resolvedScene,
      variant: nextVariant,
      sceneVariantIndex: resolvedIndex,
    });
    onUpdateProject({
      generatedMockups: generatedMockups.map((m) =>
        m.id === item.id
          ? {
              ...m,
              sceneKey: resolvedScene,
              variant: nextVariant,
              sceneVariantIndex: resolvedIndex,
              imageDataUrl: nextUrl,
              mode: "instant",
            }
          : m
      ),
    });
  }

  async function handleGeneratePromptMockup(
    rawPrompt?: string,
    meta?: { title?: string; spec?: string; sceneKey?: MockupSceneKey }
  ) {
    const cleanPrompt = (rawPrompt ?? promptInput).trim();
    if (!cleanPrompt || !onUpdateProject) return;
    setGeneratingMockup(true);
    try {
      const item = await generateSingleMockupItem({
        prompt: cleanPrompt,
        title: meta?.title,
        spec: meta?.spec,
        sceneKey: meta?.sceneKey,
        category: activePreset,
      });
      onUpdateProject({
        generatedMockups: [item, ...generatedMockups],
      });
      if (!rawPrompt) setPromptInput("");
    } finally {
      setGeneratingMockup(false);
    }
  }

  async function handleGeneratePresetBatch(items: AiMockupPresetItem[]) {
    if (!onUpdateProject || items.length === 0) return;
    setGeneratingMockup(true);
    try {
      const pngLogo = await rasterizeLogoToPngDataUrl(project.logo.variants.full);
      const created: CustomGeneratedMockup[] = [];
      for (let i = 0; i < items.length; i++) {
        const presetItem = items[i];
        setBatchProgress({
          current: i + 1,
          total: items.length,
          label: locale === "th" ? presetItem.titleTh : presetItem.titleEn,
        });
        const generated = await generateSingleMockupItem({
          prompt: presetItem.prompt,
          title: locale === "th" ? presetItem.titleTh : presetItem.titleEn,
          spec: presetItem.spec,
          sceneKey: presetItem.sceneKey,
          category: activePreset,
          pngLogoDataUrl: pngLogo,
        });
        created.push(generated);
      }
      onUpdateProject({
        generatedMockups: [...created, ...generatedMockups],
      });
    } finally {
      setBatchProgress(null);
      setGeneratingMockup(false);
    }
  }

  function handleRemoveGenerated(id: string) {
    if (!onUpdateProject) return;
    onUpdateProject({
      generatedMockups: generatedMockups.filter((m) => m.id !== id),
    });
  }

  async function handlePhotoSelected(file: File | undefined) {
    if (!file || !uploadSlot || !onUpdateProject) return;
    try {
      const compressed = await compressPhotoToDataUrl(file);
      onUpdateProject({
        customMockupPhotos: {
          ...photos,
          [uploadSlot]: compressed,
        },
      });
    } finally {
      setUploadSlot(null);
    }
  }

  function handleClearPhoto(slotKey: string) {
    if (!onUpdateProject) return;
    const next = { ...photos };
    delete next[slotKey];
    onUpdateProject({ customMockupPhotos: next });
  }

  function renderPhotoActions(slotKey: string) {
    if (!onUpdateProject) return null;
    const hasPhoto = Boolean(photos[slotKey]);
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setUploadSlot(slotKey);
            photoInputRef.current?.click();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-900/[0.04] dark:border-white/10 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
        >
          <Upload className="h-3 w-3" />
          <span>{locale === "th" ? "อัปรูป" : "Photo"}</span>
        </button>
        {hasPhoto && (
          <button
            type="button"
            onClick={() => handleClearPhoto(slotKey)}
            title={locale === "th" ? "กลับเป็นภาพจำลอง" : "Reset to mockup"}
            className="inline-flex items-center justify-center rounded-lg border border-slate-900/10 p-1 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  }

  const show = (id: MockupItemId) => selectedIds.includes(id);

  const overrides = project.mockupOverrides ?? {};

  function updateMockupSpec(
    id: MockupItemId,
    field: "title" | "spec",
    value: string
  ) {
    if (!onUpdateProject) return;
    onUpdateProject({
      mockupOverrides: {
        ...overrides,
        [id]: {
          ...(overrides[id] ?? {}),
          [field]: value,
        },
      },
    });
  }

  function renderCardHeader(
    id: MockupItemId,
    defaultTitle: string,
    defaultSpec: string,
    slotKey?: string
  ) {
    const titleVal = overrides[id]?.title ?? defaultTitle;
    const specVal = overrides[id]?.spec ?? defaultSpec;
    return (
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {onUpdateProject ? (
            <>
              <input
                type="text"
                value={titleVal}
                onChange={(e) => updateMockupSpec(id, "title", e.target.value)}
                aria-label="Mockup title"
                className="w-full bg-transparent text-sm font-medium text-slate-900 outline-none focus:rounded focus:ring-1 focus:ring-slate-900/20 dark:text-[#F5F6F8] dark:focus:ring-white/25"
              />
              <input
                type="text"
                value={specVal}
                onChange={(e) => updateMockupSpec(id, "spec", e.target.value)}
                aria-label="Mockup dimensions"
                className="w-full bg-transparent font-mono text-[11px] text-slate-500 outline-none focus:rounded focus:ring-1 focus:ring-slate-900/20 dark:text-[#8E929B] dark:focus:ring-white/25"
              />
            </>
          ) : (
            <>
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {titleVal}
              </h3>
              <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E929B]">
                {specVal}
              </p>
            </>
          )}
        </div>
        {slotKey ? renderPhotoActions(slotKey) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handlePhotoSelected(e.target.files?.[0]);
          if (photoInputRef.current) photoInputRef.current.value = "";
        }}
      />

      {/* 1. AI Business Category Preset & Prompt-to-Mockup Studio */}
      {onUpdateProject && (
        <div className="rounded-2xl bento-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                {locale === "th"
                  ? "สั่ง AI สร้างชุด Mockup ตามหมวดธุรกิจ (AI Mockup Presets)"
                  : "AI Business-Preset Mockup Generator"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8E929B]">
                {locale === "th"
                  ? "เลือกหมวดธุรกิจ ติ๊กชิ้นงานที่ต้องการ แล้วกดปุ่มเดียว ระบบจะนำโลโก้และสีแบรนด์ไปจัดวางสร้างชุด Mockup ให้อัตโนมัติ"
                  : "Pick an industry, check items, and click once to generate a cohesive mockup set using your logo & brand colors."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyInput((v) => !v)}
                className="rounded-xl border border-slate-900/12 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-900/[0.04] dark:border-white/12 dark:text-[#B4B8C2] dark:hover:bg-white/[0.06]"
              >
                {localGeminiKey.trim()
                  ? locale === "th"
                    ? "API Key พร้อมใช้"
                    : "API Key Set"
                  : locale === "th"
                  ? "ตั้งค่า Gemini Key"
                  : "Set Gemini Key"}
              </button>
              <button
                type="button"
                disabled={generatingMockup || selectedAiPresets.length === 0}
                onClick={() => void handleGeneratePresetBatch(selectedAiPresets)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111316] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#111316]"
              >
                {generatingMockup ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {batchProgress
                    ? `${batchProgress.current}/${batchProgress.total} · ${batchProgress.label}`
                    : locale === "th"
                    ? `สั่ง AI สร้างชุด Mockup (${selectedAiPresets.length} ชิ้น)`
                    : `Generate AI Set (${selectedAiPresets.length} items)`}
                </span>
              </button>
            </div>
          </div>

          {(showKeyInput || aiStatusNotice) && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3 space-y-2">
              {aiStatusNotice && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {aiStatusNotice}
                </p>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  value={localGeminiKey}
                  onChange={(e) => {
                    const v = e.target.value;
                    setLocalGeminiKey(v);
                    try {
                      if (v.trim()) {
                        window.localStorage.setItem("bunjongkid_gemini_key", v.trim());
                      } else {
                        window.localStorage.removeItem("bunjongkid_gemini_key");
                      }
                    } catch {
                      // ignore
                    }
                  }}
                  placeholder="วาง Gemini API Key (AIza...) เพื่อสร้างภาพถ่าย AI สมจริงทันที"
                  className="flex-1 rounded-lg border border-slate-900/15 bg-white/80 px-3 py-1.5 font-mono text-xs text-slate-900 outline-none dark:border-white/15 dark:bg-black/30 dark:text-white"
                />
                {localGeminiKey.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalGeminiKey("");
                      setAiStatusNotice(null);
                      try {
                        window.localStorage.removeItem("bunjongkid_gemini_key");
                      } catch {
                        // ignore
                      }
                    }}
                    className="rounded-lg border border-slate-900/15 px-3 py-1.5 text-xs text-slate-600 dark:border-white/15 dark:text-[#B4B8C2]"
                  >
                    {locale === "th" ? "ล้างคีย์" : "Clear"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 7 Industry Category Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {INDUSTRY_PRESETS.map((preset) => {
              const isActive = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={generatingMockup}
                  onClick={() => handlePresetChange(preset.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                      : "border-slate-900/10 bg-white/60 text-slate-600 hover:border-slate-900/25 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#B4B8C2] dark:hover:border-white/25"
                  }`}
                >
                  {locale === "th" ? preset.labelTh : preset.labelEn}
                </button>
              );
            })}
          </div>

          {/* Curated 4 Preset Cards for Active Industry */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeAiPresets.map((presetItem) => {
              const checked = isAiPresetChecked(presetItem.id);
              return (
                <div
                  key={presetItem.id}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition ${
                    checked
                      ? "border-slate-900/20 bg-white/80 dark:border-white/20 dark:bg-white/[0.05]"
                      : "border-slate-900/8 bg-transparent opacity-55 dark:border-white/8"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setCheckedPresetIds((prev) => ({
                        ...prev,
                        [presetItem.id]: !checked,
                      }))
                    }
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-[#111316] bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                          : "border-slate-400"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                        {locale === "th" ? presetItem.titleTh : presetItem.titleEn}
                      </p>
                      <p className="truncate font-mono text-[10px] text-slate-500 dark:text-[#8E929B]">
                        {presetItem.spec}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={generatingMockup}
                    onClick={() =>
                      void handleGeneratePromptMockup(presetItem.prompt, {
                        title:
                          locale === "th"
                            ? presetItem.titleTh
                            : presetItem.titleEn,
                        spec: presetItem.spec,
                        sceneKey: presetItem.sceneKey,
                      })
                    }
                    className="shrink-0 rounded-lg border border-slate-900/12 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-900/[0.05] disabled:opacity-40 dark:border-white/12 dark:text-[#D1D5DB] dark:hover:bg-white/[0.08]"
                  >
                    {locale === "th" ? "สร้างชิ้นนี้" : "Gen"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Custom Free-Text Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGeneratePromptMockup();
            }}
            className="flex flex-col gap-2 border-t border-slate-900/8 pt-3 sm:flex-row dark:border-white/8"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={
                locale === "th"
                  ? "หรือพิมพ์คำสั่งสร้าง Mockup เอง เช่น แก้วเซรามิกบนโต๊ะไม้โทนคาเฟ่..."
                  : "Or type a custom mockup prompt, e.g., Ceramic mug on warm wooden cafe table..."
              }
              className="flex-1 rounded-xl border border-slate-900/10 bg-white/70 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-slate-900/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F5F6F8] dark:focus:border-white/30"
            />
            <button
              type="submit"
              disabled={generatingMockup || !promptInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-900/15 bg-white px-4 py-2 text-xs font-medium text-slate-900 transition hover:bg-slate-900/[0.04] disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
            >
              {generatingMockup && !batchProgress ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              <span>{locale === "th" ? "สร้างตามคำสั่ง" : "Custom Prompt"}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PROMPTS_TH.map((q) => (
              <button
                key={q.label}
                type="button"
                disabled={generatingMockup}
                onClick={() =>
                  void handleGeneratePromptMockup(q.label, {
                    title: q.label,
                    sceneKey: q.sceneKey,
                  })
                }
                className="rounded-lg border border-slate-900/[0.08] bg-white/50 px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-slate-900/25 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#B4B8C2] dark:hover:border-white/25"
              >
                + {q.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Generated Custom Mockups — Editorial 2-Column Brand Asset Showcase */}
      {generatedMockups.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500 dark:text-[#8E929B]">
              {locale === "th"
                ? `ชุด Mockup ที่สร้างด้วย AI (${generatedMockups.length} ชิ้น)`
                : `AI Generated Brand Assets (${generatedMockups.length})`}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {generatedMockups.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-2xl bento-card p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      {String(idx + 1).padStart(2, "0")} · {item.title || item.prompt}
                    </p>
                    <p className="truncate font-mono text-[10px] uppercase text-slate-400 dark:text-[#787D87]">
                      {item.spec ? `${item.spec} · ` : ""}
                      {item.mode === "gemini" ? "Gemini AI Photo" : "Smart Studio Photo"} · {item.createdAt}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(item.imageDataUrl);
                        const blob = await res.blob();
                        triggerDownload(blob, `${item.id}.jpg`);
                      }}
                      title="Download"
                      className="rounded-lg border border-slate-900/10 p-1.5 text-slate-600 hover:text-slate-900 dark:border-white/10 dark:text-[#B4B8C2] dark:hover:text-white"
                    >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  {onUpdateProject && (
                    <button
                      type="button"
                      onClick={() => handleRemoveGenerated(item.id)}
                      title="Remove"
                      className="rounded-lg border border-slate-900/10 p-1.5 text-slate-400 hover:text-rose-500 dark:border-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {onUpdateProject && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                      {locale === "th" ? "เลย์เอาต์:" : "Layout:"}
                    </span>
                    {MOCKUP_STYLE_VARIANTS.map((v) => {
                      const isActive = (item.variant ?? "minimal") === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => void handleSwitchMockupVariant(item, v.id)}
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] transition ${
                            isActive
                              ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                              : "border border-slate-900/10 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
                          }`}
                        >
                          {v.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
                      {locale === "th" ? "ซีน:" : "Scene:"}
                    </span>
                    {(() => {
                      const resolvedScene =
                        item.sceneKey ?? detectPhotoScene(item.prompt);
                      const sceneOptions = getSceneVariantsForKey(resolvedScene);
                      const activeSceneIdx =
                        item.sceneVariantIndex ??
                        getDefaultSceneVariantIndex(resolvedScene);
                      return sceneOptions.map((sc) => {
                        const isActiveScene = activeSceneIdx === sc.index;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() =>
                              void handleSwitchMockupVariant(
                                item,
                                item.variant ?? "minimal",
                                sc.index
                              )
                            }
                            className={`rounded-md px-2 py-0.5 text-[10px] transition ${
                              isActiveScene
                                ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/35 font-medium"
                                : "border border-slate-900/10 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:text-[#8E929B] dark:hover:text-white"
                            }`}
                          >
                            {locale === "th" ? sc.labelTh : sc.labelEn}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageDataUrl}
                alt={item.prompt}
                data-custom-photo="true"
                className="aspect-[3/2] w-full rounded-xl object-contain bg-slate-900/[0.03] dark:bg-white/[0.03]"
              />
            </div>
          ))}
          </div>
        </div>
      )}

      {/* 2. Industry Preset + Scale/Surface + Mockup Picker Library */}
      <div className="rounded-2xl bento-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {INDUSTRY_PRESETS.map((p) => {
              const active = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetChange(p.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#8E929B] dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {locale === "th" ? p.labelTh : p.labelEn}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-[#B4B8C2]">
              <span className="font-mono">Scale {logoScale}%</span>
              <input
                type="range"
                min={70}
                max={130}
                step={5}
                value={logoScale}
                onChange={(e) => setLogoScale(Number(e.target.value))}
                className="w-20 accent-[#111316] dark:accent-white"
              />
            </label>

            <div className="flex items-center gap-1 rounded-lg border border-slate-900/10 p-0.5 dark:border-white/10">
              {(["auto", "light", "dark", "brand"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSurfaceMode(m)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] uppercase transition ${
                    surfaceMode === m
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mockup Picker Toggle Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-900/[0.06] pt-3 dark:border-white/[0.08]">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-[#787D87]">
            {locale === "th" ? "เลือก Mockup:" : "Pick Mockups:"}
          </span>
          {MOCKUP_CATALOG.map((item) => {
            const active = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleMockupId(item.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-slate-900 bg-[#111316] text-white dark:border-white dark:bg-white dark:text-[#111316]"
                    : "border-slate-900/10 text-slate-500 hover:border-slate-900/25 dark:border-white/10 dark:text-[#8E929B] dark:hover:border-white/25"
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                <span>{locale === "th" ? item.labelTh : item.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        [data-mockups-grid] img:not([data-custom-photo]) {
          transform: scale(var(--mockup-logo-scale, 1));
          transition: transform 150ms ease;
        }
      `}</style>
      <div
        data-mockups-grid
        className={`grid grid-cols-1 gap-4 lg:grid-cols-2 rounded-2xl transition ${
          surfaceMode === "light"
            ? "bg-white p-3"
            : surfaceMode === "dark"
            ? "bg-[#111316] p-3"
            : surfaceMode === "brand"
            ? "p-3"
            : ""
        }`}
        style={{
          ["--mockup-logo-scale" as string]: String(logoScale / 100),
          backgroundColor: surfaceMode === "brand" ? `${primary}18` : undefined,
        }}
      >
        {/* 1. Business Card */}
        {show("business-card") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "business-card",
              locale === "th" ? "นามบัตร (Front & Back Spec)" : "Business Card",
              "90 × 55 mm · Matte 350gsm"
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="flex aspect-[1.75/1] flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-[#111316] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.full}
                  alt="Card front"
                  className="h-9 w-9 object-contain"
                />
                <div>
                  <p
                    className="text-xs font-bold"
                    style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                  >
                    {project.brandName}
                  </p>
                  <p className="text-[10px] text-slate-500">Brand Identity</p>
                </div>
              </div>

              <div
                className="flex aspect-[1.75/1] items-center justify-center rounded-xl p-4 shadow-sm"
                style={{ backgroundColor: primary }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pickLogo(primary)}
                  alt="Card back"
                  className="h-12 w-12 object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. Storefront Signage */}
        {show("signage") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "signage",
              locale === "th" ? "ป้ายหน้าร้าน (Lightbox Signage)" : "Storefront Signage",
              "600 × 600 mm · Acrylic LED",
              "signage"
            )}

            {photos.signage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photos.signage}
                alt="Signage custom"
                data-custom-photo="true"
                className="h-48 w-full rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-48 items-center justify-center rounded-xl bg-slate-900 p-4">
                <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white/80 bg-white p-4 shadow-[0_0_28px_rgba(255,255,255,0.25)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.logo.variants.full}
                    alt="Lightbox"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Bag & Packaging */}
        {show("packaging") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "packaging",
              activePreset === "beauty"
                ? locale === "th"
                  ? "กล่องสกินแคร์ & ถุงบูติก"
                  : "Skincare Box & Boutique Bag"
                : activePreset === "fashion"
                ? locale === "th"
                  ? "ถุงช้อปปิ้ง & ป้ายแท็ก (Shopping Bag)"
                  : "Shopping Bag & Hangtag"
                : locale === "th"
                ? "ถุง & กล่องบรรจุภัณฑ์ (Carry Bag / Box)"
                : "Packaging Bag & Box",
              activePreset === "beauty"
                ? "Box 45×45×115 mm · Foil Stamp"
                : activePreset === "fashion"
                ? "Bag 300×400×120 mm · Hangtag 50×90 mm"
                : "260 × 320 × 100 mm · Box 220×170×65 mm",
              "packaging"
            )}

            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-3 dark:border-white/10 dark:bg-[#14161B]">
                {photos.packaging ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photos.packaging}
                    alt="Packaging"
                    data-custom-photo="true"
                    className="h-36 w-full rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className="flex h-32 w-24 flex-col items-center justify-center rounded-b-xl rounded-t-md p-3 shadow-md"
                    style={{ backgroundColor: primary }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pickLogo(primary)}
                      alt="Mockup"
                      className="h-10 w-10 object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="col-span-6 grid grid-rows-2 gap-2">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900">
                  <span className="font-mono text-[10px] text-slate-400">FRONT</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.logo.variants.full}
                    alt="Front"
                    className="h-8 w-8 object-contain"
                  />
                </div>
                <div
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-white"
                  style={{ backgroundColor: dark }}
                >
                  <span className="font-mono text-[10px] text-white/60">BACK</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.logo.variants.white}
                    alt="Back"
                    className="h-8 w-8 object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. Coffee Cup 8oz / Bottle */}
        {show("coffee-cup") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "coffee-cup",
              activePreset === "beauty"
                ? locale === "th"
                  ? "ขวดเซรั่ม / บรรจุภัณฑ์ทรงกระบอก"
                  : "Serum Bottle / Vessel"
                : locale === "th"
                ? "แก้วกาแฟร้อน/เย็น (8oz & 12oz)"
                : "Beverage Cups (8oz & 12oz)",
              activePreset === "beauty"
                ? "30 ml / 50 ml · Frosted Glass"
                : "Hot 8oz (90×80 mm) · Ice 12oz Clear",
              "cup"
            )}

            {photos.cup ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photos.cup}
                alt="Coffee cup"
                data-custom-photo="true"
                className="h-44 w-full rounded-xl object-cover"
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                  <div
                    className="flex h-24 w-20 items-center justify-center rounded-b-2xl rounded-t-md shadow-sm"
                    style={{ backgroundColor: primary }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pickLogo(primary)}
                      alt="Cup 1"
                      className="h-9 w-9 object-contain"
                    />
                  </div>
                  <span className="mt-2 font-mono text-[10px] text-slate-500">
                    Primary 8oz
                  </span>
                </div>
                <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div
                    className="flex h-24 w-20 items-center justify-center rounded-b-2xl rounded-t-md border border-slate-200 shadow-sm"
                    style={{ backgroundColor: light }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.full}
                      alt="Cup 2"
                      className="h-9 w-9 object-contain"
                    />
                  </div>
                  <span className="mt-2 font-mono text-[10px] text-slate-500">
                    Cream 8oz
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Greaseproof Food Paper & Coasters */}
        {show("food-paper") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "food-paper",
              locale === "th"
                ? "กระดาษรองอาหาร & ที่รองแก้ว"
                : "Greaseproof Paper & Coasters",
              "Sheet 300×300 mm · Coaster 90 mm Ø",
              "pattern"
            )}

            {photos.pattern ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photos.pattern}
                alt="Food paper"
                data-custom-photo="true"
                className="h-44 w-full rounded-xl object-cover"
              />
            ) : (
              <div
                className="grid h-44 grid-cols-4 gap-3 overflow-hidden rounded-xl border border-slate-200 p-4"
                style={{ backgroundColor: light }}
              >
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={idx} className="flex items-center justify-center opacity-75">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={iconLogo.variants.full}
                      alt=""
                      className="h-6 w-6 object-contain"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. Staff Apron / Merch T-Shirt */}
        {show("apparel") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "apparel",
              locale === "th"
                ? "เสื้อทีม & ผ้ากันเปื้อน (Front / Back)"
                : "Apparel & Apron (Front / Back)",
              "Chest 70 mm · Back Print 260 mm",
              "apparel"
            )}

            {photos.apparel ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photos.apparel}
                alt="Apparel"
                data-custom-photo="true"
                className="h-44 w-full rounded-xl object-cover"
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div
                  className="flex h-40 flex-col justify-between rounded-xl p-4"
                  style={{ backgroundColor: dark, color: "#FFFFFF" }}
                >
                  <span className="font-mono text-[10px] text-white/55">FRONT · CHEST</span>
                  <div className="flex justify-end">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.white}
                      alt="Chest mark"
                      className="h-8 w-8 object-contain"
                    />
                  </div>
                </div>
                <div className="flex h-40 flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
                  <span className="font-mono text-[10px] text-slate-400">BACK · PRINT</span>
                  <div className="flex flex-1 items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={project.logo.variants.full}
                      alt="Back print"
                      className="h-14 w-14 object-contain"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. Die-cut Stickers */}
        {show("stickers") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            {renderCardHeader(
              "stickers",
              locale === "th" ? "สติกเกอร์ไดคัท (4 เฉดสี)" : "Die-Cut Sticker Sheet",
              "45 × 45 mm · 2 mm White Bleed"
            )}
            <div className="grid grid-cols-4 gap-2.5">
              {project.palette.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-3"
                >
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white p-2 shadow-sm"
                    style={{ backgroundColor: c.hex }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pickIcon(c.hex)}
                      alt={c.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <span className="mt-1.5 font-mono text-[9px] text-slate-500">
                    {c.hex}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. App Icon & Mobile Dock */}
        {show("app-icon") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                App Icon & Launcher
              </h3>
              <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E929B]">
                180×180 px iOS · 512×512 px Android
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 rounded-xl bg-slate-900/90 p-5">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-[18px] p-3 shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, ${primary}, ${secondary})`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={iconLogo.variants.white}
                    alt="Gradient icon"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <span className="text-[10px] text-white/75">Brand</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-[18px] p-3 shadow-lg"
                  style={{ backgroundColor: dark }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={iconLogo.variants.full}
                    alt="Dark icon"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <span className="text-[10px] text-white/60">Dark</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-white p-3 shadow-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={iconLogo.variants.full}
                    alt="Light icon"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <span className="text-[10px] text-white/60">Light</span>
              </div>
            </div>
          </div>
        )}

        {/* 9. Browser Tab & OpenGraph Cover */}
        {show("browser-og") && (
          <div className="rounded-[24px] bento-card p-5 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                Browser Tab & OpenGraph Cover
              </h3>
              <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E929B]">
                Favicon 32×32 px · OG 1200×630 px
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-[#14161B]">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-200/70 px-3 pt-2 dark:border-white/10 dark:bg-[#0D0F13]">
                <div className="flex gap-1.5 pb-2 pr-2">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </div>
                <div className="flex items-center gap-2 rounded-t-lg bg-white px-3 py-1 text-xs font-medium text-slate-800 dark:bg-[#1E2128] dark:text-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={iconLogo.variants.full}
                    alt="Favicon"
                    className="h-3.5 w-3.5 object-contain"
                  />
                  <span className="max-w-[140px] truncate">{project.brandName}</span>
                </div>
              </div>
              <div
                className="flex h-28 items-center gap-4 px-5 text-white"
                style={{
                  background: `radial-gradient(circle at 80% 20%, ${primary}66, transparent 55%), ${dark}`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.logo.variants.white}
                  alt="Cover"
                  className="h-12 w-12 object-contain"
                />
                <div className="min-w-0">
                  <p
                    className="truncate text-base font-bold"
                    style={{ fontFamily: `"${pairing.headingFont}", "Kanit", sans-serif` }}
                  >
                    {project.brandName}
                  </p>
                  <p className="truncate text-xs text-white/70">
                    {project.tagline || pairing.sampleLatin}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
