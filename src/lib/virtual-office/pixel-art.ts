import type { AvatarLook, OfficeZone, TeamMemberDesk } from "./office-layout";

// Original BUNJONGKID pixel artwork for the office map and interchangeable avatar layers.
const ink = "#433862";
const moss = "#588bcc";
const mint = "#a5dcb4";
const peach = "#ee897e";
const cream = "#ffedbd";
const darkWood = "#925a64";
const wood = "#e9ae75";
const paper = "#fff7df";
const glass = "#9bdcf5";
const wall = "#242326";
const trim = "#ddad32";
const leaves = "#357647";
const leafLight = "#86c76a";

const floorColors: Record<string, [string, string, string]> = {
  wood: ["#ebb677", "#f7ca8f", "#ca8e62"],
  wood2: ["#edbb83", "#ffd496", "#c98d71"],
  exec: ["#d7d4f2", "#e8e1fb", "#ada7d5"],
  carpet: ["#92c8eb", "#a6d9f1", "#76abd7"],
  lavender: ["#c6afe8", "#d9c3f4", "#ad98cf"],
  carpet2: ["#bec0ea", "#d5d2f5", "#a2a6d7"],
  tile: ["#f8c3aa", "#ffe6c7", "#dc9f9b"],
  lobby: ["#ffda98", "#fff0c4", "#e7ad77"],
};

