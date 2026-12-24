const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 86_400_000;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function parseIsoDateParts(
  iso: string
): { year: number; month: number; day: number } | null {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split("-").map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m, day: d };
}

/**
 * Converts an ISO timestamp to a "YYYY-MM-DD" date string in Asia/Bangkok (UTC+7).
 * Falls back to `iso.slice(0, 10)` if the timestamp cannot be parsed.
 */
export function toBangkokDateIso(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso.slice(0, 10);
  const bkk = new Date(ms + BANGKOK_OFFSET_MS);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bkk.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats an ISO timestamp as a deterministic time string in Asia/Bangkok (UTC+7)
 * without relying on runtime locale/timezone data.
 */
export function formatBangkokTime(iso: string, locale: "th" | "en"): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "--:--";
  const bkk = new Date(ms + BANGKOK_OFFSET_MS);
  const hours24 = bkk.getUTCHours();
  const minutes = String(bkk.getUTCMinutes()).padStart(2, "0");

  if (locale === "th") {
    return `${String(hours24).padStart(2, "0")}:${minutes}`;
  }

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, "0")}:${minutes} ${period}`;
}

/**
 * Returns the whole-day difference (`targetIso - baseIso`) using UTC midnight
 * so SSR and browser produce identical results regardless of local timezone.
 */
export function diffDaysIso(targetIso: string, baseIso: string): number {
  const target = parseIsoDateParts(targetIso);
  const base = parseIsoDateParts(baseIso);
  if (!target || !base) return 0;
  const targetMs = Date.UTC(target.year, target.month - 1, target.day);
  const baseMs = Date.UTC(base.year, base.month - 1, base.day);
  return Math.round((targetMs - baseMs) / MS_PER_DAY);
}

/**
 * Formats a date string as "Jan 5" deterministically without `toLocaleDateString`.
 */
export function formatShortMonthDay(iso: string | null): string {
  if (!iso) return "-";
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso.slice(0, 10);
  const monthName = SHORT_MONTHS[parts.month - 1];
  if (!monthName) return iso.slice(0, 10);
  return `${monthName} ${parts.day}`;
}

export function formatDurationThai(
  clockIn: string,
  clockOut: string | null,
  nowMs = Date.now()
): string {
  const start = Date.parse(clockIn);
  const end = clockOut ? Date.parse(clockOut) : nowMs;
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "-";
  const totalMin = Math.floor((end - start) / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} นาที`;
  return m === 0 ? `${h} ชม.` : `${h} ชม. ${m} นาที`;
}

export function formatThaiDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(ms);
}
