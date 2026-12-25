"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const COLS = 13;
const ROWS = 11;
const TILE = 30;
const COLORS = [
  "#ffd43a",
  "#ff6b81",
  "#70a1ff",
  "#7bed9f",
  "#ffa502",
  "#a29bfe",
  "#ff9ff3",
  "#1dd1a1",
];

// 0 = empty, 1 = stone wall, 2 = breakable crate, 3 = fire powerup
interface BomberPlayer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  alive: boolean;
  range: number;
  isBot?: boolean;
}

interface Bomb {
  x: number;
  y: number;
  owner: string;
  range: number;
  explodeAt: number;
}

interface Blast {
  x: number;
  y: number;
  until: number;
}

function buildGrid(seed: number): number[][] {
  const rng = makeSeededRng(seed);
  const grid: number[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0)) {
        grid[y][x] = 1;
      } else {
        const safeCorner =
          (x <= 2 && y <= 2) ||
          (x >= COLS - 3 && y <= 2) ||
          (x <= 2 && y >= ROWS - 3) ||
          (x >= COLS - 3 && y >= ROWS - 3);
        if (!safeCorner && rng() < 0.52) grid[y][x] = 2;
      }
    }
  }
  return grid;
}

export function BombermanGame({
  myId,
  myName,
  matchId,
  players,
  seed,
  subscribeEvent,
  sendEvent,
  onScoreSaved,
}: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<number[][]>(buildGrid(seed));
  const dropRngRef = useRef<() => number>(makeSeededRng(seed + 991));
  const actorsRef = useRef<Map<string, BomberPlayer>>(new Map());
  const bombsRef = useRef<Bomb[]>([]);
  const blastsRef = useRef<Blast[]>([]);
  const savedRef = useRef(false);

  const [hud, setHud] = useState<Array<{ id: string; name: string; alive: boolean; color: string }>>([]);
  const [winner, setWinner] = useState<string | null>(null);

  const initMatch = useCallback(
    (s: number) => {
      gridRef.current = buildGrid(s);
      bombsRef.current = [];
      blastsRef.current = [];
      savedRef.current = false;
      setWinner(null);

      const spawns: Array<[number, number]> = [
        [1, 1],
        [COLS - 2, ROWS - 2],
        [COLS - 2, 1],
        [1, ROWS - 2],
        [6, 1],
        [6, ROWS - 2],
        [1, 5],
        [COLS - 2, 5],
      ];
      const roster =
        players.length >= 2
          ? players.slice(0, 8).map((p) => ({ ...p, isBot: false }))
          : [
              { id: myId, name: myName, isBot: false },
              { id: "bot-bomb", name: "🤖 บอทระเบิด", isBot: true },
            ];

      const map = new Map<string, BomberPlayer>();
      roster.forEach((p, i) => {
        const [sx, sy] = spawns[i % spawns.length];
        map.set(p.id, {
          id: p.id,
          name: p.name,
          color: COLORS[i % COLORS.length],
          x: sx,
          y: sy,
          alive: true,
          range: 2,
          isBot: p.isBot,
        });
      });
      actorsRef.current = map;
      setHud(
        Array.from(map.values()).map((a) => ({
          id: a.id,
          name: a.name,
          alive: a.alive,
          color: a.color,
        }))
      );
    },
    [myId, myName, players]
  );

  useEffect(() => {
    initMatch(seed);
  }, [initMatch, seed]);

  const placeBomb = useCallback(
    (owner: BomberPlayer, broadcast: boolean) => {
      if (!owner.alive) return;
      const gx = owner.x;
      const gy = owner.y;
      if (bombsRef.current.some((b) => b.x === gx && b.y === gy)) return;
      const explodeAt = Date.now() + 2100;
      bombsRef.current.push({
        x: gx,
        y: gy,
        owner: owner.id,
        range: owner.range,
        explodeAt,
      });
      if (broadcast && matchId) {
        sendEvent("bomb", { x: gx, y: gy, range: owner.range });
      }
    },
    [matchId, sendEvent]
  );

  // Incoming multiplayer events
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "move") {
        const a = actorsRef.current.get(pkt.fromId);
        const d = pkt.data as { x?: number; y?: number; alive?: boolean };
        if (a && typeof d?.x === "number" && typeof d?.y === "number") {
          a.x = d.x;
          a.y = d.y;
          if (typeof d.alive === "boolean") a.alive = d.alive;
        }
      } else if (pkt.action === "bomb") {
        const d = pkt.data as { x?: number; y?: number; range?: number };
        if (typeof d?.x === "number" && typeof d?.y === "number") {
          bombsRef.current.push({
            x: d.x,
            y: d.y,
            owner: pkt.fromId,
            range: Number(d.range) || 2,
            explodeAt: Date.now() + 2100,
          });
        }
      }
    });
  }, [myId, subscribeEvent]);

  // Keyboard movement & bomb drop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const me = actorsRef.current.get(myId);
      if (!me?.alive) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }
      if (k === " ") {
        placeBomb(me, true);
        return;
      }
      let dx = 0;
      let dy = 0;
      if (k === "arrowleft" || k === "a") dx = -1;
      else if (k === "arrowright" || k === "d") dx = 1;
      else if (k === "arrowup" || k === "w") dy = -1;
      else if (k === "arrowdown" || k === "s") dy = 1;
      if (!dx && !dy) return;

      const nx = me.x + dx;
      const ny = me.y + dy;
      const cell = gridRef.current[ny]?.[nx];
      if (cell === 1 || cell === 2) return;
      if (bombsRef.current.some((b) => b.x === nx && b.y === ny)) return;
      me.x = nx;
      me.y = ny;
      if (cell === 3) {
        gridRef.current[ny][nx] = 0;
        me.range = Math.min(5, me.range + 1);
      }
      if (matchId) sendEvent("move", { x: nx, y: ny, alive: me.alive });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [matchId, myId, placeBomb, sendEvent]);

  // Solo bot AI
  useEffect(() => {
    const id = window.setInterval(() => {
      const bot = actorsRef.current.get("bot-bomb");
      if (!bot?.alive) return;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([dx, dy]) => {
        const c = gridRef.current[bot.y + dy]?.[bot.x + dx];
        return (c === 0 || c === 3) && !bombsRef.current.some((b) => b.x === bot.x + dx && b.y === bot.y + dy);
      });
      if (dirs.length > 0) {
        const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
        bot.x += dx;
        bot.y += dy;
      }
      if (Math.random() < 0.22) placeBomb(bot, false);
    }, 520);
    return () => window.clearInterval(id);
  }, [placeBomb]);

  // Explosions + Render
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const now = Date.now();
      const grid = gridRef.current;

      // Detonate due bombs
      const remainingBombs: Bomb[] = [];
      for (const b of bombsRef.current) {
        if (now < b.explodeAt) {
          remainingBombs.push(b);
          continue;
        }
        const cells: Array<[number, number]> = [[b.x, b.y]];
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          for (let step = 1; step <= b.range; step++) {
            const nx = b.x + dx * step;
            const ny = b.y + dy * step;
            if (grid[ny]?.[nx] === 1) break;
            cells.push([nx, ny]);
            if (grid[ny]?.[nx] === 2) {
              grid[ny][nx] = dropRngRef.current() < 0.35 ? 3 : 0;
              break;
            }
          }
        }
        for (const [cx, cy] of cells) {
          blastsRef.current.push({ x: cx, y: cy, until: now + 420 });
        }
      }
      bombsRef.current = remainingBombs;
      blastsRef.current = blastsRef.current.filter((bl) => bl.until > now);

      // Blast damage
      let changedAlive = false;
      for (const a of actorsRef.current.values()) {
        if (!a.alive) continue;
        if (blastsRef.current.some((bl) => bl.x === a.x && bl.y === a.y)) {
          a.alive = false;
          changedAlive = true;
          if (a.id === myId && matchId) {
            sendEvent("move", { x: a.x, y: a.y, alive: false });
          }
        }
      }

      if (changedAlive) {
        const list = Array.from(actorsRef.current.values());
        setHud(list.map((a) => ({ id: a.id, name: a.name, alive: a.alive, color: a.color })));
        const alive = list.filter((a) => a.alive);
        if (alive.length <= 1 && list.length >= 2) {
          const win = alive[0];
          setWinner(win ? win.name : "ระเบิดคู่!");
          if (!savedRef.current && win?.id === myId) {
            savedRef.current = true;
            void submitArcadeScore("bomberman", 100, "win").then(() => onScoreSaved?.());
          }
        }
      }

      // Draw
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.fillStyle = "#1d261f";
        ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            const c = grid[y][x];
            if (c === 1) {
              ctx.fillStyle = "#485460";
              ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
            } else if (c === 2) {
              ctx.fillStyle = "#b87b44";
              ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
            } else if (c === 3) {
              ctx.font = "16px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("🔥", x * TILE + TILE / 2, y * TILE + TILE / 2);
            }
          }
        }
        for (const b of bombsRef.current) {
          ctx.font = "18px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("💣", b.x * TILE + TILE / 2, b.y * TILE + TILE / 2);
        }
        for (const bl of blastsRef.current) {
          ctx.fillStyle = "rgba(255, 165, 2, 0.85)";
          ctx.fillRect(bl.x * TILE + 2, bl.y * TILE + 2, TILE - 4, TILE - 4);
        }
        for (const a of actorsRef.current.values()) {
          if (!a.alive) continue;
          ctx.fillStyle = a.color;
          ctx.beginPath();
          ctx.arc(a.x * TILE + TILE / 2, a.y * TILE + TILE / 2, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "700 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff";
          ctx.fillText(a.name.slice(0, 8), a.x * TILE + TILE / 2, a.y * TILE + 4);
        }
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [matchId, myId, onScoreSaved, sendEvent]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          {winner ? `🏆 ผู้ชนะ: ${winner}` : "💣 Bomberman Lite"}
        </span>
        {!matchId && (
          <button
            type="button"
            onClick={() => initMatch(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={COLS * TILE}
        height={ROWS * TILE}
        className="mx-auto w-full max-w-[400px] rounded-xl border border-[#594d31]"
      />

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {hud.map((h) => (
          <span
            key={h.id}
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              h.alive ? "bg-[#262627]" : "bg-[#262627]/40 text-[#bab5a9] line-through"
            }`}
          >
            <span style={{ color: h.color }}>●</span> {h.name} {h.alive ? "" : "💀"}
          </span>
        ))}
      </div>
      {/* Mobile D-pad + Bomb */}
      <div className="flex items-center justify-center gap-4 sm:hidden">
        <div className="grid w-32 grid-cols-3 gap-1">
          <span />
          <button
            type="button"
            onClick={() => {
              const me = actorsRef.current.get(myId);
              if (me?.alive) {
                const ny = me.y - 1;
                if (gridRef.current[ny]?.[me.x] !== 1 && gridRef.current[ny]?.[me.x] !== 2) {
                  me.y = ny;
                  if (gridRef.current[me.y][me.x] === 3) {
                    gridRef.current[me.y][me.x] = 0;
                    me.range = Math.min(5, me.range + 1);
                  }
                  if (matchId) sendEvent("move", { x: me.x, y: me.y, alive: me.alive });
                }
              }
            }}
            className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a]"
          >
            ▲
          </button>
          <span />
          <button
            type="button"
            onClick={() => {
              const me = actorsRef.current.get(myId);
              if (me?.alive) {
                const nx = me.x - 1;
                if (gridRef.current[me.y]?.[nx] !== 1 && gridRef.current[me.y]?.[nx] !== 2) {
                  me.x = nx;
                  if (gridRef.current[me.y][me.x] === 3) {
                    gridRef.current[me.y][me.x] = 0;
                    me.range = Math.min(5, me.range + 1);
                  }
                  if (matchId) sendEvent("move", { x: me.x, y: me.y, alive: me.alive });
                }
              }
            }}
            className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a]"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => {
              const me = actorsRef.current.get(myId);
              if (me?.alive) {
                const ny = me.y + 1;
                if (gridRef.current[ny]?.[me.x] !== 1 && gridRef.current[ny]?.[me.x] !== 2) {
                  me.y = ny;
                  if (gridRef.current[me.y][me.x] === 3) {
                    gridRef.current[me.y][me.x] = 0;
                    me.range = Math.min(5, me.range + 1);
                  }
                  if (matchId) sendEvent("move", { x: me.x, y: me.y, alive: me.alive });
                }
              }
            }}
            className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a]"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => {
              const me = actorsRef.current.get(myId);
              if (me?.alive) {
                const nx = me.x + 1;
                if (gridRef.current[me.y]?.[nx] !== 1 && gridRef.current[me.y]?.[nx] !== 2) {
                  me.x = nx;
                  if (gridRef.current[me.y][me.x] === 3) {
                    gridRef.current[me.y][me.x] = 0;
                    me.range = Math.min(5, me.range + 1);
                  }
                  if (matchId) sendEvent("move", { x: me.x, y: me.y, alive: me.alive });
                }
              }
            }}
            className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a]"
          >
            ▶
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            const me = actorsRef.current.get(myId);
            if (me?.alive) placeBomb(me, true);
          }}
          className="rounded-full bg-rose-500 px-4 py-3 text-xs font-bold text-white active:bg-rose-600"
        >
          💣 วางระเบิด
        </button>
      </div>

      <p className="text-[10px] text-[#bab5a9]">
        WASD / ลูกศร เดิน · Space วางระเบิด 💣 · เก็บ 🔥 เพิ่มระยะระเบิด!
      </p>
    </div>
  );
}
