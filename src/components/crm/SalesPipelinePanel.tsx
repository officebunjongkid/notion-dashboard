"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightCircle,
  BadgeDollarSign,
  Calendar,
  CheckCircle2,
  Columns3,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { DealStage, SalesDealRecord } from "@/types/phase5";

interface SalesPipelinePanelProps {
  todayIso: string;
  accentColor: string;
  onConverted?: () => void;
}

const STAGE_META: Record<
  DealStage,
  { label: string; defaultProb: number; badgeClass: string; borderClass: string }
> = {
  lead: {
    label: "Lead (ทักถาม/บรีฟเบื้องต้น)",
    defaultProb: 20,
    badgeClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
    borderClass: "border-slate-400/25",
  },
  proposal: {
    label: "Proposal (ส่งใบเสนอราคา/Deck)",
    defaultProb: 50,
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
    borderClass: "border-sky-500/25",
  },
  negotiation: {
    label: "Negotiation (ต่อรอง/รอเซ็น)",
    defaultProb: 75,
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    borderClass: "border-amber-500/30",
  },
  won: {
    label: "Won (ปิดดีลสำเร็จ)",
    defaultProb: 100,
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    borderClass: "border-emerald-500/30",
  },
  lost: {
    label: "Lost (ไม่ปิดดีล)",
    defaultProb: 0,
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    borderClass: "border-rose-500/25",
  },
};

const STAGE_ORDER: readonly DealStage[] = [
  "lead",
  "proposal",
  "negotiation",
  "won",
  "lost",
];

function formatBaht(val: number): string {
  return `฿${Math.round(val).toLocaleString("th-TH")}`;
}

