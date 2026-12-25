import type { AppUser } from "@/types/auth";

export const OFFICE_MAP_WIDTH = 1200;
export const OFFICE_MAP_HEIGHT = 800;
export const WALK_SPEED = 4;
export const VOICE_DISTANCE = 130;
export const RING_COOLDOWN_MS = 15_000;

export interface TeamMemberDesk {
  name: string;
  role: string;
  desk: [number, number];
  aliases?: string[];
}

export interface OfficeZone {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  floor?: string;
  meeting?: "A" | "B";
  room?: boolean;
}

export interface AvatarLook {
  skin: number;
  hair: number;
  hairColor: string;
  outfit: number;
  outfitColor: string;
  acc: number;
}

export type OfficeStatus =
  | "available"
  | "busy"
  | "away"
  | "lunch"
  | "restroom";

export interface MeetingLiveInfo {
  client: string;
  zoom: string | null;
  by: string;
  start: number;
  end: number;
}

export interface MeetingRoomState {
  id: "A" | "B";
  name: string;
  live: MeetingLiveInfo | null;
}

export const OFFICE_TEAM: readonly TeamMemberDesk[] = [
  { name: "EARTH", role: "Graphic", desk: [60, 80], aliases: ["earth", "kristikorn"] },
  { name: "BAIBUA", role: "Graphic", desk: [185, 80], aliases: ["baibua", "ใบบัว"] },
  { name: "NAME", role: "Graphic", desk: [310, 80], aliases: ["name", "เนม"] },
  { name: "MINT", role: "Graphic", desk: [435, 80], aliases: ["mint", "มิ้น", "มิ้นต์"] },
  { name: "KIK", role: "Graphic", desk: [60, 200], aliases: ["kik", "กิ๊ก"] },
  { name: "MEEPOOH", role: "AE", desk: [185, 200], aliases: ["meepooh", "pooh", "หมีพูห์", "pumara"] },
  { name: "SONG", role: "บัญชี", desk: [310, 200], aliases: ["song", "สอง"] },
  { name: "P'TAE", role: "CEO", desk: [52, 374], aliases: ["tetae", "tae", "พี่เต้"] },
  { name: "P'THEP", role: "Founder", desk: [170, 374], aliases: ["thepkumi", "thep", "พี่เทพ"] },
  { name: "P'JOE", role: "Art Director", desk: [390, 374], aliases: ["joe", "พี่โจ"] },
];

export const OFFICE_ZONES: readonly OfficeZone[] = [
  { name: "ล็อบบี้", x: 380, y: 480, w: 440, h: 300, floor: "lobby" },
  { name: "โต๊ะทีม", x: 20, y: 20, w: 540, h: 280, floor: "wood" },
  { name: "โซนผู้บริหาร", x: 20, y: 320, w: 260, h: 140, floor: "exec" },
  { name: "โซน Art Director", x: 300, y: 320, w: 260, h: 140, floor: "exec" },
  { name: "Meeting A", x: 580, y: 20, w: 300, h: 280, floor: "carpet", meeting: "A", room: true },
  { name: "Meeting B", x: 900, y: 20, w: 280, h: 280, floor: "carpet", meeting: "B", room: true },
  { name: "ห้องโฟกัส (เงียบ)", x: 580, y: 320, w: 600, h: 140, floor: "carpet2" },
  { name: "มุมกาแฟ", x: 20, y: 480, w: 340, h: 300, floor: "tile" },
  { name: "โซนพักผ่อน", x: 840, y: 480, w: 340, h: 300, floor: "wood2" },
];

export const PERSONAL_ROOMS: readonly OfficeZone[] = OFFICE_TEAM.map(
  ({ name, desk: [x, y] }) => ({
    name: `ห้อง ${name}`,
    x: x - 14,
    y: y - 19,
    w: 108,
    h: 101,
    room: true,
  })
);

export const ALL_MEDIA_ROOMS: readonly OfficeZone[] = [
  ...PERSONAL_ROOMS,
  ...OFFICE_ZONES.filter((z) => z.room),
];

export const CORRIDOR: OfficeZone = {
  name: "ทางเดิน",
  x: 0,
  y: 0,
  w: OFFICE_MAP_WIDTH,
  h: OFFICE_MAP_HEIGHT,
};

function contains(zone: OfficeZone, x: number, y: number): boolean {
  return x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h;
}

export function roomAt(x: number, y: number): OfficeZone | undefined {
  return ALL_MEDIA_ROOMS.find((room) => contains(room, x, y));
}

export function zoneAt(x: number, y: number): OfficeZone {
  return (
    PERSONAL_ROOMS.find((z) => contains(z, x, y)) ||
    OFFICE_ZONES.find((z) => contains(z, x, y)) ||
    CORRIDOR
  );
}

export const SKINS = [
  "#ffe0c7",
  "#f6c9a3",
  "#e9b48a",
  "#c98d63",
  "#9a6440",
  "#6b4127",
] as const;
export const HAIRS = ["สั้น", "ยาว", "จุก", "ฟู", "บ็อบ", "เกรียน"] as const;
export const OUTFITS = ["เสื้อยืด", "ฮู้ดดี้", "เชิ้ต+ไท", "เดรส"] as const;
export const ACCS = ["ไม่มี", "แว่น", "หมวก", "โบว์", "หูฟัง"] as const;
export const HAIR_COLORS = [
  "#1d1612",
  "#3b2a20",
  "#7a4a2a",
  "#d9a441",
  "#f2e3a0",
  "#e86a8a",
  "#7b5cff",
  "#e8e8e8",
] as const;
export const OUTFIT_COLORS = [
  "#52866d",
  "#f4e3bc",
  "#c26765",
  "#4f7f9d",
  "#ffd400",
  "#111111",
  "#ffffff",
  "#ff5a5a",
  "#3ddc84",
  "#3d8bff",
  "#b06bff",
  "#ff9a3d",
] as const;

