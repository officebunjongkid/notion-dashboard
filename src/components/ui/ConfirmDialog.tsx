"use client";

import { useEffect, useId, useState } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  inputType?: "text" | "password";
  inputPlaceholder?: string;
  inputMinLength?: number;
  onConfirm: (inputValue?: string) => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  danger = false,
  loading = false,
  inputType,
  inputPlaceholder,
  inputMinLength = 0,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setInputValue("");
      setInputError(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  function handleConfirm() {
    if (inputType) {
      const trimmed = inputValue.trim();
      if (inputMinLength > 0 && trimmed.length < inputMinLength) {
        setInputError(`กรุณากรอกอย่างน้อย ${inputMinLength} ตัวอักษร`);
        return;
      }
      onConfirm(trimmed);
      return;
    }
    onConfirm();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bento-card p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <h3
            id={titleId}
            className="text-base font-bold text-slate-900 dark:text-[#F5F6F8]"
          >
            {title}
          </h3>
          {description && (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-[#A1A6B0]">
              {description}
            </p>
          )}
        </div>

        {inputType && (
          <div className="space-y-1.5">
            <input
              type={inputType}
              autoFocus
              value={inputValue}
              placeholder={inputPlaceholder}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (inputError) setInputError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              className="bento-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            {inputError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {inputError}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="inline-flex min-h-[40px] items-center justify-center rounded-xl bento-subcard px-4 text-xs font-semibold text-slate-700 transition hover:text-slate-900 dark:text-slate-200 dark:hover:text-white"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className={`inline-flex min-h-[40px] items-center justify-center rounded-xl px-5 text-xs font-semibold text-white transition disabled:opacity-50 ${
              danger
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#111316] hover:bg-neutral-800 dark:bg-white dark:text-[#111316] dark:hover:bg-neutral-200"
            }`}
          >
            {loading ? "กำลังดำเนินการ..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
