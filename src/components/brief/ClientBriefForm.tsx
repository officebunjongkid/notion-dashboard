"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { BriefTemplate } from "@/lib/brief-templates";

interface ClientBriefFormProps {
  template: BriefTemplate;
}

export function ClientBriefForm({ template }: ClientBriefFormProps) {
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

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
      setUploadError(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploadingImages(false);
    }
  }

  function setStringField(key: string, val: string) {
    setValues((prev) => ({ ...prev, [key]: val }));
  }

  function toggleMultiOption(key: string, option: string) {
    setValues((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      const next = current.includes(option)
        ? current.filter((x) => x !== option)
        : [...current, option];
      return { ...prev, [key]: next };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    // Validate required multiselect fields (native HTML required doesn't cover pill groups)
    for (const section of template.sections) {
      for (const field of section.fields) {
        if (field.required && field.type === "multiselect") {
          const arr = Array.isArray(values[field.key])
            ? (values[field.key] as string[])
            : [];
          if (arr.length === 0) {
            setError(`กรุณาเลือกอย่างน้อย 1 ตัวเลือกในหัวข้อ "${field.label}"`);
            return;
          }
        }
      }
    }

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
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งบรีฟไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F6F8] px-4 py-8 text-slate-900 dark:bg-[#0D0F12] dark:text-[#F5F6F8]">
      <div className="mx-auto max-w-3xl space-y-5">
        {/* Back & Header */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/brief"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 dark:border-white/10 dark:bg-[#15181E] dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            ดูฟอร์มบรีฟทั้งหมด (3 แบบ)
          </Link>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            ใช้เวลาประมาณ {template.estimatedMinutes}
          </span>
        </div>

        <header className="rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-sm space-y-2 dark:border-white/10 dark:bg-[#15181E]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold text-white"
              style={{ backgroundColor: template.accentHex }}
            >
              <Sparkles className="h-3 w-3" />
              {template.badge}
            </span>
            <span className="text-[11px] text-slate-400">
              BUNJONGKID STUDIO
            </span>
          </div>
          <h1 className="text-xl font-semibold sm:text-2xl">{template.title}</h1>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-[#8E929B]">
            {template.subtitle}
          </p>
        </header>

        {submitted ? (
          <div className="rounded-[26px] border border-emerald-500/35 bg-emerald-500/10 p-8 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-500" />
            <h2 className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
              ได้รับบรีฟเรียบร้อยแล้ว ขอบคุณครับ!
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              ทีม BUNJONGKID ได้รับข้อมูล {template.badge} ของโปรเจกต์ &ldquo;
              {typeof values.projectTitle === "string" ? values.projectTitle : ""}&rdquo;
              แล้ว และจะติดต่อกลับเพื่อสรุปขั้นตอนถัดไปโดยเร็ว
            </p>
            <div className="pt-2">
              <Link
                href="/brief"
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
              >
                กรอกฟอร์มส่วนอื่นเพิ่มเติม
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            {template.sections.map((section) => (
              <section
                key={section.id}
                className="rounded-[24px] border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4 dark:border-white/10 dark:bg-[#15181E]"
              >
                <div className="border-b border-slate-200/70 pb-2.5 dark:border-white/10">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      {section.subtitle}
                    </p>
                  )}
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  {section.fields.map((field) => {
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
                        className={`space-y-1.5 ${
                          field.halfWidth ? "sm:col-span-1" : "sm:col-span-2"
                        }`}
                      >
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                          {field.label}
                          {field.required && (
                            <span className="ml-0.5 text-rose-500">*</span>
                          )}
                        </label>

                        {field.type === "textarea" && (
                          <textarea
                            required={field.required}
                            rows={field.rows ?? 3}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            placeholder={field.placeholder}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed outline-none transition focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                          />
                        )}

                        {(field.type === "text" ||
                          field.type === "url" ||
                          field.type === "date") && (
                          <input
                            required={field.required}
                            type={field.type}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            placeholder={field.placeholder}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-indigo-500 dark:border-white/10 dark:bg-white/5"
                          />
                        )}

                        {field.type === "select" && (
                          <select
                            required={field.required}
                            value={strVal}
                            onChange={(e) =>
                              setStringField(field.key, e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-indigo-500 dark:border-white/10 dark:bg-[#1C2028]"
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
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 dark:border-white/10 dark:bg-white/5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              <span>{field.leftLabel ?? "1"}</span>
                              <span>{field.rightLabel ?? "5"}</span>
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {[1, 2, 3, 4, 5].map((n) => {
                                const encoded = `${n}/5 (${field.leftLabel ?? "1"} ⟷ ${field.rightLabel ?? "5"})`;
                                const active = strVal === encoded;
                                return (
                                  <button
                                    key={n}
                                    type="button"
                                    onClick={() => setStringField(field.key, encoded)}
                                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                                      active
                                        ? "text-white shadow-sm"
                                        : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                                    }`}
                                    style={
                                      active
                                        ? { backgroundColor: template.accentHex }
                                        : undefined
                                    }
                                  >
                                    {n}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {field.type === "multiselect" && (
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {(field.options ?? []).map((opt) => {
                              const selected = arrVal.includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    toggleMultiOption(field.key, opt)
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${
                                    selected
                                      ? "border-transparent font-semibold text-white shadow-sm"
                                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                                  }`}
                                  style={
                                    selected
                                      ? { backgroundColor: template.accentHex }
                                      : undefined
                                  }
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {/* Reference Images / Moodboard Upload */}
            <section className="rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-sm space-y-3 dark:border-white/10 dark:bg-[#15181E]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
                <div>
                  <h2 className="text-sm font-semibold">
                    แนบรูปภาพเรฟเฟอเรนซ์ / Moodboard / ตัวอย่างสินค้า
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
                    {template.type === "identity"
                      ? "แนะนำมากสำหรับงานดีไซน์: แนบรูปสไตล์ที่ชอบ โลโก้เดิม บรรจุภัณฑ์ หรือ Moodboard ได้สูงสุด 6 รูป (JPG/PNG/WEBP ไม่เกิน 6 MB/รูป)"
                      : "แนบรูปตัวอย่างสินค้า ภาพประกอบ หรือเรฟเฟอเรนซ์เพิ่มเติมได้สูงสุด 6 รูป (JPG/PNG/WEBP ไม่เกิน 6 MB/รูป)"}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-slate-400">
                  {attachments.length}/6 รูป
                </span>
              </div>

              <label
                className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center transition hover:border-slate-300 dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-white/25 ${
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
                    <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                    <span className="text-xs font-medium text-slate-500">
                      กำลังอัปโหลดรูปภาพ...
                    </span>
                  </>
                ) : (
                  <>
                    <ImagePlus
                      className="h-5 w-5"
                      style={{ color: template.accentHex }}
                    />
                    <span className="text-xs font-semibold">
                      คลิกเพื่อเลือกรูปภาพ (เลือกหลายรูปพร้อมกันได้)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      รองรับ JPG, PNG, WEBP, GIF • สูงสุด 6 MB ต่อรูป
                    </span>
                  </>
                )}
              </label>

              {uploadError && (
                <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                  {uploadError}
                </p>
              )}

              {attachments.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {attachments.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-black/30"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.name}
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-rose-500"
                        title="ลบรูปนี้"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="truncate px-2 py-1 text-[10px] text-slate-600 dark:text-slate-300">
                        {img.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#15181E]">
              <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                ข้อมูลทั้งหมดจะถูกเก็บเป็นความลับและส่งตรงถึงทีม AE ของ BUNJONGKID
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: template.accentHex }}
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
