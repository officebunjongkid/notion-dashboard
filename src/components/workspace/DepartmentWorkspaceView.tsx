"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  BadgeDollarSign,
  Briefcase,
  Calendar,
  CheckSquare,
  Coins,
  ExternalLink,
  Film,
  Link2,
  Palette,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { ClientApprovalsPanel } from "@/components/approvals/ClientApprovalsPanel";
import { SalesPipelinePanel } from "@/components/crm/SalesPipelinePanel";
import { ProjectMarginPanel } from "@/components/margins/ProjectMarginPanel";
import { SectionAccessButton } from "@/components/SectionAccessButton";
import { getPublicAppOrigin } from "@/lib/public-url";
import {
  WORKSPACE_DEPARTMENT_META,
  getModulesForDepartment,
  type WorkspaceModuleConfig,
} from "@/components/workspace/module-configs";
import {
  departmentToSectionKey,
  getAllowedWorkspaceDepartments,
} from "@/lib/rbac";
import type { NavTab } from "@/lib/settings";
import type { AppUser } from "@/types/auth";
import type { ProjectItem } from "@/types/dashboard";
import type {
  DepartmentItemRecord,
  WorkspaceDepartment,
  WorkspaceModule,
} from "@/types/phase2";

interface DepartmentWorkspaceViewProps {
  currentUser: AppUser;
  projects: ProjectItem[];
  todayIso: string;
  accentColor: string;
  onNavigateTab: (tab: NavTab) => void;
}

