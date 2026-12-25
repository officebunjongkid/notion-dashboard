"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { submitArcadeScore, type GameComponentProps } from "./types";

// 19x15 classic maze: # = wall, . = dot, o = power pellet, ' ' = empty
const MAZE_TEMPLATE = [
  "###################",
  "#o.......#.......o#",
  "#.##.###.#.###.##.#",
  "#.................#",
  "#.##.#.#####.#.##.#",
  "#....#...#...#....#",
  "####.### # ###.####",
  "   #.#       #.#   ",
  "####.# ## ## #.####",
  "#........#........#",
  "#.##.###.#.###.##.#",
  "#o.#...........#.o#",
  "##.#.#.#####.#.#.##",
  "#....#...#...#....#",
  "###################",
];

const ROWS = MAZE_TEMPLATE.length;
const COLS = MAZE_TEMPLATE[0].length;
const TILE = 22;
const COLORS = [
  "#ffd43a",
  "#70a1ff",
  "#7bed9f",
  "#ff6b81",
  "#ffa502",
  "#a29bfe",
  "#ff9ff3",
  "#1dd1a1",
];

interface PacPlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  dir: [number, number];
  score: number;
  poweredUntil: number;
  color: string;
}

interface Ghost {
  x: number;
  y: number;
  dir: [number, number];
  color: string;
}

function isWall(x: number, y: number): boolean {
  const gx = Math.round(x);
  const gy = Math.round(y);
  if (gy < 0 || gy >= ROWS || gx < 0 || gx >= COLS) return true;
  return MAZE_TEMPLATE[gy][gx] === "#";
}

