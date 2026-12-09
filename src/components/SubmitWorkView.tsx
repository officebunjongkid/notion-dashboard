"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Link2,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Share2,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { DailyReportsPanel } from "@/components/DailyReportsPanel";
import { formatBangkokTime } from "@/lib/date";
import {
  resizeImageToDataUrl,
  type DensityMode,
  type Locale,
} from "@/lib/settings";
import type { AppUser } from "@/types/auth";
import type { TaskItem, TeamMemberWorkload } from "@/types/dashboard";

interface SubmitWorkViewProps {
  currentUser: AppUser;
  tasks: TaskItem[];
  team: TeamMemberWorkload[];
  todayIso: string;
  locale: Locale;
  accentColor: string;
  density: DensityMode;
  onSubmitted?: () => Promise<void>;
}

interface AuthSession {
  name: string;
  loggedIn: boolean;
}

interface EmployeeProfile {
  displayName: string;
  role: string;
  bio: string;
  contact: string;
  avatarDataUrl: string | null;
}

interface AttachedImage {
  id: string;
  name: string;
  previewUrl: string;
  file: File;
}

interface LineConfigStatus {
  configured: boolean;
  hasToken: boolean;
  hasGroupId: boolean;
  hasSecret: boolean;
  hasBlobStorage: boolean;
}

interface LinePushResponse {
  configured: boolean;
  sent: boolean;
  uploadedImages: number;
  skippedImages: number;
  error?: string;
}

interface WorkEntryDraft {
  id: string;
  project: string;
  taskId: string;
  processStatus: string;
  workUrl: string;
  note: string;
}

interface TomorrowEntryDraft {
  id: string;
  mode: "task" | "custom";
  project: string;
  taskId: string;
  customText: string;
  note: string;
}

interface SubmittedItemSummary {
  taskId: string;
  taskTitle: string;
  projectTitle: string;
  processStatus: string;
  workUrl: string;
  note: string;
}

interface SubmissionRecord {
  id: string;
  submitter: string;
  items: SubmittedItemSummary[];
  tomorrowItems: string[];
  imageCount: number;
  imagePreviews: string[];
  lineMessage: string;
  lineSent?: boolean;
  lineUploadedImages?: number;
  lineError?: string;
  submittedAt: string;
}

const STORAGE_AUTH_KEY = "notion_dashboard_submit_auth_v1";
const STORAGE_PROFILES_KEY = "notion_dashboard_employee_profiles_v1";
const MAX_IMAGES = 6;

const FALLBACK_STATUS_OPTIONS = [
  "Not started",
  "Pre-design",
  "In progress",
  "On process",
  "Feedback",
  "Done",
] as const;

const STATUS_ORDER_HINTS = [
  "not started",
  "pre-design",
  "in progress",
  "on process",
  "feedback",
  "waiting",
  "done",
  "published",
  "finished",
  "job end",
];

function statusSortOrder(status: string): number {
  const lower = status.trim().toLowerCase();
  const idx = STATUS_ORDER_HINTS.findIndex((h) => lower.includes(h));
  return idx === -1 ? 50 : idx;
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return datePart;
  return `${d}/${m}/${y}`;
}

function defaultStatusForTask(
  task: TaskItem | undefined,
  options: readonly string[]
): string {
  if (task && options.includes(task.status)) {
    return task.status;
  }
  return options[0] ?? "In progress";
}

function defaultProfileForMember(memberName: string): EmployeeProfile {
  return {
    displayName: memberName.split(" - ")[0],
    role: "",
    bio: "",
    contact: "",
    avatarDataUrl: null,
  };
}

