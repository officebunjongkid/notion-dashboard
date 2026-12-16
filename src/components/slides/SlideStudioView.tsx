"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { FreeformElementInspector } from "@/components/slides/FreeformElementInspector";
import {
  SLIDE_GOOGLE_FONTS_HREF,
  VISUAL_DECK_PRESETS,
  type VisualDeckPreset,
} from "@/components/slides/preset-decks";
import { SlideCanvas } from "@/components/slides/SlideCanvas";
import {
  createDefaultSlide,
  DECK_STARTER_TEMPLATES,
  SLIDE_LAYOUT_META,
  SLIDE_THEMES,
  type DeckStarterTemplate,
} from "@/components/slides/slide-themes";
import { resizeImageToDataUrl } from "@/lib/settings";
import { exportPresentationDeckPdf } from "@/lib/slide-pdf";
import type { ProjectItem } from "@/types/dashboard";
import type {
  PresentationDeckRecord,
  SlideElement,
  SlideItem,
  SlideLayout,
  SlideThemeId,
} from "@/types/phase5";

interface SlideStudioViewProps {
  projects: ProjectItem[];
  accentColor: string;
}

const ALL_LAYOUTS: readonly SlideLayout[] = [
  "cover",
  "agenda",
  "big_idea",
  "two_column",
  "moodboard",
  "timeline",
  "pricing",
  "thank_you",
];

