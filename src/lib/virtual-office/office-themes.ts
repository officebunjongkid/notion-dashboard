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

export type OfficeThemeId = "pixel" | "minimal" | "arcade" | "candy";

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
  {
    id: "arcade",
    icon: "⚡",
    label: "Arcade Pop",
    pixelated: false,
    stageBg: "radial-gradient(ellipse at 50% 32%, #594312, #241908)",
    zoneBg: "#2c1d14",
    zoneText: "#ffd426",
    deskTagBg: "#ffffff",
    deskTagText: "#2c1d14",
    deskTagOnlineBg: "#e82e26",
    deskTagOnlineText: "#ffffff",
  },
  {
    id: "candy",
    icon: "🍬",
    label: "Candy Flat",
    pixelated: false,
    stageBg: "radial-gradient(ellipse at 50% 32%, #4a413b, #231e1b)",
    zoneBg: "#5c546b",
    zoneText: "#fffbf0",
    deskTagBg: "#ffffff",
    deskTagText: "#5c546b",
    deskTagOnlineBg: "#5cc897",
    deskTagOnlineText: "#ffffff",
  },
];

export const OFFICE_THEME_MAP: Record<OfficeThemeId, OfficeThemeMeta> =
  Object.fromEntries(OFFICE_THEMES.map((t) => [t.id, t])) as Record<
    OfficeThemeId,
    OfficeThemeMeta
  >;

