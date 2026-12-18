"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { matchFlowAccountInvoicesForProject } from "@/lib/flowaccount-demo";
import type { ProjectItem } from "@/types/dashboard";
import type { FlowAccountInvoice } from "@/types/executive";
import type { MarginStatus, ProjectMarginRecord } from "@/types/phase5";

interface ProjectMarginPanelProps {
  projects: ProjectItem[];
  accentColor: string;
  flowAccountInvoices?: FlowAccountInvoice[];
}

const STATUS_META: Record<MarginStatus, { label: string; badgeClass: string }> =
  {
    on_track: {
      label: "ปกติ (On Track)",
      badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    },
    at_risk: {
      label: "ใกล้เต็มงบ / โควต้า",
      badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    },
    over_scope: {
      label: "เกินงบ / เกินรอบแก้",
      badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    },
    completed: {
      label: "ปิดงานแล้ว",
      badgeClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
    },
  };

function formatBaht(val: number): string {
  return `฿${Math.round(val).toLocaleString("th-TH")}`;
}

export function ProjectMarginPanel({
  projects,
  accentColor,
  flowAccountInvoices = [],
}: ProjectMarginPanelProps) {
  const [margins, setMargins] = useState<ProjectMarginRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "alerts">("all");

  // Create / Edit Form
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProjectMarginRecord | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [sellingPrice, setSellingPrice] = useState("100000");
  const [estimatedCost, setEstimatedCost] = useState("45000");
  const [actualCost, setActualCost] = useState("0");
  const [revisionQuota, setRevisionQuota] = useState("2");
  const [revisionsUsed, setRevisionsUsed] = useState("0");
  const [status, setStatus] = useState<MarginStatus>("on_track");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncingMarginId, setSyncingMarginId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProjectMarginRecord | null>(null);

  const formFlowMatch = useMemo(() => {
    if (!showForm || flowAccountInvoices.length === 0) return null;
    const matched = matchFlowAccountInvoicesForProject(
      projectTitle,
      clientName,
      flowAccountInvoices
    );
    return matched.matchType !== "none" ? matched : null;
  }, [clientName, flowAccountInvoices, projectTitle, showForm]);

  const projectSuggestions = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.title.trim()).filter(Boolean))
      ).sort(),
    [projects]
  );

  const loadMargins = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/margins", { cache: "no-store" });
      const json = (await res.json()) as {
        margins?: ProjectMarginRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลดข้อมูล Margin ไม่สำเร็จ");
      setMargins(json.margins ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลดข้อมูล Margin ไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMargins();
  }, [loadMargins]);

  const summary = useMemo(() => {
    const totalSelling = margins.reduce((s, m) => s + m.sellingPrice, 0);
    const totalActualCost = margins.reduce((s, m) => s + m.actualCost, 0);
    const netProfit = totalSelling - totalActualCost;
    const avgMarginPct =
      totalSelling > 0 ? Math.round((netProfit / totalSelling) * 100) : 0;

    const alertItems = margins.filter(
      (m) =>
        m.actualCost > m.estimatedCost ||
        m.actualCost > m.sellingPrice ||
        m.revisionsUsed > m.revisionQuota
    );

    return {
      totalSelling,
      totalActualCost,
      netProfit,
      avgMarginPct,
      alertCount: alertItems.length,
    };
  }, [margins]);

  const displayedMargins = useMemo(() => {
    if (filterMode === "alerts") {
      return margins.filter(
        (m) =>
          m.actualCost > m.estimatedCost ||
          m.actualCost > m.sellingPrice ||
          m.revisionsUsed > m.revisionQuota ||
          m.revisionsUsed === m.revisionQuota
      );
    }
    return margins;
  }, [filterMode, margins]);

  function openCreate() {
    setEditing(null);
    setProjectTitle("");
    setClientName("");
    setSellingPrice("100000");
    setEstimatedCost("45000");
    setActualCost("0");
    setRevisionQuota("2");
    setRevisionsUsed("0");
    setStatus("on_track");
    setNotes("");
    setShowForm(true);
  }

  function openEdit(m: ProjectMarginRecord) {
    setEditing(m);
    setProjectTitle(m.projectTitle);
    setClientName(m.clientName);
    setSellingPrice(String(m.sellingPrice));
    setEstimatedCost(String(m.estimatedCost));
    setActualCost(String(m.actualCost));
    setRevisionQuota(String(m.revisionQuota));
    setRevisionsUsed(String(m.revisionsUsed));
    setStatus(m.status);
    setNotes(m.notes);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!projectTitle.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        projectTitle: projectTitle.trim(),
        clientName: clientName.trim(),
        sellingPrice: Number(sellingPrice) || 0,
        estimatedCost: Number(estimatedCost) || 0,
        actualCost: Number(actualCost) || 0,
        revisionQuota: Number(revisionQuota) || 0,
        revisionsUsed: Number(revisionsUsed) || 0,
        status,
        notes: notes.trim(),
      };

      if (editing) {
        const res = await fetch(`/api/margins/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as {
          margin?: ProjectMarginRecord;
          error?: string;
        };
        if (!res.ok || !json.margin) {
          throw new Error(json.error || "บันทึกไม่สำเร็จ");
        }
        setMargins((prev) =>
          prev.map((m) => (m.id === json.margin!.id ? json.margin! : m))
        );
      } else {
        const res = await fetch("/api/margins", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as {
          margin?: ProjectMarginRecord;
          error?: string;
        };
        if (!res.ok || !json.margin) {
          throw new Error(json.error || "สร้างรายการไม่สำเร็จ");
        }
        setMargins((prev) => [json.margin!, ...prev]);
      }

      setShowForm(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustRevision(m: ProjectMarginRecord, delta: number) {
    const nextUsed = Math.max(0, m.revisionsUsed + delta);
    try {
      const res = await fetch(`/api/margins/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revisionsUsed: nextUsed }),
      });
      const json = (await res.json()) as { margin?: ProjectMarginRecord };
      if (res.ok && json.margin) {
        setMargins((prev) =>
          prev.map((x) => (x.id === json.margin!.id ? json.margin! : x))
        );
      }
    } catch {
      // Ignore error
    }
  }

  async function handleSyncSellingFromFlowAccount(
    m: ProjectMarginRecord,
    billedTotal: number
  ) {
    setSyncingMarginId(m.id);
    setError(null);
    try {
      const res = await fetch(`/api/margins/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sellingPrice: Math.round(billedTotal) }),
      });
      const json = (await res.json()) as {
        margin?: ProjectMarginRecord;
        error?: string;
      };
      if (!res.ok || !json.margin) {
        throw new Error(json.error || "อัปเดตราคาขายไม่สำเร็จ");
      }
      setMargins((prev) =>
        prev.map((x) => (x.id === json.margin!.id ? json.margin! : x))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "อัปเดตราคาขายจาก FlowAccount ไม่สำเร็จ"
      );
    } finally {
      setSyncingMarginId(null);
    }
  }

  async function executeDelete(m: ProjectMarginRecord) {
    const res = await fetch(`/api/margins/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      setMargins((prev) => prev.filter((x) => x.id !== m.id));
    }
    setPendingDelete(null);
  }

  function handleDelete(m: ProjectMarginRecord) {
    setPendingDelete(m);
  }

  return (
    <div className="space-y-4">
      {/* Scope Guard Alert Banner */}
      {summary.alertCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-rose-500/40 bg-rose-500/12 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <div className="text-xs">
              <p className="font-semibold text-rose-600 dark:text-rose-300">
                Scope Guard เตือนภัย: พบ {summary.alertCount} โปรเจกต์ที่เกินงบต้นทุน หรือ เกินโควต้ารอบแก้ไขแล้ว!
              </p>
              <p className="mt-0.5 text-rose-600/80 dark:text-rose-300/80">
                แนะนำให้ AE แจ้งลูกค้าเรื่องค่าบริการรอบเพิ่มเติม หรือทบทวนต้นทุนฟรีแลนซ์ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setFilterMode((prev) => (prev === "alerts" ? "all" : "alerts"))
            }
            className="rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-600"
          >
            {filterMode === "alerts" ? "แสดงทั้งหมด" : "กรองเฉพาะโปรเจกต์เตือน"}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            มูลค่าราคาขายรวม
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
            {formatBaht(summary.totalSelling)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {margins.length} โปรเจกต์ที่ติดตามอยู่
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            ต้นทุนผลิต / ฟรีแลนซ์จริงรวม
          </p>
          <p className="mt-1 text-2xl font-semibold text-amber-500 tabular-nums">
            {formatBaht(summary.totalActualCost)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            รวมค่าใช้จ่ายที่บันทึกแล้ว
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            กำไรสุทธิรวม (Gross Margin)
          </p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              summary.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
            }`}
          >
            {formatBaht(summary.netProfit)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-500">
            Margin เฉลี่ย {summary.avgMarginPct}%
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
            สถานะ Scope Guard
          </p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              summary.alertCount > 0 ? "text-rose-500" : "text-emerald-500"
            }`}
          >
            {summary.alertCount} รายการ
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            เกินงบต้นทุน หรือ เกินโควต้ารอบแก้
          </p>
        </div>
      </div>

      {/* Header + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            <Coins className="h-4 w-4" style={{ color: accentColor }} />
            Project Margin & Scope Guard
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            คุมราคาขาย ต้นทุนผลิต/ฟรีแลนซ์ และโควต้ารอบแก้ไข (เตือนสีแดงอัตโนมัติเมื่อเกินขอบเขต)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setFilterMode((prev) => (prev === "all" ? "alerts" : "all"))
            }
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              filterMode === "alerts"
                ? "bg-rose-500 text-white"
                : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
            }`}
          >
            {filterMode === "alerts" ? "เฉพาะรายการเตือน" : "ดูทั้งหมด"}
          </button>

          <button
            type="button"
            onClick={() => void loadMargins()}
            disabled={loading}
            className="rounded-full bento-subcard p-2 text-slate-600 dark:text-[#A1A6B0]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <Plus className="h-3.5 w-3.5" />
            เพิ่มโปรเจกต์
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          {error}
        </div>
      )}

      {/* Inline Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-[24px] bento-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              {editing
                ? `แก้ไขข้อมูล Margin: ${editing.projectTitle}`
                : "ตั้งค่า Margin & โควต้ารอบแก้ไขโปรเจกต์"}
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <datalist id="margin-project-suggestions">
            {projectSuggestions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ชื่อโปรเจกต์ *</label>
              <input
                required
                type="text"
                list="margin-project-suggestions"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="เช่น Haksa Coffee Rebrand"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ชื่อลูกค้า</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="เช่น Haksa Coffee Co., Ltd."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <label className="text-[11px] text-slate-500">ราคาขาย (บาท)</label>
                {formFlowMatch && formFlowMatch.billedTotal > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSellingPrice(String(Math.round(formFlowMatch.billedTotal)))
                    }
                    className="text-[10px] font-medium text-sky-500 hover:underline"
                    title="ดึงยอดบิลจาก FlowAccount มาใส่เป็นราคาขาย"
                  >
                    ใช้บิล {formatBaht(formFlowMatch.billedTotal)}
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">งบต้นทุนตั้งไว้ (บาท)</label>
              <input
                type="number"
                min={0}
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ต้นทุนผลิต/ฟรีแลนซ์จริง</label>
              <input
                type="number"
                min={0}
                value={actualCost}
                onChange={(e) => setActualCost(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">โควต้ารอบแก้ (รอบ)</label>
              <input
                type="number"
                min={0}
                value={revisionQuota}
                onChange={(e) => setRevisionQuota(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ใช้รอบแก้ไปแล้ว</label>
              <input
                type="number"
                min={0}
                value={revisionsUsed}
                onChange={(e) => setRevisionsUsed(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">สถานะ</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MarginStatus)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                <option value="on_track">ปกติ (คำนวณเตือนอัตโนมัติ)</option>
                <option value="at_risk">เฝ้าระวัง</option>
                <option value="over_scope">เกินขอบเขต</option>
                <option value="completed">ปิดงานแล้ว</option>
              </select>
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] text-slate-500">หมายเหตุต้นทุน / รอบแก้</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="เช่น ค่าจ้างฟรีแลนซ์ถ่ายภาพ + ค่าสถานที่..."
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className="rounded-full bento-subcard px-4 py-2 text-xs text-slate-600 dark:text-[#A1A6B0]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
              style={{ backgroundColor: accentColor }}
            >
              {saving ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
            </button>
          </div>
        </form>
      )}

      {/* Cards Grid */}
      {loading && displayedMargins.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-[22px] bento-card p-5 space-y-3"
            >
              <div className="h-4 w-32 rounded-full bg-slate-500/15" />
              <div className="h-5 w-2/3 rounded-lg bg-slate-500/15" />
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="h-14 rounded-xl bg-slate-500/10" />
                <div className="h-14 rounded-xl bg-slate-500/10" />
                <div className="h-14 rounded-xl bg-slate-500/10" />
              </div>
            </div>
          ))}
        </div>
      ) : !loading && displayedMargins.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-[24px] bento-card border border-dashed border-slate-200/80 p-10 text-center dark:border-white/10">
          <Coins className="h-7 w-7 text-slate-400" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              {filterMode === "alerts"
                ? "ไม่มีโปรเจกต์ที่เกินงบหรือเกินรอบแก้"
                : "ยังไม่มีรายการติดตาม Margin โปรเจกต์"}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {filterMode === "alerts"
                ? "ทุกโปรเจกต์อยู่ในเกณฑ์ปกติ"
                : "เพิ่มโปรเจกต์เพื่อคุมต้นทุน รอบแก้ไข และเชื่อมเทียบยอดบิล FlowAccount อัตโนมัติ"}
            </p>
          </div>
          {filterMode !== "alerts" && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-1 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มโปรเจกต์แรก
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
        {displayedMargins.map((m) => {
          const isOverBudget =
            m.actualCost > m.estimatedCost || m.actualCost > m.sellingPrice;
          const isOverRev = m.revisionsUsed > m.revisionQuota;
          const isAtRevLimit =
            m.revisionsUsed === m.revisionQuota && m.revisionQuota > 0;
          const hasRedAlert = isOverBudget || isOverRev;

          const netMargin = m.sellingPrice - m.actualCost;
          const marginPct =
            m.sellingPrice > 0
              ? Math.round((netMargin / m.sellingPrice) * 100)
              : 0;
          const costRatio =
            m.estimatedCost > 0
              ? Math.min(100, Math.round((m.actualCost / m.estimatedCost) * 100))
              : 0;
          const revRatio =
            m.revisionQuota > 0
              ? Math.min(100, Math.round((m.revisionsUsed / m.revisionQuota) * 100))
              : 100;

          const effectiveStatus: MarginStatus =
            m.status === "completed"
              ? "completed"
              : isOverRev
              ? "over_scope"
              : isOverBudget
              ? "at_risk"
              : m.status;
          const statusMeta = STATUS_META[effectiveStatus];
          const flowMatch =
            flowAccountInvoices.length > 0
              ? matchFlowAccountInvoicesForProject(
                  m.projectTitle,
                  m.clientName,
                  flowAccountInvoices
                )
              : null;

          return (
            <div
              key={m.id}
              className={`rounded-[22px] bento-card p-5 space-y-3.5 transition ${
                hasRedAlert
                  ? "border-2 border-rose-500/70 shadow-[0_0_0_1px_rgba(244,63,94,0.2)]"
                  : isAtRevLimit
                  ? "border border-amber-500/45"
                  : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      {hasRedAlert ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {statusMeta.label}
                    </span>
                    {isOverBudget && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                        เกินงบ +{formatBaht(m.actualCost - m.estimatedCost)}
                      </span>
                    )}
                    {isOverRev && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                        เกินรอบแก้ ({m.revisionsUsed}/{m.revisionQuota})
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                    {m.projectTitle}
                  </h4>
                  {m.clientName && (
                    <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
                      ลูกค้า: {m.clientName}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/10 hover:text-slate-900 dark:hover:text-white"
                    title="แก้ไข"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(m)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    title="ลบ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Financial Grid */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-500/5 p-3 text-xs tabular-nums">
                <div>
                  <p className="text-[10px] text-slate-400">ราคาขาย</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {formatBaht(m.sellingPrice)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">ต้นทุนจริง / งบ</p>
                  <p
                    className={`font-semibold ${
                      isOverBudget
                        ? "text-rose-500"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {formatBaht(m.actualCost)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    งบ {formatBaht(m.estimatedCost)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">กำไรสุทธิ</p>
                  <p
                    className={`font-semibold ${
                      netMargin >= 0 ? "text-emerald-500" : "text-rose-500"
                    }`}
                  >
                    {formatBaht(netMargin)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Margin {marginPct}%
                  </p>
                </div>
              </div>

              {flowMatch && flowMatch.matchType !== "none" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 px-3 py-2 text-[11px]">
                  <div className="space-y-0.5">
                    <p className="font-medium text-sky-700 dark:text-sky-300">
                      FlowAccount{" "}
                      {flowMatch.matchType === "project"
                        ? `(ตรงโปรเจกต์ · ${flowMatch.invoices.length} บิล)`
                        : `(รวมบิลลูกค้า · ${flowMatch.invoices.length} บิล)`}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums dark:text-[#A1A6B0]">
                      ออกบิล {formatBaht(flowMatch.billedTotal)} · รับแล้ว{" "}
                      <span className="text-emerald-500">
                        {formatBaht(flowMatch.paidTotal)}
                      </span>
                      {flowMatch.unpaidTotal > 0 && (
                        <>
                          {" "}
                          · ค้าง{" "}
                          <span className="text-amber-500">
                            {formatBaht(flowMatch.unpaidTotal)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  {flowMatch.billedTotal > 0 &&
                    Math.round(flowMatch.billedTotal) !==
                      Math.round(m.sellingPrice) && (
                      <button
                        type="button"
                        disabled={syncingMarginId === m.id}
                        onClick={() =>
                          void handleSyncSellingFromFlowAccount(
                            m,
                            flowMatch.billedTotal
                          )
                        }
                        className="shrink-0 rounded-full bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-600 transition hover:bg-sky-500/25 disabled:opacity-50 dark:text-sky-300"
                      >
                        {syncingMarginId === m.id
                          ? "กำลังอัปเดต..."
                          : "ดึงเป็นราคาขาย"}
                      </button>
                    )}
                </div>
              )}

              {/* Cost & Revision Bars */}
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-[#8E929B]">
                      ใช้งบต้นทุนผลิต
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        isOverBudget ? "text-rose-500" : "text-slate-700 dark:text-[#D5D8E0]"
                      }`}
                    >
                      {m.estimatedCost > 0
                        ? `${Math.round((m.actualCost / m.estimatedCost) * 100)}%`
                        : "0%"}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${costRatio}%`,
                        backgroundColor: isOverBudget ? "#F43F5E" : accentColor,
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/40 px-3 py-2 dark:border-white/10 dark:bg-white/[0.02]">
                  <div className="flex-1 min-w-[160px]">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-[#8E929B]">
                        โควต้ารอบแก้ไข
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          isOverRev
                            ? "text-rose-500"
                            : isAtRevLimit
                            ? "text-amber-500"
                            : "text-emerald-500"
                        }`}
                      >
                        {m.revisionsUsed} / {m.revisionQuota} รอบ
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${revRatio}%`,
                          backgroundColor: isOverRev
                            ? "#F43F5E"
                            : isAtRevLimit
                            ? "#F59E0B"
                            : "#10B981",
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleAdjustRevision(m, -1)}
                      disabled={m.revisionsUsed <= 0}
                      className="rounded-lg bento-subcard px-2 py-1 text-[11px] font-medium text-slate-600 disabled:opacity-40 dark:text-[#A1A6B0]"
                      title="ลดจำนวนรอบแก้"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdjustRevision(m, 1)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        m.revisionsUsed >= m.revisionQuota
                          ? "bg-rose-500 text-white hover:bg-rose-600"
                          : "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      }`}
                    >
                      +1 รอบแก้
                    </button>
                  </div>
                </div>
              </div>

              {m.notes && (
                <p className="border-t border-slate-200/60 pt-2 text-[11px] text-slate-500 dark:border-white/5 dark:text-[#8E929B]">
                  {m.notes}
                </p>
              )}
            </div>
          );
        })}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="ลบรายการ Margin โปรเจกต์นี้?"
        description={
          pendingDelete
            ? `ต้องการลบรายการ "${pendingDelete.projectTitle}" ออกจากตารางติดตาม Margin หรือไม่?`
            : undefined
        }
        confirmLabel="ลบรายการ"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void executeDelete(pendingDelete);
        }}
      />
    </div>
  );
}
