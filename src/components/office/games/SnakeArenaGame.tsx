"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const COLS = 26;
const ROWS = 18;
const CELL = 16;
const COLORS = [
  "#ffd43a",
  "#7bed9f",
  "#70a1ff",
  "#ff6b81",
  "#ffa502",
  "#a29bfe",
  "#ff9ff3",
  "#1dd1a1",
];

interface SnakeState {
  id: string;
  name: string;
  color: string;
  body: Array<[number, number]>;
  dir: [number, number];
  alive: boolean;
  score: number;
  isBot?: boolean;
}

export function SnakeArenaGame({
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
  const snakesRef = useRef<Map<string, SnakeState>>(new Map());
  const foodRef = useRef<[number, number]>([13, 9]);
  const foodRngRef = useRef<() => number>(makeSeededRng(seed + 777));
  const nextDirRef = useRef<[number, number]>([1, 0]);
  const savedRef = useRef(false);

  const [hud, setHud] = useState<Array<{ id: string; name: string; score: number; alive: boolean; color: string }>>([]);
  const [winner, setWinner] = useState<string | null>(null);

  const initArena = useCallback(
    (s: number) => {
      const rng = makeSeededRng(s);
      const roster =
        players.length >= 2
          ? players.slice(0, 10).map((p) => ({ ...p, isBot: false }))
          : [
              { id: myId, name: myName, isBot: false },
              { id: "bot-snake", name: "🤖 งูบอท", isBot: true },
            ];

      const map = new Map<string, SnakeState>();
      roster.forEach((p, i) => {
        const sx = 4 + ((i * 5) % (COLS - 8));
        const sy = 3 + (Math.floor(i / 4) * 5) % (ROWS - 6);
        map.set(p.id, {
          id: p.id,
          name: p.name,
          color: COLORS[i % COLORS.length],
          body: [
            [sx, sy],
            [sx - 1, sy],
            [sx - 2, sy],
          ],
          dir: [1, 0],
          alive: true,
          score: 0,
          isBot: p.isBot,
        });
      });
      snakesRef.current = map;
      foodRef.current = [
        2 + Math.floor(rng() * (COLS - 4)),
        2 + Math.floor(rng() * (ROWS - 4)),
      ];
      nextDirRef.current = [1, 0];
      savedRef.current = false;
      setWinner(null);
      setHud(
        Array.from(map.values()).map((sn) => ({
          id: sn.id,
          name: sn.name,
          score: sn.score,
          alive: sn.alive,
          color: sn.color,
        }))
      );
    },
    [myId, myName, players]
  );

  useEffect(() => {
    initArena(seed);
  }, [initArena, seed]);

  // Remote sync
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "snake") {
        const d = pkt.data as {
          body?: Array<[number, number]>;
          alive?: boolean;
          score?: number;
          food?: [number, number];
        };
        const sn = snakesRef.current.get(pkt.fromId);
        if (sn && Array.isArray(d?.body)) {
          sn.body = d.body;
          sn.alive = Boolean(d.alive);
          sn.score = Number(d.score) || 0;
        }
        if (Array.isArray(d?.food) && d.food.length === 2) {
          foodRef.current = d.food;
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
      const me = snakesRef.current.get(myId);
      if (!me) return;
      const [cx, cy] = me.dir;
      if ((k === "arrowleft" || k === "a") && cx !== 1) nextDirRef.current = [-1, 0];
      else if ((k === "arrowright" || k === "d") && cx !== -1) nextDirRef.current = [1, 0];
      else if ((k === "arrowup" || k === "w") && cy !== 1) nextDirRef.current = [0, -1];
      else if ((k === "arrowdown" || k === "s") && cy !== -1) nextDirRef.current = [0, 1];
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [myId]);

  // Step tick (135ms)
  useEffect(() => {
    const tick = () => {
      const snakes = snakesRef.current;
      const me = snakes.get(myId);

      const stepSnake = (sn: SnakeState, desired: [number, number]) => {
        if (!sn.alive) return;
        sn.dir = desired;
        const [hx, hy] = sn.body[0];
        const nx = hx + sn.dir[0];
        const ny = hy + sn.dir[1];
        // Wall collision
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
          sn.alive = false;
          return;
        }
        // Body collision against all alive snakes
        for (const other of snakes.values()) {
          if (!other.alive) continue;
          if (other.body.some(([bx, by]) => bx === nx && by === ny)) {
            sn.alive = false;
            return;
          }
        }
        sn.body.unshift([nx, ny]);
        if (nx === foodRef.current[0] && ny === foodRef.current[1]) {
          sn.score += 10;
          const rng = foodRngRef.current;
          foodRef.current = [
            1 + Math.floor(rng() * (COLS - 2)),
            1 + Math.floor(rng() * (ROWS - 2)),
          ];
        } else {
          sn.body.pop();
        }
      };

      if (me && me.alive) {
        stepSnake(me, nextDirRef.current);
        if (matchId) {
          sendEvent("snake", {
            body: me.body.slice(0, 40),
            alive: me.alive,
            score: me.score,
            food: foodRef.current,
          });
        }
      }

      // Solo bot AI
      const bot = snakes.get("bot-snake");
      if (bot && bot.alive) {
        const [bx, by] = bot.body[0];
        const [fx, fy] = foodRef.current;
        const allDirs: Array<[number, number]> = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const candidates = allDirs.filter(([dx, dy]) => {
          if (dx === -bot.dir[0] && dy === -bot.dir[1]) return false;
          const nx = bx + dx;
          const ny = by + dy;
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
          for (const other of snakes.values()) {
            if (other.alive && other.body.some(([ox, oy]) => ox === nx && oy === ny)) {
              return false;
            }
          }
          return true;
        });
        candidates.sort(
          (a, b) =>
            Math.hypot(bx + a[0] - fx, by + a[1] - fy) -
            Math.hypot(bx + b[0] - fx, by + b[1] - fy)
        );
        stepSnake(bot, candidates[0] ?? bot.dir);
      }

      // Check win
      const aliveList = Array.from(snakes.values()).filter((s) => s.alive);
      if (aliveList.length <= 1 && snakes.size >= 2) {
        const win = aliveList[0];
        setWinner(win ? win.name : "เสมอ!");
        if (!savedRef.current && me) {
          savedRef.current = true;
          const won = win?.id === myId;
          void submitArcadeScore("snake", me.score + (won ? 50 : 0), won ? "win" : "play").then(
            () => onScoreSaved?.()
          );
        }
      }

      setHud(
        Array.from(snakes.values())
          .map((s) => ({
            id: s.id,
            name: s.name,
            score: s.score,
            alive: s.alive,
            color: s.color,
          }))
          .sort((a, b) => Number(b.alive) - Number(a.alive) || b.score - a.score)
      );

      // Draw
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.fillStyle = "#16181e";
        ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
        ctx.fillStyle = "#1f222a";
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          }
        }
        // Coffee bean food
        ctx.font = "14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("☕", foodRef.current[0] * CELL + CELL / 2, foodRef.current[1] * CELL + CELL / 2);

        for (const sn of snakes.values()) {
          if (!sn.alive) continue;
          sn.body.forEach(([x, y], idx) => {
            ctx.fillStyle = idx === 0 ? "#ffffff" : sn.color;
            ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
          });
        }
      }
    };

    const interval = window.setInterval(tick, 135);
    return () => window.clearInterval(interval);
  }, [matchId, myId, onScoreSaved, sendEvent]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          {winner ? `🏆 ผู้ชนะ: ${winner}` : "🐍 Snake Arena"}
        </span>
        {!matchId && (
          <button
            type="button"
            onClick={() => initArena(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={COLS * CELL}
        height={ROWS * CELL}
        className="mx-auto w-full max-w-[430px] rounded-xl border border-[#594d31]"
      />

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {hud.map((h) => (
          <span
            key={h.id}
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              h.alive ? "bg-[#262627]" : "bg-[#262627]/40 text-[#bab5a9] line-through"
            }`}
          >
            <span style={{ color: h.color }}>●</span> {h.name}: {h.score}
          </span>
        ))}
      </div>
      {/* Mobile D-pad */}
      <div className="mx-auto grid w-36 grid-cols-3 gap-1 sm:hidden">
        <span />
        <button
          type="button"
          onClick={() => {
            const me = snakesRef.current.get(myId);
            if (me && me.dir[1] !== 1) nextDirRef.current = [0, -1];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▲
        </button>
        <span />
        <button
          type="button"
          onClick={() => {
            const me = snakesRef.current.get(myId);
            if (me && me.dir[0] !== 1) nextDirRef.current = [-1, 0];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ◀
        </button>
        <button
          type="button"
          onClick={() => {
            const me = snakesRef.current.get(myId);
            if (me && me.dir[1] !== -1) nextDirRef.current = [0, 1];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▼
        </button>
        <button
          type="button"
          onClick={() => {
            const me = snakesRef.current.get(myId);
            if (me && me.dir[0] !== -1) nextDirRef.current = [1, 0];
          }}
          className="rounded-lg border border-[#41403c] bg-[#262627] py-2 text-xs font-bold text-[#ffd43a] active:bg-[#ffd43a] active:text-[#272116]"
        >
          ▶
        </button>
      </div>

      <p className="text-[10px] text-[#bab5a9]">
        WASD / ลูกศร บังคับงูกิน ☕ และดักตัดหน้าเพื่อน!
      </p>
    </div>
  );
}