export function PacmanArenaGame({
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
  const dotsRef = useRef<Map<string, "dot" | "pellet">>(new Map());
  const actorsRef = useRef<Map<string, PacPlayer>>(new Map());
  const ghostsRef = useRef<Ghost[]>([]);
  const desiredDirRef = useRef<[number, number]>([1, 0]);
  const lastSendRef = useRef(0);
  const endedRef = useRef(false);

  const [timeLeft, setTimeLeft] = useState(60);
  const [scores, setScores] = useState<Array<{ id: string; name: string; score: number; color: string }>>([]);

  const initArena = useCallback(() => {
    const dots = new Map<string, "dot" | "pellet">();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const ch = MAZE_TEMPLATE[y][x];
        if (ch === ".") dots.set(`${x},${y}`, "dot");
        else if (ch === "o") dots.set(`${x},${y}`, "pellet");
      }
    }
    dotsRef.current = dots;

    const spawns: Array<[number, number]> = [
      [1, 3],
      [17, 3],
      [1, 13],
      [17, 13],
      [9, 3],
      [9, 11],
      [5, 7],
      [13, 7],
    ];
    const roster = players.length > 0 ? players : [{ id: myId, name: myName }];
    const map = new Map<string, PacPlayer>();
    roster.slice(0, 10).forEach((p, i) => {
      const [sx, sy] = spawns[i % spawns.length];
      map.set(p.id, {
        id: p.id,
        name: p.name,
        x: sx,
        y: sy,
        dir: [1, 0],
        score: 0,
        poweredUntil: 0,
        color: COLORS[i % COLORS.length],
      });
    });
    actorsRef.current = map;
    ghostsRef.current = [
      { x: 9, y: 7, dir: [1, 0], color: "#ff4757" },
      { x: 8, y: 7, dir: [-1, 0], color: "#ff7f50" },
    ];
    desiredDirRef.current = [1, 0];
    endedRef.current = false;
    setTimeLeft(60);
    setScores(
      Array.from(map.values()).map((a) => ({
        id: a.id,
        name: a.name,
        score: a.score,
        color: a.color,
      }))
    );
  }, [myId, myName, players]);

  useEffect(() => {
    initArena();
  }, [initArena, seed]);

  // Countdown 60s
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (!endedRef.current) {
            endedRef.current = true;
            const me = actorsRef.current.get(myId);
            const all = Array.from(actorsRef.current.values()).sort(
              (a, b) => b.score - a.score
            );
            const won = all[0]?.id === myId;
            if (me && me.score > 0) {
              void submitArcadeScore("pacman", me.score, won ? "win" : "play").then(
                () => onScoreSaved?.()
              );
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [myId, onScoreSaved, seed]);

  // Remote packets
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "pos") {
        const d = pkt.data as {
          x?: number;
          y?: number;
          dx?: number;
          dy?: number;
          score?: number;
          powered?: boolean;
        };
        const actor = actorsRef.current.get(pkt.fromId);
        if (actor && typeof d?.x === "number" && typeof d?.y === "number") {
          actor.x = d.x;
          actor.y = d.y;
          actor.dir = [d.dx ?? 1, d.dy ?? 0];
          actor.score = Number(d.score) || 0;
          actor.poweredUntil = d.powered ? Date.now() + 2000 : 0;
        }
      } else if (pkt.action === "eat") {
        const key = String(pkt.data?.key ?? "");
        if (key) dotsRef.current.delete(key);
      } else if (pkt.action === "tag" && pkt.data?.victim === myId) {
        const me = actorsRef.current.get(myId);
        if (me) {
          me.score = Math.max(0, me.score - 30);
          me.x = 1;
          me.y = 3;
        }
      }
    });
  }, [myId, subscribeEvent]);

  // Keyboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
      }
      if (k === "arrowleft" || k === "a") desiredDirRef.current = [-1, 0];
      else if (k === "arrowright" || k === "d") desiredDirRef.current = [1, 0];
      else if (k === "arrowup" || k === "w") desiredDirRef.current = [0, -1];
      else if (k === "arrowdown" || k === "s") desiredDirRef.current = [0, 1];
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Main step + render loop
  useEffect(() => {
    let raf = 0;
    let lastTick = performance.now();
    let scoreSyncTick = 0;

    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - lastTick) / 1000);
      lastTick = t;
      const now = Date.now();

      if (!endedRef.current) {
        const me = actorsRef.current.get(myId);
        if (me) {
          const speed = 5.2 * dt;
          const [ddx, ddy] = desiredDirRef.current;
          const nearCenter =
            Math.abs(me.x - Math.round(me.x)) < 0.22 &&
            Math.abs(me.y - Math.round(me.y)) < 0.22;
          if (nearCenter && !isWall(Math.round(me.x) + ddx, Math.round(me.y) + ddy)) {
            me.dir = [ddx, ddy];
          }
          const nx = me.x + me.dir[0] * speed;
          const ny = me.y + me.dir[1] * speed;
          if (!isWall(nx + me.dir[0] * 0.35, ny + me.dir[1] * 0.35)) {
            me.x = nx;
            me.y = ny;
          } else {
            me.x = Math.round(me.x);
            me.y = Math.round(me.y);
          }

          // Eat dot/pellet
          const key = `${Math.round(me.x)},${Math.round(me.y)}`;
          const item = dotsRef.current.get(key);
          if (item) {
            dotsRef.current.delete(key);
            me.score += item === "pellet" ? 30 : 10;
            if (item === "pellet") me.poweredUntil = now + 7000;
            sendEvent("eat", { key });
          }

          // Tag opponents when powered
          if (me.poweredUntil > now) {
            for (const other of actorsRef.current.values()) {
              if (other.id === myId) continue;
              if (Math.hypot(other.x - me.x, other.y - me.y) < 0.75) {
                me.score += 30;
                other.x = 17;
                other.y = 13;
                sendEvent("tag", { victim: other.id });
              }
            }
          }

          // Ghost patrol & collision
          for (const g of ghostsRef.current) {
            const gSpeed = 3.2 * dt;
            const gnx = g.x + g.dir[0] * gSpeed;
            const gny = g.y + g.dir[1] * gSpeed;
            if (isWall(gnx + g.dir[0] * 0.4, gny + g.dir[1] * 0.4)) {
              g.x = Math.round(g.x);
              g.y = Math.round(g.y);
              const allDirs: Array<[number, number]> = [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ];
              const dirs = allDirs.filter(([dx, dy]) => !isWall(g.x + dx, g.y + dy));
              if (dirs.length > 0) {
                g.dir = dirs[Math.floor((t / 137 + g.x * 7) % dirs.length)];
              }
            } else {
              g.x = gnx;
              g.y = gny;
            }
            if (Math.hypot(g.x - me.x, g.y - me.y) < 0.7) {
              if (me.poweredUntil > now) {
                me.score += 50;
                g.x = 9;
                g.y = 7;
              } else {
                me.score = Math.max(0, me.score - 20);
                me.x = 1;
                me.y = 3;
              }
            }
          }

          if (matchId && t - lastSendRef.current > 130) {
            lastSendRef.current = t;
            sendEvent("pos", {
              x: Number(me.x.toFixed(2)),
              y: Number(me.y.toFixed(2)),
              dx: me.dir[0],
              dy: me.dir[1],
              score: me.score,
              powered: me.poweredUntil > now,
            });
          }
        }
      }

      scoreSyncTick += 1;
      if (scoreSyncTick % 12 === 0) {
        setScores(
          Array.from(actorsRef.current.values())
            .map((a) => ({ id: a.id, name: a.name, score: a.score, color: a.color }))
            .sort((a, b) => b.score - a.score)
        );
      }

      // Draw
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.fillStyle = "#0e1018";
        ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            if (MAZE_TEMPLATE[y][x] === "#") {
              ctx.fillStyle = "#2b3b75";
              ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
            }
          }
        }

        for (const [key, kind] of dotsRef.current) {
          const [x, y] = key.split(",").map(Number);
          ctx.fillStyle = kind === "pellet" ? "#ffd43a" : "#f8f3e8";
          ctx.beginPath();
          ctx.arc(
            x * TILE + TILE / 2,
            y * TILE + TILE / 2,
            kind === "pellet" ? 5 : 2.3,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Ghosts
        for (const g of ghostsRef.current) {
          ctx.fillStyle =
            (actorsRef.current.get(myId)?.poweredUntil ?? 0) > now ? "#48dbfb" : g.color;
          ctx.beginPath();
          ctx.arc(g.x * TILE + TILE / 2, g.y * TILE + TILE / 2, 8, Math.PI, 0);
          ctx.lineTo(g.x * TILE + TILE / 2 + 8, g.y * TILE + TILE / 2 + 8);
          ctx.lineTo(g.x * TILE + TILE / 2 - 8, g.y * TILE + TILE / 2 + 8);
          ctx.fill();
        }

        // Players
        const mouth = Math.abs(Math.sin(t / 90)) * 0.45;
        for (const a of actorsRef.current.values()) {
          const cx = a.x * TILE + TILE / 2;
          const cy = a.y * TILE + TILE / 2;
          const baseAngle = Math.atan2(a.dir[1], a.dir[0]);
          ctx.fillStyle = a.poweredUntil > now ? "#ffffff" : a.color;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, 8.5, baseAngle + mouth, baseAngle + Math.PI * 2 - mouth);
          ctx.closePath();
          ctx.fill();
          ctx.font = "700 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff";
          ctx.fillText(a.name.slice(0, 8), cx, cy - 11);
        }
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [matchId, myId, sendEvent]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          {timeLeft === 0 ? "🏁 หมดเวลา!" : `⏱ เหลือ ${timeLeft}s`}
        </span>
        {!matchId && (
          <button
            type="button"
            onClick={initArena}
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
        className="mx-auto w-full max-w-[420px] rounded-xl border border-[#594d31] bg-[#0e1018]"
      />

      <div className="flex flex-wrap gap-1.5">
        {scores.map((s, i) => (
          <span
            key={s.id}
            className="rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px] font-bold"
          >
            {i === 0 ? "🥇" : ""} <span style={{ color: s.color }}>●</span> {s.name}: {s.score}
          </span>
        ))}
      </div>
      {/* Mobile D-pad */}
      <div className="mx-auto grid w-36 grid-cols-3 gap-1 sm:hidden">
        <span />
        <button
          type="button"
          onClick={() => {
            desiredDirRef.current = [0, -1];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▲
        </button>
        <span />
        <button
          type="button"
          onClick={() => {
            desiredDirRef.current = [-1, 0];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ◀
        </button>
        <button
          type="button"
          onClick={() => {
            desiredDirRef.current = [0, 1];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▼
        </button>
        <button
          type="button"
          onClick={() => {
            desiredDirRef.current = [1, 0];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▶
        </button>
      </div>

      <p className="text-[10px] text-[#bab5a9]">
        WASD / ลูกศร เพื่อวิ่ง · กินเม็ดใหญ่สีเหลือง 7 วิ ไล่งับผี (+50) และขโมยแต้มเพื่อน (+30)!
      </p>
    </div>
  );
}
