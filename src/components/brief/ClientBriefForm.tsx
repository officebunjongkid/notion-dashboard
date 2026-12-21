"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import type { BriefTemplate } from "@/lib/brief-templates";

interface ClientBriefFormProps {
  template: BriefTemplate;
}

export function ClientBriefForm({ template }: ClientBriefFormProps) {
  const draftKey = `bjk_brief_draft_${template.type}`;
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [attachments, setAttachments] = useState<
    Array<{ name: string; url: string }>
  >([]);
  const [honeypot, setHoneypot] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // Restore saved draft from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        values?: Record<string, string | string[]>;
        attachments?: Array<{ name: string; url: string }>;
      };
      if (parsed.values && Object.keys(parsed.values).length > 0) {
        setValues(parsed.values);
        setDraftRestored(true);
      }
      if (Array.isArray(parsed.attachments) && parsed.attachments.length > 0) {
        setAttachments(parsed.attachments);
      }
    } catch {
      // Ignore corrupt local draft
    }
  }, [draftKey]);

  // Autosave draft whenever user edits
  useEffect(() => {
    if (submitted) return;
    if (Object.keys(values).length === 0 && attachments.length === 0) return;
    try {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({ values, attachments })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [attachments, draftKey, submitted, values]);

  function clearDraft() {
    setValues({});
    setAttachments([]);
    setFieldErrors({});
    setError(null);
    setDraftRestored(false);
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
  }

  async function handleImageFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadError(null);
    const remaining = Math.max(0, 6 - attachments.length);
    const batch = Array.from(files).slice(0, remaining);
    if (batch.length === 0) {
      setUploadError("แนบได้สูงสุด 6 รูปต่อบรีฟ");
      return;
    }
    setUploadingImages(true);
    try {
      for (const file of batch) {
        if (!file.type.startsWith("image/")) {
          setUploadError("รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP, GIF)");
          continue;
        }
        if (file.size > 6 * 1024 * 1024) {
          setUploadError(`ไฟล์ "${file.name}" มีขนาดเกิน 6 MB`);
          continue;
        }
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/public/brief/upload", {
          method: "POST",
          body: fd,
        });
        const json = (await res.json()) as {
          url?: string;
          name?: string;
          error?: string;
        };
        if (!res.ok || !json.url) {
          throw new Error(json.error || `อัปโหลด "${file.name}" ไม่สำเร็จ`);
        }
        setAttachments((prev) => [
          ...prev,
          { name: json.name || file.name, url: json.url! },
        ]);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ"
      );
    } finally {
      setUploadingImages(false);
    }
  }

  function setStringField(key: string, val: string) {
    setValues((prev) => ({ ...prev, [key]: val }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function toggleMultiOption(key: string, option: string) {
    setValues((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      const next = current.includes(option)
        ? current.filter((x) => x !== option)
        : [...current, option];
      return { ...prev, [key]: next };
    });
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    // Inline validation across all required fields (text, select, multiselect)
    const nextErrors: Record<string, string> = {};
    let firstInvalidKey: string | null = null;

    for (const section of template.sections) {
      for (const field of section.fields) {
        if (!field.required) continue;
        if (field.type === "multiselect") {
          const arr = Array.isArray(values[field.key])
            ? (values[field.key] as string[])
            : [];
          if (arr.length === 0) {
            nextErrors[field.key] = `กรุณาเลือกอย่างน้อย 1 ตัวเลือก`;
            if (!firstInvalidKey) firstInvalidKey = field.key;
          }
        } else {
          const val =
            typeof values[field.key] === "string"
              ? (values[field.key] as string).trim()
              : "";
          if (!val) {
            nextErrors[field.key] = `กรุณากรอกข้อมูลในช่องนี้`;
            if (!firstInvalidKey) firstInvalidKey = field.key;
          }
        }
      }
    }

    if (firstInvalidKey) {
      setFieldErrors(nextErrors);
      setError("กรุณากรอกข้อมูลที่จำเป็น (*) ให้ครบถ้วนก่อนส่งบรีฟ");
      const el = document.getElementById(`brief-field-${firstInvalidKey}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const str = (k: string) =>
        typeof values[k] === "string" ? (values[k] as string).trim() : "";
      const list = (k: string) =>
        Array.isArray(values[k]) ? (values[k] as string[]).join(", ") : str(k);

      const objectiveSummary =
        str("brandStory") ||
        str("brandOverview") ||
        str("keyMessage") ||
        list("campaignObjective") ||
        template.title;

      const res = await fetch("/api/public/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          website: honeypot,
          briefType: template.type,
          clientName: str("clientName"),
          projectTitle: str("projectTitle"),
          contactName: [str("contactName"), str("contactChannel")]
            .filter(Boolean)
            .join(" · "),
          objective: objectiveSummary,
          deliverables: list("deliverables"),
          budgetNote: str("budgetNote"),
          dueDate: str("dueDate"),
          refUrl: str("refUrl") || str("brandCiUrl") || str("currentLinks"),
          attachments,
          answers: values,
        }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "ส่งบรีฟไม่สำเร็จ");
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งบรีฟไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FAFAF8] px-4 py-8 text-[#111316] sm:px-6 sm:py-12"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/brief"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition hover:border-black/25 hover:text-[#111316]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            ดูฟอร์มบรีฟทั้งหมด (3 แบบ)
          </Link>
          <div className="flex items-center gap-3 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              ประมาณ {template.estimatedMinutes}
            </span>
            {(draftRestored || Object.keys(values).length > 0) && !submitted && (
              <button
                type="button"
                onClick={clearDraft}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs text-neutral-500 hover:bg-black/5 hover:text-[#111316]"
              >
                <RotateCcw className="h-3 w-3" />
                ล้างแบบร่าง
              </button>
            )}
          </div>
        </div>

        {/* Studio Brief Header */}
        <header className="rounded-2xl border border-black/10 bg-white p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 pb-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-icon.png"
                alt="BUNJONGKID STUDIO"
                className="h-8 w-8 rounded-full object-cover ring-1 ring-black/10"
              />
              <span className="text-xs font-semibold tracking-[0.14em] text-[#111316]">
                BUNJONGKID STUDIO
              </span>
            </div>
            <span className="rounded-full bg-[#111316] px-3 py-1 text-[11px] font-semibold text-white">
              {template.badge}
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#111316] sm:text-3xl">
              {template.title}
            </h1>
            <p className="text-sm leading-relaxed text-neutral-600">
              {template.subtitle}
            </p>
          </div>
          {draftRestored && !submitted && (
            <p className="text-[11px] text-neutral-500">
              กู้คืนแบบร่างที่กรอกค้างไว้ให้แล้ว · ระบบบันทึกอัตโนมัติบนเครื่องนี้
            </p>
          )}
        </header>

        {submitted ? (
          <div className="rounded-2xl border border-emerald-600/25 bg-emerald-50 p-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
            <h2 className="text-xl font-bold text-emerald-900">
              ได้รับบรีฟเรียบร้อยแล้ว ขอบคุณครับ
            </h2>
            <p className="mx-auto max-w-md text-sm text-emerald-800/80">
              ทีม BUNJONGKID ได้รับข้อมูล {template.badge} ของโปรเจกต์ &ldquo;
              {typeof values.projectTitle === "string"
                ? values.projectTitle
                : ""}
              &rdquo; แล้ว และจะติดต่อกลับเพื่อสรุปขั้นตอนถัดไปโดยเร็ว
            </p>
            <div className="pt-2">
              <Link
                href="/brief"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#111316] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800"
              >
                กรอกฟอร์มส่วนอื่นเพิ่มเติม
              </Link>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-5"
          >
            {/* Hidden honeypot for spam bots */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              aria-hidden="true"
              className="hidden"
            />

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-600/25 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            {template.sections.map((section) => (
              <section
                key={section.id}
                className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6 space-y-5"
              >
                <div className="border-b border-black/8 pb-3">
                  <h2 className="text-base font-bold text-[#111316]">
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-1 text-xs text-neutral-500">
                      {section.subtitle}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {section.fields.map((field) => {
                    const inputId = `brief-field-${field.key}`;
                    const fieldErr = fieldErrors[field.key];
                    const strVal =
                      typeof values[field.key] === "string"
                        ? (values[field.key] as string)
                        : "";
                    const arrVal = Array.isArray(values[field.key])
                      ? (values[field.key] as string[])
                      : [];

                    return (
                      <div
                        key={field.key}
                        id={
                          field.type === "multiselect" ||
                          field.type === "slider"
                            ? inputId
                            : undefined
                        }
                        className={`space-y-1.5 ${
                          field.halfWidth ? "sm:col-span-1" : "sm:col-span-2"
                        }`}
                      >
                        <label
                          htmlFor={
                            field.type === "multiselect" ||
                            field.type === "slider"
                              ? undefined
                              : inputId
                          }
                          className="block text-xs font-semibold text-[#111316]"
                        >
                          {field.label}
                          {field.required && (
                            <span className="ml-0.5 text-rose-600">*</span>
                          )}
                        </label>

                        {field.type === "textarea" && (
                          <textarea
                            id={inputId}
                            required={field.required}
                            rows={field.rows ?? 3}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            placeholder={field.placeholder}
                            className={`w-full rounded-xl border bg-[#FAFAF8] px-3.5 py-2.5 text-sm leading-relaxed text-[#111316] transition focus:bg-white ${
                              fieldErr
                                ? "border-rose-500"
                                : "border-black/15 focus:border-[#111316]"
                            }`}
                          />
                        )}

                        {(field.type === "text" ||
                          field.type === "url" ||
                          field.type === "date") && (
                          <input
                            id={inputId}
                            required={field.required}
                            type={field.type}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            placeholder={field.placeholder}
                            className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#111316] transition focus:bg-white ${
                              fieldErr
                                ? "border-rose-500"
                                : "border-black/15 focus:border-[#111316]"
                            }`}
                          />
                        )}

                        {field.type === "select" && (
                          <select
                            id={inputId}
                            required={field.required}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#111316] transition focus:bg-white ${
                              fieldErr
                                ? "border-rose-500"
                                : "border-black/15 focus:border-[#111316]"
                            }`}
                          >
                            <option value="">-- กรุณาเลือก --</option>
                            {(field.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        {field.type === "slider" && (
                          <div
                            role="radiogroup"
                            aria-label={field.label}
                            className="rounded-xl border border-black/10 bg-[#FAFAF8] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-neutral-600">
                              <span>{field.leftLabel ?? "1"}</span>
                              <span>{field.rightLabel ?? "5"}</span>
                            </div>
                            <div className="grid grid-cols-5 gap-2">
                              {[1, 2, 3, 4, 5].map((n) => {
                                const encoded = `${n}/5 (${field.leftLabel ?? "1"} ⟷ ${field.rightLabel ?? "5"})`;
                                const active = strVal === encoded;
                                return (
                                  <button
                                    key={n}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() =>
                                      setStringField(field.key, encoded)
                                    }
                                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition ${
                                      active
                                        ? "bg-[#111316] text-white"
                                        : "border border-black/10 bg-white text-neutral-700 hover:border-black/30"
                                    }`}
                                  >
                                    {n}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {field.type === "multiselect" && (
                          <div
                            role="group"
                            aria-label={field.label}
                            className="flex flex-wrap gap-2 pt-0.5"
                          >
                            {(field.options ?? []).map((opt) => {
                              const selected = arrVal.includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() =>
                                    toggleMultiOption(field.key, opt)
                                  }
                                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                                    selected
                                      ? "border-[#111316] bg-[#111316] text-white"
                                      : "border-black/15 bg-[#FAFAF8] text-neutral-700 hover:border-black/35 hover:bg-white"
                                  }`}
                                >
                                  {selected && <Check className="h-3.5 w-3.5" />}
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {fieldErr && (
                          <p className="text-xs font-medium text-rose-600">
                            {fieldErr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {/* Reference Images / Moodboard Upload with Drag & Drop */}
            <section className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#111316]">
                    แนบรูปภาพเรฟเฟอเรนซ์ / Moodboard / ตัวอย่างสินค้า
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {template.type === "identity"
                      ? "แนะนำมากสำหรับงานดีไซน์: แนบรูปสไตล์ที่ชอบ โลโก้เดิม บรรจุภัณฑ์ หรือ Moodboard ได้สูงสุด 6 รูป (JPG/PNG/WEBP/GIF ไม่เกิน 6 MB/รูป)"
                      : "แนบรูปตัวอย่างสินค้า ภาพประกอบ หรือเรฟเฟอเรนซ์เพิ่มเติมได้สูงสุด 6 รูป (JPG/PNG/WEBP/GIF ไม่เกิน 6 MB/รูป)"}
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-neutral-500">
                  {attachments.length}/6 รูป
                </span>
              </div>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadingImages && attachments.length < 6) {
                    setIsDragging(true);
                  }
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!uploadingImages && attachments.length < 6) {
                    void handleImageFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                  isDragging
                    ? "border-[#111316] bg-neutral-100"
                    : "border-black/15 bg-[#FAFAF8] hover:border-black/35"
                } ${
                  uploadingImages || attachments.length >= 6
                    ? "pointer-events-none opacity-60"
                    : ""
                }`}
              >
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleImageFiles(e.target.files);
                    e.currentTarget.value = "";
                  }}
                />
                {uploadingImages ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin text-neutral-600" />
                    <span className="text-xs font-semibold text-neutral-700">
                      กำลังอัปโหลดรูปภาพ...
                    </span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-5 w-5 text-[#111316]" />
                    <span className="text-xs font-semibold text-[#111316]">
                      ลากวางรูปภาพที่นี่ หรือคลิกเพื่อเลือกไฟล์ (เลือกหลายรูปพร้อมกันได้)
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      รองรับ JPG, PNG, WEBP, GIF · สูงสุด 6 MB ต่อรูป
                    </span>
                  </>
                )}
              </label>

              {uploadError && (
                <p className="rounded-xl border border-rose-600/20 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {uploadError}
                </p>
              )}

              {attachments.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {attachments.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="relative overflow-hidden rounded-xl border border-black/10 bg-[#FAFAF8]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.name}
                        className="h-32 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label={`ลบรูป ${img.name}`}
                        className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-rose-600"
                        title="ลบรูปนี้"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <div className="truncate px-2.5 py-1.5 text-[11px] text-neutral-600">
                        {img.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white p-5">
              <p className="text-xs text-neutral-500">
                ข้อมูลทั้งหมดจะถูกเก็บเป็นความลับและส่งตรงถึงทีม AE ของ BUNJONGKID STUDIO
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#111316] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50 sm:w-auto"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "กำลังส่งบรีฟ..." : "ส่งบรีฟให้ทีมงาน"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
