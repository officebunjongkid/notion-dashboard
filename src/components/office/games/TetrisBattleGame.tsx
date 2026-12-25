"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const COLS = 10;
const ROWS = 20;
const CELL = 16;

const SHAPES: ReadonlyArray<{ color: string; cells: number[][] }> = [
  { color: "#00d2d3", cells: [[1, 1, 1, 1]] }, // I
  { color: "#ffd43a", cells: [[1, 1], [1, 1]] }, // O
  { color: "#a29bfe", cells: [[0, 1, 0], [1, 1, 1]] }, // T
  { color: "#61bc75", cells: [[0, 1, 1], [1, 1, 0]] }, // S
  { color: "#ff6b81", cells: [[1, 1, 0], [0, 1, 1]] }, // Z
  { color: "#54a0ff", cells: [[1, 0, 0], [1, 1, 1]] }, // J
  { color: "#ff9f43", cells: [[0, 0, 1], [1, 1, 1]] }, // L
];

interface Piece {
  shape: number[][];
  color: string;
  x: number;
  y: number;
}

function rotateMatrix(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  const out: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out[c][rows - 1 - r] = m[r][c];
    }
  }
  return out;
}

export function TetrisBattleGame({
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
  const boardRef = useRef<Array<Array<string | null>>>(
    Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null))
  );
  const rngRef = useRef<() => number>(makeSeededRng(seed));
  const pieceRef = useRef<Piece | null>(null);
  const aliveRef = useRef(true);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const savedRef = useRef(false);

  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [alive, setAlive] = useState(true);
  const [incomingAlert, setIncomingAlert] = useState<string | null>(null);
  const [rivals, setRivals] = useState<
    Record<string, { name: string; score: number; lines: number; alive: boolean }>
  >({});

  const spawnPiece = useCallback((): Piece => {
    const idx = Math.floor(rngRef.current() * SHAPES.length);
    const tpl = SHAPES[idx];
    return {
      shape: tpl.cells.map((r) => [...r]),
      color: tpl.color,
      x: Math.floor((COLS - tpl.cells[0].length) / 2),
      y: 0,
    };
  }, []);

  const collides = useCallback((p: Piece, dx = 0, dy = 0, shape = p.shape) => {
    const b = boardRef.current;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = p.x + c + dx;
        const ny = p.y + r + dy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && b[ny][nx]) return true;
      }
    }
    return false;
  }, []);

  const pushGarbage = useCallback(
    (count: number) => {
      if (!aliveRef.current || count <= 0) return;
      const b = boardRef.current;
      const hole = Math.floor(Math.random() * COLS);
      for (let i = 0; i < count; i++) {
        b.shift();
        const row = Array<string | null>(COLS).fill("#636e72");
        row[hole] = null;
        b.push(row);
      }
      if (pieceRef.current && collides(pieceRef.current)) {
        pieceRef.current.y = Math.max(0, pieceRef.current.y - count);
      }
    },
    [collides]
  );

  const resetGame = useCallback(
    (s: number) => {
      rngRef.current = makeSeededRng(s);
      boardRef.current = Array.from({ length: ROWS }, () =>
        Array<string | null>(COLS).fill(null)
      );
      pieceRef.current = spawnPiece();
      aliveRef.current = true;
      scoreRef.current = 0;
      linesRef.current = 0;
      savedRef.current = false;
      setScore(0);
      setLines(0);
      setAlive(true);
      setIncomingAlert(null);
      const initRivals: Record<
        string,
        { name: string; score: number; lines: number; alive: boolean }
      > = {};
      for (const p of players) {
        initRivals[p.id] = { name: p.name, score: 0, lines: 0, alive: true };
      }
      setRivals(initRivals);
    },
    [players, spawnPiece]
  );

  useEffect(() => {
    resetGame(seed);
  }, [resetGame, seed]);

  // Handle incoming garbage & rival stats
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "garbage") {
        const count = Number(pkt.data?.lines) || 0;
        if (count > 0 && aliveRef.current) {
          pushGarbage(count);
          setIncomingAlert(`💥 ${pkt.fromName} ส่งขยะมา +${count} แถว!`);
          window.setTimeout(() => setIncomingAlert(null), 2000);
        }
      } else if (pkt.action === "state") {
        const d = pkt.data as { score?: number; lines?: number; alive?: boolean };
        setRivals((prev) => {
          const next = {
            ...prev,
            [pkt.fromId]: {
              name: pkt.fromName,
              score: Number(d?.score) || 0,
              lines: Number(d?.lines) || 0,
              alive: Boolean(d?.alive),
            },
          };
          // Check if we're the last survivor in multiplayer
          if (matchId && aliveRef.current && Object.keys(next).length >= 2) {
            const othersAlive = Object.entries(next).some(
              ([uid, st]) => uid !== myId && st.alive
            );
            if (!othersAlive && !savedRef.current) {
              savedRef.current = true;
              void submitArcadeScore("tetris", scoreRef.current + 500, "win").then(
                () => onScoreSaved?.()
              );
            }
          }
          return next;
        });
      }
    });
  }, [matchId, myId, onScoreSaved, pushGarbage, subscribeEvent]);

  const lockPiece = useCallback(() => {
    const p = pieceRef.current;
    if (!p) return;
    const b = boardRef.current;
    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (!p.shape[r][c]) continue;
        const ny = p.y + r;
        const nx = p.x + c;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
          b[ny][nx] = p.color;
        }
      }
    }

    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (b[r].every(Boolean)) {
        b.splice(r, 1);
        b.unshift(Array<string | null>(COLS).fill(null));
        cleared += 1;
        r += 1;
      }
    }

    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] || cleared * 200;
      scoreRef.current += pts;
      linesRef.current += cleared;
      setScore(scoreRef.current);
      setLines(linesRef.current);
      if (matchId && cleared >= 2) {
        const garbage = cleared === 4 ? 4 : cleared - 1;
        sendEvent("garbage", { lines: garbage });
      }
    }

    const next = spawnPiece();
    if (collides(next)) {
      aliveRef.current = false;
      setAlive(false);
      pieceRef.current = null;
      sendEvent("state", {
        score: scoreRef.current,
        lines: linesRef.current,
        alive: false,
      });
      if (!savedRef.current && scoreRef.current > 0) {
        savedRef.current = true;
        void submitArcadeScore("tetris", scoreRef.current, "play").then(() =>
          onScoreSaved?.()
        );
      }
      return;
    }

    pieceRef.current = next;
    if (matchId) {
      sendEvent("state", {
        score: scoreRef.current,
        lines: linesRef.current,
        alive: true,
      });
    }
  }, [collides, matchId, onScoreSaved, sendEvent, spawnPiece]);

  const move = useCallback(
    (dx: number, dy: number) => {
      const p = pieceRef.current;
      if (!p || !aliveRef.current) return false;
      if (!collides(p, dx, dy)) {
        p.x += dx;
        p.y += dy;
        return true;
      }
      if (dy > 0) lockPiece();
      return false;
    },
    [collides, lockPiece]
  );

  const rotate = useCallback(() => {
    const p = pieceRef.current;
    if (!p || !aliveRef.current) return;
    const rotated = rotateMatrix(p.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(p, kick, 0, rotated)) {
        p.shape = rotated;
        p.x += kick;
        return;
      }
    }
  }, [collides]);

  const hardDrop = useCallback(() => {
    const p = pieceRef.current;
    if (!p || !aliveRef.current) return;
    while (!collides(p, 0, 1)) {
      p.y += 1;
      scoreRef.current += 2;
    }
    setScore(scoreRef.current);
    lockPiece();
  }, [collides, lockPiece]);

  // Keyboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!aliveRef.current) return;
      const k = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowdown", "arrowup", " "].includes(k)) {
        e.preventDefault();
      }
      if (k === "arrowleft" || k === "a") move(-1, 0);
      else if (k === "arrowright" || k === "d") move(1, 0);
      else if (k === "arrowdown" || k === "s") move(0, 1);
      else if (k === "arrowup" || k === "w" || k === "x") rotate();
      else if (k === " ") hardDrop();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hardDrop, move, rotate]);

  // Gravity tick + Canvas render
  useEffect(() => {
    const dropMs = Math.max(140, 520 - lines * 14);
    const interval = window.setInterval(() => {
      if (aliveRef.current) move(0, 1);
    }, dropMs);
    return () => window.clearInterval(interval);
  }, [lines, move]);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.fillStyle = "#16161a";
        ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
        ctx.strokeStyle = "#25252d";
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= COLS; x++) {
          ctx.beginPath();
          ctx.moveTo(x * CELL, 0);
          ctx.lineTo(x * CELL, ROWS * CELL);
          ctx.stroke();
        }
        for (let y = 0; y <= ROWS; y++) {
          ctx.beginPath();
          ctx.moveTo(0, y * CELL);
          ctx.lineTo(COLS * CELL, y * CELL);
          ctx.stroke();
        }

        const b = boardRef.current;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!b[r][c]) continue;
            ctx.fillStyle = b[r][c]!;
            ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
          }
        }

        const p = pieceRef.current;
        if (p) {
          // Ghost
          let gy = p.y;
          while (!collides({ ...p, y: gy }, 0, 1)) gy += 1;
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          for (let r = 0; r < p.shape.length; r++) {
            for (let c = 0; c < p.shape[r].length; c++) {
              if (p.shape[r][c]) {
                ctx.fillRect((p.x + c) * CELL + 1, (gy + r) * CELL + 1, CELL - 2, CELL - 2);
              }
            }
          }
          // Active piece
          ctx.fillStyle = p.color;
          for (let r = 0; r < p.shape.length; r++) {
            for (let c = 0; c < p.shape[r].length; c++) {
              if (p.shape[r][c]) {
                ctx.fillRect((p.x + c) * CELL + 1, (p.y + r) * CELL + 1, CELL - 2, CELL - 2);
              }
            }
          }
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [collides]);

  const rivalList = Object.entries({
    ...rivals,
    [myId]: { name: `${myName} (คุณ)`, score, lines, alive },
  }).sort((a, b) => Number(b[1].alive) - Number(a[1].alive) || b[1].score - a[1].score);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">คะแนน: {score}</span>
        <span>เคลียร์: {lines} แถว</span>
        {!matchId && (
          <button
            type="button"
            onClick={() => resetGame(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      {incomingAlert && (
        <p className="rounded-lg bg-rose-500/20 px-3 py-1 text-center text-xs font-bold text-rose-300">
          {incomingAlert}
        </p>
      )}

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:justify-center">
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={COLS * CELL}
            height={ROWS * CELL}
            className="rounded-xl border border-[#594d31] bg-[#16161a]"
          />
          {!alive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-black/75 p-3 text-center">
              <p className="text-base font-extrabold text-rose-400">GAME OVER</p>
              <p className="text-xs text-[#ffd43a]">{score} แต้ม</p>
            </div>
          )}
        </div>

        <div className="w-full space-y-2 sm:w-44">
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-2">
            <button type="button" onClick={() => move(-1, 0)} className="rounded-lg bg-[#262627] py-1.5 text-xs">
              ◀
            </button>
            <button type="button" onClick={() => move(1, 0)} className="rounded-lg bg-[#262627] py-1.5 text-xs">
              ▶
            </button>
            <button type="button" onClick={rotate} className="rounded-lg bg-[#262627] py-1.5 text-xs">
              ↻ หมุน
            </button>
            <button type="button" onClick={hardDrop} className="rounded-lg bg-[#ffd43a] py-1.5 text-xs font-bold text-[#272116]">
              ⬇ ลงสุด
            </button>
          </div>
          <p className="text-[10px] text-[#bab5a9]">
            ← → ย้าย · ↑ หมุน · Space ลงสุด · ลบ 2+ แถวส่งขยะแกล้งเพื่อน!
          </p>

          {rivalList.length > 1 && (
            <div className="rounded-xl border border-[#41403c] bg-[#262627] p-2 text-[11px]">
              <p className="mb-1 font-bold text-[#ffd43a]">ผู้เล่นในรอบนี้</p>
              {rivalList.map(([uid, r]) => (
                <div key={uid} className="flex justify-between">
                  <span className={r.alive ? "" : "text-[#bab5a9] line-through"}>
                    {r.alive ? "🟢" : "💀"} {r.name.slice(0, 10)}
                  </span>
                  <span className="font-bold text-[#ffd43a]">{r.score}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
