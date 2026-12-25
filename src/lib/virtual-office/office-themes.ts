import {
  OFFICE_MAP_HEIGHT,
  OFFICE_MAP_WIDTH,
  type AvatarLook,
  type OfficeZone,
  type TeamMemberDesk,
} from "./office-layout";
import {
  drawPixelAvatar,
  drawPixelClock,
  paintOfficeMap,
} from "./pixel-art";

export type OfficeThemeId = "pixel" | "minimal";

export interface OfficeThemeMeta {
  id: OfficeThemeId;
  icon: string;
  label: string;
  pixelated: boolean;
  stageBg: string;
  zoneBg: string;
  zoneText: string;
  deskTagBg: string;
  deskTagText: string;
  deskTagOnlineBg: string;
  deskTagOnlineText: string;
}

export const OFFICE_THEMES: readonly OfficeThemeMeta[] = [
  {
    id: "pixel",
    icon: "🕹️",
    label: "Pixel",
    pixelated: true,
    stageBg: "radial-gradient(ellipse at 50% 32%, #292827, #121213)",
    zoneBg: "#2b2927",
    zoneText: "#ffdf69",
    deskTagBg: "#343137",
    deskTagText: "#fff3d7",
    deskTagOnlineBg: "#ffd43a",
    deskTagOnlineText: "#262017",
  },
  {
    id: "minimal",
    icon: "🏛️",
    label: "Minimal",
    pixelated: false,
    stageBg: "radial-gradient(ellipse at 50% 32%, #2a2d34, #14161a)",
    zoneBg: "#1f232b",
    zoneText: "#f5f6f8",
    deskTagBg: "#2e3440",
    deskTagText: "#eceff4",
    deskTagOnlineBg: "#ffd43a",
    deskTagOnlineText: "#1c1f26",
  },
];

export const OFFICE_THEME_MAP: Record<OfficeThemeId, OfficeThemeMeta> =
  Object.fromEntries(OFFICE_THEMES.map((t) => [t.id, t])) as Record<
    OfficeThemeId,
    OfficeThemeMeta
  >;

function rr(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lw = 1.5
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}