export function SalesPipelinePanel({
  todayIso,
  accentColor,
  onConverted,
}: SalesPipelinePanelProps) {
  const [deals, setDeals] = useState<SalesDealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | DealStage>("all");

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SalesDealRecord | null>(null);
  const [clientName, setClientName] = useState("");
  const [dealTitle, setDealTitle] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [stage, setStage] = useState<DealStage>("lead");
  const [estimatedValue, setEstimatedValue] = useState("100000");
  const [probability, setProbability] = useState("20");
  const [expectedCloseDate, setExpectedCloseDate] = useState(todayIso);
  const [ownerName, setOwnerName] = useState("");
  const [serviceScope, setServiceScope] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/crm/deals", { cache: "no-store" });
      const json = (await res.json()) as {
        deals?: SalesDealRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "โหลด Sales Pipeline ไม่สำเร็จ");
      setDeals(json.deals ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "โหลด Sales Pipeline ไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeals();
  }, [loadDeals]);

  const metrics = useMemo(() => {
    const openDeals = deals.filter(
      (d) => d.stage === "lead" || d.stage === "proposal" || d.stage === "negotiation"
    );
    const wonDeals = deals.filter((d) => d.stage === "won");
    const lostDeals = deals.filter((d) => d.stage === "lost");

    const openTotal = openDeals.reduce((s, d) => s + d.estimatedValue, 0);
    const weightedForecast = openDeals.reduce(
      (s, d) => s + (d.estimatedValue * d.probability) / 100,
      0
    );
    const wonTotal = wonDeals.reduce((s, d) => s + d.estimatedValue, 0);
    const closedCount = wonDeals.length + lostDeals.length;
    const winRate =
      closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

    return {
      openCount: openDeals.length,
      openTotal,
      weightedForecast,
      wonCount: wonDeals.length,
      wonTotal,
      winRate,
    };
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (stageFilter !== "all" && d.stage !== stageFilter) return false;
      if (!q) return true;
      return [
        d.clientName,
        d.dealTitle,
        d.contactName,
        d.serviceScope,
        d.ownerName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [deals, search, stageFilter]);

  function openCreate() {
    setEditing(null);
    setClientName("");
    setDealTitle("");
    setContactName("");
    setContactInfo("");
    setStage("lead");
    setEstimatedValue("100000");
    setProbability("20");
    setExpectedCloseDate(todayIso);
    setOwnerName("");
    setServiceScope("");
    setNotes("");
    setShowForm(true);
  }

  function openEdit(deal: SalesDealRecord) {
    setEditing(deal);
    setClientName(deal.clientName);
    setDealTitle(deal.dealTitle);
    setContactName(deal.contactName);
    setContactInfo(deal.contactInfo);
    setStage(deal.stage);
    setEstimatedValue(String(deal.estimatedValue));
    setProbability(String(deal.probability));
    setExpectedCloseDate(deal.expectedCloseDate ?? "");
    setOwnerName(deal.ownerName);
    setServiceScope(deal.serviceScope);
    setNotes(deal.notes);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim() || !dealTitle.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        clientName: clientName.trim(),
        dealTitle: dealTitle.trim(),
        contactName: contactName.trim(),
        contactInfo: contactInfo.trim(),
        stage,
        estimatedValue: Number(estimatedValue) || 0,
        probability: Number(probability) || 0,
        expectedCloseDate: expectedCloseDate || null,
        ownerName: ownerName.trim(),
        serviceScope: serviceScope.trim(),
        notes: notes.trim(),
      };

      if (editing) {
        const res = await fetch(`/api/crm/deals/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as {
          deal?: SalesDealRecord;
          error?: string;
        };
        if (!res.ok || !json.deal) {
          throw new Error(json.error || "บันทึกดีลไม่สำเร็จ");
        }
        setDeals((prev) =>
          prev.map((d) => (d.id === json.deal!.id ? json.deal! : d))
        );
      } else {
        const res = await fetch("/api/crm/deals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as {
          deal?: SalesDealRecord;
          error?: string;
        };
        if (!res.ok || !json.deal) {
          throw new Error(json.error || "สร้างดีลไม่สำเร็จ");
        }
        setDeals((prev) => [json.deal!, ...prev]);
      }
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกดีลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStage(deal: SalesDealRecord, nextStage: DealStage) {
    setError(null);
    try {
      const res = await fetch(`/api/crm/deals/${deal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: nextStage,
          probability: STAGE_META[nextStage].defaultProb,
        }),
      });
      const json = (await res.json()) as { deal?: SalesDealRecord; error?: string };
      if (!res.ok || !json.deal) {
        throw new Error(json.error || "อัปเดตสถานะดีลไม่สำเร็จ");
      }
      setDeals((prev) =>
        prev.map((d) => (d.id === json.deal!.id ? json.deal! : d))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปเดตสถานะดีลไม่สำเร็จ");
    }
  }

  async function handleConvertDeal(deal: SalesDealRecord) {
    if (convertingId || deal.convertedAt) return;
    if (
      !window.confirm(
        `ปิดดีล "${deal.dealTitle}" (${formatBaht(deal.estimatedValue)}) และส่งต่อไปสร้าง:\n1) เช็คลิสต์เปิดโปรเจกต์ AE\n2) ใบวางบิลมัดจำ 50% ในแผนกบัญชี\n3) ต้นทุน & โควต้าแก้ใน Margin Guard?`
      )
    ) {
      return;
    }

    setConvertingId(deal.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/crm/deals/${deal.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyLine: true }),
      });
      const json = (await res.json()) as {
        deal?: SalesDealRecord;
        error?: string;
      };
      if (!res.ok || !json.deal) {
        throw new Error(json.error || "ส่งต่อเปิดโปรเจกต์ไม่สำเร็จ");
      }
      setDeals((prev) =>
        prev.map((d) => (d.id === json.deal!.id ? json.deal! : d))
      );
      setNotice(
        `ปิดดีล "${deal.dealTitle}" สำเร็จ! สร้างเช็คลิสต์เปิดโปรเจกต์ AE + ใบวางบิลมัดจำ 50% (บัญชี) + Project Margin เรียบร้อยแล้ว`
      );
      onConverted?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ส่งต่อเปิดโปรเจกต์ไม่สำเร็จ"
      );
    } finally {
      setConvertingId(null);
    }
  }

  async function handleDelete(deal: SalesDealRecord) {
    if (!window.confirm(`ลบดีล "${deal.dealTitle}" ?`)) return;
    const res = await fetch(`/api/crm/deals/${deal.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeals((prev) => prev.filter((d) => d.id !== deal.id));
    }
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>Pipeline ที่กำลังเจรจา</span>
            <BadgeDollarSign className="h-3.5 w-3.5" style={{ color: accentColor }} />
          </div>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
            {formatBaht(metrics.openTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {metrics.openCount} ดีลเปิดอยู่ (Lead / Proposal / Neg)
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>Weighted Forecast</span>
            <TrendingUp className="h-3.5 w-3.5 text-sky-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-sky-500 tabular-nums">
            {formatBaht(metrics.weightedForecast)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            ถ่วงน้ำหนักตาม % โอกาสปิดดีลจริง
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>ดีลที่ปิดได้แล้ว (Won)</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-emerald-500 tabular-nums">
            {formatBaht(metrics.wonTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-500">
            {metrics.wonCount} โปรเจกต์ที่ชนะดีล
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>Win Rate</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
            {metrics.winRate}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            เทียบจากดีลที่ปิดผลแล้ว (Won vs Lost)
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
            Sales Pipeline (CRM ดีลก่อนเปิดโปรเจกต์)
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E929B]">
            Lead → Proposal → Negotiation → Won / Lost · ปิดดีลแล้วกดส่งต่อเปิดโปรเจกต์ + วางบิลได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาดีล / ลูกค้า..."
              className="w-44 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
            />
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as "all" | DealStage)}
            className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            <option value="all">ทุก Stage</option>
            {STAGE_ORDER.map((st) => (
              <option key={st} value={st}>
                {STAGE_META[st].label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs dark:bg-[#1A1C21]">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                viewMode === "board"
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 dark:text-[#8E929B]"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                viewMode === "table"
                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                  : "text-slate-500 dark:text-[#8E929B]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              ตาราง
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadDeals()}
            disabled={loading}
            className="rounded-full bento-subcard p-2 text-slate-600 dark:text-[#A1A6B0]"
            title="รีเฟรช"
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
            เพิ่มดีลใหม่
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-300">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Create / Edit Deal Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-[24px] bento-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              {editing ? `แก้ไขดีล: ${editing.dealTitle}` : "เพิ่มดีลใหม่เข้า Pipeline"}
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

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ชื่อลูกค้า / แบรนด์ *</label>
              <input
                required
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="เช่น Aroma Living Studio"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] text-slate-500">ชื่อดีล / โปรเจกต์ *</label>
              <input
                required
                type="text"
                value={dealTitle}
                onChange={(e) => setDealTitle(e.target.value)}
                placeholder="เช่น Rebrand & Packaging System 2027"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">Stage</label>
              <select
                value={stage}
                onChange={(e) => {
                  const next = e.target.value as DealStage;
                  setStage(next);
                  setProbability(String(STAGE_META[next].defaultProb));
                }}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                {STAGE_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_META[st].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">มูลค่าคาดการณ์ (บาท)</label>
              <input
                type="number"
                min={0}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">โอกาสปิดดีล (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={probability}
                onChange={(e) => setProbability(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">คาดว่าจะปิดดีลวันที่</label>
              <input
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[color-scheme:dark]"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ผู้ติดต่อฝั่งลูกค้า</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="เช่น คุณมายด์ (Brand Manager)"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">เบอร์ / LINE / อีเมล</label>
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="089-xxx-xxxx / @line"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ผู้ดูแลดีล (AE/Exec)</label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="เช่น พี่เทพ (AE)"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">ขอบเขตงาน (Scope)</label>
              <input
                type="text"
                value={serviceScope}
                onChange={(e) => setServiceScope(e.target.value)}
                placeholder="เช่น CI + Packaging 4 SKU + Launch Video"
                className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">โน้ตติดตาม</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ความคืบหน้าล่าสุด หรือเงื่อนไขพิเศษ..."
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
              {saving ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "สร้างดีล"}
            </button>
          </div>
        </form>
      )}

      {/* Board View */}
      {viewMode === "board" && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {STAGE_ORDER.map((st) => {
            const colDeals = filteredDeals.filter((d) => d.stage === st);
            const colSum = colDeals.reduce((s, d) => s + d.estimatedValue, 0);
            const meta = STAGE_META[st];
            return (
              <div
                key={st}
                className={`rounded-[22px] bento-card border p-3.5 space-y-2.5 ${meta.borderClass}`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-2 dark:border-white/10">
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {st.toUpperCase()} ({colDeals.length})
                    </span>
                    <p className="mt-1 text-xs font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
                      {formatBaht(colSum)}
                    </p>
                  </div>
                </div>

                {colDeals.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-slate-400">
                    ไม่มีดีล
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colDeals.map((deal) => (
                      <div
                        key={deal.id}
                        className="rounded-2xl border border-slate-200/70 bg-white/60 p-3 space-y-2 dark:border-white/10 dark:bg-white/[0.03]"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <p className="truncate text-[10px] font-medium text-slate-500 dark:text-[#8E929B]">
                              {deal.clientName}
                            </p>
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                              {deal.dealTitle}
                            </h4>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEdit(deal)}
                              className="rounded-md p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white"
                              title="แก้ไข"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(deal)}
                              className="rounded-md p-1 text-slate-400 hover:text-rose-500"
                              title="ลบ"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatBaht(deal.estimatedValue)}
                          </span>
                          <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] text-slate-500 dark:text-[#A1A6B0]">
                            {deal.probability}%
                          </span>
                        </div>

                        {deal.serviceScope && (
                          <p className="line-clamp-2 text-[11px] text-slate-500 dark:text-[#8E929B]">
                            {deal.serviceScope}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span>{deal.ownerName || "-"}</span>
                          {deal.expectedCloseDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-2.5 w-2.5" />
                              {deal.expectedCloseDate}
                            </span>
                          )}
                        </div>

                        {/* Stage Move + Convert */}
                        <div className="space-y-1.5 border-t border-slate-200/60 pt-2 dark:border-white/5">
                          <select
                            value={deal.stage}
                            onChange={(e) =>
                              void handleQuickStage(
                                deal,
                                e.target.value as DealStage
                              )
                            }
                            className="w-full rounded-lg bento-input px-2 py-1 text-[10px] text-slate-700 dark:text-[#D5D8E0] dark:[&>option]:bg-[#16181C]"
                          >
                            {STAGE_ORDER.map((sOpt) => (
                              <option key={sOpt} value={sOpt}>
                                ย้ายไป: {sOpt.toUpperCase()}
                              </option>
                            ))}
                          </select>

                          {deal.convertedAt ? (
                            <div className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500/15 py-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              ส่งต่อเปิดโปรเจกต์ + วางบิลแล้ว
                            </div>
                          ) : (
                            deal.stage !== "lost" && (
                              <button
                                type="button"
                                disabled={convertingId === deal.id}
                                onClick={() => void handleConvertDeal(deal)}
                                className="flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                                style={{ backgroundColor: accentColor }}
                              >
                                <ArrowRightCircle className="h-3 w-3" />
                                {convertingId === deal.id
                                  ? "กำลังส่งต่อ..."
                                  : "ปิดดีล → เปิดโปรเจกต์/วางบิล"}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Table View */}
      {viewMode === "table" && (
        <div className="overflow-x-auto rounded-[24px] bento-card p-5">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                <th className="py-2.5 pr-3">ดีล / ลูกค้า</th>
                <th className="py-2.5 pr-3">Stage</th>
                <th className="py-2.5 pr-3 text-right">มูลค่า</th>
                <th className="py-2.5 pr-3 text-right">โอกาส</th>
                <th className="py-2.5 pr-3 text-right">Weighted</th>
                <th className="py-2.5 pr-3">คาดว่าปิด</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {filteredDeals.map((deal) => {
                const meta = STAGE_META[deal.stage];
                const weighted = (deal.estimatedValue * deal.probability) / 100;
                return (
                  <tr key={deal.id} className="hover:bg-slate-500/5">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900 dark:text-[#F5F6F8]">
                        {deal.dealTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {deal.clientName} · {deal.ownerName || "-"}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                      >
                        {deal.stage.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatBaht(deal.estimatedValue)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {deal.probability}%
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-sky-500">
                      {formatBaht(weighted)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">
                      {deal.expectedCloseDate ?? "-"}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!deal.convertedAt && deal.stage !== "lost" && (
                          <button
                            type="button"
                            disabled={convertingId === deal.id}
                            onClick={() => void handleConvertDeal(deal)}
                            className="rounded-full px-2.5 py-1 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: accentColor }}
                          >
                            ปิดดีลส่งต่อ
                          </button>
                        )}
                        {deal.convertedAt && (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] text-emerald-500">
                            ส่งต่อแล้ว
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(deal)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(deal)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