export const DEFAULT_LOOK: AvatarLook = {
  skin: 1,
  hair: 0,
  hairColor: "#3b2a20",
  outfit: 0,
  outfitColor: "#4f7f9d",
  acc: 0,
};

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function cleanLook(raw?: Partial<AvatarLook> | null): AvatarLook {
  const input = raw ?? {};
  const clampIdx = (val: unknown, max: number) => {
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 && n < max ? n : 0;
  };
  return {
    skin: clampIdx(input.skin, SKINS.length),
    hair: clampIdx(input.hair, HAIRS.length),
    outfit: clampIdx(input.outfit, OUTFITS.length),
    acc: clampIdx(input.acc, ACCS.length),
    hairColor:
      typeof input.hairColor === "string" && HEX_COLOR_RE.test(input.hairColor)
        ? input.hairColor
        : DEFAULT_LOOK.hairColor,
    outfitColor:
      typeof input.outfitColor === "string" &&
      HEX_COLOR_RE.test(input.outfitColor)
        ? input.outfitColor
        : DEFAULT_LOOK.outfitColor,
  };
}

export const STATUS_INFO: Record<
  OfficeStatus,
  { label: string; color: string; bubble?: string; paper?: string }
> = {
  available: { label: "ว่าง", color: "#3ddc84" },
  busy: { label: "ติดประชุม / โฟกัส", color: "#ff5a5a" },
  away: { label: "ไม่อยู่", color: "#ffa53d" },
  lunch: {
    label: "กินข้าว",
    color: "#f2ae4e",
    bubble: "🍚 กินข้าว",
    paper: "#fff0ae",
  },
  restroom: {
    label: "เข้าห้องน้ำ",
    color: "#81beff",
    bubble: "🚻 เข้าห้องน้ำ",
    paper: "#d9f0ff",
  },
};

export const ABSENT_STATUSES = new Set<OfficeStatus>([
  "away",
  "lunch",
  "restroom",
]);

const MEETING_URL_RE =
  /^https:\/\/(?:(?:[\w-]+\.)?zoom\.us\/(?:j|my|w)\/[\w.?=&%-]+|meet\.google\.com\/[\w-]+(?:\?[\w.?=&%-]+)?|teams\.(?:microsoft|live)\.com\/[\w/.?=&%-]+)$/i;

export function safeZoomUrl(raw: string): string | null {
  const trimmed = raw.trim();
  return MEETING_URL_RE.test(trimmed) ? trimmed : null;
}

export function meetingLinkLabel(url: string): string {
  if (/meet\.google\.com/i.test(url)) return "เข้า Google Meet";
  if (/teams\.(?:microsoft|live)\.com/i.test(url)) return "เข้า Teams";
  return "เข้า Zoom";
}

export function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f]/g, "")
    .slice(0, maxLen);
}

export function resolveDeskForUser(user: AppUser): {
  deskName: string | null;
  displayName: string;
  role: string;
  x: number;
  y: number;
} {
  const emailLocal = (user.email.split("@")[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙]/g, "");
  const candidates = [user.fullName, user.notionName ?? "", emailLocal]
    .map((s) => s.toLowerCase().replace(/[^a-z0-9ก-๙]/g, ""))
    .filter(Boolean);

  // Exact email local-part mapping for shared/domain emails that shouldn't substring-match
  if (emailLocal === "bunjongkid") {
    const tae = OFFICE_TEAM.find((m) => m.name === "P'TAE")!;
    return {
      deskName: tae.name,
      displayName: tae.name,
      role: tae.role,
      x: tae.desk[0] + 40,
      y: tae.desk[1] + 62,
    };
  }

  // 1. Exact match first (prevents accidental substring collisions)
  for (const member of OFFICE_TEAM) {
    const keys = [member.name, ...(member.aliases ?? [])].map((s) =>
      s.toLowerCase().replace(/[^a-z0-9ก-๙]/g, "")
    );
    if (candidates.some((c) => keys.some((k) => k && c === k))) {
      return {
        deskName: member.name,
        displayName: member.name,
        role: member.role,
        x: member.desk[0] + 40,
        y: member.desk[1] + 62,
      };
    }
  }

  // 2. Substring fallback only for keys >= 4 chars
  for (const member of OFFICE_TEAM) {
    const keys = [member.name, ...(member.aliases ?? [])]
      .map((s) => s.toLowerCase().replace(/[^a-z0-9ก-๙]/g, ""))
      .filter((k) => k.length >= 4);
    if (candidates.some((c) => keys.some((k) => c.includes(k)))) {
      return {
        deskName: member.name,
        displayName: member.name,
        role: member.role,
        x: member.desk[0] + 40,
        y: member.desk[1] + 62,
      };
    }
  }

  return {
    deskName: null,
    displayName: (user.fullName || user.email.split("@")[0] || "TEAM").slice(
      0,
      20
    ),
    role: user.role === "executive" ? "Executive" : user.department.toUpperCase(),
    x: 520,
    y: 685,
  };
}
