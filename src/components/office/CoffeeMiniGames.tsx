"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, RotateCcw, Trophy, X } from "lucide-react";

export type MiniGameId = "catch" | "ox" | "memory";

interface CoffeeMiniGamesProps {
  initialGame: MiniGameId;
  onClose: () => void;
}

// ==================== 1. COFFEE CATCH ====================
interface FallingItem {
  x: number;
  y: number;
  vy: number;
  icon: string;
  points: number;
}

const CATCH_ITEMS: ReadonlyArray<{ icon: string; points: number; weight: number }> = [
  { icon: "☕", points: 1, weight: 45 },
  { icon: "🥐", points: 2, weight: 25 },
  { icon: "🍵", points: 3, weight: 12 },
  { icon: "🔥", points: -2, weight: 18 },
];

function pickCatchItem() {
  let r = Math.random() * 100;
  for (const item of CATCH_ITEMS) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return CATCH_ITEMS[0];
}

function CoffeeCatchGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [best, setBest] = useState(() => {
    try {
      return Number(window.localStorage.getItem("bjk_coffee_catch_best") || 0) || 0;
    } catch {
      return 0;
    }
  });

  const stateRef = useRef({
    trayX: 160,
    keys: { left: false, right: false },
    items: [] as FallingItem[],
    score: 0,
    lastSpawn: 0,
    flashUntil: 0,
  });

  const start = useCallback(() => {
    stateRef.current = {
      trayX: 160,
      keys: { left: false, right: false },
      items: [],
      score: 0,
      lastSpawn: 0,
      flashUntil: 0,
    };
    setScore(0);
    setTimeLeft(30);
    setRunning(true);
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const finalScore = stateRef.current.score;
          setBest((b) => {
            const next = Math.max(b, finalScore);
            try {
              window.localStorage.setItem("bjk_coffee_catch_best", String(next));
            } catch {
              // Ignore storage quota errors
            }
            return next;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        stateRef.current.keys.left = true;
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        stateRef.current.keys.right = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") stateRef.current.keys.left = false;
      if (k === "arrowright" || k === "d") stateRef.current.keys.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let raf = 0;
    const W = 320;
    const H = 320;
    const TRAY_W = 66;
    const TRAY_Y = H - 30;

    const tick = (t: number) => {
      const st = stateRef.current;
      if (st.keys.left) st.trayX = Math.max(TRAY_W / 2, st.trayX - 5.5);
      if (st.keys.right) st.trayX = Math.min(W - TRAY_W / 2, st.trayX + 5.5);

      if (t - st.lastSpawn > 520) {
        st.lastSpawn = t;
        const pick = pickCatchItem();
        st.items.push({
          x: 20 + Math.random() * (W - 40),
          y: -14,
          vy: 2.3 + Math.random() * 1.9,
          icon: pick.icon,
          points: pick.points,
        });
      }

      const nextItems: FallingItem[] = [];
      for (const item of st.items) {
        item.y += item.vy;
        const caught =
          item.y >= TRAY_Y - 12 &&
          item.y <= TRAY_Y + 14 &&
          Math.abs(item.x - st.trayX) <= TRAY_W / 2 + 10;
        if (caught) {
          st.score = Math.max(0, st.score + item.points);
          setScore(st.score);
          if (item.points < 0) st.flashUntil = t + 220;
          continue;
        }
        if (item.y < H + 20) nextItems.push(item);
      }
      st.items = nextItems;

      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.fillStyle = t < st.flashUntil ? "#43222a" : "#22201e";
        ctx.fillRect(0, 0, W, H);
        // subtle grid
        ctx.fillStyle = "#2b2825";
        for (let y = 0; y < H; y += 20) {
          for (let x = 0; x < W; x += 20) {
            if ((x + y) % 40 === 0) ctx.fillRect(x, y, 19, 19);
          }
        }
        // tray
        ctx.fillStyle = "#ffd43a";
        ctx.beginPath();
        ctx.roundRect(st.trayX - TRAY_W / 2, TRAY_Y, TRAY_W, 14, 7);
        ctx.fill();
        ctx.fillStyle = "#272116";
        ctx.fillRect(st.trayX - TRAY_W / 2 + 8, TRAY_Y + 4, TRAY_W - 16, 3);

        // items
        ctx.font = "22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const item of st.items) {
          ctx.fillText(item.icon, item.x, item.y);
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [running]);

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!running || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 320) / rect.width;
    stateRef.current.trayX = Math.max(33, Math.min(287, x));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">คะแนน: {score}</span>
        <span>เวลา: {timeLeft}s</span>
        <span className="inline-flex items-center gap-1 text-[#bab5a9]">
          <Trophy className="h-3.5 w-3.5 text-[#ffd43a]" />
          สูงสุด {best}
        </span>
      </div>

      <div className="relative flex justify-center">
        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          className="h-[300px] w-[300px] touch-none rounded-xl border border-[#594d31] bg-[#22201e] sm:h-[320px] sm:w-[320px]"
        />
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/65 p-4 text-center">
            <p className="text-base font-extrabold text-[#ffd43a]">
              {timeLeft === 0 ? `หมดเวลา! ได้ ${score} คะแนน` : "☕ รับแก้วกาแฟ"}
            </p>
            <p className="text-[11px] text-[#bab5a9]">
              ☕ +1 · 🥐 +2 · 🍵 +3 · หลบ 🔥 (-2)
              <br />
              เลื่อนเมาส์ / นิ้ว หรือกด ← → เพื่อรับ
            </p>
            <button
              type="button"
              onClick={start}
              className="mt-1 rounded-full bg-[#ffd43a] px-5 py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
            >
              {timeLeft === 0 ? "เล่นอีกรอบ" : "เริ่มเกม (30 วิ)"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== 2. TIC-TAC-TOE (OX) ====================
const OX_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkOxWinner(board: Array<"X" | "O" | null>) {
  for (const [a, b, c] of OX_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  return board.every(Boolean)
    ? { winner: "draw" as const, line: [] as number[] }
    : null;
}

function pickBotMove(board: Array<"X" | "O" | null>, hard: boolean): number {
  const empty = board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i !== -1);
  if (empty.length === 0) return -1;
  if (!hard && Math.random() < 0.45) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  // 1. Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = "O";
    if (checkOxWinner(copy)?.winner === "O") return idx;
  }
  // 2. Block player win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = "X";
    if (checkOxWinner(copy)?.winner === "X") return idx;
  }
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

function OxGame() {
  const [board, setBoard] = useState<Array<"X" | "O" | null>>(Array(9).fill(null));
  const [hard, setHard] = useState(true);
  const [stats, setStats] = useState({ win: 0, draw: 0, lose: 0 });
  const result = checkOxWinner(board);

  function handleCellClick(idx: number) {
    if (board[idx] || result) return;
    const afterPlayer = [...board];
    afterPlayer[idx] = "X";
    const pRes = checkOxWinner(afterPlayer);
    if (pRes) {
      setBoard(afterPlayer);
      setStats((s) => ({
        ...s,
        win: s.win + (pRes.winner === "X" ? 1 : 0),
        draw: s.draw + (pRes.winner === "draw" ? 1 : 0),
      }));
      return;
    }
    const botIdx = pickBotMove(afterPlayer, hard);
    if (botIdx !== -1) afterPlayer[botIdx] = "O";
    setBoard(afterPlayer);
    const bRes = checkOxWinner(afterPlayer);
    if (bRes) {
      setStats((s) => ({
        ...s,
        lose: s.lose + (bRes.winner === "O" ? 1 : 0),
        draw: s.draw + (bRes.winner === "draw" ? 1 : 0),
      }));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setHard(false)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] ${
              !hard ? "bg-[#ffd43a] font-bold text-[#272116]" : "bg-[#262627] text-[#bab5a9]"
            }`}
          >
            บอทชิล
          </button>
          <button
            type="button"
            onClick={() => setHard(true)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] ${
              hard ? "bg-[#ffd43a] font-bold text-[#272116]" : "bg-[#262627] text-[#bab5a9]"
            }`}
          >
            บอทโหด
          </button>
        </div>
        <span className="text-[11px] text-[#bab5a9]">
          ชนะ {stats.win} · เสมอ {stats.draw} · แพ้ {stats.lose}
        </span>
      </div>

      <div className="mx-auto grid w-[240px] grid-cols-3 gap-2">
        {board.map((cell, idx) => {
          const highlight = result?.line.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellClick(idx)}
              className={`flex h-[74px] items-center justify-center rounded-xl border text-3xl font-extrabold transition ${
                highlight
                  ? "border-[#ffd43a] bg-[#3b3222]"
                  : "border-[#41403c] bg-[#262627] hover:border-[#806b3e]"
              } ${cell === "X" ? "text-[#ffd43a]" : "text-[#9bdcf5]"}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#f7cf50]">
          {!result
            ? "ตาคุณ (X)"
            : result.winner === "X"
            ? "🎉 คุณชนะ!"
            : result.winner === "O"
            ? "☕ บอทกาแฟชนะ!"
            : "🤝 เสมอกัน"}
        </p>
        <button
          type="button"
          onClick={() => setBoard(Array(9).fill(null))}
          className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-3 py-1 text-xs text-[#f8f3e8] hover:bg-[#32302a]"
        >
          <RotateCcw className="h-3 w-3" />
          เริ่มใหม่
        </button>
      </div>
    </div>
  );
}

// ==================== 3. MEMORY MATCH ====================
const MEMORY_ICONS = ["☕", "🥐", "🍵", "🍩", "🧁", "🍪"];

interface CardItem {
  id: number;
  icon: string;
  matched: boolean;
}

function makeShuffledDeck(): CardItem[] {
  const doubled = [...MEMORY_ICONS, ...MEMORY_ICONS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((icon, id) => ({ id, icon, matched: false }));
}

function MemoryMatchGame() {
  const [deck, setDeck] = useState<CardItem[]>(() => makeShuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [bestMoves, setBestMoves] = useState<number | null>(() => {
    try {
      const v = Number(window.localStorage.getItem("bjk_coffee_memory_best") || 0);
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  });

  const won = deck.every((c) => c.matched);

  function reset() {
    setDeck(makeShuffledDeck());
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  }

  function flipCard(idx: number) {
    if (locked || flipped.includes(idx) || deck[idx].matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].icon === deck[b].icon) {
        const nextDeck = deck.map((c, i) =>
          i === a || i === b ? { ...c, matched: true } : c
        );
        setDeck(nextDeck);
        setFlipped([]);
        if (nextDeck.every((c) => c.matched)) {
          setBestMoves((prev) => {
            const best = prev === null ? nextMoves : Math.min(prev, nextMoves);
            try {
              window.localStorage.setItem("bjk_coffee_memory_best", String(best));
            } catch {
              // Ignore storage errors
            }
            return best;
          });
        }
      } else {
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 620);
      }
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">เปิดไปแล้ว: {moves} ครั้ง</span>
        <span className="text-[11px] text-[#bab5a9]">
          สถิติน้อยสุด: {bestMoves ?? "—"} ครั้ง
        </span>
      </div>

      <div className="mx-auto grid w-[276px] grid-cols-4 gap-2">
        {deck.map((card, idx) => {
          const open = card.matched || flipped.includes(idx);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              className={`flex h-[62px] items-center justify-center rounded-xl border text-2xl transition ${
                card.matched
                  ? "border-emerald-500/60 bg-emerald-500/15"
                  : open
                  ? "border-[#ffd43a] bg-[#3b3222]"
                  : "border-[#41403c] bg-[#262627] hover:border-[#806b3e]"
              }`}
            >
              {open ? card.icon : "❓"}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#f7cf50]">
          {won ? `🎉 จับคู่ครบใน ${moves} ครั้ง!` : "จับคู่ขนมและกาแฟให้ครบ 6 คู่"}
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-3 py-1 text-xs text-[#f8f3e8] hover:bg-[#32302a]"
        >
          <RotateCcw className="h-3 w-3" />
          สลับใหม่
        </button>
      </div>
    </div>
  );
}

// ==================== MODAL SHELL ====================
export function CoffeeMiniGames({ initialGame, onClose }: CoffeeMiniGamesProps) {
  const [game, setGame] = useState<MiniGameId>(initialGame);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-[400px] rounded-2xl border-2 border-[#806b3e] bg-[#19191b] p-5 text-[#f8f3e8] shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#ffd43a]">
            <Coffee className="h-4 w-4" />
            มุมเกมกาแฟ
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดมุมเกมกาแฟ"
            className="text-[#bab5a9] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1.5">
          {(
            [
              ["catch", "☕ รับกาแฟ"],
              ["ox", "⭕❌ OX"],
              ["memory", "🧠 จับคู่"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGame(id)}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                game === id
                  ? "bg-[#ffd43a] text-[#272116]"
                  : "bg-[#262627] text-[#bab5a9] hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {game === "catch" && <CoffeeCatchGame />}
        {game === "ox" && <OxGame />}
        {game === "memory" && <MemoryMatchGame />}
      </div>
    </div>
  );
}