export function DepartmentWorkspaceView({
  currentUser,
  projects,
  todayIso,
  accentColor,
  onNavigateTab,
}: DepartmentWorkspaceViewProps) {
  const allowedDepartments = useMemo(
    () => getAllowedWorkspaceDepartments(currentUser),
    [currentUser]
  );
  const isExec = currentUser.role === "executive";

  const [selectedDept, setSelectedDept] = useState<WorkspaceDepartment>(
    allowedDepartments[0] ?? "accounting"
  );

  const deptModules = useMemo(
    () => getModulesForDepartment(selectedDept),
    [selectedDept]
  );

  const [selectedModuleId, setSelectedModuleId] = useState<WorkspaceModule | null>(
    deptModules[0]?.id ?? null
  );
  const [aeSpecialTab, setAeSpecialTab] = useState<
    null | "crm" | "margins" | "approvals"
  >(null);

  useEffect(() => {
    const mods = getModulesForDepartment(selectedDept);
    setSelectedModuleId(mods[0]?.id ?? null);
    setAeSpecialTab(null);
    setShowForm(false);
    setEditingItem(null);
    setSearchQuery("");
  }, [selectedDept]);

  const activeModule: WorkspaceModuleConfig | null = useMemo(
    () => deptModules.find((m) => m.id === selectedModuleId) ?? deptModules[0] ?? null,
    [deptModules, selectedModuleId]
  );

  const [items, setItems] = useState<DepartmentItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Create / Edit Form State
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<DepartmentItemRecord | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formProject, setFormProject] = useState("");
  const [formStatus, setFormStatus] = useState("");
  const [formDueDate, setFormDueDate] = useState("");
  const [formPayload, setFormPayload] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  const [handingOffId, setHandingOffId] = useState<string | null>(null);
  const [showBriefLinks, setShowBriefLinks] = useState(false);
  const [copiedBriefKey, setCopiedBriefKey] = useState<string | null>(null);
  const [showBrandPicker, setShowBrandPicker] = useState(false);
  const [brandKits, setBrandKits] = useState<
    Array<{ id: string; brandName: string; primaryHex: string; createdDate: string }>
  >([]);
  const [copiedBrandToken, setCopiedBrandToken] = useState<string | null>(null);

  useEffect(() => {
    if (!showBrandPicker || brandKits.length > 0) return;
    fetch("/api/brand", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          json: {
            kits?: Array<{
              id: string;
              brandName: string;
              primaryHex: string;
              createdDate: string;
            }>;
          } | null
        ) => {
          if (json?.kits) setBrandKits(json.kits);
        }
      )
      .catch(() => {
        // Ignore brand kit load error
      });
  }, [brandKits.length, showBrandPicker]);

  const billingReadyProjects = useMemo(
    () =>
      projects
        .filter((p) => p.statusCategory === "done" || (p.progress ?? 0) >= 80)
        .slice(0, 6),
    [projects]
  );

  async function handleCopyClientBriefLink(key: string, path: string) {
    const origin = getPublicAppOrigin();
    const url = `${origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedBriefKey(key);
      window.setTimeout(() => {
        setCopiedBriefKey((cur) => (cur === key ? null : cur));
      }, 1800);
    } catch {
      window.prompt("คัดลอกลิงก์ฟอร์มบรีฟลูกค้า:", url);
    }
  }

  async function handleCopyBrandValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedBrandToken(key);
      window.setTimeout(() => {
        setCopiedBrandToken((cur) => (cur === key ? null : cur));
      }, 1500);
    } catch {
      window.prompt("คัดลอก:", value);
    }
  }

  const projectNames = useMemo(
    () =>
      Array.from(new Set(projects.map((p) => p.title.trim()).filter(Boolean))).sort(),
    [projects]
  );

  const loadItems = useCallback(async () => {
    if (selectedDept === "graphic" || aeSpecialTab !== null || !activeModule) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        department: selectedDept,
        module: activeModule.id,
      });
      const res = await fetch(`/api/workspace?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        items?: DepartmentItemRecord[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "โหลดข้อมูลแผนกไม่สำเร็จ");
      }
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลแผนกไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [activeModule, aeSpecialTab, selectedDept]);

  useEffect(() => {
    setStatusFilter("all");
    void loadItems();
  }, [loadItems]);

  function openCreateForm() {
    if (!activeModule) return;
    setEditingItem(null);
    setFormTitle("");
    setFormProject("");
    setFormStatus(activeModule.defaultStatus);
    setFormDueDate(activeModule.dueDateLabel ? todayIso : "");
    const initialPayload: Record<string, unknown> = {};
    for (const f of activeModule.fields) {
      if (f.type === "select" && f.options?.[0]) {
        initialPayload[f.key] = f.options[0];
      } else {
        initialPayload[f.key] = "";
      }
    }
    if (activeModule.checklist) {
      const cl: Record<string, boolean> = {};
      for (const c of activeModule.checklist) cl[c.key] = false;
      initialPayload.checklist = cl;
    }
    setFormPayload(initialPayload);
    setShowForm(true);
  }

  function openEditForm(item: DepartmentItemRecord) {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormProject(item.projectTitle);
    setFormStatus(item.status);
    setFormDueDate(item.dueDate ?? "");
    setFormPayload({ ...item.payload });
    setShowForm(true);
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    if (!activeModule || !formTitle.trim() || saving) return;
    setSaving(true);
    setError(null);

    try {
      if (editingItem) {
        const res = await fetch(`/api/workspace/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            projectTitle: formProject.trim(),
            status: formStatus || activeModule.defaultStatus,
            dueDate: formDueDate || null,
            payload: formPayload,
          }),
        });
        const json = (await res.json()) as {
          item?: DepartmentItemRecord;
          error?: string;
        };
        if (!res.ok || !json.item) {
          throw new Error(json.error || "บันทึกการแก้ไขไม่สำเร็จ");
        }
        setItems((prev) =>
          prev.map((it) => (it.id === json.item!.id ? json.item! : it))
        );
      } else {
        const res = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            department: selectedDept,
            module: activeModule.id,
            title: formTitle.trim(),
            projectTitle: formProject.trim(),
            status: formStatus || activeModule.defaultStatus,
            dueDate: formDueDate || null,
            payload: formPayload,
          }),
        });
        const json = (await res.json()) as {
          item?: DepartmentItemRecord;
          error?: string;
        };
        if (!res.ok || !json.item) {
          throw new Error(json.error || "เพิ่มรายการไม่สำเร็จ");
        }
        setItems((prev) => [json.item!, ...prev]);
      }

      setShowForm(false);
      setEditingItem(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(
    item: DepartmentItemRecord,
    nextStatus: string
  ) {
    try {
      const res = await fetch(`/api/workspace/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { item?: DepartmentItemRecord };
      if (res.ok && json.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === json.item!.id ? json.item! : it))
        );
      }
    } catch {
      // Ignore transient error
    }
  }

  async function handleToggleChecklist(
    item: DepartmentItemRecord,
    checkKey: string
  ) {
    const currentChecklist =
      item.payload?.checklist &&
      typeof item.payload.checklist === "object" &&
      !Array.isArray(item.payload.checklist)
        ? (item.payload.checklist as Record<string, boolean>)
        : {};
    const updatedChecklist = {
      ...currentChecklist,
      [checkKey]: !currentChecklist[checkKey],
    };

    try {
      const res = await fetch(`/api/workspace/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: { ...item.payload, checklist: updatedChecklist },
        }),
      });
      const json = (await res.json()) as { item?: DepartmentItemRecord };
      if (res.ok && json.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === json.item!.id ? json.item! : it))
        );
      }
    } catch {
      // Ignore transient error
    }
  }

  async function handleDelete(item: DepartmentItemRecord) {
    if (!window.confirm(`ลบรายการ "${item.title}" ?`)) return;
    try {
      const res = await fetch(`/api/workspace/${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setItems((prev) => prev.filter((it) => it.id !== item.id));
      }
    } catch {
      // Ignore error
    }
  }

  async function handleHandoff(
    item: DepartmentItemRecord,
    target:
      | "creative_briefs"
      | "accounting_docs"
      | "ae_revisions"
      | "crm_deal_margin"
  ) {
    setHandingOffId(item.id);
    setHandoffNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/workspace/${item.id}/handoff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, notifyLine: true }),
      });
      const json = (await res.json()) as {
        targetLabel?: string;
        sourceUpdated?: DepartmentItemRecord;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "ส่งต่องานข้ามแผนกไม่สำเร็จ");
      }
      if (json.sourceUpdated) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === json.sourceUpdated!.id ? json.sourceUpdated! : it
          )
        );
      }
      setHandoffNotice(
        `ส่งต่อ "${item.title}" ไปยัง ${json.targetLabel ?? target} เรียบร้อยแล้ว`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ส่งต่องานข้ามแผนกไม่สำเร็จ"
      );
    } finally {
      setHandingOffId(null);
    }
  }

  async function handleCreateApprovalFromRevision(item: DepartmentItemRecord) {
    const deliverableUrl = String(item.payload?.deliverableUrl ?? "").trim();
    if (!deliverableUrl) {
      setAeSpecialTab("approvals");
      return;
    }
    setHandingOffId(item.id);
    setError(null);
    setHandoffNotice(null);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectTitle: item.projectTitle,
          clientName: item.projectTitle || "ลูกค้า",
          title: item.title,
          roundNumber: Number(item.payload?.roundNumber ?? 1) || 1,
          deliverableUrl,
          previewNote: String(item.payload?.clientFeedback ?? ""),
          linkedDepartmentItemId: item.id,
        }),
      });
      const json = (await res.json()) as {
        approval?: { token: string };
        error?: string;
      };
      if (!res.ok || !json.approval) {
        throw new Error(json.error || "สร้างลิงก์ลูกค้าตรวจงานไม่สำเร็จ");
      }
      const url = `${getPublicAppOrigin()}/review/${json.approval.token}`;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // Ignore clipboard failure
      }
      setHandoffNotice(
        `สร้างลิงก์ตรวจงานลูกค้าแล้ว: ${url} (คัดลอกให้แล้ว)`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "สร้างลิงก์ลูกค้าตรวจงานไม่สำเร็จ"
      );
    } finally {
      setHandingOffId(null);
    }
  }

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.projectTitle,
        item.createdByName,
        JSON.stringify(item.payload),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, statusFilter]);

  return (
    <section className="space-y-4">
      {/* Header + Executive Department Switcher */}
      <div className="rounded-[24px] bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" style={{ color: accentColor }} />
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
                {WORKSPACE_DEPARTMENT_META[selectedDept].label}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929B]">
              {WORKSPACE_DEPARTMENT_META[selectedDept].description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowedDepartments.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {allowedDepartments.map((dept) => {
                  const active = selectedDept === dept;
                  const shortLabels: Record<WorkspaceDepartment, string> = {
                    accounting: "บัญชี",
                    creative: "ครีเอทีฟ",
                    ae: "AE",
                    graphic: "กราฟิก",
                  };
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setSelectedDept(dept)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "text-white shadow-sm"
                          : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                    >
                      {shortLabels[dept]}
                    </button>
                  );
                })}
              </div>
            )}
            <SectionAccessButton
              section={aeSpecialTab ?? departmentToSectionKey(selectedDept)}
              currentUser={currentUser}
            />
          </div>
        </div>

        {/* Module Sub-Tabs */}
        {deptModules.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
            {deptModules.map((mod) => {
              const active = aeSpecialTab === null && activeModule?.id === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setAeSpecialTab(null);
                    setSelectedModuleId(mod.id);
                    setShowForm(false);
                    setEditingItem(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "font-semibold"
                      : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: `${accentColor}26`,
                          color: accentColor,
                          boxShadow: `inset 0 0 0 1px ${accentColor}55`,
                        }
                      : undefined
                  }
                >
                  {mod.shortTitle}
                </button>
              );
            })}

            {selectedDept === "ae" && (
              <>
                {(
                  [
                    {
                      id: "crm",
                      label: "Sales Pipeline (CRM)",
                      icon: BadgeDollarSign,
                    },
                    {
                      id: "margins",
                      label: "กำไร & โควต้าแก้",
                      icon: Coins,
                    },
                    {
                      id: "approvals",
                      label: "ลิงก์ลูกค้าตรวจงาน",
                      icon: Link2,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = aeSpecialTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setAeSpecialTab(tab.id);
                        setShowForm(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "font-semibold"
                          : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: `${accentColor}26`,
                              color: accentColor,
                              boxShadow: `inset 0 0 0 1px ${accentColor}55`,
                            }
                          : undefined
                      }
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </>
            )}

            {selectedDept === "ae" && (
              <button
                type="button"
                onClick={() => setShowBriefLinks((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-[#F5F6F8]"
                title="คัดลอกลิงก์ฟอร์มบรีฟลูกค้าทั้ง 3 ส่วน (Strategy / Identity / Communication)"
              >
                <Link2 className="h-3.5 w-3.5" />
                ลิงก์ฟอร์มบรีฟ (3 แบบ)
              </button>
            )}

            {(selectedDept === "creative" || selectedDept === "graphic") && (
              <button
                type="button"
                onClick={() => setShowBrandPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-[#F5F6F8]"
              >
                <Palette className="h-3.5 w-3.5" />
                Quick Brand Kit
              </button>
            )}

            {(selectedDept === "creative" || selectedDept === "ae") && (
              <button
                type="button"
                onClick={() => onNavigateTab("slides")}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <Presentation className="h-3.5 w-3.5" />
                เปิด Slide Studio
              </button>
            )}
          </div>
        )}
      </div>

      {/* AE 3-Form Client Brief Copier */}
      {showBriefLinks && selectedDept === "ae" && (
        <div className="rounded-[22px] bento-card border border-slate-200/70 p-4 space-y-3 dark:border-white/10">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <Link2 className="h-3.5 w-3.5" style={{ color: accentColor }} />
              ลิงก์ฟอร์มรับบรีฟลูกค้า (ส่งให้ลูกค้ากรอก → เด้งเข้า AE Briefs + LINE)
            </p>
            <button
              type="button"
              onClick={() => setShowBriefLinks(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { key: "strategy", label: "01 Brand Strategy", path: "/brief/strategy", color: "#6366F1" },
              { key: "identity", label: "02 Brand Design (CI)", path: "/brief/identity", color: "#EC4899" },
              { key: "comm", label: "03 Communication & Mkt", path: "/brief/communication", color: "#10B981" },
              { key: "hub", label: "หน้ารวมทั้งหมด (Hub)", path: "/brief", color: "#64748B" },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-xl bento-subcard px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5 truncate font-medium text-slate-800 dark:text-[#F5F6F8]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyClientBriefLink(item.key, item.path)}
                    className="rounded-md bg-slate-500/10 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-500/20 dark:text-slate-200"
                  >
                    {copiedBriefKey === item.key ? "คัดลอกแล้ว" : "คัดลอก"}
                  </button>
                  <a
                    href={item.path}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-slate-500/10 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    title="เปิดดูฟอร์ม"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Brand Kit Picker (Creative / Graphic) */}
      {showBrandPicker && (selectedDept === "creative" || selectedDept === "graphic") && (
        <div className="rounded-[22px] bento-card border border-slate-200/70 p-4 space-y-3 dark:border-white/10">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
              <Palette className="h-3.5 w-3.5" style={{ color: accentColor }} />
              Quick Brand Kit Picker (คลิกคัดลอกสีหลักหรือเปิดคู่มือแบรนด์)
            </p>
            <button
              type="button"
              onClick={() => setShowBrandPicker(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {brandKits.length === 0 ? (
            <p className="text-xs text-slate-400">
              ยังไม่มี Brand Kit ที่บันทึกไว้ — สร้างได้ในหน้า Brand Kit Studio
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {brandKits.slice(0, 9).map((kit) => (
                <div
                  key={kit.id}
                  className="flex items-center justify-between gap-2 rounded-xl bento-subcard px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: kit.primaryHex || "#6366F1" }}
                    />
                    <span className="truncate font-medium text-slate-800 dark:text-[#F5F6F8]">
                      {kit.brandName}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyBrandValue(`hex-${kit.id}`, kit.primaryHex)
                      }
                      className="rounded-md bg-slate-500/10 px-2 py-0.5 font-mono text-[10px] text-slate-600 hover:bg-slate-500/20 dark:text-slate-300"
                    >
                      {copiedBrandToken === `hex-${kit.id}` ? "Copied" : kit.primaryHex}
                    </button>
                    <a
                      href={`/brand/${kit.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md bg-slate-500/10 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title="เปิด Brand Guide"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Accounting Milestone Billing Alert */}
      {selectedDept === "accounting" && billingReadyProjects.length > 0 && (
        <div className="rounded-[22px] border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            โปรเจกต์ถึงเกณฑ์วางบิล (ความคืบหน้า ≥ 80% หรือปิดงานแล้วใน Notion: {billingReadyProjects.length} โปรเจกต์)
          </p>
          <div className="flex flex-wrap gap-2">
            {billingReadyProjects.map((p) => (
              <span
                key={p.id}
                className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200"
              >
                {p.title} ({Math.round(p.progress)}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* AE Phase 5 Specialized Tools */}
      {selectedDept === "ae" && aeSpecialTab === "crm" && (
        <SalesPipelinePanel
          todayIso={todayIso}
          accentColor={accentColor}
          onConverted={() => void loadItems()}
        />
      )}
      {selectedDept === "ae" && aeSpecialTab === "margins" && (
        <ProjectMarginPanel projects={projects} accentColor={accentColor} />
      )}
      {selectedDept === "ae" && aeSpecialTab === "approvals" && (
        <ClientApprovalsPanel projects={projects} accentColor={accentColor} />
      )}

      {/* Graphic Quick Launcher */}
      {selectedDept === "graphic" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowBrandPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-[#F5F6F8]"
            >
              <Palette className="h-3.5 w-3.5" />
              {showBrandPicker ? "ซ่อน Quick Brand Kit" : "เปิด Quick Brand Kit Picker"}
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onNavigateTab("brand")}
            className="rounded-[24px] bento-card p-6 text-left transition hover:scale-[1.01]"
          >
            <Palette className="h-6 w-6" style={{ color: accentColor }} />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              Brand Kit Studio
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8E929B]">
              สร้างคู่มือแบรนด์ วิเคราะห์สี ฟอนต์ โลโก้ Mockup และส่งออกสไลด์ PDF
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("motion")}
            className="rounded-[24px] bento-card p-6 text-left transition hover:scale-[1.01]"
          >
            <Film className="h-6 w-6" style={{ color: accentColor }} />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F5F6F8]">
              Brand Motion Studio
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8E929B]">
              สร้างวิดีโอและแอนิเมชันแบรนด์ด้วย HyperFrames พร้อมเอฟเฟกต์ FX
            </p>
          </button>
          </div>
        </div>
      )}

      {/* Active Module Workspace */}
      {activeModule && aeSpecialTab === null && (
        <div className="rounded-[24px] bento-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                {activeModule.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8E929B]">
                {activeModule.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารายการ..."
                  className="rounded-full bento-input py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-[#F5F6F8]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-full bento-input px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
              >
                <option value="all">ทุกสถานะ</option>
                {activeModule.statuses.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void loadItems()}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-full bento-input px-3 py-1.5 text-xs text-slate-700 dark:text-[#F5F6F8]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>

              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มรายการ
              </button>
            </div>
          </div>

          {error && (
            <p className="flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          )}

          {handoffNotice && (
            <p className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
              <span>{handoffNotice}</span>
              <button
                type="button"
                onClick={() => setHandoffNotice(null)}
                className="text-emerald-500 hover:opacity-80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </p>
          )}

          {/* Create / Edit Inline Form */}
          {showForm && (
            <form
              onSubmit={handleSaveForm}
              className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 space-y-3 dark:border-white/15 dark:bg-white/[0.04]"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F5F6F8]">
                  {editingItem ? "แก้ไขรายการ" : `เพิ่มรายการใหม่ · ${activeModule.shortTitle}`}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingItem(null);
                  }}
                  className="rounded-full p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1 md:col-span-2">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    หัวข้อ *
                  </label>
                  <input
                    required
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={activeModule.titlePlaceholder}
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    โปรเจกต์
                  </label>
                  <input
                    type="text"
                    list="workspace-project-list"
                    value={formProject}
                    onChange={(e) => setFormProject(e.target.value)}
                    placeholder="ชื่อโปรเจกต์..."
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                  />
                  <datalist id="workspace-project-list">
                    {projectNames.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    สถานะ
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                  >
                    {activeModule.statuses.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                {activeModule.dueDateLabel && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                      {activeModule.dueDateLabel}
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[color-scheme:dark]"
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {activeModule.fields.map((field) => {
                  const val = String(formPayload[field.key] ?? "");
                  const isWide = field.type === "textarea";
                  return (
                    <div
                      key={field.key}
                      className={`space-y-1 ${isWide ? "md:col-span-2" : ""}`}
                    >
                      <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                        {field.label}
                      </label>
                      {field.type === "textarea" ? (
                        <textarea
                          rows={2}
                          value={val}
                          onChange={(e) =>
                            setFormPayload((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                        />
                      ) : field.type === "select" ? (
                        <select
                          value={val}
                          onChange={(e) =>
                            setFormPayload((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                        >
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type}
                          value={val}
                          onChange={(e) =>
                            setFormPayload((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-xl bento-input px-3 py-2 text-xs text-slate-900 dark:text-[#F5F6F8]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {activeModule.checklist && (
                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-[#A1A6B0]">
                    เช็คลิสต์
                  </label>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {activeModule.checklist.map((c) => {
                      const cl =
                        (formPayload.checklist as Record<string, boolean>) ?? {};
                      const checked = Boolean(cl[c.key]);
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() =>
                            setFormPayload((prev) => ({
                              ...prev,
                              checklist: {
                                ...((prev.checklist as Record<string, boolean>) ??
                                  {}),
                                [c.key]: !checked,
                              },
                            }))
                          }
                          className="flex items-center gap-2 rounded-xl bento-input px-3 py-2 text-left text-xs text-slate-700 dark:text-[#E2E4E9]"
                        >
                          {checked ? (
                            <CheckSquare
                              className="h-4 w-4 shrink-0"
                              style={{ color: accentColor }}
                            />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span>{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingItem(null);
                  }}
                  className="rounded-full bento-subcard px-4 py-2 text-xs text-slate-600 dark:text-[#A1A6B0]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving || !formTitle.trim()}
                  className="rounded-full px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  {saving ? "กำลังบันทึก..." : editingItem ? "บันทึกการแก้ไข" : "สร้างรายการ"}
                </button>
              </div>
            </form>
          )}

          {/* Items List */}
          {loading && items.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              กำลังโหลดข้อมูล...
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              ยังไม่มีรายการในหมวดนี้ กด &ldquo;เพิ่มรายการ&rdquo; เพื่อเริ่มต้น
            </p>
          ) : (
            <div
              className={
                filteredItems.length === 1
                  ? "grid gap-3 grid-cols-1"
                  : "grid gap-3 md:grid-cols-2"
              }
            >
              {filteredItems.map((item) => {
                const statusSpec = activeModule.statuses.find(
                  (s) => s.value === item.status
                );
                const checklistMap =
                  item.payload?.checklist &&
                  typeof item.payload.checklist === "object" &&
                  !Array.isArray(item.payload.checklist)
                    ? (item.payload.checklist as Record<string, boolean>)
                    : {};
                const checklistTotal = activeModule.checklist?.length ?? 0;
                const checklistDone = activeModule.checklist
                  ? activeModule.checklist.filter((c) => Boolean(checklistMap[c.key]))
                      .length
                  : 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/70 bg-white/55 p-4 space-y-2.5 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.projectTitle && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: `${accentColor}20`,
                                color: accentColor,
                              }}
                            >
                              {item.projectTitle}
                            </span>
                          )}
                          <select
                            value={item.status}
                            onChange={(e) =>
                              void handleQuickStatusChange(item, e.target.value)
                            }
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium focus:outline-none dark:[&>option]:bg-[#16181C] ${
                              statusSpec?.colorClass ??
                              "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {activeModule.statuses.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F5F6F8]">
                          {item.title}
                        </h4>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          title="แก้ไข"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/10 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          title="ลบ"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Payload Fields */}
                    <div className="space-y-1 text-xs">
                      {activeModule.fields.map((field) => {
                        const raw = item.payload?.[field.key];
                        const val =
                          typeof raw === "string" || typeof raw === "number"
                            ? String(raw).trim()
                            : "";
                        if (!val) return null;

                        if (field.type === "url") {
                          return (
                            <div key={field.key} className="flex items-center gap-1.5">
                              <span className="text-slate-500 dark:text-[#8E929B]">
                                {field.label}:
                              </span>
                              <a
                                href={val}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 truncate font-medium hover:underline"
                                style={{ color: accentColor }}
                              >
                                เปิดลิงก์
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            </div>
                          );
                        }

                        const displayVal =
                          field.key === "amount" && !Number.isNaN(Number(val))
                            ? `${Number(val).toLocaleString("th-TH")} บาท`
                            : val;

                        return (
                          <div key={field.key} className="text-slate-700 dark:text-[#C8CCD4]">
                            <span className="font-medium text-slate-500 dark:text-[#8E929B]">
                              {field.label}:{" "}
                            </span>
                            <span className="whitespace-pre-line">{displayVal}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Uploaded Reference Images (Client Brief Attachments) */}
                    {Array.isArray(item.payload?.attachments) &&
                      item.payload.attachments.length > 0 && (
                        <div className="space-y-1.5 border-t border-slate-200/60 pt-2.5 dark:border-white/10">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-[#8E929B]">
                            รูปเรฟเฟอเรนซ์จากลูกค้า ({item.payload.attachments.length} รูป)
                          </div>
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {(
                              item.payload.attachments as Array<{
                                name?: string;
                                url?: string;
                              }>
                            )
                              .filter(
                                (a) =>
                                  typeof a?.url === "string" &&
                                  /^https:\/\//i.test(a.url)
                              )
                              .map((a, idx) => (
                                <a
                                  key={`${a.url}-${idx}`}
                                  href={a.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="group overflow-hidden rounded-xl border border-slate-200/70 bg-black/5 transition hover:opacity-90 dark:border-white/10"
                                  title={a.name || "เปิดดูรูปเต็ม"}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={a.url}
                                    alt={a.name || "Reference"}
                                    className="h-20 w-full object-cover"
                                  />
                                </a>
                              ))}
                          </div>
                        </div>
                      )}

                    {/* Interactive Checklist */}
                    {activeModule.checklist && (
                      <div className="space-y-1.5 border-t border-slate-200/60 pt-2.5 dark:border-white/10">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E929B]">
                          <span>เช็คลิสต์</span>
                          <span>
                            {checklistDone}/{checklistTotal}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {activeModule.checklist.map((c) => {
                            const checked = Boolean(checklistMap[c.key]);
                            return (
                              <button
                                key={c.key}
                                type="button"
                                onClick={() => void handleToggleChecklist(item, c.key)}
                                className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition hover:bg-slate-500/10"
                              >
                                {checked ? (
                                  <CheckSquare
                                    className="h-3.5 w-3.5 shrink-0"
                                    style={{ color: accentColor }}
                                  />
                                ) : (
                                  <Square className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                )}
                                <span
                                  className={
                                    checked
                                      ? "line-through text-slate-400"
                                      : "text-slate-700 dark:text-[#D5D8E0]"
                                  }
                                >
                                  {c.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Cross-Department Handoff & Client Approval Actions */}
                    {(item.module === "ae_briefs" ||
                      item.module === "ae_kickoffs" ||
                      item.module === "ae_revisions" ||
                      item.module === "creative_briefs" ||
                      item.module === "creative_scripts") && (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/60 pt-2.5 dark:border-white/10">
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                          <ArrowRightLeft className="h-3 w-3" />
                          ส่งต่อ:
                        </span>
                        {item.module === "ae_briefs" && (
                          <>
                            <button
                              type="button"
                              disabled={handingOffId === item.id}
                              onClick={() =>
                                void handleHandoff(item, "creative_briefs")
                              }
                              className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[10px] font-medium text-violet-600 transition hover:bg-violet-500/25 disabled:opacity-50 dark:text-violet-300"
                            >
                              → ครีเอทีฟ (บรีฟ)
                            </button>
                            <button
                              type="button"
                              disabled={handingOffId === item.id}
                              onClick={() =>
                                void handleHandoff(item, "accounting_docs")
                              }
                              className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-medium text-emerald-600 transition hover:bg-emerald-500/25 disabled:opacity-50 dark:text-emerald-300"
                            >
                              → บัญชี (วางบิล)
                            </button>
                            {item.payload?.convertedDealId ? (
                              <span className="rounded-full bg-teal-500/15 px-2.5 py-1 text-[10px] font-semibold text-teal-600 dark:text-teal-300">
                                ✓ เปิด CRM/Margin แล้ว
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={handingOffId === item.id}
                                onClick={() =>
                                  void handleHandoff(item, "crm_deal_margin")
                                }
                                className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-medium text-amber-600 transition hover:bg-amber-500/25 disabled:opacity-50 dark:text-amber-300"
                              >
                                → เปิด CRM Deal + Margin
                              </button>
                            )}
                          </>
                        )}
                        {item.module === "ae_kickoffs" && (
                          <button
                            type="button"
                            disabled={handingOffId === item.id}
                            onClick={() =>
                              void handleHandoff(item, "accounting_docs")
                            }
                            className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-medium text-emerald-600 transition hover:bg-emerald-500/25 disabled:opacity-50 dark:text-emerald-300"
                          >
                            → บัญชี (วางบิลมัดจำ)
                          </button>
                        )}
                        {item.module === "ae_revisions" && (
                          <button
                            type="button"
                            disabled={handingOffId === item.id}
                            onClick={() =>
                              void handleCreateApprovalFromRevision(item)
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-1 text-[10px] font-medium text-blue-600 transition hover:bg-blue-500/25 disabled:opacity-50 dark:text-blue-300"
                          >
                            <Link2 className="h-3 w-3" />
                            สร้างลิงก์ให้ลูกค้าตรวจ
                          </button>
                        )}
                        {(item.module === "creative_briefs" ||
                          item.module === "creative_scripts") && (
                          <button
                            type="button"
                            disabled={handingOffId === item.id}
                            onClick={() =>
                              void handleHandoff(item, "ae_revisions")
                            }
                            className="rounded-full bg-sky-500/15 px-2.5 py-1 text-[10px] font-medium text-sky-600 transition hover:bg-sky-500/25 disabled:opacity-50 dark:text-sky-300"
                          >
                            → ส่งตรวจ AE
                          </button>
                        )}
                      </div>
                    )}

                    {/* Footer Meta */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2 text-[11px] text-slate-400 dark:border-white/5">
                      <span>โดย {item.createdByName || "ทีมงาน"}</span>
                      {item.dueDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {item.dueDate}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