function buildLineShareUrl(message: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(message)}`;
}

export function SubmitWorkView({
  currentUser,
  tasks,
  team,
  todayIso,
  locale,
  accentColor,
  density,
  onSubmitted,
}: SubmitWorkViewProps) {
  const isTh = locale === "th";
  const cardPad = density === "compact" ? "p-4" : "p-5";
  const unassignedProjectLabel = isTh ? "ไม่ระบุโปรเจกต์" : "Unassigned Project";

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.status && t.status.trim()) set.add(t.status.trim());
    }
    if (set.size === 0) return [...FALLBACK_STATUS_OPTIONS];
    return Array.from(set).sort((a, b) => {
      const diff = statusSortOrder(a) - statusSortOrder(b);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }, [tasks]);

  const memberOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of team) {
      if (m.name) set.add(m.name);
    }
    for (const t of tasks) {
      for (const a of t.assignees) {
        if (a) set.add(a);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks, team]);

  // Auth & Profile state bound directly to authenticated currentUser
  const defaultSubmitterName = currentUser.notionName || currentUser.fullName;
  const [auth, setAuth] = useState<AuthSession | null>({
    name: defaultSubmitterName,
    loggedIn: true,
  });
  const [submitTab, setSubmitTab] = useState<"notion" | "checkin" | "history">(
    "notion"
  );
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);
  const [loginName, setLoginName] = useState(defaultSubmitterName);
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<Record<string, EmployeeProfile>>({});
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState<EmployeeProfile>({
    displayName: "",
    role: "",
    bio: "",
    contact: "",
    avatarDataUrl: null,
  });

  // Multi-entry form state
  const [includeDone, setIncludeDone] = useState(false);
  const [entries, setEntries] = useState<WorkEntryDraft[]>([
    {
      id: "entry-1",
      project: "",
      taskId: "",
      processStatus: "Waiting Review",
      workUrl: "",
      note: "",
    },
  ]);
  const [tomorrowEntries, setTomorrowEntries] = useState<TomorrowEntryDraft[]>([
    {
      id: "tmr-1",
      mode: "task",
      project: "",
      taskId: "",
      customText: "",
      note: "",
    },
  ]);
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [lineStatus, setLineStatus] = useState<LineConfigStatus | null>(null);
  const [sendToLineOa, setSendToLineOa] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<SubmissionRecord | null>(
    null
  );
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);

  const nextEntryIdRef = useRef(2);
  const nextTomorrowIdRef = useRef(2);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const activeUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const rawAuth = window.localStorage.getItem(STORAGE_AUTH_KEY);
      if (rawAuth) {
        const parsed = JSON.parse(rawAuth) as AuthSession;
        if (parsed?.loggedIn && parsed.name) {
          setAuth(parsed);
        }
      }
      const rawProfiles = window.localStorage.getItem(STORAGE_PROFILES_KEY);
      if (rawProfiles) {
        setProfiles(JSON.parse(rawProfiles) as Record<string, EmployeeProfile>);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/submit", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { line?: LineConfigStatus } | null) => {
        if (!active || !data?.line) return;
        setLineStatus(data.line);
        setSendToLineOa(data.line.configured);
      })
      .catch(() => {
        // Ignore status check errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loginName && memberOptions.length > 0) {
      setLoginName(memberOptions[0]);
    }
  }, [loginName, memberOptions]);

  useEffect(() => {
    const urls = activeUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const currentProfile: EmployeeProfile = useMemo(() => {
    if (!auth) return defaultProfileForMember("");
    return profiles[auth.name] ?? defaultProfileForMember(auth.name);
  }, [auth, profiles]);

  function openProfileEditor() {
    setProfileDraft({ ...currentProfile });
    setEditingProfile(true);
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256, 0.8);
      setProfileDraft((prev) => ({ ...prev, avatarDataUrl: dataUrl }));
    } catch {
      // Ignore invalid image
    } finally {
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!auth) return;
    const cleaned: EmployeeProfile = {
      ...profileDraft,
      displayName:
        profileDraft.displayName.trim() || auth.name.split(" - ")[0],
      role: profileDraft.role.trim(),
      bio: profileDraft.bio.trim(),
      contact: profileDraft.contact.trim(),
    };
    const nextMap = { ...profiles, [auth.name]: cleaned };
    setProfiles(nextMap);
    setEditingProfile(false);
    try {
      window.localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(nextMap));
    } catch {
      // Ignore storage quota errors
    }
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!loginName) {
      setLoginError(isTh ? "กรุณาเลือกชื่อตัวเอง" : "Please select your name");
      return;
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      setLoginError(
        isTh
          ? "ใส่ PIN 4 หลัก (ทดลองใส่เลขอะไรก็ได้ เช่น 1234)"
          : "Enter any 4-digit PIN (e.g. 1234)"
      );
      return;
    }
    const session: AuthSession = { name: loginName, loggedIn: true };
    setAuth(session);
    setPin("");
    setLoginError(null);
    setEditingProfile(false);
    try {
      window.localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage errors
    }
  }

  function handleLogout() {
    setAuth(null);
    setEditingProfile(false);
    setToastMessage(null);
    setLastSubmitted(null);
    try {
      window.localStorage.removeItem(STORAGE_AUTH_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  const employeeTasks = useMemo(() => {
    if (!auth) return [];
    return tasks.filter((task) => {
      const assigned =
        task.assignees.includes(auth.name) || task.assignees.length === 0;
      if (!assigned) return false;
      if (!includeDone && task.statusCategory === "done") return false;
      return true;
    });
  }, [auth, includeDone, tasks]);

  const openTaskCount = useMemo(() => {
    if (!auth) return 0;
    return tasks.filter(
      (t) =>
        (t.assignees.includes(auth.name) || t.assignees.length === 0) &&
        t.statusCategory !== "done"
    ).length;
  }, [auth, tasks]);

  const projectOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of employeeTasks) {
      const proj = task.projectTitles[0]?.trim() || unassignedProjectLabel;
      counts.set(proj, (counts.get(proj) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        const aUnassigned = a.name === unassignedProjectLabel ? 1 : 0;
        const bUnassigned = b.name === unassignedProjectLabel ? 1 : 0;
        if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
        return a.name.localeCompare(b.name);
      });
  }, [employeeTasks, unassignedProjectLabel]);

  const getTasksForProject = useCallback(
    (projectName: string): TaskItem[] => {
      if (!projectName) return [];
      return employeeTasks.filter((task) => {
        const proj = task.projectTitles[0]?.trim() || unassignedProjectLabel;
        return proj === projectName;
      });
    },
    [employeeTasks, unassignedProjectLabel]
  );

  // Sync today's work entries when projectOptions / employeeTasks change
  useEffect(() => {
    if (projectOptions.length === 0) {
      setEntries((prev) =>
        prev.map((e) => ({ ...e, project: "", taskId: "" }))
      );
      return;
    }

    setEntries((prev) =>
      prev.map((entry) => {
        const validProject = projectOptions.some((p) => p.name === entry.project)
          ? entry.project
          : projectOptions[0].name;
        const projTasks = getTasksForProject(validProject);
        const existingTask = projTasks.find((t) => t.id === entry.taskId);
        if (existingTask && validProject === entry.project) {
          return entry;
        }
        const nextTask = existingTask ?? projTasks[0];
        return {
          ...entry,
          project: validProject,
          taskId: nextTask?.id ?? "",
          processStatus: defaultStatusForTask(nextTask, statusOptions),
        };
      })
    );
  }, [getTasksForProject, projectOptions, statusOptions]);

  // Sync tomorrow entries when projectOptions / employeeTasks change
  useEffect(() => {
    if (projectOptions.length === 0) return;
    setTomorrowEntries((prev) =>
      prev.map((entry) => {
        if (entry.mode === "custom") return entry;
        const validProject = projectOptions.some((p) => p.name === entry.project)
          ? entry.project
          : projectOptions[0].name;
        const projTasks = getTasksForProject(validProject);
        const existingTask = projTasks.find((t) => t.id === entry.taskId);
        if (existingTask && validProject === entry.project) {
          return entry;
        }
        const nextTask = existingTask ?? projTasks[0];
        return {
          ...entry,
          project: validProject,
          taskId: nextTask?.id ?? "",
        };
      })
    );
  }, [getTasksForProject, projectOptions]);

  function updateEntry(id: string, patch: Partial<WorkEntryDraft>) {
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== id) return entry;
        if (patch.project !== undefined && patch.project !== entry.project) {
          const projTasks = getTasksForProject(patch.project);
          const first = projTasks[0];
          return {
            ...entry,
            project: patch.project,
            taskId: first?.id ?? "",
            processStatus: defaultStatusForTask(first, statusOptions),
          };
        }
        if (patch.taskId !== undefined && patch.taskId !== entry.taskId) {
          const found = employeeTasks.find((t) => t.id === patch.taskId);
          return {
            ...entry,
            taskId: patch.taskId,
            processStatus: defaultStatusForTask(found, statusOptions),
          };
        }
        return { ...entry, ...patch };
      })
    );
  }

  function addEntry() {
    const usedTaskIds = new Set(entries.map((e) => e.taskId));
    const unusedTask = employeeTasks.find((t) => !usedTaskIds.has(t.id));
    const nextProject = unusedTask
      ? unusedTask.projectTitles[0]?.trim() || unassignedProjectLabel
      : projectOptions[0]?.name ?? "";
    const projTasks = getTasksForProject(nextProject);
    const nextTask = unusedTask ?? projTasks[0];
    const id = `entry-${nextEntryIdRef.current++}`;

    setEntries((prev) => [
      ...prev,
      {
        id,
        project: nextProject,
        taskId: nextTask?.id ?? "",
        processStatus: defaultStatusForTask(nextTask, statusOptions),
        workUrl: "",
        note: "",
      },
    ]);
  }

  function removeEntry(id: string) {
    if (entries.length <= 1) return;
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function updateTomorrowEntry(id: string, patch: Partial<TomorrowEntryDraft>) {
    setTomorrowEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== id) return entry;
        if (patch.project !== undefined && patch.project !== entry.project) {
          const projTasks = getTasksForProject(patch.project);
          const first = projTasks[0];
          return {
            ...entry,
            project: patch.project,
            taskId: first?.id ?? "",
          };
        }
        return { ...entry, ...patch };
      })
    );
  }

  function addTomorrowEntry() {
    const firstProj = projectOptions[0]?.name ?? "";
    const firstTask = getTasksForProject(firstProj)[0];
    const id = `tmr-${nextTomorrowIdRef.current++}`;
    setTomorrowEntries((prev) => [
      ...prev,
      {
        id,
        mode: projectOptions.length > 0 ? "task" : "custom",
        project: firstProj,
        taskId: firstTask?.id ?? "",
        customText: "",
        note: "",
      },
    ]);
  }

  function removeTomorrowEntry(id: string) {
    setTomorrowEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) return;

    const added: AttachedImage[] = [];
    for (let i = 0; i < Math.min(fileList.length, remaining); i++) {
      const file = fileList[i];
      if (!file.type.startsWith("image/")) continue;
      const previewUrl = URL.createObjectURL(file);
      activeUrlsRef.current.add(previewUrl);
      added.push({
        id: `${Date.now()}-${i}-${file.name}`,
        name: file.name,
        previewUrl,
        file,
      });
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        activeUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
  }

  const validEntries = useMemo(() => {
    return entries
      .map((entry) => {
        const task = employeeTasks.find((t) => t.id === entry.taskId);
        if (!task) return null;
        return {
          ...entry,
          task,
          projectTitle:
            entry.project ||
            task.projectTitles[0]?.trim() ||
            unassignedProjectLabel,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
  }, [employeeTasks, entries, unassignedProjectLabel]);

  const validTomorrowLines = useMemo(() => {
    const out: string[] = [];
    for (const item of tomorrowEntries) {
      if (item.mode === "custom") {
        const txt = item.customText.trim();
        if (txt) out.push(txt);
      } else {
        const task = employeeTasks.find((t) => t.id === item.taskId);
        if (!task) continue;
        const proj =
          item.project ||
          task.projectTitles[0]?.trim() ||
          unassignedProjectLabel;
        const noteSuffix = item.note.trim() ? ` (${item.note.trim()})` : "";
        out.push(`${proj} - ${task.title}${noteSuffix}`);
      }
    }
    return out;
  }, [employeeTasks, tomorrowEntries, unassignedProjectLabel]);

  const linePreviewText = useMemo(() => {
    const senderLabel = currentProfile.role
      ? `${currentProfile.displayName} (${currentProfile.role})`
      : currentProfile.displayName || "-";
    const dateLabel = `${todayIso.slice(8, 10)}/${todayIso.slice(5, 7)}`;
    const lines: string[] = [
      `[สรุปส่งงาน ${dateLabel}]`,
      `ผู้ส่ง: ${senderLabel}`,
      "",
      "งานวันนี้:",
    ];

    if (validEntries.length === 0) {
      lines.push("1) -");
    } else {
      validEntries.forEach((item, idx) => {
        lines.push(
          `${idx + 1}) ${item.projectTitle} - ${item.task.title} [${item.processStatus}]`
        );
        if (item.workUrl.trim()) {
          lines.push(`   ลิงก์: ${item.workUrl.trim()}`);
        }
        if (item.note.trim()) {
          lines.push(`   โน้ต: ${item.note.trim()}`);
        }
      });
    }

    lines.push("");
    if (validTomorrowLines.length === 0) {
      lines.push("งานพรุ่งนี้: -");
    } else {
      lines.push("งานพรุ่งนี้:");
      validTomorrowLines.forEach((line, idx) => {
        lines.push(`${idx + 1}) ${line}`);
      });
    }

    if (images.length > 0) {
      lines.push(`(แนบ ${images.length} รูป)`);
    }

    return lines.join("\n");
  }, [
    currentProfile.displayName,
    currentProfile.role,
    images.length,
    todayIso,
    validEntries,
    validTomorrowLines,
  ]);

  async function handleCopyPattern() {
    try {
      await navigator.clipboard.writeText(linePreviewText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  async function handleCopyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  function handleLineShareClick(text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {
        // Ignore clipboard errors when opening LINE Share
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!auth || validEntries.length === 0 || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    setToastMessage(null);

    try {
      const shouldPushLine = Boolean(sendToLineOa && lineStatus?.configured);
      let imageDataUrls: string[] = [];

      if (shouldPushLine && images.length > 0 && lineStatus?.hasBlobStorage) {
        const resized = await Promise.allSettled(
          images.map((img) => resizeImageToDataUrl(img.file, 1400, 0.82))
        );
        imageDataUrls = resized
          .filter(
            (r): r is PromiseFulfilledResult<string> => r.status === "fulfilled"
          )
          .map((r) => r.value);
      }

      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: validEntries.map((item) => ({
            taskId: item.task.id,
            taskTitle: item.task.title,
            projectTitle: item.projectTitle,
            status: item.processStatus,
            workUrl: item.workUrl.trim(),
            note: item.note.trim(),
          })),
          tomorrowPlan: validTomorrowLines.join("\n"),
          line: shouldPushLine
            ? {
                send: true,
                message: linePreviewText,
                images: imageDataUrls,
              }
            : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        updated?: number;
        line?: LinePushResponse | null;
      };

      if (!res.ok) {
        throw new Error(json?.error || "ไม่สามารถอัปเดต Notion ได้");
      }

      const lineRes = json.line ?? null;
      const record: SubmissionRecord = {
        id: `sub-${Date.now()}`,
        submitter: currentProfile.displayName,
        items: validEntries.map((item) => ({
          taskId: item.task.id,
          taskTitle: item.task.title,
          projectTitle: item.projectTitle,
          processStatus: item.processStatus,
          workUrl: item.workUrl.trim(),
          note: item.note.trim(),
        })),
        tomorrowItems: validTomorrowLines,
        imageCount: images.length,
        imagePreviews: images.map((img) => img.previewUrl),
        lineMessage: linePreviewText,
        lineSent: Boolean(lineRes?.sent),
        lineUploadedImages: lineRes?.uploadedImages ?? 0,
        lineError: lineRes?.error,
        submittedAt: new Date().toISOString(),
      };

      setSubmissions((prev) => [record, ...prev]);
      setLastSubmitted(record);
      setHistoryRefreshSignal((n) => n + 1);

      const firstProj = projectOptions[0]?.name ?? "";
      const firstTask = getTasksForProject(firstProj)[0];
      setEntries([
        {
          id: `entry-${nextEntryIdRef.current++}`,
          project: firstProj,
          taskId: firstTask?.id ?? "",
          processStatus: defaultStatusForTask(firstTask, statusOptions),
          workUrl: "",
          note: "",
        },
      ]);
      setTomorrowEntries([
        {
          id: `tmr-${nextTomorrowIdRef.current++}`,
          mode: projectOptions.length > 0 ? "task" : "custom",
          project: firstProj,
          taskId: firstTask?.id ?? "",
          customText: "",
          note: "",
        },
      ]);
      setImages([]);

      const count = json.updated ?? record.items.length;
      if (lineRes?.sent) {
        const imgSuffix =
          lineRes.uploadedImages > 0
            ? isTh
              ? ` (+${lineRes.uploadedImages} รูป)`
              : ` (+${lineRes.uploadedImages} image(s))`
            : "";
        setToastMessage(
          isTh
            ? `อัปเดต Notion แล้ว ${count} รายการ · ส่งเข้ากลุ่ม LINE OA เรียบร้อย${imgSuffix}`
            : `Updated ${count} task(s) in Notion · Sent to LINE OA group${imgSuffix}`
        );
      } else if (lineRes?.error) {
        setToastMessage(
          isTh
            ? `อัปเดต Notion แล้ว ${count} รายการ (ส่ง LINE OA ไม่สำเร็จ: ${lineRes.error})`
            : `Updated ${count} task(s) in Notion (LINE OA failed: ${lineRes.error})`
        );
      } else {
        setToastMessage(
          isTh
            ? `อัปเดต Notion แล้ว ${count} รายการ — พร้อมแชร์เข้ากลุ่ม LINE`
            : `Updated ${count} task(s) in Notion — ready to share to LINE`
        );
      }

      if (onSubmitted) {
        await onSubmitted();
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการส่งงาน"
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ============================================================================
  // SCREEN A: QUICK LOGIN
  // ============================================================================
  if (!auth) {
    return (
      <section className="mx-auto max-w-md py-6">
        <form
          onSubmit={handleLogin}
          className="rounded-[24px] bento-card p-6 space-y-5"
        >
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              <Sparkles className="h-3 w-3" />
              {isTh ? "Prototype · โหมดทดลอง" : "Prototype Mode"}
            </span>
            <h2 className="text-lg font-medium text-slate-900 dark:text-[#F5F6F8]">
              {isTh ? "เข้าสู่ระบบส่งงาน" : "Employee Sign In"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E929B]">
              {isTh
                ? "เลือกชื่อตัวเองและใส่ PIN 4 หลัก เพื่อดูเฉพาะงานที่ถืออยู่"
                : "Select your name and enter a 4-digit PIN to view your tasks"}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
              <User className="h-3.5 w-3.5" style={{ color: accentColor }} />
              {isTh ? "ชื่อพนักงาน" : "Your Name"}
            </label>
            <select
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
              className="w-full rounded-full bento-input px-4 py-2.5 text-xs text-slate-900 focus:outline-none dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
            >
              {memberOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
              <KeyRound className="h-3.5 w-3.5" style={{ color: accentColor }} />
              {isTh ? "PIN 4 หลัก" : "4-Digit PIN"}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder={isTh ? "ทดลองใส่ 1234" : "Try 1234"}
              className="w-full rounded-full bento-input px-4 py-2.5 text-xs tracking-widest text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
            />
          </div>

          {loginError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            {isTh ? "เข้าสู่ระบบส่งงาน" : "Sign In"}
          </button>
        </form>
      </section>
    );
  }

  // ============================================================================
  // SCREEN B: PROFILE + MULTI-TASK SUBMIT FORM + LIVE LINE & NOTION PREVIEW
  // ============================================================================
  return (
    <section className="space-y-4">
      {/* Top Identity Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[24px] bento-card ${cardPad}`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {currentProfile.avatarDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentProfile.avatarDataUrl}
              alt={currentProfile.displayName}
              className="h-11 w-11 shrink-0 rounded-full border border-white/15 object-cover"
            />
          ) : (
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: accentColor }}
            >
              {currentProfile.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {currentProfile.displayName}
              </h2>
              {currentProfile.role && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: `${accentColor}22`,
                    color: accentColor,
                  }}
                >
                  {currentProfile.role}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-[#22C55E]">
                <Sparkles className="h-3 w-3" />
                {isTh ? "Live Notion · LINE Preview" : "Live Notion · LINE Preview"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#8E929B]">
              {currentProfile.bio
                ? `${currentProfile.bio} · `
                : ""}
              {isTh
                ? `งานค้างที่ถืออยู่ ${openTaskCount} รายการ`
                : `${openTaskCount} open tasks`}
              {currentProfile.contact ? ` · ${currentProfile.contact}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              editingProfile ? setEditingProfile(false) : openProfileEditor()
            }
            className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-[#F5F6F8] dark:hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
            {isTh ? "แก้ไขโปรไฟล์" : "Edit Profile"}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isTh ? "เปลี่ยนชื่อ Notion" : "Switch Notion Name"}
          </button>
        </div>
      </div>

      {/* Phase 2 Mode Switcher: Notion Submit | Direct DB Check-in | DB History */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: "notion",
              label: isTh ? "ส่งงาน Notion + LINE" : "Notion + LINE Submit",
            },
            {
              id: "checkin",
              label: isTh ? "เช็คอินรายวัน (ลง DB)" : "Daily Check-in (DB)",
            },
            {
              id: "history",
              label: isTh ? "ประวัติส่งงานย้อนหลัง (DB)" : "Report History (DB)",
            },
          ] as const
        ).map((tab) => {
          const active = submitTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubmitTab(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                active
                  ? "text-white shadow-sm"
                  : "bento-subcard text-slate-600 hover:text-slate-900 dark:text-[#A1A6B0] dark:hover:text-white"
              }`}
              style={active ? { backgroundColor: accentColor } : undefined}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {submitTab !== "notion" && (
        <DailyReportsPanel
          currentUser={currentUser}
          mode={submitTab}
          todayIso={todayIso}
          accentColor={accentColor}
          projectNames={projectOptions.map((p) => p.name)}
          refreshSignal={historyRefreshSignal}
          onCreated={() => {
            setHistoryRefreshSignal((n) => n + 1);
            setSubmitTab("history");
          }}
        />
      )}

      {submitTab === "notion" && (
        <>

      {/* Collapsible Profile Editor */}
      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className={`rounded-[24px] bento-card ${cardPad} space-y-4`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
              {isTh ? "ปรับแต่งโปรไฟล์" : "Customize Profile"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="relative">
              {profileDraft.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profileDraft.avatarDataUrl}
                  alt="Avatar"
                  className="h-16 w-16 rounded-full border border-white/15 object-cover"
                />
              ) : (
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full text-lg font-semibold text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  {(profileDraft.displayName || auth.name)
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bento-subcard px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F6F8]"
              >
                <Camera className="h-3.5 w-3.5" />
                {isTh ? "อัปโหลดรูปโปรไฟล์" : "Upload Photo"}
              </button>
              {profileDraft.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setProfileDraft((prev) => ({ ...prev, avatarDataUrl: null }))
                  }
                  className="rounded-full bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {isTh ? "ลบรูป" : "Remove"}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                {isTh ? "ชื่อที่แสดง" : "Display Name"}
              </label>
              <input
                type="text"
                value={profileDraft.displayName}
                onChange={(e) =>
                  setProfileDraft((prev) => ({
                    ...prev,
                    displayName: e.target.value,
                  }))
                }
                className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 focus:outline-none dark:text-[#F5F6F8]"
              />
            </div>

            <div className="space-y-1">
              <label className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                {isTh ? "ตำแหน่ง" : "Role / Position"}
              </label>
              <input
                type="text"
                value={profileDraft.role}
                onChange={(e) =>
                  setProfileDraft((prev) => ({ ...prev, role: e.target.value }))
                }
                placeholder={isTh ? "เช่น Senior Graphic Designer" : "e.g. Graphic Designer"}
                className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
              />
            </div>

            <div className="space-y-1">
              <label className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                {isTh ? "คำอธิบาย / หน้าที่ (Description)" : "Description / Bio"}
              </label>
              <input
                type="text"
                value={profileDraft.bio}
                onChange={(e) =>
                  setProfileDraft((prev) => ({ ...prev, bio: e.target.value }))
                }
                placeholder={isTh ? "เช่น ดูแลงาน CI & Packaging" : "e.g. CI & Packaging"}
                className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
              />
            </div>

            <div className="space-y-1">
              <label className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                {isTh ? "ช่องทางติดต่อ / อื่นๆ" : "Contact / Other"}
              </label>
              <input
                type="text"
                value={profileDraft.contact}
                onChange={(e) =>
                  setProfileDraft((prev) => ({
                    ...prev,
                    contact: e.target.value,
                  }))
                }
                placeholder={isTh ? "เช่น LINE: @name / เบอร์โทร" : "e.g. LINE / Phone"}
                className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="rounded-full bento-subcard px-4 py-1.5 text-xs font-medium text-slate-600 dark:text-[#8E929B]"
            >
              {isTh ? "ยกเลิก" : "Cancel"}
            </button>
            <button
              type="submit"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: accentColor }}
            >
              {isTh ? "บันทึกโปรไฟล์" : "Save Profile"}
            </button>
          </div>
        </form>
      )}

      {submitError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {submitError}
          </span>
          <button
            type="button"
            onClick={() => setSubmitError(null)}
            className="text-[11px] opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {toastMessage && (
        <div className="rounded-2xl border border-[#06C755]/30 bg-[#06C755]/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#06C755]" />
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                setLastSubmitted(null);
              }}
              className="text-[11px] opacity-75 hover:opacity-100"
            >
              ✕
            </button>
          </div>

          {lastSubmitted && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <a
                href={buildLineShareUrl(lastSubmitted.lineMessage)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleLineShareClick(lastSubmitted.lineMessage)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#06C755] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#05b34c]"
              >
                <Share2 className="h-3.5 w-3.5" />
                {isTh ? "เปิด LINE แชร์เข้ากลุ่ม" : "Share to LINE Group"}
                <ExternalLink className="h-3 w-3 opacity-80" />
              </a>

              <button
                type="button"
                onClick={() =>
                  handleCopyText(lastSubmitted.lineMessage, "toast-copy")
                }
                className="inline-flex items-center gap-1 rounded-full border border-[#06C755]/30 bg-white/70 px-3 py-1.5 text-xs font-medium text-emerald-800 transition hover:bg-white dark:bg-white/10 dark:text-emerald-200 dark:hover:bg-white/15"
              >
                {copiedKey === "toast-copy" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#06C755]" />
                    {isTh ? "คัดลอกแล้ว" : "Copied"}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {isTh ? "คัดลอกข้อความ" : "Copy Text"}
                  </>
                )}
              </button>

              {lastSubmitted.lineError && lastSubmitted.lineSent && (
                <span className="text-[11px] text-amber-700 dark:text-amber-300">
                  {lastSubmitted.lineError}
                </span>
              )}

              {!lastSubmitted.lineSent && lastSubmitted.imageCount > 0 && (
                <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  {isTh
                    ? `(แนบ ${lastSubmitted.imageCount} รูป — LINE Share ส่งได้เฉพาะข้อความ แนบรูปเพิ่มในแชทได้)`
                    : `(${lastSubmitted.imageCount} image(s) — attach images directly in LINE chat)`}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Multi-Entry Form */}
        <form
          onSubmit={handleSubmit}
          className={`lg:col-span-7 rounded-[24px] bento-card ${cardPad} space-y-4`}
        >
          {/* Section 1 Header */}
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
              {isTh
                ? `1. งานที่ทำวันนี้ (${entries.length} รายการ)`
                : `1. Today's Work (${entries.length})`}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8E929B]">
              <input
                type="checkbox"
                checked={includeDone}
                onChange={(e) => setIncludeDone(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-blue-500"
              />
              {isTh ? "รวมงานที่เสร็จแล้ว" : "Include done"}
            </label>
          </div>

          {/* Today's Work Entry Cards */}
          <div className="space-y-3">
            {entries.map((entry, idx) => {
              const projTasks = getTasksForProject(entry.project);
              const currentTask = projTasks.find((t) => t.id === entry.taskId);

              return (
                <div
                  key={entry.id}
                  className="rounded-[18px] bento-subcard p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-[#F5F6F8]">
                      {isTh ? `งานที่ ${idx + 1}` : `Task #${idx + 1}`}
                    </span>
                    {entries.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeEntry(entry.id)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        {isTh ? "ลบ" : "Remove"}
                      </button>
                    )}
                  </div>

                  {/* Split Project & Process Dropdowns */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <span className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                        {isTh ? "ชื่องาน / โปรเจกต์" : "Project / Client"}
                      </span>
                      <select
                        value={entry.project}
                        onChange={(e) =>
                          updateEntry(entry.id, { project: e.target.value })
                        }
                        disabled={projectOptions.length === 0}
                        className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 focus:outline-none disabled:opacity-50 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                      >
                        {projectOptions.length === 0 ? (
                          <option value="">
                            {isTh ? "ไม่มีงานค้าง" : "No open projects"}
                          </option>
                        ) : (
                          projectOptions.map((proj) => (
                            <option key={proj.name} value={proj.name}>
                              {proj.name} ({proj.count})
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <span className="block px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                        {isTh ? "โปรเสส / งานย่อย" : "Process / Task"}
                      </span>
                      <select
                        value={entry.taskId}
                        onChange={(e) =>
                          updateEntry(entry.id, { taskId: e.target.value })
                        }
                        disabled={projTasks.length === 0}
                        className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 focus:outline-none disabled:opacity-50 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                      >
                        {projTasks.length === 0 ? (
                          <option value="">
                            {isTh ? "ไม่มีงานย่อย" : "No tasks"}
                          </option>
                        ) : (
                          projTasks.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title} [{t.status}]
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>

                  {currentTask && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-[#8E929B]">
                      <span>
                        {currentTask.department || "-"} ·{" "}
                        {isTh ? "กำหนดส่ง" : "Due"}:{" "}
                        {formatDate(currentTask.dueDate)}
                      </span>
                      {currentTask.url && (
                        <a
                          href={currentTask.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium hover:underline"
                          style={{ color: accentColor }}
                        >
                          Notion <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Status Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {statusOptions.map((proc) => {
                      const active = entry.processStatus === proc;
                      return (
                        <button
                          key={proc}
                          type="button"
                          onClick={() =>
                            updateEntry(entry.id, { processStatus: proc })
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                            active
                              ? "text-white shadow-sm"
                              : "bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#1E2026] dark:text-[#8E929B] dark:hover:text-white"
                          }`}
                          style={
                            active ? { backgroundColor: accentColor } : undefined
                          }
                        >
                          {proc}
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional Link + Note */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#5E626B]" />
                      <input
                        type="url"
                        value={entry.workUrl}
                        onChange={(e) =>
                          updateEntry(entry.id, { workUrl: e.target.value })
                        }
                        placeholder={
                          isTh
                            ? "ลิงก์งาน (Figma / Drive - ไม่บังคับ)"
                            : "Work link (Optional)"
                        }
                        className="w-full rounded-full bento-input py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                      />
                    </div>
                    <input
                      type="text"
                      value={entry.note}
                      onChange={(e) =>
                        updateEntry(entry.id, { note: e.target.value })
                      }
                      placeholder={
                        isTh
                          ? "โน้ตสั้นๆ (ไม่บังคับ)"
                          : "Short note (Optional)"
                      }
                      className="w-full rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addEntry}
            disabled={employeeTasks.length === 0}
            className="flex w-full items-center justify-center gap-1.5 rounded-[16px] border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40 dark:border-white/15 dark:text-[#8E929B] dark:hover:border-white/30 dark:hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            {isTh
              ? "เพิ่มงานอีกชิ้น (ทำหลายงาน/หลายโปรเจกต์)"
              : "Add Another Task"}
          </button>

          {/* 2. Shared Image Upload (For LINE Group) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
                {isTh
                  ? "2. แนบรูปงาน (ส่งเฉพาะ LINE ไม่ลง Notion)"
                  : "2. Attach Images (LINE only)"}
              </label>
              <span className="text-[11px] text-slate-400 dark:text-[#5E626B]">
                {images.length}/{MAX_IMAGES}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="group relative h-20 w-20 overflow-hidden rounded-[14px] border border-slate-900/10 dark:border-white/10"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.previewUrl}
                    alt={img.name}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    aria-label="Remove image"
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              {images.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-slate-300 text-[11px] font-medium text-slate-500 transition hover:border-slate-400 hover:text-slate-700 dark:border-white/15 dark:text-[#8E929B] dark:hover:border-white/30 dark:hover:text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{isTh ? "เลือกรูป" : "Add Image"}</span>
                </button>
              )}
            </div>
          </div>

          {/* 3. Structured Tomorrow Plan (LINE only) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-[#F5F6F8]">
                {isTh
                  ? `3. งานที่ต้องทำพรุ่งนี้ (${tomorrowEntries.length} รายการ · ส่งเฉพาะ LINE)`
                  : `3. Tomorrow's Plan (${tomorrowEntries.length} · LINE only)`}
              </label>
            </div>

            {tomorrowEntries.length > 0 && (
              <div className="space-y-2.5">
                {tomorrowEntries.map((item, idx) => {
                  const tmrTasks = getTasksForProject(item.project);
                  return (
                    <div
                      key={item.id}
                      className="rounded-[18px] bento-subcard p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-[#F5F6F8]">
                          {isTh ? `พรุ่งนี้ #${idx + 1}` : `Tomorrow #${idx + 1}`}
                        </span>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex rounded-full bg-slate-200/70 p-0.5 text-[10px] dark:bg-[#131417]">
                            <button
                              type="button"
                              onClick={() =>
                                updateTomorrowEntry(item.id, { mode: "task" })
                              }
                              className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                                item.mode === "task"
                                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                                  : "text-slate-500 dark:text-[#8E929B]"
                              }`}
                            >
                              {isTh ? "เลือกจากงานที่มี" : "From Tasks"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateTomorrowEntry(item.id, { mode: "custom" })
                              }
                              className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                                item.mode === "custom"
                                  ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                                  : "text-slate-500 dark:text-[#8E929B]"
                              }`}
                            >
                              {isTh ? "พิมพ์เอง" : "Custom"}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeTomorrowEntry(item.id)}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                            {isTh ? "ลบ" : "Remove"}
                          </button>
                        </div>
                      </div>

                      {item.mode === "task" ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <select
                              value={item.project}
                              onChange={(e) =>
                                updateTomorrowEntry(item.id, {
                                  project: e.target.value,
                                })
                              }
                              disabled={projectOptions.length === 0}
                              className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 focus:outline-none disabled:opacity-50 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                            >
                              {projectOptions.length === 0 ? (
                                <option value="">
                                  {isTh ? "ไม่มีงาน" : "No projects"}
                                </option>
                              ) : (
                                projectOptions.map((proj) => (
                                  <option key={proj.name} value={proj.name}>
                                    {proj.name} ({proj.count})
                                  </option>
                                ))
                              )}
                            </select>

                            <select
                              value={item.taskId}
                              onChange={(e) =>
                                updateTomorrowEntry(item.id, {
                                  taskId: e.target.value,
                                })
                              }
                              disabled={tmrTasks.length === 0}
                              className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 focus:outline-none disabled:opacity-50 dark:text-[#F5F6F8] dark:[&>option]:bg-[#16181C]"
                            >
                              {tmrTasks.length === 0 ? (
                                <option value="">
                                  {isTh ? "ไม่มีงานย่อย" : "No tasks"}
                                </option>
                              ) : (
                                tmrTasks.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.title} [{t.status}]
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <input
                            type="text"
                            value={item.note}
                            onChange={(e) =>
                              updateTomorrowEntry(item.id, {
                                note: e.target.value,
                              })
                            }
                            placeholder={
                              isTh
                                ? "รายละเอียดเพิ่ม (ไม่บังคับ)"
                                : "Extra note (Optional)"
                            }
                            className="w-full rounded-full bento-input px-3.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                          />
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={item.customText}
                          onChange={(e) =>
                            updateTomorrowEntry(item.id, {
                              customText: e.target.value,
                            })
                          }
                          placeholder={
                            isTh
                              ? "พิมพ์งานพรุ่งนี้ เช่น เตรียมบรีฟลูกค้าใหม่"
                              : "Type tomorrow's task"
                          }
                          className="w-full rounded-full bento-input px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F6F8] dark:placeholder:text-[#5E626B]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={addTomorrowEntry}
              className="flex w-full items-center justify-center gap-1.5 rounded-[16px] border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900 dark:border-white/15 dark:text-[#8E929B] dark:hover:border-white/30 dark:hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {isTh ? "เพิ่มงานพรุ่งนี้" : "Add Tomorrow Task"}
            </button>
          </div>

          {/* LINE OA Auto-Push Toggle */}
          <div className="rounded-[18px] bento-subcard p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 dark:text-[#F5F6F8]">
                <input
                  type="checkbox"
                  checked={Boolean(sendToLineOa && lineStatus?.configured)}
                  disabled={!lineStatus?.configured}
                  onChange={(e) => setSendToLineOa(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#06C755] disabled:cursor-not-allowed"
                />
                <MessageSquare className="h-3.5 w-3.5 text-[#06C755]" />
                {isTh
                  ? "ส่งแจ้งเตือนเข้ากลุ่ม LINE OA อัตโนมัติ (พร้อมรูปแนบ)"
                  : "Auto-send to LINE OA Group (with images)"}
              </label>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  lineStatus?.configured
                    ? "bg-[#06C755]/15 text-[#06C755]"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                {lineStatus?.configured
                  ? isTh
                    ? "เชื่อมต่อแล้ว"
                    : "Connected"
                  : isTh
                  ? "รอตั้งค่า Token"
                  : "Setup Required"}
              </span>
            </div>

            <p className="pl-6 text-[11px] text-slate-500 dark:text-[#8E929B]">
              {lineStatus?.configured
                ? lineStatus.hasBlobStorage
                  ? isTh
                    ? "ส่งข้อความ + รูปแนบเข้ากลุ่มอัตโนมัติ (ข้อความ + สูงสุด 4 รูป นับเป็น 1 ครั้ง)"
                    : "Sends text + attached images automatically (text + up to 4 images = 1 push)"
                  : isTh
                  ? "ส่งข้อความอัตโนมัติพร้อมใช้ · เพิ่ม BLOB_READ_WRITE_TOKEN เพื่อส่งรูปแนบด้วย"
                  : "Text push ready · add BLOB_READ_WRITE_TOKEN to include images"
                : isTh
                ? "ใส่ LINE_CHANNEL_ACCESS_TOKEN และ LINE_GROUP_ID ใน .env.local เพื่อเปิดส่งออโต้ (ระหว่างนี้ใช้ปุ่มแชร์เข้า LINE ได้)"
                : "Set LINE_CHANNEL_ACCESS_TOKEN and LINE_GROUP_ID in .env.local to enable auto-push"}
            </p>
          </div>

          <button
            type="submit"
            disabled={validEntries.length === 0 || submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ backgroundColor: accentColor }}
          >
            <Send className="h-3.5 w-3.5" />
            {submitting
              ? isTh
                ? sendToLineOa && lineStatus?.configured
                  ? "กำลังส่งงานเข้า Notion & LINE..."
                  : "กำลังอัปเดต Notion..."
                : "Submitting..."
              : isTh
              ? sendToLineOa && lineStatus?.configured
                ? `ส่งงานเข้า Notion + กลุ่ม LINE (${validEntries.length} รายการ)`
                : `ส่งงานเข้า Notion (${validEntries.length} รายการ)`
              : sendToLineOa && lineStatus?.configured
              ? `Submit to Notion + LINE (${validEntries.length})`
              : `Update Notion (${validEntries.length} task(s))`}
          </button>
        </form>

        {/* Right: Live Preview (LINE + Notion) */}
        <div className="lg:col-span-5 space-y-4">
          {/* LINE Group Preview */}
          <div className={`rounded-[24px] bento-card ${cardPad} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#22C55E]" />
                <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                  {isTh ? "ตัวอย่างส่งเข้ากลุ่ม LINE" : "LINE Group Preview"}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={buildLineShareUrl(linePreviewText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleLineShareClick(linePreviewText)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#06C755] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#05b34c]"
                >
                  <Share2 className="h-3 w-3" />
                  {isTh ? "แชร์เข้า LINE" : "Share LINE"}
                </a>
                <button
                  type="button"
                  onClick={handleCopyPattern}
                  className="inline-flex items-center gap-1 rounded-full bento-subcard px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[#22C55E]" />
                      {isTh ? "คัดลอกแล้ว" : "Copied"}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {isTh ? "คัดลอก" : "Copy"}
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-[18px] bg-[#06C755]/10 p-3.5 text-xs leading-relaxed text-slate-800 dark:bg-[#06C755]/15 dark:text-[#F5F6F8]">
              <pre className="whitespace-pre-wrap font-sans text-xs">
                {linePreviewText}
              </pre>
              {images.length > 0 && (
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {images.map((img) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={img.id}
                      src={img.previewUrl}
                      alt={img.name}
                      className="h-16 w-full rounded-lg object-cover"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Notion Batch Update Preview */}
          <div className={`rounded-[24px] bento-card ${cardPad} space-y-2.5`}>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4" style={{ color: accentColor }} />
              <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
                {isTh
                  ? `ตัวอย่างอัปเดตลง Notion (${validEntries.length} งาน)`
                  : `Notion Batch Update (${validEntries.length})`}
              </h3>
            </div>

            <div className="space-y-2 rounded-[16px] bento-subcard p-3 text-[11px]">
              {validEntries.length === 0 ? (
                <p className="text-slate-400 dark:text-[#5E626B]">-</p>
              ) : (
                validEntries.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-1.5 last:border-b-0 last:pb-0 dark:border-white/[0.06]"
                  >
                    <span className="truncate text-slate-700 dark:text-[#F5F6F8]">
                      {idx + 1}. {item.projectTitle} · {item.task.title}
                    </span>
                    <span
                      className="shrink-0 font-semibold"
                      style={{ color: accentColor }}
                    >
                      {item.processStatus}
                    </span>
                  </div>
                ))
              )}

              <div className="flex justify-between gap-3 pt-1 text-slate-500 dark:text-[#8E929B]">
                <span>{isTh ? "รูปแนบ & งานพรุ่งนี้" : "Images & Tomorrow"}</span>
                <span>{isTh ? "ไม่ส่งไป Notion (เฉพาะ LINE)" : "LINE only"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Session History */}
      {submissions.length > 0 && (
        <div className={`rounded-[24px] bento-card ${cardPad} space-y-3`}>
          <h3 className="text-sm font-medium text-slate-900 dark:text-[#F5F6F8]">
            {isTh
              ? `ประวัติการทดสอบส่งรอบนี้ (${submissions.length})`
              : `Test History (${submissions.length})`}
          </h3>
          <div className="space-y-2">
            {submissions.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-[16px] bento-subcard px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-[#F5F6F8]">
                      {item.submitter} · {item.items.length}{" "}
                      {isTh ? "งาน" : "task(s)"}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums dark:text-[#5E626B]">
                      {formatBangkokTime(item.submittedAt, locale)}
                    </span>
                    {item.lineSent && (
                      <span className="rounded-full bg-[#06C755]/15 px-2 py-0.5 text-[10px] font-semibold text-[#06C755]">
                        {isTh
                          ? `ส่ง LINE OA แล้ว${
                              item.lineUploadedImages
                                ? ` +${item.lineUploadedImages} รูป`
                                : ""
                            }`
                          : `Sent to LINE OA`}
                      </span>
                    )}
                    {!item.lineSent && item.imageCount > 0 && (
                      <span className="rounded-full bg-[#06C755]/15 px-2 py-0.5 text-[10px] font-medium text-[#06C755]">
                        LINE +{item.imageCount} รูป
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 text-[11px] text-slate-600 dark:text-[#8E929B]">
                    {item.items.map((sub, i) => (
                      <p key={sub.taskId + i}>
                        {i + 1}) {sub.projectTitle} - {sub.taskTitle} [
                        <span style={{ color: accentColor }}>
                          {sub.processStatus}
                        </span>
                        ]
                        {sub.note ? ` · ${sub.note}` : ""}
                      </p>
                    ))}
                    {item.tomorrowItems.length > 0 && (
                      <p>
                        {isTh ? "งานพรุ่งนี้:" : "Tomorrow:"}{" "}
                        {item.tomorrowItems.join(" | ")}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildLineShareUrl(item.lineMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleLineShareClick(item.lineMessage)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#06C755] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#05b34c]"
                    >
                      <Share2 className="h-3 w-3" />
                      {isTh ? "แชร์ LINE" : "LINE"}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyText(item.lineMessage, item.id)}
                      className="inline-flex items-center gap-1 rounded-full bento-card px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#8E929B] dark:hover:text-white"
                    >
                      {copiedKey === item.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#22C55E]" />
                          {isTh ? "คัดลอกแล้ว" : "Copied"}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          {isTh ? "คัดลอก" : "Copy"}
                        </>
                      )}
                    </button>
                  </div>
                  {item.imagePreviews.length > 0 && (
                    <div className="flex items-center gap-1">
                      {item.imagePreviews.map((url, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={idx}
                          src={url}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