function rect(
  c: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

function step(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  pixel = 4
) {
  rect(c, color, x + pixel, y, w - 2 * pixel, h);
  rect(c, color, x, y + pixel, w, h - 2 * pixel);
}

function furnishing(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  rim = ink,
  face = rim
) {
  step(c, x + 3, y + 5, w, h, "#24362d40");
  step(c, x, y, w, h, rim, 3);
  rect(c, face, x + 3, y + h - 8, w - 6, 6);
  step(c, x + 2, y + 2, w - 4, h - 10, top, 2);
  rect(c, "#fff2d74a", x + 5, y + 3, w - 10, 2);
}

function plant(c: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  rect(c, "#2d463a40", -14, 9, 28, 8);
  step(c, -10, 0, 20, 15, darkWood, 3);
  rect(c, peach, -8, 2, 16, 9);
  rect(c, cream, -8, 2, 16, 3);
  for (const [px, py, pw, ph] of [
    [-13, -13, 12, 12],
    [-7, -21, 12, 19],
    [2, -17, 11, 16],
    [7, -9, 10, 8],
  ]) {
    step(c, px, py, pw, ph, leaves, 2);
    rect(c, leafLight, px + 2, py + 2, pw - 5, 3);
  }
  c.restore();
}

function flowers(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string
) {
  furnishing(c, x - 15, y, 30, 16, peach, darkWood, wood);
  for (const [dx, dy] of [
    [-9, -11],
    [0, -16],
    [9, -10],
  ]) {
    rect(c, "#659c70", x + dx - 1, y + dy, 2, -dy + 3);
    rect(c, "#84bc77", x + dx - 4, y + dy + 5, 4, 2);
    step(c, x + dx - 4, y + dy - 4, 8, 7, color, 1);
    rect(c, "#fff3aa", x + dx - 1, y + dy - 1, 2, 2);
  }
}

function chair(c: CanvasRenderingContext2D, x: number, y: number, color = moss) {
  furnishing(c, x - 12, y - 7, 24, 24, color);
  rect(c, ink, x - 7, y + 15, 4, 4);
  rect(c, ink, x + 3, y + 15, 4, 4);
}

function shelf(c: CanvasRenderingContext2D, x: number, y: number, w = 104) {
  furnishing(c, x, y, w, 25, darkWood, ink, wood);
  const covers = [peach, mint, "#b4b6d6", "#e4b46f", glass, cream];
  for (let i = 0; i < Math.floor((w - 10) / 9); i++) {
    const h = 8 + (i % 3) * 2;
    rect(c, covers[i % covers.length], x + 5 + i * 9, y + 16 - h, 6, h);
    rect(c, "#263b3744", x + 5 + i * 9, y + 13, 6, 2);
  }
}

function sofa(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string
) {
  furnishing(c, x, y, w, 43, color);
  rect(c, ink, x + 9, y + 36, w - 18, 3);
  for (const dx of [11, w - 35]) {
    furnishing(c, x + dx, y + 8, 24, 19, cream, darkWood, peach);
  }
}

function rug(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  seam: string
) {
  step(c, x, y, w, h, color, 4);
  rect(c, seam, x + 9, y + 5, w - 18, 2);
  rect(c, seam, x + 9, y + h - 7, w - 18, 2);
  for (let dx = 10; dx < w - 6; dx += 8) {
    rect(c, seam, x + dx, y - 2, 3, 3);
    rect(c, seam, x + dx, y + h, 3, 3);
  }
}

function monitor(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w = 28,
  color = glass
) {
  step(c, x, y, w, 17, ink, 2);
  rect(c, color, x + 3, y + 3, w - 6, 10);
  rect(c, "#fff2d777", x + 5, y + 5, Math.min(9, w - 8), 2);
  rect(c, ink, x + w / 2 - 2, y + 16, 4, 4);
  rect(c, ink, x + w / 2 - 6, y + 19, 12, 2);
}

function wallArt(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string
) {
  rect(c, ink, x, y, 24, 19);
  rect(c, cream, x + 2, y + 2, 20, 15);
  rect(c, color, x + 5, y + 5, 14, 9);
  rect(c, "#fff7df", x + 8, y + 10, 4, 4);
  rect(c, "#fff7df", x + 11, y + 7, 3, 4);
}

function windowRow(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  rect(c, ink, x, y, w, 16);
  for (let dx = 4; dx < w - 12; dx += 18) {
    rect(c, glass, x + dx, y + 3, 14, 10);
    rect(c, "#d9e9d1", x + dx + 2, y + 4, 3, 7);
  }
  rect(c, cream, x - 2, y + 15, w + 4, 3);
}

function floor(c: CanvasRenderingContext2D, z: OfficeZone) {
  const { x, y, w, h } = z;
  const key = z.meeting === "B" ? "lavender" : z.floor || "wood";
  const [base, light, seam] = floorColors[key] || floorColors.wood;
  rect(c, "#111113", x + 5, y + 6, w, h);
  rect(c, wall, x, y, w, h);
  rect(c, base, x + 4, y + 16, w - 8, h - 20);
  for (let row = 0; row < Math.floor((h - 20) / 14); row++) {
    const top = y + 17 + row * 14;
    if (z.floor === "wood" || z.floor === "wood2") {
      rect(c, seam, x + 4, top + 12, w - 8, 2);
      for (let dx = 38 + (row % 3) * 15; dx < w - 8; dx += 66) {
        rect(c, seam, x + dx, top, 2, 12);
        rect(c, light, x + dx + 5, top + 3, 10, 2);
      }
    } else {
      for (let dx = 8; dx < w - 17; dx += 14) {
        if (z.floor === "tile" || z.floor === "lobby") {
          rect(c, ((dx - 8) / 14 + row) % 2 ? base : light, x + dx, top, 13, 13);
        } else if ((dx + row) % 3 === 0) {
          rect(c, light, x + dx, top, 3, 2);
        }
      }
    }
  }
  rect(c, seam, x + 4, y + 4, w - 8, 12);
  rect(c, trim, x + 4, y + 4, w - 8, 3);
  rect(c, light, x + 4, y + h - 6, w - 8, 2);
}

export function paintOfficeMap(
  c: CanvasRenderingContext2D,
  zones: readonly OfficeZone[],
  personalRooms: readonly OfficeZone[],
  team: readonly TeamMemberDesk[]
) {
  rect(c, "#2c2b2d", 0, 0, 1200, 800);
  for (let y = 0; y < 800; y += 20) {
    for (let x = 0; x < 1200; x += 20) {
      if ((x + y) % 40 === 0) rect(c, "#353437", x, y, 19, 19);
    }
  }
  for (const zone of zones) floor(c, zone);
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
    rect(c, wall, x - 2, y - 2, w + 4, h + 4);
    rect(c, "#b8a47c", x + 2, y + 2, w - 4, h - 4);
  }
  for (const { x, y, w, h } of personalRooms) {
    rect(c, "#16161666", x + 3, y + 5, w, h);
    rect(c, wall, x, y, w, h);
    rect(c, "#ffe4aa", x + 4, y + 8, w - 8, h - 12);
    rug(c, x + 15, y + 17, w - 30, h - 32, "#f8be9e", "#db9992");
    rect(c, trim, x + 2, y + 2, w - 4, 4);
    rect(c, "#fff0c4", x + w / 2 - 17, y + h - 5, 34, 8);
  }
  for (const {
    desk: [x, y],
    role,
  } of team) {
    const lead = ["CEO", "Founder", "Art Director"].includes(role);
    chair(c, x + 40, y + 57, lead ? peach : moss);
    furnishing(c, x, y, 80, 38, lead ? wood : cream, darkWood, wood);
    monitor(c, x + 27, y + 4);
    rect(c, ink, x + 31, y + 27, 20, 3);
    rect(c, paper, x + 59, y + 14, 10, 12);
    rect(c, "#ab9073", x + 61, y + 17, 6, 2);
    rect(c, peach, x + 8, y + 17, 7, 7);
    rect(c, paper, x + 9, y + 18, 5, 2);
  }
  windowRow(c, 190, 26, 180);
  windowRow(c, 650, 26, 44);
  windowRow(c, 970, 26, 24);
  for (const [x, y, cushion] of [
    [620, 103, peach],
    [933, 103, "#c68ac3"],
  ] as const) {
    rug(
      c,
      x,
      y,
      216,
      140,
      x < 800 ? "#76aed3" : "#ad8dc8",
      x < 800 ? "#c9edff" : "#f3dcff"
    );
    for (const off of [40, 105, 170]) {
      chair(c, x + off, y + 7, cushion);
      chair(c, x + off, y + 119, cushion);
    }
    furnishing(c, x + 15, y + 24, 190, 92, cream, darkWood, wood);
    rect(c, "#f5bc8b", x + 78, y + 28, 62, 73);
    for (const dx of [37, 154]) {
      rect(c, paper, x + dx, y + 44, 19, 13);
      rect(c, ink, x + dx + 3, y + 48, 11, 2);
    }
    monitor(c, x + 92, y + 62, 30);
  }
  shelf(c, 329, 338, 40);
  shelf(c, 849, 335, 138);
  shelf(c, 1035, 335, 116);
  for (const [x, color] of [
    [788, peach],
    [894, moss],
    [1000, "#9f9de4"],
    [1106, wood],
  ] as const) {
    rug(c, x - 23, 382, 46, 57, "#ccbeef", "#f6e7ff");
    furnishing(c, x - 17, 393, 34, 30, color);
  }
  for (const [x, y, s] of [
    [541, 63, 0.75],
    [540, 271, 0.7],
    [34, 269, 0.7],
    [317, 416, 0.7],
    [538, 416, 0.75],
    [851, 280, 0.8],
    [1153, 279, 0.8],
    [625, 413, 0.8],
    [1153, 430, 0.7],
  ]) {
    plant(c, x, y, s);
  }

  // Coffee bar, tiled café tables, reception and lounge.
  furnishing(c, 45, 516, 284, 43, cream, darkWood, wood);
  furnishing(c, 57, 508, 33, 25, moss);
  rect(c, glass, 64, 513, 12, 5);
  rect(c, paper, 68, 524, 8, 7);
  furnishing(c, 283, 502, 31, 40, "#b6e3ec");
  rect(c, ink, 305, 513, 3, 12);
  for (const [x, y] of [
    [106, 628],
    [238, 628],
    [172, 714],
  ]) {
    chair(c, x - 36, y + 7, peach);
    chair(c, x + 36, y + 7, peach);
    furnishing(c, x - 24, y - 16, 48, 36, cream, darkWood, wood);
    rect(c, moss, x - 6, y - 7, 12, 9);
    rect(c, paper, x - 4, y - 7, 8, 3);
  }
  flowers(c, 324, 744, "#fff1aa");
  wallArt(c, 219, 505, peach);
  windowRow(c, 445, 488, 62);
  windowRow(c, 695, 488, 60);
  rug(c, 468, 584, 264, 131, "#dc90a4", "#fff0be");
  furnishing(c, 496, 596, 208, 47, wood, darkWood, "#af6b72");
  monitor(c, 647, 601);
  rect(c, paper, 523, 607, 16, 12);
  for (const [x, y, s] of [
    [414, 739, 0.9],
    [784, 740, 0.9],
    [873, 540, 0.9],
    [1145, 735, 0.9],
  ]) {
    plant(c, x, y, s);
  }
  flowers(c, 428, 552, "#ffb4cb");
  flowers(c, 772, 552, "#fff1a7");
  wallArt(c, 439, 663, peach);
  wallArt(c, 741, 663, glass);
  rug(c, 909, 590, 193, 121, "#bd9bd4", "#ffe9d7");
  sofa(c, 922, 697, 168, moss);
  sofa(c, 862, 571, 58, "#e3919c");
  furnishing(c, 969, 636, 79, 37, cream, darkWood, wood);
  rect(c, moss, 989, 643, 20, 11);
  rect(c, cream, 991, 647, 16, 2);
  furnishing(c, 928, 513, 181, 27, darkWood, ink, wood);
  monitor(c, 980, 502, 69);
  shelf(c, 1119, 539, 45);
  flowers(c, 914, 768, "#fcb3cc");
  furnishing(c, 1124, 619, 35, 50, moss);
  rect(c, glass, 1131, 628, 21, 12);
  rect(c, peach, 1146, 648, 5, 5);
}

