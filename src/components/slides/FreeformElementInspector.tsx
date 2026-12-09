"use client";

import { useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Loader2,
  Square,
  Trash2,
  Type,
} from "lucide-react";
import { SLIDE_FONT_OPTIONS } from "@/components/slides/preset-decks";
import { resizeImageToDataUrl } from "@/lib/settings";
import type { SlideElement, SlideItem } from "@/types/phase5";

interface FreeformElementInspectorProps {
  slide: SlideItem;
  selectedElement: SlideElement | null;
  accentColor: string;
  onUpdateSlide: (patch: Partial<SlideItem>) => void;
  onUpdateElement: (id: string, patch: Partial<SlideElement>) => void;
  onAddElement: (type: "text" | "image" | "shape") => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onMoveLayer: (id: string, dir: "up" | "down") => void;
}

const BG_SWATCHES = [
  "#FFFFFF",
  "#F4F2EB",
  "#09090B",
  "#0047CC",
  "#637352",
  "#F2EC00",
  "#F6C5B6",
  "#111318",
];

export function FreeformElementInspector({
  slide,
  selectedElement,
  accentColor,
  onUpdateSlide,
  onUpdateElement,
  onAddElement,
  onDuplicateElement,
  onDeleteElement,
  onMoveLayer,
}: FreeformElementInspectorProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedElement) return;
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 1400, 0.85);
      onUpdateElement(selectedElement.id, { imageUrl: dataUrl });
    } catch {
      // ignore invalid file
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-4">
      {/* Quick Add Elements Bar */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-slate-600 dark:text-[#A1A6B0]">
          เพิ่มองค์ประกอบลงสไลด์ (ลากวาง & ย่อขยายได้บนแคนวาส)
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onAddElement("text")}
            className="inline-flex items-center justify-center gap-1 rounded-xl bento-subcard px-2 py-2 text-[11px] font-medium text-slate-800 hover:border-slate-900/20 dark:text-[#F5F6F8] cursor-pointer"
          >
            <Type className="h-3.5 w-3.5" style={{ color: accentColor }} />
            + ข้อความ
          </button>
          <button
            type="button"
            onClick={() => onAddElement("image")}
            className="inline-flex items-center justify-center gap-1 rounded-xl bento-subcard px-2 py-2 text-[11px] font-medium text-slate-800 hover:border-slate-900/20 dark:text-[#F5F6F8] cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" style={{ color: accentColor }} />
            + รูปภาพ
          </button>
          <button
            type="button"
            onClick={() => onAddElement("shape")}
            className="inline-flex items-center justify-center gap-1 rounded-xl bento-subcard px-2 py-2 text-[11px] font-medium text-slate-800 hover:border-slate-900/20 dark:text-[#F5F6F8] cursor-pointer"
          >
            <Square className="h-3.5 w-3.5" style={{ color: accentColor }} />
            + กรอบ/สี
          </button>
        </div>
      </div>

      {/* Selected Element Controls */}
      {selectedElement ? (
        <div className="space-y-3.5 border-t border-slate-200/70 pt-3 dark:border-white/10">
          {/* Header Actions */}
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-300">
              {selectedElement.type === "text"
                ? "กำลังแก้: ข้อความ"
                : selectedElement.type === "image"
                ? "กำลังแก้: กรอบรูปภาพ"
                : "กำลังแก้: กรอบ / รูปทรง"}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="นำขึ้นหน้า"
                onClick={() => onMoveLayer(selectedElement.id, "up")}
                className="rounded-lg bento-subcard p-1.5 text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="ส่งไปด้านหลัง"
                onClick={() => onMoveLayer(selectedElement.id, "down")}
                className="rounded-lg bento-subcard p-1.5 text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="ทำซ้ำชิ้นนี้"
                onClick={() => onDuplicateElement(selectedElement.id)}
                className="rounded-lg bento-subcard p-1.5 text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="ลบชิ้นนี้"
                onClick={() => onDeleteElement(selectedElement.id)}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* TEXT INSPECTOR */}
          {selectedElement.type === "text" && (
            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
                  ข้อความ (หรือดับเบิลคลิกบนสไลด์เพื่อพิมพ์)
                </label>
                <textarea
                  rows={3}
                  value={selectedElement.text ?? ""}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { text: e.target.value })
                  }
                  className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-[#8E929B]">
                  ฟอนต์ (Font)
                </label>
                <select
                  value={selectedElement.fontFamily || "Prompt"}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      fontFamily: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bento-input px-2.5 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                >
                  {SLIDE_FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                    ขนาด (px)
                  </label>
                  <input
                    type="number"
                    min={8}
                    max={160}
                    value={selectedElement.fontSize ?? 16}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        fontSize: Math.max(8, Number(e.target.value) || 16),
                      })
                    }
                    className="w-full rounded-lg bento-input px-2 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                    ความหนา
                  </label>
                  <select
                    value={selectedElement.fontWeight ?? 400}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        fontWeight: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg bento-input px-2 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    {[300, 400, 500, 600, 700, 800].map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                    สีตัวอักษร
                  </label>
                  <div className="flex items-center gap-1 rounded-lg bento-input px-1.5 py-1">
                    <input
                      type="color"
                      value={selectedElement.color || "#111111"}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, {
                          color: e.target.value,
                        })
                      }
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="truncate text-[10px] font-mono text-slate-500">
                      {selectedElement.color || "#111"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                    จัดแนวข้อความ
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "left", icon: AlignLeft },
                        { id: "center", icon: AlignCenter },
                        { id: "right", icon: AlignRight },
                      ] as const
                    ).map(({ id, icon: Icon }) => {
                      const active = (selectedElement.textAlign || "left") === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            onUpdateElement(selectedElement.id, {
                              textAlign: id,
                            })
                          }
                          className={`flex items-center justify-center rounded-lg py-1.5 cursor-pointer ${
                            active
                              ? "bg-blue-600 text-white"
                              : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                    ระยะบรรทัด ({selectedElement.lineHeight ?? 1.35})
                  </label>
                  <input
                    type="range"
                    min={0.9}
                    max={2.4}
                    step={0.05}
                    value={selectedElement.lineHeight ?? 1.35}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        lineHeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-500 mt-1"
                  />
                </div>
              </div>
            </div>
          )}

          {/* IMAGE INSPECTOR */}
          {selectedElement.type === "image" && (
            <div className="space-y-2.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadImage(e)}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white shadow-sm cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  อัปโหลดรูปจากเครื่อง
                </button>
                {selectedElement.imageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateElement(selectedElement.id, { imageUrl: "" })
                    }
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-500 cursor-pointer"
                  >
                    ล้างรูป
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  หรือวางลิงก์รูปภาพ (Image URL)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={
                    selectedElement.imageUrl?.startsWith("data:")
                      ? ""
                      : selectedElement.imageUrl ?? ""
                  }
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      imageUrl: e.target.value,
                    })
                  }
                  className="w-full rounded-lg bento-input px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-[#8E929B]">
                  การครอปภาพ
                </span>
                <div className="inline-flex gap-1">
                  {(["cover", "contain"] as const).map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      onClick={() =>
                        onUpdateElement(selectedElement.id, { objectFit: fit })
                      }
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        (selectedElement.objectFit || "cover") === fit
                          ? "bg-blue-600 text-white"
                          : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
                      }`}
                    >
                      {fit === "cover" ? "เต็มกรอบ" : "พอดีภาพ"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* FRAME / BOX / COLOR INSPECTOR (All element types) */}
          <div className="space-y-2.5 border-t border-slate-200/70 pt-3 dark:border-white/10">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-[#A1A6B0]">
              กรอบ สีพื้นหลัง & มุมโค้ง
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  สีพื้นหลังกรอบ
                </label>
                <div className="flex items-center gap-1 rounded-lg bento-input px-1.5 py-1">
                  <input
                    type="color"
                    value={
                      selectedElement.bgColor &&
                      selectedElement.bgColor.startsWith("#")
                        ? selectedElement.bgColor
                        : "#EFEFEF"
                    }
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        bgColor: e.target.value,
                      })
                    }
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateElement(selectedElement.id, { bgColor: "" })
                    }
                    className="ml-auto text-[10px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    โปร่งใส
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  สีเส้นขอบ
                </label>
                <div className="flex items-center gap-1 rounded-lg bento-input px-1.5 py-1">
                  <input
                    type="color"
                    value={
                      selectedElement.borderColor &&
                      selectedElement.borderColor.startsWith("#")
                        ? selectedElement.borderColor
                        : "#111111"
                    }
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        borderColor: e.target.value,
                        borderWidth: selectedElement.borderWidth || 1,
                      })
                    }
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateElement(selectedElement.id, { borderWidth: 0 })
                    }
                    className="ml-auto text-[10px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    ไร้ขอบ
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  ขอบ ({selectedElement.borderWidth ?? 0}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={8}
                  value={selectedElement.borderWidth ?? 0}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      borderWidth: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  มุมโค้ง ({selectedElement.borderRadius ?? 0})
                </label>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={selectedElement.borderRadius ?? 0}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      borderRadius: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-slate-500 dark:text-[#8E929B]">
                  ทึบ ({selectedElement.opacity ?? 100}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={selectedElement.opacity ?? 100}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      opacity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-[#A1A6B0] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(selectedElement.shadow)}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    shadow: e.target.checked,
                  })
                }
                className="rounded accent-blue-600"
              />
              ใส่เงาใต้กรอบ (Drop Shadow)
            </label>
          </div>

          {/* EXACT POSITION & SIZE */}
          <div className="space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-white/10">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-[#A1A6B0]">
              ตำแหน่ง & ขนาด (% บนสไลด์)
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { k: "x", label: "X%" },
                  { k: "y", label: "Y%" },
                  { k: "w", label: "กว้าง%" },
                  { k: "h", label: "สูง%" },
                ] as const
              ).map(({ k, label }) => (
                <div key={k}>
                  <label className="block text-[10px] text-slate-400">
                    {label}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={selectedElement[k]}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        [k]: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-lg bento-input px-1.5 py-1 text-[11px] text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* SLIDE BACKGROUND & NOTES WHEN NOTHING IS SELECTED */
        <div className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-white/10">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            คลิกที่ข้อความ รูป หรือกรอบบนสไลด์เพื่อย้าย ย่อขยาย หรือแก้สไตล์ — หรือตั้งค่าพื้นหลังสไลด์ด้านล่าง:
          </p>
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              สีพื้นหลังสไลด์นี้
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="color"
                value={slide.bgColor || "#FFFFFF"}
                onChange={(e) => onUpdateSlide({ bgColor: e.target.value })}
                className="h-7 w-8 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0 dark:border-white/15"
              />
              {BG_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateSlide({ bgColor: hex })}
                  title={hex}
                  className="h-6 w-6 rounded-full border border-slate-300 dark:border-white/20 cursor-pointer"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              ชื่อสไลด์ (แสดงในรายการด้านซ้าย)
            </label>
            <input
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ title: e.target.value })}
              className="w-full rounded-xl bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
              Speaker Notes
            </label>
            <textarea
              rows={3}
              value={slide.speakerNotes}
              onChange={(e) => onUpdateSlide({ speakerNotes: e.target.value })}
              placeholder="โน้ตสำหรับผู้พรีเซนต์..."
              className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
