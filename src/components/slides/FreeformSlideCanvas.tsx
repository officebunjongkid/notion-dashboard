"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { SLIDE_FONT_OPTIONS } from "@/components/slides/preset-decks";
import type { SlideElement, SlideItem } from "@/types/phase5";

interface FreeformSlideCanvasProps {
  slide: SlideItem;
  fallbackBg: string;
  compact?: boolean;
  editable?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<SlideElement>) => void;
}

type DragMode =
  | { kind: "move"; id: string; startX: number; startY: number; origX: number; origY: number }
  | {
      kind: "resize";
      corner: "nw" | "ne" | "sw" | "se";
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    };

function resolveFontCss(fontFamily?: string): string {
  if (!fontFamily) return '"Prompt", sans-serif';
  const match = SLIDE_FONT_OPTIONS.find((f) => f.id === fontFamily);
  return match ? match.cssFamily : `"${fontFamily}", "Prompt", sans-serif`;
}

function roundHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

export function FreeformSlideCanvas({
  slide,
  fallbackBg,
  compact = false,
  editable = false,
  selectedElementId = null,
  onSelectElement,
  onUpdateElement,
}: FreeformSlideCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(compact ? 0.2 : 0.75);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const dragRef = useRef<DragMode | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setScale(w / 960);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!editable) setEditingTextId(null);
  }, [editable, slide.id]);

  // Pointer drag / resize listeners
  useEffect(() => {
    if (!editable) return;

    function onPointerMove(e: PointerEvent) {
      const drag = dragRef.current;
      const box = containerRef.current?.getBoundingClientRect();
      if (!drag || !box || !onUpdateElement) return;

      const dxPct = ((e.clientX - drag.startX) / box.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / box.height) * 100;

      if (drag.kind === "move") {
        onUpdateElement(drag.id, {
          x: roundHalf(Math.max(-20, Math.min(96, drag.origX + dxPct))),
          y: roundHalf(Math.max(-20, Math.min(96, drag.origY + dyPct))),
        });
      } else {
        let nextX = drag.origX;
        let nextY = drag.origY;
        let nextW = drag.origW;
        let nextH = drag.origH;

        if (drag.corner.includes("e")) {
          nextW = Math.max(4, drag.origW + dxPct);
        }
        if (drag.corner.includes("s")) {
          nextH = Math.max(4, drag.origH + dyPct);
        }
        if (drag.corner.includes("w")) {
          const maxShift = drag.origW - 4;
          const shift = Math.min(maxShift, dxPct);
          nextX = drag.origX + shift;
          nextW = drag.origW - shift;
        }
        if (drag.corner.includes("n")) {
          const maxShift = drag.origH - 4;
          const shift = Math.min(maxShift, dyPct);
          nextY = drag.origY + shift;
          nextH = drag.origH - shift;
        }

        onUpdateElement(drag.id, {
          x: roundHalf(nextX),
          y: roundHalf(nextY),
          w: roundHalf(nextW),
          h: roundHalf(nextH),
        });
      }
    }

    function onPointerUp() {
      dragRef.current = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [editable, onUpdateElement]);

  const sortedElements = [...(slide.elements ?? [])].sort(
    (a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1)
  );

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if (!editable) return;
        if (e.target === e.currentTarget) {
          onSelectElement?.(null);
          setEditingTextId(null);
        }
      }}
      className="relative aspect-[16/9] w-full overflow-hidden rounded-[12px] select-none"
      style={{
        backgroundColor: slide.bgColor || fallbackBg,
      }}
    >
      {sortedElements.map((el) => {
        const isSelected = editable && selectedElementId === el.id;
        const isEditingText = editable && editingTextId === el.id;
        const radiusPx = (el.borderRadius ?? 0) * scale;
        const borderPx = (el.borderWidth ?? 0) * scale;
        const paddingPx = (el.padding ?? 0) * scale;
        const fontPx = Math.max(4, (el.fontSize ?? 16) * scale);
        const letterSp = (el.letterSpacing ?? 0) * scale;

        return (
          <div
            key={el.id}
            onPointerDown={(e) => {
              if (!editable) return;
              e.stopPropagation();
              onSelectElement?.(el.id);
              if (editingTextId && editingTextId !== el.id) {
                setEditingTextId(null);
              }
              if (editingTextId === el.id) return;
              dragRef.current = {
                kind: "move",
                id: el.id,
                startX: e.clientX,
                startY: e.clientY,
                origX: el.x,
                origY: el.y,
              };
            }}
            onDoubleClick={(e) => {
              if (!editable || el.type !== "text") return;
              e.stopPropagation();
              onSelectElement?.(el.id);
              setEditingTextId(el.id);
            }}
            style={{
              position: "absolute",
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              zIndex: el.zIndex ?? 1,
              opacity: (el.opacity ?? 100) / 100,
              backgroundColor: el.bgColor || "transparent",
              borderRadius: `${radiusPx}px`,
              border:
                borderPx > 0
                  ? `${borderPx}px solid ${el.borderColor || "#111111"}`
                  : undefined,
              boxShadow: el.shadow
                ? `0 ${Math.max(4, 14 * scale)}px ${Math.max(8, 30 * scale)}px rgba(0,0,0,0.14)`
                : undefined,
              cursor: editable
                ? isEditingText
                  ? "text"
                  : "move"
                : "default",
            }}
            className={
              isSelected
                ? "ring-2 ring-blue-500 ring-offset-0"
                : editable
                ? "hover:ring-1 hover:ring-blue-400/60"
                : ""
            }
          >
            {/* SHAPE */}
            {el.type === "shape" && <div className="h-full w-full" />}

            {/* IMAGE */}
            {el.type === "image" && (
              <div
                className="relative h-full w-full overflow-hidden"
                style={{ borderRadius: `${radiusPx}px` }}
              >
                {el.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={el.imageUrl}
                    alt=""
                    draggable={false}
                    className="h-full w-full pointer-events-none"
                    style={{ objectFit: el.objectFit || "cover" }}
                  />
                ) : (
                  editable &&
                  !compact && (
                    <label
                      onMouseDown={(e) => e.stopPropagation()}
                      className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 text-center text-black/45 transition hover:bg-black/5 hover:text-black/70"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              onUpdateElement?.(el.id, { imageUrl: reader.result });
                            }
                          };
                          reader.readAsDataURL(file);
                          e.target.value = "";
                        }}
                      />
                      <ImagePlus
                        style={{
                          width: `${Math.max(12, 22 * scale)}px`,
                          height: `${Math.max(12, 22 * scale)}px`,
                        }}
                      />
                      <span
                        style={{
                          fontSize: `${Math.max(8, 11 * scale)}px`,
                          fontFamily: '"Prompt", sans-serif',
                        }}
                      >
                        คลิกเพื่อใส่รูป
                      </span>
                    </label>
                  )
                )}
              </div>
            )}

            {/* TEXT */}
            {el.type === "text" &&
              (isEditingText ? (
                <textarea
                  autoFocus
                  value={el.text ?? ""}
                  onChange={(e) =>
                    onUpdateElement?.(el.id, { text: e.target.value })
                  }
                  onBlur={() => setEditingTextId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="h-full w-full resize-none bg-transparent outline-none"
                  style={{
                    padding: `${paddingPx}px`,
                    fontFamily: resolveFontCss(el.fontFamily),
                    fontSize: `${fontPx}px`,
                    fontWeight: el.fontWeight ?? 400,
                    lineHeight: el.lineHeight ?? 1.35,
                    letterSpacing: `${letterSp}px`,
                    textAlign: el.textAlign ?? "left",
                    color: el.color || "#111111",
                  }}
                />
              ) : (
                <div
                  className="h-full w-full overflow-hidden whitespace-pre-wrap break-words"
                  style={{
                    padding: `${paddingPx}px`,
                    fontFamily: resolveFontCss(el.fontFamily),
                    fontSize: `${fontPx}px`,
                    fontWeight: el.fontWeight ?? 400,
                    lineHeight: el.lineHeight ?? 1.35,
                    letterSpacing: `${letterSp}px`,
                    textAlign: el.textAlign ?? "left",
                    color: el.color || "#111111",
                  }}
                >
                  {el.text || ""}
                </div>
              ))}

            {/* 4 Corner Resize Handles (Edit Mode Only) */}
            {isSelected && !isEditingText && (
              <>
                {(["nw", "ne", "sw", "se"] as const).map((corner) => {
                  const posCls =
                    corner === "nw"
                      ? "-top-1.5 -left-1.5 cursor-nwse-resize"
                      : corner === "ne"
                      ? "-top-1.5 -right-1.5 cursor-nesw-resize"
                      : corner === "sw"
                      ? "-bottom-1.5 -left-1.5 cursor-nesw-resize"
                      : "-bottom-1.5 -right-1.5 cursor-nwse-resize";
                  return (
                    <span
                      key={corner}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          kind: "resize",
                          corner,
                          id: el.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: el.x,
                          origY: el.y,
                          origW: el.w,
                          origH: el.h,
                        };
                      }}
                      className={`absolute h-3 w-3 rounded-full border-2 border-blue-600 bg-white shadow-sm ${posCls}`}
                    />
                  );
                })}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