function drawSmoothPlant(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number
) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = "rgba(0,0,0,0.2)";
  c.beginPath();
  c.ellipse(0, 10, 14, 6, 0, 0, Math.PI * 2);
  c.fill();
  rr(c, -9, -1, 18, 13, 5, "#c97b63", "#5c3d2e", 1.5);
  for (const [lx, ly, r, col] of [
    [-8, -7, 8, "#4a7c59"],
    [7, -8, 8, "#4a7c59"],
    [0, -14, 10, "#689f77"],
    [-4, -12, 6, "#8fc09c"],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(lx, ly, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawSmoothDesk(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  lead: boolean
) {
  const deskTop = lead ? "#d9c7b2" : "#e8e2d9";
  const stroke = "#3b4252";
  const chairFill = lead ? "#d98276" : "#6a8caf";

  rr(c, x + 28, y + 48, 24, 20, 7, chairFill, stroke, 1.5);
  rr(c, x + 2, y + 4, 80, 38, 8, "rgba(0,0,0,0.16)");
  rr(c, x, y, 80, 38, 8, deskTop, stroke, 1.5);
  rr(c, x + 26, y + 5, 28, 16, 4, "#2e3440");
  rr(c, x + 28, y + 7, 24, 11, 2, "#88c0d0");
  rr(c, x + 31, y + 26, 18, 4, 2, "#4c566a");
  rr(c, x + 59, y + 14, 11, 13, 2, "#fffdf7", stroke, 1);
  c.fillStyle = lead ? "#ffd43a" : "#ee897e";
  c.beginPath();
  c.arc(x + 12, y + 19, 4, 0, Math.PI * 2);
  c.fill();
}

function paintMinimalMap(
  c: CanvasRenderingContext2D,
  zones: readonly OfficeZone[],
  personalRooms: readonly OfficeZone[],
  team: readonly TeamMemberDesk[]
) {
  c.fillStyle = "#242830";
  c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
  c.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 12; y < OFFICE_MAP_HEIGHT; y += 24) {
    for (let x = 12; x < OFFICE_MAP_WIDTH; x += 24) {
      c.fillRect(x, y, 2, 2);
    }
  }

  const palettes: Record<string, { bg: string; border: string; accent: string }> = {
    wood: { bg: "#dcd6cc", border: "#3b4252", accent: "#c7bfb3" },
    wood2: { bg: "#d9d4cb", border: "#3b4252", accent: "#c4beb2" },
    exec: { bg: "#d5d8e0", border: "#3b4252", accent: "#bfc5d2" },
    carpet: { bg: "#ced9e2", border: "#3b4252", accent: "#b7c7d4" },
    lavender: { bg: "#d6d2e2", border: "#3b4252", accent: "#c1bbd3" },
    carpet2: { bg: "#d3d9d6", border: "#3b4252", accent: "#bec8c3" },
    tile: { bg: "#e2dad2", border: "#3b4252", accent: "#d2c8be" },
    lobby: { bg: "#e5dfd5", border: "#3b4252", accent: "#d3cbbd" },
  };

  for (const z of zones) {
    const key = z.meeting === "B" ? "lavender" : z.floor || "wood";
    const pal = palettes[key] || palettes.wood;
    rr(c, z.x + 3, z.y + 4, z.w, z.h, 12, "rgba(0,0,0,0.28)");
    rr(c, z.x, z.y, z.w, z.h, 12, pal.bg, pal.border, 2.2);

    c.save();
    c.beginPath();
    c.roundRect(z.x + 2, z.y + 2, z.w - 4, z.h - 4, 10);
    c.clip();
    if (z.floor === "wood" || z.floor === "wood2") {
      c.strokeStyle = pal.accent;
      c.lineWidth = 1;
      for (let y = z.y + 18; y < z.y + z.h; y += 18) {
        c.beginPath();
        c.moveTo(z.x, y);
        c.lineTo(z.x + z.w, y);
        c.stroke();
      }
    } else if (z.floor === "tile" || z.floor === "lobby") {
      c.fillStyle = pal.accent;
      c.globalAlpha = 0.45;
      for (let y = z.y; y < z.y + z.h; y += 22) {
        for (let x = z.x; x < z.x + z.w; x += 22) {
          if (((x - z.x) / 22 + (y - z.y) / 22) % 2 === 0) {
            c.fillRect(x, y, 22, 22);
          }
        }
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }

  for (const [x, y, w, h] of [
    [560, 120, 20, 60],
    [880, 120, 20, 60],
    [700, 300, 60, 20],
    [1000, 300, 60, 20],
    [820, 580, 20, 60],
    [580, 460, 60, 20],
    [120, 300, 60, 20],
    [400, 300, 60, 20],
    [120, 460, 60, 20],
    [400, 460, 60, 20],
  ]) {
    rr(c, x, y, w, h, 4, "#bfb4a2", "#4b5563", 1.2);
  }

  for (const { x, y, w, h } of personalRooms) {
    rr(c, x, y, w, h, 10, "rgba(255,255,255,0.45)", "rgba(59,66,82,0.35)", 1.5);
  }

  for (const { desk: [x, y], role } of team) {
    drawSmoothDesk(c, x, y, ["CEO", "Founder", "Art Director"].includes(role));
  }

  for (const [x, y, accent] of [
    [620, 103, "#7ca8c9"],
    [933, 103, "#9d8bc4"],
  ] as const) {
    rr(c, x, y, 216, 140, 16, "rgba(255,255,255,0.32)", accent, 1.5);
    for (const off of [40, 105, 170]) {
      rr(c, x + off - 12, y + 2, 24, 18, 6, accent, "#3b4252", 1.2);
      rr(c, x + off - 12, y + 116, 24, 18, 6, accent, "#3b4252", 1.2);
    }
    rr(c, x + 16, y + 26, 188, 86, 14, "#ece7df", "#4c566a", 1.8);
    rr(c, x + 94, y + 58, 30, 18, 4, "#6a8caf");
  }

  for (const [x, col] of [
    [788, "#ee897e"],
    [894, "#588bcc"],
    [1000, "#9f9de4"],
    [1106, "#e9ae75"],
  ] as const) {
    rr(c, x - 20, 386, 40, 44, 10, "rgba(255,255,255,0.45)");
    rr(c, x - 14, 395, 28, 24, 8, col, "#3b4252", 1.5);
  }

  rr(c, 45, 516, 284, 42, 10, "#f0e3cf", "#6c4f3d", 1.8);
  rr(c, 58, 522, 28, 22, 6, "#588bcc");
  rr(c, 284, 508, 30, 38, 7, "#b6e3ec");
  for (const [x, y] of [
    [106, 628],
    [238, 628],
    [172, 714],
  ]) {
    rr(c, x - 44, y - 6, 18, 18, 6, "#ee897e");
    rr(c, x + 26, y - 6, 18, 18, 6, "#ee897e");
    rr(c, x - 22, y - 16, 44, 34, 10, "#f5ecdf", "#6c4f3d", 1.5);
  }

  rr(c, 468, 584, 264, 131, 18, "rgba(220,144,164,0.22)", "#c98b9b", 1.5);
  rr(c, 496, 596, 208, 45, 10, "#d8b48c", "#6c4f3d", 1.8);

  rr(c, 909, 590, 193, 121, 16, "rgba(189,155,212,0.28)");
  rr(c, 922, 697, 168, 40, 12, "#588bcc", "#3b4252", 1.8);
  rr(c, 862, 571, 52, 42, 12, "#e3919c", "#3b4252", 1.5);
  rr(c, 969, 636, 79, 34, 10, "#f5ecdf", "#6c4f3d", 1.5);
  rr(c, 932, 513, 174, 24, 8, "#6c4f3d");
  rr(c, 982, 504, 68, 16, 4, "#2e3440");

  for (const [x, y, s] of [
    [541, 63, 0.78],
    [540, 271, 0.72],
    [34, 269, 0.72],
    [317, 416, 0.72],
    [538, 416, 0.78],
    [851, 280, 0.82],
    [1153, 279, 0.82],
    [625, 413, 0.82],
    [1153, 430, 0.72],
    [414, 739, 0.9],
    [784, 740, 0.9],
    [873, 540, 0.9],
    [1145, 735, 0.9],
  ]) {
    drawSmoothPlant(c, x, y, s);
  }
}

export function paintThemedOfficeMap(
  c: CanvasRenderingContext2D,
  theme: OfficeThemeId,
  zones: readonly OfficeZone[],
  personalRooms: readonly OfficeZone[],
  team: readonly TeamMemberDesk[]
) {
  if (theme === "pixel") {
    paintOfficeMap(c, zones, personalRooms, team);
    c.fillStyle = "rgba(18, 18, 26, 0.14)";
    c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
    return;
  }
  paintMinimalMap(c, zones, personalRooms, team);
}

export function drawThemedClock(
  c: CanvasRenderingContext2D,
  theme: OfficeThemeId,
  time: string,
  fontFamily: string
) {
  if (theme === "pixel") {
    drawPixelClock(c, time);
    return;
  }
  rr(c, 537, 503, 126, 48, 12, "#2e3440", "#4c566a", 2);
  c.font = `600 24px ${fontFamily}`;
  c.fillStyle = "#ffd43a";
  c.textAlign = "center";
  c.fillText(time || "--:--", 600, 535);
  c.textAlign = "left";
}

export function drawThemedAvatar(
  c: CanvasRenderingContext2D,
  theme: OfficeThemeId,
  x: number,
  y: number,
  look: Omit<AvatarLook, "skin"> & { skin: string },
  pose: {
    t?: number;
    face?: number;
    walking?: boolean;
    scale?: number;
    seed?: number;
    isMe?: boolean;
  } = {}
) {
  const { t = 0, face = 1, walking = false, scale = 1, seed = 0, isMe = false } = pose;

  if (theme === "pixel") {
    c.save();
    if (isMe) {
      c.strokeStyle = "rgba(255, 212, 58, 0.7)";
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(x, y, 22 * scale, 8 * scale, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "rgba(12, 10, 20, 0.42)";
    c.beginPath();
    c.ellipse(x, y + 1, 18 * scale, 7 * scale, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    drawPixelAvatar(c, x, y, look, { t, face, walking, scale: scale * 1.06, seed });
    return;
  }

  const bob = walking ? Math.abs(Math.sin(t / 95)) * 4 : Math.sin((t + seed * 200) / 700) * 1;
  const stride = walking ? Math.sin(t / 95) * 4 : 0;
  const ink = "#222630";

  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);

  if (isMe) {
    c.strokeStyle = "rgba(255, 212, 58, 0.85)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(0, 1, 22, 8, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "rgba(15, 23, 42, 0.34)";
  c.beginPath();
  c.ellipse(0, 2, 18, 7, 0, 0, Math.PI * 2);
  c.fill();

  c.translate(0, -bob);

  // White sticker rim
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(-16, -34, 32, 27, 12);
  c.arc(0, -45, 19.5, 0, Math.PI * 2);
  c.fill();

  c.scale(face < 0 ? -1 : 1, 1);

  rr(c, -10, -10 + stride * 0.4, 8, 9, 4, ink);
  rr(c, 2, -10 - stride * 0.4, 8, 9, 4, ink);

  rr(c, -13, -31, 26, 22, 9, look.outfitColor, ink, 2.2);
  if (look.outfit === 1) {
    rr(c, -7, -30, 14, 5, 3, "rgba(0,0,0,0.22)");
  } else if (look.outfit === 2) {
    rr(c, -5, -30, 10, 6, 2, "#fff7df");
    rr(c, -1.5, -28, 3, 11, 1.5, "#ee897e");
  } else if (look.outfit === 3) {
    rr(c, -15, -18, 30, 9, 4, look.outfitColor, ink, 2);
  }

  c.fillStyle = look.skin;
  c.strokeStyle = ink;
  c.lineWidth = 1.8;
  for (const [hx, hy] of [
    [-14, -20 + stride * 0.5],
    [14, -20 - stride * 0.5],
  ]) {
    c.beginPath();
    c.arc(hx, hy, 4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  c.fillStyle = look.skin;
  c.beginPath();
  c.arc(0, -45, 16.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  c.stroke();

  c.fillStyle = look.hairColor;
  if (look.hair === 1) {
    rr(c, -17, -56, 34, 24, 12, look.hairColor, ink, 1.8);
    c.fillStyle = look.skin;
    c.beginPath();
    c.arc(0, -43, 13.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = look.hairColor;
    c.beginPath();
    c.arc(0, -51, 16, Math.PI, 0);
    c.fill();
  } else if (look.hair === 2) {
    c.beginPath();
    c.arc(0, -64, 7.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, -49, 16.5, Math.PI, 0);
    c.fill();
  } else if (look.hair === 3) {
    for (const [hx, hy, hr] of [
      [-11, -55, 8],
      [0, -59, 9],
      [11, -55, 8],
    ]) {
      c.beginPath();
      c.arc(hx, hy, hr, 0, Math.PI * 2);
      c.fill();
    }
  } else if (look.hair === 4) {
    c.beginPath();
    c.arc(0, -48, 17, Math.PI * 0.9, Math.PI * 0.1);
    c.fill();
  } else if (look.hair === 5) {
    c.beginPath();
    c.arc(0, -50, 15, Math.PI * 1.05, -0.05);
    c.fill();
  } else {
    c.beginPath();
    c.arc(0, -49, 16.5, Math.PI, 0);
    c.fill();
  }

  const blink = Math.floor((t + seed * 641) / 100) % 43 === 0;
  c.fillStyle = ink;
  for (const ex of [-5.5, 5.5]) {
    if (blink) {
      c.fillRect(ex - 2.5, -45, 5, 1.8);
    } else {
      c.beginPath();
      c.arc(ex, -45, 2.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(ex - 0.8, -46, 0.9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
    }
  }
  c.fillStyle = "rgba(238, 137, 126, 0.45)";
  c.beginPath();
  c.ellipse(-10, -41, 3.2, 1.8, 0, 0, Math.PI * 2);
  c.ellipse(10, -41, 3.2, 1.8, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, -41, 3.2, 0.2, Math.PI - 0.2);
  c.stroke();

  if (look.acc === 1) {
    rr(c, -11, -49, 9, 7, 2.5, undefined, ink, 1.8);
    rr(c, 2, -49, 9, 7, 2.5, undefined, ink, 1.8);
    c.strokeStyle = ink;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-2, -45.5);
    c.lineTo(2, -45.5);
    c.stroke();
  } else if (look.acc === 2) {
    rr(c, -16, -61, 32, 9, 5, "#588bcc", ink, 1.8);
    rr(c, 2, -55, 18, 4, 2, "#ffedbd", ink, 1.4);
  } else if (look.acc === 3) {
    c.fillStyle = "#ee897e";
    c.beginPath();
    c.arc(10, -59, 4.5, 0, Math.PI * 2);
    c.arc(16, -59, 4.5, 0, Math.PI * 2);
    c.fill();
  } else if (look.acc === 4) {
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, -48, 18.5, Math.PI, 0);
    c.stroke();
    rr(c, -20, -51, 5, 11, 2.5, "#a5dcb4", ink, 1.5);
    rr(c, 15, -51, 5, 11, 2.5, "#a5dcb4", ink, 1.5);
  }

  c.restore();
}