const DIGIT_PIXELS = [
  ["111", "101", "101", "101", "111"],
  ["010", "110", "010", "010", "111"],
  ["111", "001", "111", "100", "111"],
  ["111", "001", "111", "001", "111"],
  ["101", "101", "111", "001", "001"],
  ["111", "100", "111", "001", "111"],
  ["111", "100", "111", "101", "111"],
  ["111", "001", "010", "010", "010"],
  ["111", "101", "111", "101", "111"],
  ["111", "101", "111", "001", "111"],
];

export function drawPixelClock(c: CanvasRenderingContext2D, time: string) {
  furnishing(c, 537, 503, 126, 52, moss);
  rect(c, "#39345d", 546, 509, 108, 30);
  let x = 556;
  for (const ch of time) {
    const rows = ch === ":" ? ["0", "1", "0", "1", "0"] : DIGIT_PIXELS[Number(ch)];
    if (!rows) continue;
    for (let y = 0; y < rows.length; y++) {
      for (let i = 0; i < rows[y].length; i++) {
        if (rows[y][i] === "1") rect(c, "#ffeea0", x + i * 4, 514 + y * 4, 4, 4);
      }
    }
    x += ch === ":" ? 9 : 19;
  }
}

const shadeCache = new Map<string, string>();
function shade(hex: string, f: number): string {
  const key = `${hex}|${f}`;
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const color = Number.parseInt(hex.slice(1), 16);
  const comp = (bits: number) =>
    Math.min(255, Math.round(((color >> bits) & 255) * f));
  const out = `rgb(${comp(16)},${comp(8)},${comp(0)})`;
  if (shadeCache.size < 512) shadeCache.set(key, out);
  return out;
}