const ARCADE_INK = "#2c1d14";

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
  s: number,
  theme: Exclude<OfficeThemeId, "pixel">
) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  if (theme === "candy") {
    // Lineless pastel rounded-capsule bush
    c.fillStyle = "rgba(92, 84, 107, 0.14)";
    c.beginPath();
    c.ellipse(0, 10, 14, 6, 0, 0, Math.PI * 2);
    c.fill();
    rr(c, -9, -1, 18, 13, 6, "#ffb3ba");
    for (const [lx, ly, r, col] of [
      [-8, -7, 8, "#5cc897"],
      [8, -7, 8, "#5cc897"],
      [0, -14, 10.5, "#7bd3a8"],
      [-3, -16, 4.5, "#b3f0d0"],
    ] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(lx, ly, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    return;
  }

  if (theme === "arcade") {
    // Bold sticker-outlined arcade bush with glossy dots
    c.fillStyle = "rgba(44, 29, 20, 0.28)";
    c.beginPath();
    c.ellipse(0, 11, 15, 6, 0, 0, Math.PI * 2);
    c.fill();
    rr(c, -9, -1, 18, 13, 5, "#f26419", ARCADE_INK, 2.5);
    for (const [lx, ly, r, col] of [
      [-8, -7, 8.5, "#2b9e38"],
      [8, -7, 8.5, "#2b9e38"],
      [0, -14, 10.5, "#3db54a"],
    ] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(lx, ly, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = ARCADE_INK;
      c.lineWidth = 2.4;
      c.stroke();
    }
    c.fillStyle = "#b8ff8a";
    c.beginPath();
    c.arc(-3, -17, 3, 0, Math.PI * 2);
    c.fill();
    c.restore();
    return;
  }

  // Minimal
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
  lead: boolean,
  theme: Exclude<OfficeThemeId, "pixel">,
  idx: number
) {
  if (theme === "arcade") {
    const caps = ["#e82e26", "#3db54a", "#7b3fe4", "#2b8cee", "#ff7eb6", "#f26419"];
    const cap = lead ? "#e82e26" : caps[idx % caps.length];
    // Chair with sticker outline
    rr(c, x + 28, y + 48, 24, 20, 8, cap, ARCADE_INK, 2.4);
    // Hard drop shadow
    rr(c, x, y + 5, 80, 38, 10, "rgba(44, 29, 20, 0.25)");
    // White chunky desk + colored side stripe
    rr(c, x, y, 80, 38, 10, "#ffffff", ARCADE_INK, 2.6);
    c.save();
    c.beginPath();
    c.roundRect(x + 1.5, y + 1.5, 77, 35, 8.5);
    c.clip();
    c.fillStyle = cap;
    c.fillRect(x, y, 14, 38);
    c.restore();
    c.strokeStyle = ARCADE_INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 14, y);
    c.lineTo(x + 14, y + 38);
    c.stroke();
    // Cel-shaded monitor
    rr(c, x + 26, y + 5, 28, 16, 4, "#2c313d", ARCADE_INK, 2);
    rr(c, x + 29, y + 8, 22, 10, 2, "#4ee2ff");
    // Keyboard & yellow star sticky note
    rr(c, x + 31, y + 26, 18, 5, 2.5, "#e4dcc8", ARCADE_INK, 1.4);
    rr(c, x + 60, y + 14, 11, 13, 3, "#ffd426", ARCADE_INK, 1.4);
    return;
  }

  if (theme === "candy") {
    const tops = ["#9ad8f5", "#ffb3ba", "#ffe08a", "#c9b6f2", "#8ce0b5", "#ffcca0"];
    const lips = ["#7ac0e3", "#ec939c", "#e8c56b", "#af98df", "#6cc798", "#e8af80"];
    const i = lead ? 2 : idx % tops.length;
    // Lineless pastel capsule chair
    rr(c, x + 28, y + 48, 24, 20, 10, lips[i]);
    rr(c, x + 28, y + 46, 24, 18, 9, tops[i]);
    // Desk underside lip + solid pastel top (zero outlines)
    rr(c, x, y + 4, 80, 38, 12, lips[i]);
    rr(c, x, y, 80, 38, 12, tops[i]);
    // White capsule laptop
    rr(c, x + 25, y + 6, 30, 16, 6, "#ffffff");
    rr(c, x + 29, y + 9, 22, 9, 4, "#5c6b7a");
    // Flat pastel notepad + cup
    rr(c, x + 60, y + 14, 11, 13, 4, "#fffbf0");
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(x + 12, y + 19, 4.5, 0, Math.PI * 2);
    c.fill();
    return;
  }

  // Minimal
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

function paintSmoothMap(
  c: CanvasRenderingContext2D,
  theme: Exclude<OfficeThemeId, "pixel">,
  zones: readonly OfficeZone[],
  personalRooms: readonly OfficeZone[],
  team: readonly TeamMemberDesk[]
) {
  const isArcade = theme === "arcade";
  const isCandy = theme === "candy";

  // 1. Outer backdrop
  if (isArcade) {
    // MOMO FRIENDS honey-gold isometric diamond cube tiling + radial starburst
    c.fillStyle = "#f9c835";
    c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
    const tw = 56;
    const th = 32;
    for (let row = -1; row < OFFICE_MAP_HEIGHT / th + 2; row++) {
      for (let col = -1; col < OFFICE_MAP_WIDTH / tw + 2; col++) {
        const cx = col * tw + (row % 2 === 0 ? 0 : tw / 2);
        const cy = row * th;
        c.fillStyle = (row + col) % 2 === 0 ? "#f2ba26" : "#e8aa1a";
        c.beginPath();
        c.moveTo(cx, cy - th / 2);
        c.lineTo(cx + tw / 2, cy);
        c.lineTo(cx, cy + th / 2);
        c.lineTo(cx - tw / 2, cy);
        c.closePath();
        c.fill();
      }
    }
    c.save();
    c.translate(OFFICE_MAP_WIDTH / 2, OFFICE_MAP_HEIGHT / 2);
    for (let i = 0; i < 16; i++) {
      c.rotate((Math.PI * 2) / 16);
      c.fillStyle = "rgba(255, 248, 208, 0.22)";
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-28, -900);
      c.lineTo(28, -900);
      c.closePath();
      c.fill();
    }
    c.restore();
  } else if (isCandy) {
    // Warm butter-cream lineless flat backdrop with subtle capsule bands
    c.fillStyle = "#faf2dc";
    c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
    c.fillStyle = "#f3e5c5";
    for (let y = 26; y < OFFICE_MAP_HEIGHT; y += 76) {
      rr(c, 16, y, OFFICE_MAP_WIDTH - 32, 22, 11, "#f3e5c5");
    }
  } else {
    c.fillStyle = "#242830";
    c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
    c.fillStyle = "rgba(255,255,255,0.05)";
    for (let y = 12; y < OFFICE_MAP_HEIGHT; y += 24) {
      for (let x = 12; x < OFFICE_MAP_WIDTH; x += 24) {
        c.fillRect(x, y, 2, 2);
      }
    }
  }

  const zonePalettes: Record<
    Exclude<OfficeThemeId, "pixel">,
    Record<string, { bg: string; border: string; accent: string }>
  > = {
    minimal: {
      wood: { bg: "#dcd6cc", border: "#3b4252", accent: "#c7bfb3" },
      wood2: { bg: "#d9d4cb", border: "#3b4252", accent: "#c4beb2" },
      exec: { bg: "#d5d8e0", border: "#3b4252", accent: "#bfc5d2" },
      carpet: { bg: "#ced9e2", border: "#3b4252", accent: "#b7c7d4" },
      lavender: { bg: "#d6d2e2", border: "#3b4252", accent: "#c1bbd3" },
      carpet2: { bg: "#d3d9d6", border: "#3b4252", accent: "#bec8c3" },
      tile: { bg: "#e2dad2", border: "#3b4252", accent: "#d2c8be" },
      lobby: { bg: "#e5dfd5", border: "#3b4252", accent: "#d3cbbd" },
    },
    arcade: {
      wood: { bg: "#fff2c2", border: ARCADE_INK, accent: "#ffe394" },
      wood2: { bg: "#ffebb3", border: ARCADE_INK, accent: "#ffd97d" },
      exec: { bg: "#fff7d6", border: ARCADE_INK, accent: "#ffe699" },
      carpet: { bg: "#d6eeff", border: ARCADE_INK, accent: "#b5dfff" },
      lavender: { bg: "#e8ddff", border: ARCADE_INK, accent: "#d3c0ff" },
      carpet2: { bg: "#d6f5dd", border: ARCADE_INK, accent: "#b6ecc2" },
      tile: { bg: "#ffd9e8", border: ARCADE_INK, accent: "#ffc0d9" },
      lobby: { bg: "#fff6d6", border: ARCADE_INK, accent: "#ffe7a3" },
    },
    candy: {
      wood: { bg: "#ddf5e8", border: "#b9e6cf", accent: "#c7eed9" },
      wood2: { bg: "#e6f5dc", border: "#c7e7b8", accent: "#d4edc6" },
      exec: { bg: "#fff3cc", border: "#f2de9b", accent: "#fae9b2" },
      carpet: { bg: "#dcf2fc", border: "#b6e0f5", accent: "#c5e9fa" },
      lavender: { bg: "#ede6fa", border: "#d4c5f2", accent: "#dfd3f7" },
      carpet2: { bg: "#e0f4ef", border: "#bde5db", accent: "#cdeee6" },
      tile: { bg: "#ffe2e6", border: "#f5c2ca", accent: "#ffd0d7" },
      lobby: { bg: "#fffbf0", border: "#eedfb9", accent: "#f7eed6" },
    },
  };

  // 2. Rooms
  for (const z of zones) {
    const key = z.meeting === "B" ? "lavender" : z.floor || "wood";
    const pal = zonePalettes[theme][key] || zonePalettes[theme].wood;
    const rad = isCandy ? 18 : isArcade ? 16 : 12;

    if (isCandy) {
      // Soft flat underside lip (no dark outline)
      rr(c, z.x, z.y + 5, z.w, z.h, rad, pal.border);
      rr(c, z.x, z.y, z.w, z.h, rad, pal.bg);
    } else if (isArcade) {
      rr(c, z.x, yOffset(z.y, 6), z.w, z.h, rad, "rgba(44, 29, 20, 0.28)");
      rr(c, z.x, z.y, z.w, z.h, rad, pal.bg);
      // Glossy cel top highlight strip
      c.save();
      c.beginPath();
      c.roundRect(z.x, z.y, z.w, z.h, rad);
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, 0.42)";
      c.fillRect(z.x, z.y, z.w, 12);
      c.restore();
      rr(c, z.x, z.y, z.w, z.h, rad, undefined, ARCADE_INK, 3.2);
    } else {
      rr(c, z.x + 3, z.y + 4, z.w, z.h, rad, "rgba(0,0,0,0.28)");
      rr(c, z.x, z.y, z.w, z.h, rad, pal.bg, pal.border, 2.2);
    }

    // Subtle floor detail
    c.save();
    c.beginPath();
    c.roundRect(z.x + 3, z.y + 3, z.w - 6, z.h - 6, Math.max(6, rad - 3));
    c.clip();
    if (z.floor === "wood" || z.floor === "wood2") {
      if (!isCandy) {
        c.strokeStyle = pal.accent;
        c.lineWidth = isArcade ? 1.4 : 1;
        for (let y = z.y + 20; y < z.y + z.h; y += 20) {
          c.beginPath();
          c.moveTo(z.x, y);
          c.lineTo(z.x + z.w, y);
          c.stroke();
        }
      }
    } else if (z.floor === "tile" || z.floor === "lobby") {
      c.fillStyle = pal.accent;
      c.globalAlpha = isCandy ? 0.55 : 0.45;
      for (let y = z.y; y < z.y + z.h; y += 24) {
        for (let x = z.x; x < z.x + z.w; x += 24) {
          if (((x - z.x) / 24 + (y - z.y) / 24) % 2 === 0) {
            c.fillRect(x, y, 24, 24);
          }
        }
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }

  // 3. Doorways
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
    if (isCandy) {
      rr(c, x, y, w, h, 7, "#ffe08a");
    } else if (isArcade) {
      rr(c, x, y, w, h, 6, "#ffffff", ARCADE_INK, 2.2);
    } else {
      rr(c, x, y, w, h, 4, "#bfb4a2", "#4b5563", 1.2);
    }
  }

  // 4. Personal room pods
  for (const { x, y, w, h } of personalRooms) {
    if (isCandy) {
      rr(c, x, y, w, h, 14, "rgba(255,255,255,0.6)");
    } else if (isArcade) {
      rr(c, x, y, w, h, 12, "rgba(255,255,255,0.5)", ARCADE_INK, 2);
    } else {
      rr(c, x, y, w, h, 10, "rgba(255,255,255,0.45)", "rgba(59,66,82,0.35)", 1.5);
    }
  }

  // 5. Desks
  team.forEach(({ desk: [x, y], role }, idx) => {
    drawSmoothDesk(
      c,
      x,
      y,
      ["CEO", "Founder", "Art Director"].includes(role),
      theme,
      idx
    );
  });

  // 6. Meeting A & B conference tables
  for (const [x, y, accent] of [
    [620, 103, isArcade ? "#2b8cee" : isCandy ? "#5eb8e8" : "#7ca8c9"],
    [933, 103, isArcade ? "#7b3fe4" : isCandy ? "#b49ce8" : "#9d8bc4"],
  ] as const) {
    if (isCandy) {
      rr(c, x, y, 216, 140, 22, "rgba(255,255,255,0.55)");
      for (const off of [40, 105, 170]) {
        rr(c, x + off - 12, y + 2, 24, 18, 9, accent);
        rr(c, x + off - 12, y + 116, 24, 18, 9, accent);
      }
      rr(c, x + 16, y + 30, 188, 86, 20, "#e5d9cc");
      rr(c, x + 16, y + 26, 188, 86, 20, "#ffffff");
      rr(c, x + 94, y + 58, 30, 18, 7, "#ffe08a");
    } else if (isArcade) {
      rr(c, x, y, 216, 140, 18, "rgba(255,255,255,0.48)", ARCADE_INK, 2.4);
      for (const off of [40, 105, 170]) {
        rr(c, x + off - 12, y + 2, 24, 18, 7, accent, ARCADE_INK, 2.2);
        rr(c, x + off - 12, y + 116, 24, 18, 7, accent, ARCADE_INK, 2.2);
      }
      rr(c, x + 16, y + 30, 188, 86, 16, "rgba(44,29,20,0.22)");
      rr(c, x + 16, y + 26, 188, 86, 16, "#ffffff", ARCADE_INK, 2.8);
      rr(c, x + 94, y + 58, 30, 18, 5, "#f9c835", ARCADE_INK, 2);
    } else {
      rr(c, x, y, 216, 140, 16, "rgba(255,255,255,0.32)", accent, 1.5);
      for (const off of [40, 105, 170]) {
        rr(c, x + off - 12, y + 2, 24, 18, 6, accent, "#3b4252", 1.2);
        rr(c, x + off - 12, y + 116, 24, 18, 6, accent, "#3b4252", 1.2);
      }
      rr(c, x + 16, y + 26, 188, 86, 14, "#ece7df", "#4c566a", 1.8);
      rr(c, x + 94, y + 58, 30, 18, 4, "#6a8caf");
    }
  }

  // 7. Focus booths
  const boothCols = isArcade
    ? (["#e82e26", "#2b8cee", "#7b3fe4", "#f26419"] as const)
    : isCandy
    ? (["#ffb3ba", "#9ad8f5", "#c9b6f2", "#ffe08a"] as const)
    : (["#ee897e", "#588bcc", "#9f9de4", "#e9ae75"] as const);
  [788, 894, 1000, 1106].forEach((x, idx) => {
    const col = boothCols[idx];
    if (isCandy) {
      rr(c, x - 20, 386, 40, 44, 14, "rgba(255,255,255,0.65)");
      rr(c, x - 14, 395, 28, 24, 10, col);
    } else if (isArcade) {
      rr(c, x - 20, 386, 40, 44, 12, "#ffffff", ARCADE_INK, 2.2);
      rr(c, x - 14, 395, 28, 24, 8, col, ARCADE_INK, 2.2);
    } else {
      rr(c, x - 20, 386, 40, 44, 10, "rgba(255,255,255,0.45)");
      rr(c, x - 14, 395, 28, 24, 8, col, "#3b4252", 1.5);
    }
  });

  // 8. Coffee corner counter & tables
  if (isCandy) {
    rr(c, 45, 520, 284, 42, 16, "#ec939c");
    rr(c, 45, 516, 284, 42, 16, "#ffb3ba");
    rr(c, 58, 522, 28, 22, 8, "#ffffff");
    rr(c, 284, 508, 30, 38, 10, "#9ad8f5");
  } else if (isArcade) {
    rr(c, 45, 521, 284, 42, 12, "rgba(44,29,20,0.25)");
    rr(c, 45, 516, 284, 42, 12, "#f26419", ARCADE_INK, 2.8);
    rr(c, 58, 522, 28, 22, 6, "#ffd426", ARCADE_INK, 2);
    rr(c, 284, 508, 30, 38, 8, "#4ee2ff", ARCADE_INK, 2.2);
  } else {
    rr(c, 45, 516, 284, 42, 10, "#f0e3cf", "#6c4f3d", 1.8);
    rr(c, 58, 522, 28, 22, 6, "#588bcc");
    rr(c, 284, 508, 30, 38, 7, "#b6e3ec");
  }
  for (const [x, y] of [
    [106, 628],
    [238, 628],
    [172, 714],
  ]) {
    if (isCandy) {
      rr(c, x - 44, y - 6, 18, 18, 9, "#ffe08a");
      rr(c, x + 26, y - 6, 18, 18, 9, "#ffe08a");
      rr(c, x - 22, y - 13, 44, 34, 14, "#e6d8c5");
      rr(c, x - 22, y - 16, 44, 34, 14, "#ffffff");
    } else if (isArcade) {
      rr(c, x - 44, y - 6, 18, 18, 6, "#3db54a", ARCADE_INK, 2);
      rr(c, x + 26, y - 6, 18, 18, 6, "#3db54a", ARCADE_INK, 2);
      rr(c, x - 22, y - 16, 44, 34, 10, "#ffffff", ARCADE_INK, 2.4);
    } else {
      rr(c, x - 44, y - 6, 18, 18, 6, "#ee897e");
      rr(c, x + 26, y - 6, 18, 18, 6, "#ee897e");
      rr(c, x - 22, y - 16, 44, 34, 10, "#f5ecdf", "#6c4f3d", 1.5);
    }
  }

  // 9. Lobby reception desk
  if (isCandy) {
    rr(c, 468, 584, 264, 131, 22, "#ffe2e6");
    rr(c, 496, 600, 208, 45, 14, "#e8c56b");
    rr(c, 496, 596, 208, 45, 14, "#ffe08a");
  } else if (isArcade) {
    rr(c, 468, 584, 264, 131, 20, "#ffd9e8", ARCADE_INK, 2.6);
    rr(c, 496, 600, 208, 45, 12, "rgba(44,29,20,0.24)");
    rr(c, 496, 596, 208, 45, 12, "#e82e26", ARCADE_INK, 2.8);
  } else {
    rr(c, 468, 584, 264, 131, 18, "rgba(220,144,164,0.22)", "#c98b9b", 1.5);
    rr(c, 496, 596, 208, 45, 10, "#d8b48c", "#6c4f3d", 1.8);
  }

  // 10. Lounge sofa & TV
  if (isCandy) {
    rr(c, 909, 590, 193, 121, 22, "#ede6fa");
    rr(c, 922, 701, 168, 40, 16, "#af98df");
    rr(c, 922, 697, 168, 40, 16, "#c9b6f2");
    rr(c, 862, 571, 52, 42, 16, "#ffb3ba");
    rr(c, 969, 636, 79, 34, 14, "#ffffff");
    rr(c, 932, 513, 174, 24, 10, "#9ad8f5");
    rr(c, 982, 504, 68, 16, 6, "#5c6b7a");
  } else if (isArcade) {
    rr(c, 909, 590, 193, 121, 18, "#e8ddff", ARCADE_INK, 2.4);
    rr(c, 922, 697, 168, 40, 14, "#7b3fe4", ARCADE_INK, 2.8);
    rr(c, 862, 571, 52, 42, 12, "#ff7eb6", ARCADE_INK, 2.4);
    rr(c, 969, 636, 79, 34, 10, "#ffffff", ARCADE_INK, 2.4);
    rr(c, 932, 513, 174, 24, 8, "#2c1d14");
    rr(c, 982, 504, 68, 16, 5, "#4ee2ff", ARCADE_INK, 2);
  } else {
    rr(c, 909, 590, 193, 121, 16, "rgba(189,155,212,0.28)");
    rr(c, 922, 697, 168, 40, 12, "#588bcc", "#3b4252", 1.8);
    rr(c, 862, 571, 52, 42, 12, "#e3919c", "#3b4252", 1.5);
    rr(c, 969, 636, 79, 34, 10, "#f5ecdf", "#6c4f3d", 1.5);
    rr(c, 932, 513, 174, 24, 8, "#6c4f3d");
    rr(c, 982, 504, 68, 16, 4, "#2e3440");
  }

  // 11. Candy Flat soft light-source radial halos (only at lamp/hub centers)
  if (isCandy) {
    for (const [lx, ly, lr] of [
      [728, 173, 110],
      [1041, 173, 110],
      [186, 580, 105],
      [600, 620, 120],
    ]) {
      const g = c.createRadialGradient(lx, ly, 8, lx, ly, lr);
      g.addColorStop(0, "rgba(255, 245, 200, 0.34)");
      g.addColorStop(1, "rgba(255, 245, 200, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(lx, ly, lr, 0, Math.PI * 2);
      c.fill();
    }
  }

  // 12. Plants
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
    drawSmoothPlant(c, x, y, s, theme);
  }
}

function yOffset(y: number, dy: number): number {
  return y + dy;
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
    // Subtle 14% contrast glaze so characters pop cleanly off bright pastel floors
    c.fillStyle = "rgba(18, 18, 26, 0.14)";
    c.fillRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
    return;
  }
  paintSmoothMap(c, theme, zones, personalRooms, team);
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
  if (theme === "arcade") {
    rr(c, 537, 507, 126, 48, 16, "rgba(44,29,20,0.28)");
    rr(c, 537, 503, 126, 48, 16, "#ffffff", ARCADE_INK, 3.2);
    rr(c, 543, 509, 114, 36, 11, "#f26419");
    c.font = `800 24px ${fontFamily}`;
    c.fillStyle = "#ffffff";
    c.textAlign = "center";
    c.fillText(time || "--:--", 600, 535);
    c.textAlign = "left";
    return;
  }
  if (theme === "candy") {
    rr(c, 537, 507, 126, 48, 20, "#dce8ef");
    rr(c, 537, 503, 126, 48, 20, "#ffffff");
    c.font = `700 24px ${fontFamily}`;
    c.fillStyle = "#5c546b";
    c.textAlign = "center";
    c.fillText(time || "--:--", 600, 535);
    c.textAlign = "left";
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

  const isArcade = theme === "arcade";
  const isCandy = theme === "candy";
  const bob = walking ? Math.abs(Math.sin(t / 95)) * 4 : Math.sin((t + seed * 200) / 700) * 1;
  const stride = walking ? Math.sin(t / 95) * 4 : 0;
  const ink = isArcade ? ARCADE_INK : isCandy ? "#4a3f55" : "#222630";
  const strokeCol = isCandy ? undefined : ink;
  const lw = isArcade ? 3 : 2.2;

  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);

  // Ground shadow + self halo
  if (isMe) {
    c.strokeStyle = isArcade
      ? "rgba(232, 46, 38, 0.9)"
      : isCandy
      ? "rgba(92, 200, 151, 0.85)"
      : "rgba(255, 212, 58, 0.85)";
    c.lineWidth = 2.6;
    c.beginPath();
    c.ellipse(0, 1, 22, 8, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = isCandy
    ? "rgba(92, 84, 107, 0.18)"
    : isArcade
    ? "rgba(44, 29, 20, 0.34)"
    : "rgba(15, 23, 42, 0.34)";
  c.beginPath();
  c.ellipse(0, 2, 18, 7, 0, 0, Math.PI * 2);
  c.fill();

  c.translate(0, -bob);

  // White sticker rim for Arcade Pop & Minimal (omitted in Candy for pure lineless flat look)
  if (isArcade || theme === "minimal") {
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.roundRect(-16.5, -34.5, 33, 27.5, 12);
    c.arc(0, -45, isArcade ? 20.5 : 19.5, 0, Math.PI * 2);
    c.fill();
  }

  c.scale(face < 0 ? -1 : 1, 1);

  // Feet
  rr(c, -10, -10 + stride * 0.4, 8, 9, 4, ink);
  rr(c, 2, -10 - stride * 0.4, 8, 9, 4, ink);

  // Torso / outfit
  rr(c, -13, -31, 26, 22, isCandy ? 11 : 9, look.outfitColor, strokeCol, lw);
  if (look.outfit === 1) {
    rr(c, -7, -30, 14, 5, 3, "rgba(0,0,0,0.2)");
  } else if (look.outfit === 2) {
    rr(c, -5, -30, 10, 6, 2, "#fff7df");
    rr(c, -1.5, -28, 3, 11, 1.5, "#ee897e");
  } else if (look.outfit === 3) {
    rr(c, -15, -18, 30, 9, 4, look.outfitColor, strokeCol, lw * 0.9);
  }

  // Hands
  c.fillStyle = look.skin;
  for (const [hx, hy] of [
    [-14, -20 + stride * 0.5],
    [14, -20 - stride * 0.5],
  ]) {
    c.beginPath();
    c.arc(hx, hy, 4, 0, Math.PI * 2);
    c.fill();
    if (strokeCol) {
      c.strokeStyle = strokeCol;
      c.lineWidth = isArcade ? 2.4 : 1.8;
      c.stroke();
    }
  }

  // Head
  c.fillStyle = look.skin;
  c.beginPath();
  c.arc(0, -45, 16.5, 0, Math.PI * 2);
  c.fill();
  if (strokeCol) {
    c.strokeStyle = strokeCol;
    c.lineWidth = lw;
    c.stroke();
  }

  // Hair
  c.fillStyle = look.hairColor;
  if (look.hair === 1) {
    rr(c, -17, -56, 34, 24, 12, look.hairColor, strokeCol, lw * 0.85);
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
    if (strokeCol) {
      c.strokeStyle = strokeCol;
      c.lineWidth = lw * 0.85;
      c.stroke();
    }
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

  // Glossy cel-highlight dot on hair in Arcade Pop
  if (isArcade) {
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.beginPath();
    c.ellipse(-5, -55, 4.5, 2, -0.3, 0, Math.PI * 2);
    c.fill();
  }

  // Face (eyes + blush + smile)
  const blink = Math.floor((t + seed * 641) / 100) % 43 === 0;
  c.fillStyle = ink;
  for (const ex of [-5.5, 5.5]) {
    if (blink) {
      c.fillRect(ex - 2.5, -45, 5, 1.8);
    } else {
      c.beginPath();
      c.arc(ex, -45, isArcade ? 2.8 : 2.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(ex - 0.8, -46, 1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
    }
  }
  c.fillStyle = isArcade
    ? "rgba(255, 126, 182, 0.75)"
    : isCandy
    ? "rgba(255, 163, 177, 0.7)"
    : "rgba(238, 137, 126, 0.45)";
  c.beginPath();
  c.ellipse(-10, -41, 3.2, 1.8, 0, 0, Math.PI * 2);
  c.ellipse(10, -41, 3.2, 1.8, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, -41, 3.2, 0.2, Math.PI - 0.2);
  c.stroke();

  // Accessories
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
    rr(c, -16, -61, 32, 9, 5, isArcade ? "#e82e26" : "#588bcc", strokeCol, 1.8);
    rr(c, 2, -55, 18, 4, 2, "#ffedbd", strokeCol, 1.4);
  } else if (look.acc === 3) {
    c.fillStyle = isArcade ? "#ff7eb6" : "#ee897e";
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
    rr(c, -20, -51, 5, 11, 2.5, "#a5dcb4", strokeCol, 1.5);
    rr(c, 15, -51, 5, 11, 2.5, "#a5dcb4", strokeCol, 1.5);
  }

  c.restore();
}
