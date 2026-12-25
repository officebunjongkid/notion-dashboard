"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  normalizeFlowAccountDate,
  type MonthlyFinanceBucket,
} from "@/lib/flowaccount-demo";
import type {
  FlowAccountDataset,
  InvoiceStatus,
} from "@/types/executive";

interface MonthlyFinanceDetailViewProps {
  finance: FlowAccountDataset;
  months: MonthlyFinanceBucket[];
  selectedMonthKey: string;
  onSelectMonth: (key: string) => void;
  onBack: () => void;
  statusMeta: Record<InvoiceStatus, { label: string; className: string }>;
}

function formatBaht(value: number): string {
  return `฿${Math.round(value).toLocaleString("th-TH")}`;
}

export function MonthlyFinanceDetailView({
  finance,
  months,
  selectedMonthKey,
  onSelectMonth,
  onBack,
  statusMeta,
}: MonthlyFinanceDetailViewProps) {
  const [search, setSearch] = useState("");
  const [includeDrafts, setIncludeDrafts] = useState(false);

  const monthIndex = months.findIndex((m) => m.key === selectedMonthKey);
  const currentBucket = monthIndex >= 0 ? months[monthIndex] : null;
  const prevBucket = monthIndex > 0 ? months[monthIndex - 1] : null;
  const nextBucket =
    monthIndex >= 0 && monthIndex < months.length - 1
      ? months[monthIndex + 1]
      : null;

  const {
    monthInvoices,
    monthExpenses,
    draftInvCount,
    draftExpCount,
    kpis,
    topCategories,
    topClients,
  } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allInvs = (finance.invoices ?? []).filter((inv) =>
      normalizeFlowAccountDate(inv.issueDate).startsWith(selectedMonthKey)
    );
    const allExps = (finance.expenses ?? []).filter((exp) =>
      normalizeFlowAccountDate(exp.issueDate).startsWith(selectedMonthKey)
    );

    const activeInvs = allInvs.filter((i) => i.status !== "draft");
    const activeExps = allExps.filter((e) => e.status !== "draft");

    const revenue = activeInvs.reduce((s, i) => s + i.total, 0);
    const paid = activeInvs
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + i.total, 0);
    const unpaidInvs = activeInvs.filter(
      (i) => i.status === "pending" || i.status === "overdue"
    );
    const outstanding = unpaidInvs.reduce((s, i) => s + i.total, 0);
    const expense = activeExps.reduce((s, e) => s + e.total, 0);
    const profit = revenue - expense;
    const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

    const catMap = new Map<string, { total: number; count: number }>();
    for (const e of activeExps) {
      const prev = catMap.get(e.category) ?? { total: 0, count: 0 };
      prev.total += e.total;
      prev.count += 1;
      catMap.set(e.category, prev);
    }
    const topCats = Array.from(catMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    const cliMap = new Map<string, { total: number; count: number }>();
    for (const i of activeInvs) {
      const prev = cliMap.get(i.clientName) ?? { total: 0, count: 0 };
      prev.total += i.total;
      prev.count += 1;
      cliMap.set(i.clientName, prev);
    }
    const topClis = Array.from(cliMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    const visibleInvs = (includeDrafts ? allInvs : activeInvs).filter(
      (i) =>
        !q ||
        i.documentNo.toLowerCase().includes(q) ||
        i.clientName.toLowerCase().includes(q) ||
        i.projectTitle.toLowerCase().includes(q)
    );
    const visibleExps = (includeDrafts ? allExps : activeExps).filter(
      (e) =>
        !q ||
        e.documentNo.toLowerCase().includes(q) ||
        e.vendorName.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
    );

    return {
      monthInvoices: visibleInvs,
      monthExpenses: visibleExps,
      draftInvCount: allInvs.length - activeInvs.length,
      draftExpCount: allExps.length - activeExps.length,
      kpis: {
        revenue,
        paid,
        outstanding,
        unpaidCount: unpaidInvs.length,
        expense,
        profit,
        margin,
        activeInvCount: activeInvs.length,
        activeExpCount: activeExps.length,
      },
      topCategories: topCats,
      topClients: topClis,
    };
  }, [finance, selectedMonthKey, search, includeDrafts]);

  const maxCatTotal = topCategories[0]?.total || 1;
  const maxCliTotal = topClients[0]?.total || 1;

  return (
    <div className="space-y-5">
      {/* Header & Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/5 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-[#F5F6F8] dark:hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับภาพรวมการเงิน
          </button>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
              รายละเอียดการเงินประจำเดือน{" "}
              {currentBucket?.fullLabel ?? selectedMonthKey}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              {kpis.activeInvCount} ใบแจ้งหนี้ · {kpis.activeExpCount} รายการค่าใช้จ่าย
              {(draftInvCount > 0 || draftExpCount > 0) &&
                ` (ไม่รวมร่าง/ยกเลิก ${draftInvCount + draftExpCount} รายการ)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!prevBucket}
            onClick={() => prevBucket && onSelectMonth(prevBucket.key)}
            className="inline-flex items-center gap-1 rounded-full bento-input px-2.5 py-1.5 text-xs text-slate-700 disabled:opacity-35 dark:text-[#D5D8E0]"
            title="เดือนก่อนหน้า"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {prevBucket?.month ?? "ก่อนหน้า"}
          </button>
          <select
            value={selectedMonthKey}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="rounded-full bento-input px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
          >
            {[...months].reverse().map((m) => (
              <option key={m.key} value={m.key}>
                {m.fullLabel}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!nextBucket}
            onClick={() => nextBucket && onSelectMonth(nextBucket.key)}
            className="inline-flex items-center gap-1 rounded-full bento-input px-2.5 py-1.5 text-xs text-slate-700 disabled:opacity-35 dark:text-[#D5D8E0]"
            title="เดือนถัดไป"
          >
            {nextBucket?.month ?? "ถัดไป"}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Month KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>รายรับเดือนนี้ (ออกบิล)</span>
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-[#F5F6F8]">
            {formatBaht(kpis.revenue)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-500">
            รับเงินแล้ว {formatBaht(kpis.paid)} · {kpis.activeInvCount} บิล
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>รายจ่ายเดือนนี้</span>
            <Wallet className="h-3.5 w-3.5 text-rose-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-rose-500 tabular-nums">
            {formatBaht(kpis.expense)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpis.activeExpCount} รายการค่าใช้จ่าย
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>กำไรสุทธิเดือนนี้</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              kpis.profit >= 0 ? "text-emerald-500" : "text-rose-500"
            }`}
          >
            {kpis.profit >= 0 ? "+" : ""}
            {formatBaht(kpis.profit)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Margin {kpis.margin}%
          </p>
        </div>

        <div className="rounded-[20px] bento-card p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
            <span>ยอดรอเก็บ (AR) เดือนนี้</span>
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <p className="mt-1 text-2xl font-semibold text-amber-500 tabular-nums">
            {formatBaht(kpis.outstanding)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpis.unpaidCount} บิลค้างชำระ
          </p>
        </div>
      </div>

      {/* Top Clients & Top Expense Categories */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[24px] bento-card p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
            Top ลูกค้าประจำเดือน ({topClients.length})
          </h4>
          {topClients.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              ไม่มีใบแจ้งหนี้ในเดือนนี้
            </p>
          ) : (
            <div className="space-y-2.5">
              {topClients.map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700 dark:text-[#D5D8E0]">
                      {c.name}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-emerald-500">
                      {formatBaht(c.total)} ({c.count})
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${Math.max(4, Math.round((c.total / maxCliTotal) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[24px] bento-card p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
            Top หมวดหมู่รายจ่ายประจำเดือน ({topCategories.length})
          </h4>
          {topCategories.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              ไม่มีรายจ่ายในเดือนนี้
            </p>
          ) : (
            <div className="space-y-2.5">
              {topCategories.map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700 dark:text-[#D5D8E0]">
                      {c.name}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-rose-500">
                      {formatBaht(c.total)} ({c.count})
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{
                        width: `${Math.max(4, Math.round((c.total / maxCatTotal) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filter bar for Month Tables */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาเลขเอกสาร / ลูกค้า / ผู้ขาย / หมวด..."
            className="w-72 rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
          />
        </div>
        {(draftInvCount > 0 || draftExpCount > 0) && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-[#8E929B]">
            <input
              type="checkbox"
              checked={includeDrafts}
              onChange={(e) => setIncludeDrafts(e.target.checked)}
              className="rounded border-slate-400"
            />
            แสดงเอกสารร่าง/ยกเลิก ({draftInvCount + draftExpCount})
          </label>
        )}
      </div>

      {/* Month Invoices Table */}
      <div className="rounded-[24px] bento-card p-5 space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
          ใบแจ้งหนี้ในเดือนนี้ ({monthInvoices.length})
        </h4>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                <th className="py-2 pr-3">เลขที่เอกสาร</th>
                <th className="py-2 pr-3">วันที่ออก</th>
                <th className="py-2 pr-3">ลูกค้า</th>
                <th className="py-2 pr-3">โปรเจกต์ / หมายเหตุ</th>
                <th className="py-2 pr-3 text-right">ยอดรวม</th>
                <th className="py-2 text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {monthInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-xs text-slate-400"
                  >
                    ไม่มีใบแจ้งหนี้ในเดือนนี้
                  </td>
                </tr>
              ) : (
                monthInvoices.map((inv) => {
                  const meta = statusMeta[inv.status];
                  return (
                    <tr
                      key={inv.id}
                      className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                    >
                      <td className="py-2.5 pr-3 font-mono text-[11px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                        {inv.documentNo}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">
                        {inv.issueDate}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        {inv.clientName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {inv.projectTitle}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-emerald-500">
                        {formatBaht(inv.total)}
                      </td>
                      <td className="py-2.5 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Month Expenses Table */}
      <div className="rounded-[24px] bento-card p-5 space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
          รายจ่ายในเดือนนี้ ({monthExpenses.length})
        </h4>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] text-slate-500 dark:border-white/10 dark:text-[#8E929B]">
                <th className="py-2 pr-3">เลขที่เอกสาร</th>
                <th className="py-2 pr-3">วันที่</th>
                <th className="py-2 pr-3">ผู้ขาย / คู่ค้า</th>
                <th className="py-2 pr-3">หมวดหมู่</th>
                <th className="py-2 pr-3">รายละเอียด</th>
                <th className="py-2 text-right">ยอดสุทธิ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {monthExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-xs text-slate-400"
                  >
                    ไม่มีรายจ่ายในเดือนนี้
                  </td>
                </tr>
              ) : (
                monthExpenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className="text-slate-700 hover:bg-slate-500/5 dark:text-[#D5D8E0]"
                  >
                    <td className="py-2.5 pr-3 font-mono text-[11px] font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {exp.documentNo}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">
                      {exp.issueDate}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      {exp.vendorName}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {exp.category}
                    </td>
                    <td className="py-2.5 pr-3 max-w-[220px] truncate text-slate-400">
                      {exp.description}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums text-rose-500">
                      {formatBaht(exp.total)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