const HAIR_STYLES: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number]>> = [
  [
    [-6, -24, 12, 3],
    [-7, -22, 4, 4],
    [4, -22, 3, 3],
    [-4, -21, 9, 1],
  ],
  [
    [-6, -24, 12, 3],
    [-8, -21, 3, 11],
    [5, -21, 3, 11],
    [-5, -21, 10, 2],
  ],
  [
    [-6, -24, 12, 4],
    [-3, -28, 6, 4],
    [-7, -22, 3, 5],
    [5, -22, 2, 2],
  ],
  [
    [-7, -24, 14, 4],
    [-8, -23, 3, 5],
    [5, -23, 3, 4],
    [-5, -26, 3, 3],
    [0, -26, 4, 4],
  ],
  [
    [-7, -24, 14, 5],
    [-8, -21, 3, 8],
    [5, -21, 3, 7],
    [-4, -20, 9, 1],
  ],
  [
    [-5, -23, 10, 2],
    [-6, -21, 3, 2],
    [5, -21, 1, 2],
  ],
];

export function drawPixelAvatar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  look: Omit<AvatarLook, "skin"> & { skin: string },
  pose: {
    t?: number;
    face?: number;
    walking?: boolean;
    back?: boolean;
    scale?: number;
    seed?: number;
  } = {}
) {
  const {
    t = 0,
    face = 1,
    walking = false,
    back = false,
    scale = 1,
    seed = 0,
  } = pose;
  const stride = walking ? (Math.floor(t / 100) % 2 ? 1 : -1) : 0;
  const { skin, hairColor: hair, outfitColor: clothes } = look;
  const outline = "#523b51";
  const sole = "#f9ecd0";

  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(2.6 * scale, 2.6 * scale);
  step(c, -8, -2, 16, 4, "#513d6a4f", 1);
  c.translate(0, walking ? -1 : 0);
  c.scale(face < 0 ? -1 : 1, 1);

  for (const [foot, height] of [
    [-5, stride],
    [2, -stride],
  ]) {
    rect(c, outline, foot, -6 + height, 4, 6);
    rect(c, sole, foot, -2 + height, 4, 1);
  }
  step(c, -7, -13, 14, 9, outline, 1);
  step(c, -6, -12, 12, 7, clothes, 1);
  rect(c, shade(clothes, 0.75), -5, -6, 10, 1);
  rect(c, shade(clothes, 1.28), -4, -12, 3, 1);
  rect(c, shade(clothes, 0.83), 4, -11, 1, 5);
  rect(c, skin, -8, -9 + stride, 2, 3);
  rect(c, skin, 6, -9 - stride, 2, 3);

  if (look.outfit === 1) {
    rect(c, shade(clothes, 0.66), -4, -11, 8, 2);
    if (!back) {
      rect(c, cream, -2, -10, 1, 3);
      rect(c, cream, 2, -10, 1, 3);
    }
  } else if (look.outfit === 2 && !back) {
    rect(c, cream, -3, -11, 7, 2);
    rect(c, peach, 0, -10, 2, 4);
  } else if (look.outfit === 3) {
    step(c, -7, -8, 14, 4, clothes, 1);
    rect(c, cream, -5, -5, 10, 1);
  }

  step(c, -8, -24, 16, 13, outline, 2);
  step(c, -7, -23, 14, 11, back ? hair : skin, 2);
  if (!back) {
    rect(c, shade(skin, 1.09), -4, -21, 7, 2);
    rect(c, shade(skin, 0.86), -4, -13, 9, 1);
  }

  for (const [left, top, w, h] of HAIR_STYLES[look.hair] || HAIR_STYLES[0]) {
    rect(c, hair, left, top, w, h);
  }
  rect(c, shade(hair, 1.44), -5, -23, 5, 1);
  rect(c, shade(hair, 1.24), -3, -22, 5, 1);

  if (!back) {
    const blink = Math.floor((t + seed * 641) / 100) % 43 === 0;
    for (const left of [-4, 2]) {
      rect(c, outline, left, -18, 3, blink ? 1 : 2);
      if (!blink) rect(c, "#fff7e8", left, -18, 1, 1);
    }
    rect(c, "#d66c6c99", -6, -15, 3, 1);
    rect(c, "#d66c6c99", 4, -15, 3, 1);
    rect(c, shade(skin, 0.82), 0, -16, 1, 1);
    rect(c, shade(skin, 0.64), 0, -14, 2, 1);
  }

  if (look.acc === 1 && !back) {
    for (const left of [-4, 2]) {
      rect(c, outline, left, -19, 5, 1);
      rect(c, outline, left, -16, 5, 1);
      rect(c, outline, left, -18, 1, 2);
      rect(c, outline, left + 4, -18, 1, 2);
    }
    rect(c, outline, 1, -18, 1, 1);
  } else if (look.acc === 2) {
    step(c, -8, -25, 16, 5, moss, 1);
    rect(c, mint, -6, -24, 8, 1);
    rect(c, cream, 1, -21, 9, 2);
  } else if (look.acc === 3) {
    rect(c, peach, 3, -26, 3, 4);
    rect(c, peach, 7, -26, 3, 4);
    rect(c, cream, 6, -25, 1, 2);
  } else if (look.acc === 4) {
    rect(c, outline, -5, -25, 10, 2);
    rect(c, mint, -8, -21, 3, 6);
    rect(c, mint, 6, -21, 3, 6);
  }
  c.restore();
}