export function SlideStudioView({
  projects,
  accentColor,
}: SlideStudioViewProps) {
  const [decks, setDecks] = useState<PresentationDeckRecord[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [draftDeck, setDraftDeck] = useState<PresentationDeckRecord | null>(
    null
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    null
  );
  const [dirty, setDirty] = useState(false);

  // Load extra Google Fonts for Slide Studio font picker
  useEffect(() => {
    const id = "bunjongkid-slide-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = SLIDE_GOOGLE_FONTS_HREF;
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    setSelectedElementId(null);
  }, [activeSlideIdx, activeDeckId]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [showAddSlideMenu, setShowAddSlideMenu] = useState(false);
  const [presenterMode, setPresenterMode] = useState(false);
  const [showPresenterNotes, setShowPresenterNotes] = useState(false);

  const presenterRef = useRef<HTMLDivElement | null>(null);
  const imageUploadRef = useRef<HTMLInputElement | null>(null);

  const projectSuggestions = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.title.trim()).filter(Boolean))
      ).sort(),
    [projects]
  );

  const loadDecks = useCallback(async (keepId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/decks", { cache: "no-store" });
      const json = (await res.json()) as {
        decks?: PresentationDeckRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลด Presentation Decks ไม่สำเร็จ");
      const list = json.decks ?? [];
      setDecks(list);

      const target =
        (keepId ? list.find((d) => d.id === keepId) : null) ?? list[0] ?? null;
      if (target) {
        setActiveDeckId(target.id);
        setDraftDeck(structuredClone(target));
        setActiveSlideIdx(0);
        setDirty(false);
      } else {
        setActiveDeckId(null);
        setDraftDeck(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลด Presentation Decks ไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDecks();
  }, [loadDecks]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function selectDeck(deck: PresentationDeckRecord) {
    if (
      dirty &&
      !window.confirm("ยังไม่ได้บันทึกการแก้ไขสไลด์ปัจจุบัน ต้องการสลับ Deck เลยไหม?")
    ) {
      return;
    }
    setActiveDeckId(deck.id);
    setDraftDeck(structuredClone(deck));
    setActiveSlideIdx(0);
    setDirty(false);
    setNotice(null);
  }

  function updateDraft(patch: Partial<PresentationDeckRecord>) {
    setDraftDeck((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  }

  const activeSlide: SlideItem | null =
    draftDeck?.slides[activeSlideIdx] ?? draftDeck?.slides[0] ?? null;

  function updateActiveSlide(patch: Partial<SlideItem>) {
    if (!draftDeck) return;
    const nextSlides = draftDeck.slides.map((s, idx) =>
      idx === activeSlideIdx ? { ...s, ...patch } : s
    );
    updateDraft({ slides: nextSlides });
  }

  async function handleSaveDeck() {
    if (!draftDeck || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/decks/${draftDeck.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draftDeck.title,
          clientName: draftDeck.clientName,
          projectTitle: draftDeck.projectTitle,
          themeId: draftDeck.themeId,
          accentColor: draftDeck.accentColor,
          slides: draftDeck.slides,
        }),
      });
      const json = (await res.json()) as {
        deck?: PresentationDeckRecord;
        error?: string;
      };
      if (!res.ok || !json.deck) {
        throw new Error(json.error || "บันทึก Deck ไม่สำเร็จ");
      }
      setDecks((prev) =>
        prev.map((d) => (d.id === json.deck!.id ? json.deck! : d))
      );
      setDraftDeck(structuredClone(json.deck));
      setDirty(false);
      setNotice("บันทึก Deck ลงระบบเรียบร้อยแล้ว");
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึก Deck ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateFromVisualPreset(preset: VisualDeckPreset) {
    setSaving(true);
    setError(null);
    try {
      const slides = preset.buildSlides();
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${preset.name} — ใหม่`,
          clientName: "",
          projectTitle: "",
          themeId: preset.themeId,
          accentColor: preset.accentColor,
          slides,
        }),
      });
      const json = (await res.json()) as {
        deck?: PresentationDeckRecord;
        error?: string;
      };
      if (!res.ok || !json.deck) {
        throw new Error(json.error || "สร้าง Deck ไม่สำเร็จ");
      }
      setDecks((prev) => [json.deck!, ...prev]);
      setActiveDeckId(json.deck.id);
      setDraftDeck(structuredClone(json.deck));
      setActiveSlideIdx(0);
      setSelectedElementId(null);
      setDirty(false);
      setShowNewModal(false);
      setNotice(`สร้าง Deck จากพรีเซ็ต "${preset.name}" แล้ว — คลิกที่องค์ประกอบบนสไลด์เพื่อแก้ไขได้ทุกจุด`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้าง Deck ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateFromTemplate(tpl: DeckStarterTemplate) {
    setSaving(true);
    setError(null);
    try {
      const theme = SLIDE_THEMES[tpl.themeId];
      const slides = tpl.slides.map((layout, idx) =>
        createDefaultSlide(layout, idx + 1)
      );
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${tpl.label.split("(")[0].trim()} — ใหม่`,
          clientName: "",
          projectTitle: "",
          themeId: tpl.themeId,
          accentColor: theme.defaultAccent,
          slides,
        }),
      });
      const json = (await res.json()) as {
        deck?: PresentationDeckRecord;
        error?: string;
      };
      if (!res.ok || !json.deck) {
        throw new Error(json.error || "สร้าง Deck ไม่สำเร็จ");
      }
      setDecks((prev) => [json.deck!, ...prev]);
      setActiveDeckId(json.deck.id);
      setDraftDeck(structuredClone(json.deck));
      setActiveSlideIdx(0);
      setDirty(false);
      setShowNewModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้าง Deck ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicateDeck() {
    if (!draftDeck || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${draftDeck.title} (Copy)`,
          clientName: draftDeck.clientName,
          projectTitle: draftDeck.projectTitle,
          themeId: draftDeck.themeId,
          accentColor: draftDeck.accentColor,
          slides: draftDeck.slides,
        }),
      });
      const json = (await res.json()) as { deck?: PresentationDeckRecord };
      if (res.ok && json.deck) {
        setDecks((prev) => [json.deck!, ...prev]);
        setActiveDeckId(json.deck.id);
        setDraftDeck(structuredClone(json.deck));
        setActiveSlideIdx(0);
        setDirty(false);
        setNotice("คัดลอกเป็น Deck ใหม่เรียบร้อยแล้ว");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDeck() {
    if (!draftDeck) return;
    if (!window.confirm(`ลบ Deck "${draftDeck.title}" ?`)) return;
    const res = await fetch(`/api/decks/${draftDeck.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const remaining = decks.filter((d) => d.id !== draftDeck.id);
      setDecks(remaining);
      const next = remaining[0] ?? null;
      setActiveDeckId(next?.id ?? null);
      setDraftDeck(next ? structuredClone(next) : null);
      setActiveSlideIdx(0);
      setDirty(false);
    }
  }

  function handleAddFreeformSlide() {
    if (!draftDeck) return;
    const bg = activeSlide?.bgColor || SLIDE_THEMES[draftDeck.themeId]?.bg || "#FFFFFF";
    const isDarkBg = bg.toLowerCase().startsWith("#0") || bg.toLowerCase().startsWith("#1");
    const fg = isDarkBg ? "#FFFFFF" : "#111111";
    const nextSlide: SlideItem = {
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      layout: "cover",
      eyebrow: "",
      title: `สไลด์ใหม่ ${draftDeck.slides.length + 1}`,
      subtitle: "",
      body: "",
      bullets: [],
      secondaryTitle: "",
      secondaryBullets: [],
      imageUrls: [],
      highlightStat: "",
      speakerNotes: "",
      bgColor: bg,
      elements: [
        {
          id: `el-${Date.now()}-1`,
          type: "text",
          x: 7,
          y: 12,
          w: 60,
          h: 18,
          zIndex: 2,
          opacity: 100,
          text: "หัวข้อสไลด์ใหม่",
          fontFamily: "Prompt",
          fontSize: 36,
          fontWeight: 600,
          lineHeight: 1.15,
          color: fg,
        },
        {
          id: `el-${Date.now()}-2`,
          type: "text",
          x: 7,
          y: 34,
          w: 50,
          h: 24,
          zIndex: 2,
          opacity: 100,
          text: "ดับเบิลคลิกเพื่อพิมพ์ข้อความ หรือลากย้าย/ย่อขยายได้อิสระ",
          fontFamily: "Prompt",
          fontSize: 15,
          fontWeight: 400,
          lineHeight: 1.6,
          color: isDarkBg ? "#CBD5E1" : "#4B5563",
        },
      ],
    };
    const nextSlides = [...draftDeck.slides];
    nextSlides.splice(activeSlideIdx + 1, 0, nextSlide);
    updateDraft({ slides: nextSlides });
    setActiveSlideIdx(activeSlideIdx + 1);
    setShowAddSlideMenu(false);
  }

  function handleUpdateElement(elId: string, patch: Partial<SlideElement>) {
    if (!activeSlide || !activeSlide.elements) return;
    const nextElements = activeSlide.elements.map((el) =>
      el.id === elId ? { ...el, ...patch } : el
    );
    updateActiveSlide({ elements: nextElements });
  }

  function handleAddElement(type: "text" | "image" | "shape") {
    if (!activeSlide) return;
    const existing = activeSlide.elements ?? [];
    const maxZ = existing.reduce((m, e) => Math.max(m, e.zIndex ?? 1), 1);
    const bg = (activeSlide.bgColor || "#FFFFFF").toLowerCase();
    const isDarkBg = bg.startsWith("#0") || bg.startsWith("#1") || bg === "#637352";
    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const created: SlideElement =
      type === "text"
        ? {
            id,
            type: "text",
            x: 12,
            y: 22,
            w: 40,
            h: 16,
            zIndex: maxZ + 1,
            opacity: 100,
            text: "ข้อความใหม่",
            fontFamily: "Prompt",
            fontSize: 24,
            fontWeight: 600,
            lineHeight: 1.3,
            color: isDarkBg ? "#FFFFFF" : "#111111",
          }
        : type === "image"
        ? {
            id,
            type: "image",
            x: 52,
            y: 18,
            w: 36,
            h: 48,
            zIndex: maxZ + 1,
            opacity: 100,
            bgColor: isDarkBg ? "#262A34" : "#E5E7EB",
            borderRadius: 8,
            objectFit: "cover",
            imageUrl: "",
          }
        : {
            id,
            type: "shape",
            x: 16,
            y: 30,
            w: 28,
            h: 32,
            zIndex: maxZ + 1,
            opacity: 100,
            bgColor: draftDeck?.accentColor || "#F2EC00",
            borderRadius: 12,
          };

    updateActiveSlide({ elements: [...existing, created] });
    setSelectedElementId(id);
  }

  function handleDuplicateElement(elId: string) {
    if (!activeSlide?.elements) return;
    const src = activeSlide.elements.find((e) => e.id === elId);
    if (!src) return;
    const maxZ = activeSlide.elements.reduce((m, e) => Math.max(m, e.zIndex ?? 1), 1);
    const copy: SlideElement = {
      ...structuredClone(src),
      id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.min(90, src.x + 3),
      y: Math.min(90, src.y + 3),
      zIndex: maxZ + 1,
    };
    updateActiveSlide({ elements: [...activeSlide.elements, copy] });
    setSelectedElementId(copy.id);
  }

  function handleDeleteElement(elId: string) {
    if (!activeSlide?.elements) return;
    updateActiveSlide({
      elements: activeSlide.elements.filter((e) => e.id !== elId),
    });
    if (selectedElementId === elId) setSelectedElementId(null);
  }

  function handleMoveLayer(elId: string, dir: "up" | "down") {
    if (!activeSlide?.elements) return;
    const target = activeSlide.elements.find((e) => e.id === elId);
    if (!target) return;
    const currentZ = target.zIndex ?? 1;
    const nextZ = dir === "up" ? currentZ + 1 : Math.max(1, currentZ - 1);
    handleUpdateElement(elId, { zIndex: nextZ });
  }

  function handleAddSlide(layout: SlideLayout) {
    if (!draftDeck) return;
    const nextSlide = createDefaultSlide(layout, draftDeck.slides.length + 1);
    const nextSlides = [...draftDeck.slides];
    nextSlides.splice(activeSlideIdx + 1, 0, nextSlide);
    updateDraft({ slides: nextSlides });
    setActiveSlideIdx(activeSlideIdx + 1);
    setShowAddSlideMenu(false);
  }

  function handleDuplicateSlide(idx: number) {
    if (!draftDeck) return;
    const src = draftDeck.slides[idx];
    if (!src) return;
    const copy: SlideItem = {
      ...structuredClone(src),
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    const nextSlides = [...draftDeck.slides];
    nextSlides.splice(idx + 1, 0, copy);
    updateDraft({ slides: nextSlides });
    setActiveSlideIdx(idx + 1);
  }

  function handleMoveSlide(idx: number, dir: -1 | 1) {
    if (!draftDeck) return;
    const target = idx + dir;
    if (target < 0 || target >= draftDeck.slides.length) return;
    const nextSlides = [...draftDeck.slides];
    const [moved] = nextSlides.splice(idx, 1);
    nextSlides.splice(target, 0, moved);
    updateDraft({ slides: nextSlides });
    setActiveSlideIdx(target);
  }

  function handleDeleteSlide(idx: number) {
    if (!draftDeck || draftDeck.slides.length <= 1) return;
    const nextSlides = draftDeck.slides.filter((_, i) => i !== idx);
    updateDraft({ slides: nextSlides });
    setActiveSlideIdx(Math.max(0, Math.min(idx, nextSlides.length - 1)));
  }

  async function handleUploadSlideImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeSlide) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 1024, 0.8);
      const nextImgs = [...activeSlide.imageUrls, dataUrl].slice(0, 4);
      updateActiveSlide({ imageUrls: nextImgs });
    } catch {
      setError("ไม่สามารถอ่านไฟล์รูปภาพได้");
    } finally {
      if (imageUploadRef.current) imageUploadRef.current.value = "";
    }
  }

  async function handleExportPdf() {
    if (!draftDeck || exportingPdf) return;
    setExportingPdf(true);
    setError(null);
    try {
      const blob = await exportPresentationDeckPdf(draftDeck);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = (draftDeck.title || "presentation")
        .trim()
        .replace(/[^a-zA-Z0-9ก-๙_-]+/g, "-");
      a.download = `${safeName}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("ส่งออก PDF 16:9 สำเร็จ");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export PDF ไม่สำเร็จ");
    } finally {
      setExportingPdf(false);
    }
  }

  function openPresenter() {
    setPresenterMode(true);
    try {
      if (presenterRef.current?.requestFullscreen) {
        void presenterRef.current.requestFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Fallback modal overlay works even if browser denies fullscreen
    }
  }

  function closePresenter() {
    setPresenterMode(false);
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }

  // Keyboard navigation in Presenter Mode & Editor
  useEffect(() => {
    const total = draftDeck?.slides.length ?? 0;
    if (total === 0) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditingInput =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (!presenterMode && isEditingInput) return;

      if (e.key === "ArrowRight" || (presenterMode && (e.key === " " || e.key === "PageDown"))) {
        if (presenterMode) e.preventDefault();
        setActiveSlideIdx((p) => Math.min(total - 1, p + 1));
      } else if (e.key === "ArrowLeft" || (presenterMode && e.key === "PageUp")) {
        if (presenterMode) e.preventDefault();
        setActiveSlideIdx((p) => Math.max(0, p - 1));
      } else if (presenterMode && e.key === "Escape") {
        closePresenter();
      } else if (presenterMode && (e.key === "n" || e.key === "N")) {
        setShowPresenterNotes((v) => !v);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draftDeck?.slides.length, presenterMode]);

  return (
    <section className="space-y-4">
      {/* Top Deck Bar */}
      <div className="rounded-[24px] bento-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <Presentation className="h-4 w-4" style={{ color: accentColor }} />
              Slide Studio (Presentation Designer)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              ออกแบบสไลด์พรีเซนเทชั่น 16:9 สำหรับทีมครีเอทีฟ, AE และผู้บริหาร · พรีเซนต์เต็มจอ + Export PDF 16:9
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeDeckId ?? ""}
              onChange={(e) => {
                const found = decks.find((d) => d.id === e.target.value);
                if (found) selectDeck(found);
              }}
              className="max-w-[240px] rounded-full bento-input px-3.5 py-1.5 text-xs font-medium text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              {decks.length === 0 && <option value="">ยังไม่มี Deck</option>}
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.slides.length} หน้า)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowNewModal((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
            >
              <Plus className="h-3.5 w-3.5" />
              สร้าง Deck ใหม่
            </button>

            {draftDeck && (
              <>
                <button
                  type="button"
                  onClick={() => void handleDuplicateDeck()}
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-3 py-1.5 text-xs text-slate-600 dark:text-[#A1A6B0]"
                  title="ทำสำเนา Deck"
                >
                  <Copy className="h-3.5 w-3.5" />
                  สำเนา
                </button>

                <button
                  type="button"
                  onClick={openPresenter}
                  className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  Presenter Mode
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportPdf()}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50 dark:text-white"
                >
                  {exportingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Export PDF 16:9
                </button>

                <button
                  type="button"
                  onClick={() => void handleSaveDeck()}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "กำลังบันทึก..." : dirty ? "บันทึกการแก้ไข*" : "บันทึกแล้ว"}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteDeck()}
                  className="rounded-full p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                  title="ลบ Deck นี้"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Starter Template Picker */}
        {showNewModal && (
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 space-y-4 dark:border-white/15 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                <Sparkles className="h-3.5 w-3.5" style={{ color: accentColor }} />
                5 พรีเซ็ตดีไซน์พรีเมียม — ปรับแต่งได้อิสระทุกจุด (ข้อความ ฟอนต์ รูป กรอบ ตำแหน่ง)
              </p>
              <button type="button" onClick={() => setShowNewModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {VISUAL_DECK_PRESETS.map((preset, idx) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCreateFromVisualPreset(preset)}
                  className="group rounded-2xl bento-subcard p-3 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-blue-500/40 cursor-pointer disabled:opacity-50"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-[#D1D5DB]">
                      #{idx + 1} · {preset.tag}
                    </span>
                    <div className="flex items-center -space-x-1">
                      {preset.previewSwatches.map((hex, si) => (
                        <span
                          key={si}
                          className="h-4 w-4 rounded-full border border-slate-300 dark:border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {preset.name}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-[#8E929B]">
                    {preset.subtitle}
                  </p>
                </button>
              ))}
            </div>

            <div className="border-t border-slate-200/70 pt-3 dark:border-white/10">
              <p className="mb-2 text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                เทมเพลตแบบโครงสร้างด่วน (กรอกข้อความแล้วจัดหน้าอัตโนมัติ)
              </p>
              <div className="grid gap-2.5 md:grid-cols-3">
                {DECK_STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleCreateFromTemplate(tpl)}
                    className="rounded-xl bento-subcard p-3 text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                      {tpl.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      {tpl.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Deck Metadata + Theme Strip */}
        {draftDeck && (
          <div className="grid gap-3 border-t border-slate-200/70 pt-3 md:grid-cols-12 dark:border-white/10">
            <datalist id="slide-project-list">
              {projectSuggestions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>

            <div className="space-y-1 md:col-span-4">
              <label className="text-[10px] text-slate-500">ชื่อ Deck</label>
              <input
                type="text"
                value={draftDeck.title}
                onChange={(e) => updateDraft({ title: e.target.value })}
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1 md:col-span-3">
              <label className="text-[10px] text-slate-500">ลูกค้า</label>
              <input
                type="text"
                value={draftDeck.clientName}
                onChange={(e) => updateDraft({ clientName: e.target.value })}
                placeholder="ชื่อลูกค้า / แบรนด์"
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[10px] text-slate-500">โปรเจกต์</label>
              <input
                type="text"
                list="slide-project-list"
                value={draftDeck.projectTitle}
                onChange={(e) => updateDraft({ projectTitle: e.target.value })}
                placeholder="โปรเจกต์..."
                className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1 md:col-span-3">
              <label className="flex items-center gap-1 text-[10px] text-slate-500">
                <Palette className="h-3 w-3" />
                ธีมสี & Accent
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={draftDeck.themeId}
                  onChange={(e) => {
                    const nextThemeId = e.target.value as SlideThemeId;
                    const theme = SLIDE_THEMES[nextThemeId];
                    updateDraft({
                      themeId: nextThemeId,
                      accentColor: theme.defaultAccent,
                    });
                  }}
                  className="flex-1 rounded-xl bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  {Object.values(SLIDE_THEMES).map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.label}
                    </option>
                  ))}
                </select>
                <input
                  type="color"
                  value={draftDeck.accentColor}
                  onChange={(e) => updateDraft({ accentColor: e.target.value })}
                  title="สี Accent"
                  className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center justify-between rounded-2xl bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-300">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading && !draftDeck ? (
        <div className="rounded-[24px] bento-card py-16 text-center text-xs text-slate-500">
          กำลังโหลด Slide Studio...
        </div>
      ) : !draftDeck ? (
        <div className="rounded-[24px] bento-card p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">ยังไม่มี Presentation Deck</p>
          <button
            type="button"
            onClick={() => void handleCreateFromTemplate(DECK_STARTER_TEMPLATES[0])}
            className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: accentColor }}
          >
            <Plus className="h-4 w-4" />
            สร้าง Pitch Deck แรก
          </button>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-12">
          {/* LEFT: SLIDE LIST */}
          <div className="rounded-[24px] bento-card p-3.5 space-y-2.5 xl:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                สไลด์ ({draftDeck.slides.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAddSlideMenu((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                style={{ backgroundColor: accentColor }}
              >
                <Plus className="h-3 w-3" />
                เพิ่ม
              </button>
            </div>

            {showAddSlideMenu && (
              <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-2 space-y-1 dark:border-white/10 dark:bg-black/40">
                <p className="px-1 text-[10px] font-semibold text-slate-400">
                  เพิ่มสไลด์ใหม่:
                </p>
                <button
                  type="button"
                  onClick={handleAddFreeformSlide}
                  className="block w-full rounded-lg bg-blue-500/15 px-2 py-1.5 text-left text-[11px] font-semibold text-blue-600 hover:bg-blue-500/25 dark:text-blue-300 cursor-pointer"
                >
                  + สไลด์อิสระ (ปรับแต่งได้ทุกจุด)
                </button>
                {ALL_LAYOUTS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => handleAddSlide(l)}
                    className="block w-full rounded-lg px-2 py-1 text-left text-[11px] text-slate-700 hover:bg-slate-500/10 dark:text-[#E2E4E9]"
                  >
                    {SLIDE_LAYOUT_META[l].label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 xl:grid-cols-1 max-h-[540px] overflow-y-auto pr-0.5">
              {draftDeck.slides.map((s, idx) => {
                const isSelected = idx === activeSlideIdx;
                return (
                  <div
                    key={s.id}
                    className={`group rounded-2xl border p-1.5 transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-500/10"
                        : "border-slate-200/60 bg-white/40 dark:border-white/10 dark:bg-white/[0.02]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className="w-full text-left"
                    >
                      <SlideCanvas
                        deckTitle={draftDeck.title}
                        clientName={draftDeck.clientName}
                        themeId={draftDeck.themeId}
                        accentColor={draftDeck.accentColor}
                        slide={s}
                        slideIndex={idx}
                        totalSlides={draftDeck.slides.length}
                        compact
                      />
                    </button>
                    <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-slate-500">
                      <span className="truncate font-mono">
                        {String(idx + 1).padStart(2, "0")} · {s.layout}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(idx, -1)}
                          disabled={idx === 0}
                          className="p-0.5 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(idx, 1)}
                          disabled={idx === draftDeck.slides.length - 1}
                          className="p-0.5 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateSlide(idx)}
                          className="p-0.5 hover:text-slate-900 dark:hover:text-white"
                          title="คัดลอกสไลด์"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSlide(idx)}
                          disabled={draftDeck.slides.length <= 1}
                          className="p-0.5 hover:text-rose-500 disabled:opacity-30"
                          title="ลบสไลด์"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CENTER: LIVE 16:9 STAGE */}
          <div className="space-y-3 xl:col-span-6">
            <div className="rounded-[24px] bento-card p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-[#A1A6B0]">
                  Live 16:9 Preview · หน้า {activeSlideIdx + 1} /{" "}
                  {draftDeck.slides.length} (
                  {activeSlide ? SLIDE_LAYOUT_META[activeSlide.layout].label : ""})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveSlideIdx((p) => Math.max(0, p - 1))}
                    disabled={activeSlideIdx === 0}
                    className="rounded-lg bento-subcard p-1.5 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSlideIdx((p) =>
                        Math.min(draftDeck.slides.length - 1, p + 1)
                      )
                    }
                    disabled={activeSlideIdx === draftDeck.slides.length - 1}
                    className="rounded-lg bento-subcard p-1.5 disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {activeSlide && (
                <div className="overflow-hidden rounded-[18px] shadow-2xl">
                  <SlideCanvas
                    deckTitle={draftDeck.title}
                    clientName={draftDeck.clientName}
                    themeId={draftDeck.themeId}
                    accentColor={draftDeck.accentColor}
                    slide={activeSlide}
                    slideIndex={activeSlideIdx}
                    totalSlides={draftDeck.slides.length}
                    editable={Boolean(activeSlide.elements?.length)}
                    selectedElementId={selectedElementId}
                    onSelectElement={setSelectedElementId}
                    onUpdateElement={handleUpdateElement}
                  />
                </div>
              )}
              {activeSlide?.elements && activeSlide.elements.length > 0 && (
                <p className="text-[11px] text-slate-400 text-center">
                  คลิกที่ข้อความ/รูป/กรอบเพื่อเลือก · ลากเพื่อย้ายตำแหน่ง · ดึงจุดมุมเพื่อย่อขยาย · ดับเบิลคลิกข้อความเพื่อพิมพ์ทันที
                </p>
              )}
            </div>
          </div>

          {/* RIGHT: SLIDE CONTENT & LAYOUT EDITOR */}
          {activeSlide && (
            <div className="rounded-[24px] bento-card p-4 space-y-3 xl:col-span-4 max-h-[680px] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200/70 pb-2 dark:border-white/10">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  <LayoutTemplate
                    className="h-3.5 w-3.5"
                    style={{ color: accentColor }}
                  />
                  แก้ไขสไลด์ที่ {activeSlideIdx + 1}
                </h3>
                <span className="text-[10px] text-slate-400">
                  {activeSlide.elements?.length ? "โหมดปรับแต่งอิสระ" : "อัปเดตพรีวิวทันที"}
                </span>
              </div>

              {activeSlide.elements && activeSlide.elements.length > 0 ? (
                <FreeformElementInspector
                  slide={activeSlide}
                  selectedElement={
                    activeSlide.elements.find((e) => e.id === selectedElementId) ??
                    null
                  }
                  accentColor={accentColor}
                  onUpdateSlide={updateActiveSlide}
                  onUpdateElement={handleUpdateElement}
                  onAddElement={handleAddElement}
                  onDuplicateElement={handleDuplicateElement}
                  onDeleteElement={handleDeleteElement}
                  onMoveLayer={handleMoveLayer}
                />
              ) : (
                <>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-500">
                  Layout สไลด์
                </label>
                <select
                  value={activeSlide.layout}
                  onChange={(e) =>
                    updateActiveSlide({
                      layout: e.target.value as SlideLayout,
                    })
                  }
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  {ALL_LAYOUTS.map((l) => (
                    <option key={l} value={l}>
                      {SLIDE_LAYOUT_META[l].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">Eyebrow / เลขบท</label>
                  <input
                    type="text"
                    value={activeSlide.eyebrow}
                    onChange={(e) =>
                      updateActiveSlide({ eyebrow: e.target.value })
                    }
                    className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-500">Highlight Stat</label>
                  <input
                    type="text"
                    value={activeSlide.highlightStat}
                    onChange={(e) =>
                      updateActiveSlide({ highlightStat: e.target.value })
                    }
                    placeholder="เช่น 3x Recall / ฿180,000"
                    className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">หัวข้อหลัก (Title)</label>
                <textarea
                  rows={2}
                  value={activeSlide.title}
                  onChange={(e) => updateActiveSlide({ title: e.target.value })}
                  className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">หัวข้อรอง (Subtitle)</label>
                <input
                  type="text"
                  value={activeSlide.subtitle}
                  onChange={(e) =>
                    updateActiveSlide({ subtitle: e.target.value })
                  }
                  className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">เนื้อหา / หมายเหตุบนสไลด์ (Body)</label>
                <textarea
                  rows={2}
                  value={activeSlide.body}
                  onChange={(e) => updateActiveSlide({ body: e.target.value })}
                  className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">
                  รายการหลัก / Bullets (1 บรรทัด = 1 ข้อ)
                </label>
                <textarea
                  rows={4}
                  value={activeSlide.bullets.join("\n")}
                  onChange={(e) =>
                    updateActiveSlide({
                      bullets: e.target.value.split("\n"),
                    })
                  }
                  placeholder={
                    activeSlide.layout === "pricing"
                      ? "แพ็กเกจ · ราคา | รายละเอียด"
                      : activeSlide.layout === "timeline"
                      ? "Week 1 · ชื่อเฟส — รายละเอียด"
                      : "หัวข้อย่อยทีละบรรทัด"
                  }
                  className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              {(activeSlide.layout === "two_column" ||
                activeSlide.layout === "agenda" ||
                activeSlide.layout === "moodboard" ||
                activeSlide.layout === "pricing") && (
                <div className="space-y-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500">
                      หัวข้อคอลัมน์ 2 / Color Chips Title
                    </label>
                    <input
                      type="text"
                      value={activeSlide.secondaryTitle}
                      onChange={(e) =>
                        updateActiveSlide({ secondaryTitle: e.target.value })
                      }
                      className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500">
                      รายการฝั่งขวา / รหัสสี HEX (1 บรรทัด = 1 ข้อ)
                    </label>
                    <textarea
                      rows={3}
                      value={activeSlide.secondaryBullets.join("\n")}
                      onChange={(e) =>
                        updateActiveSlide({
                          secondaryBullets: e.target.value.split("\n"),
                        })
                      }
                      className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                    />
                  </div>
                </div>
              )}

              {(activeSlide.layout === "moodboard" ||
                activeSlide.layout === "cover") && (
                <div className="space-y-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-500">
                      รูปภาพประกอบ / Moodboard (สูงสุด 4 รูป)
                    </label>
                    <input
                      ref={imageUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadSlideImage(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => imageUploadRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[10px] font-medium text-slate-700 dark:text-[#F5F6F8]"
                    >
                      <ImagePlus className="h-3 w-3" />
                      อัปโหลดรูป
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={activeSlide.imageUrls.join("\n")}
                    onChange={(e) =>
                      updateActiveSlide({
                        imageUrls: e.target.value
                          .split("\n")
                          .map((u) => u.trim())
                          .filter(Boolean)
                          .slice(0, 4),
                      })
                    }
                    placeholder="วางลิงก์รูป https://... (บรรทัดละ 1 รูป) หรือกดอัปโหลดรูป"
                    className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">
                  Speaker Notes (แสดงใน Presenter Mode — กด N)
                </label>
                <textarea
                  rows={2}
                  value={activeSlide.speakerNotes}
                  onChange={(e) =>
                    updateActiveSlide({ speakerNotes: e.target.value })
                  }
                  placeholder="คีย์เวิร์ดหรือสคริปต์พูดสำหรับคนพรีเซนต์..."
                  className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* FULLSCREEN PRESENTER MODE */}
      {presenterMode && draftDeck && activeSlide && (
        <div
          ref={presenterRef}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#06070A] p-4 sm:p-8"
        >
          <div className="flex w-full max-w-6xl items-center justify-between text-xs text-white/70">
            <span className="font-medium">
              {draftDeck.title} · Slide {activeSlideIdx + 1} /{" "}
              {draftDeck.slides.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPresenterNotes((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs transition ${
                  showPresenterNotes
                    ? "bg-white text-black"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Notes (N)
              </button>
              <button
                type="button"
                onClick={closePresenter}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-white hover:bg-white/20"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                ออก (Esc)
              </button>
            </div>
          </div>

          <div className="flex w-full max-w-6xl flex-1 items-center justify-center py-3">
            <div className="w-full max-h-[80vh] overflow-hidden rounded-[20px] shadow-2xl">
              <SlideCanvas
                deckTitle={draftDeck.title}
                clientName={draftDeck.clientName}
                themeId={draftDeck.themeId}
                accentColor={draftDeck.accentColor}
                slide={activeSlide}
                slideIndex={activeSlideIdx}
                totalSlides={draftDeck.slides.length}
              />
            </div>
          </div>

          {showPresenterNotes && (
            <div className="mb-3 w-full max-w-4xl rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs text-white/90 backdrop-blur-md">
              <span className="font-semibold text-amber-300">Speaker Notes: </span>
              {activeSlide.speakerNotes || "ไม่มีโน้ตสำหรับสไลด์นี้"}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveSlideIdx((p) => Math.max(0, p - 1))}
              disabled={activeSlideIdx === 0}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="min-w-[70px] text-center font-mono text-xs text-white/80">
              {activeSlideIdx + 1} / {draftDeck.slides.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveSlideIdx((p) =>
                  Math.min(draftDeck.slides.length - 1, p + 1)
                )
              }
              disabled={activeSlideIdx === draftDeck.slides.length - 1}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
