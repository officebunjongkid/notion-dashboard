"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Trash2 } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const WORDS = [
  "กาแฟเย็น",
  "ครัวซองต์",
  "แมว",
  "พิซซ่า",
  "โน้ตบุ๊ก",
  "โลโก้",
  "กีตาร์",
  "จรวด",
  "ร่ม",
  "จักรยาน",
  "ไอศกรีม",
  "ปลาหมึก",
  "กล้องถ่ายรูป",
  "ภูเขาไฟ",
  "ผีเสื้อ",
  "ซูชิ",
  "หุ่นยนต์",
  "ไมโครโฟน",
  "เค้กวันเกิด",
  "สายรุ้ง",
  "นาฬิกา",
  "เต็นท์",
  "รองเท้าผ้าใบ",
  "หมวกกันน็อก",
  "สับปะรด",
  "ไดโนเสาร์",
  "แว่นตากันแดด",
  "ชานมไข่มุก",
  "เป็ดยาง",
  "ปราสาท",
];

const PALETTE = [
  "#111111",
  "#ffffff",
  "#ff5252",
  "#ffd43a",
  "#61bc75",
  "#4b8bf5",
  "#a29bfe",
  "#ff9f43",
  "#8d5524",
];

interface GuessLog {
  id: string;
  name: string;
  text: string;
  correct?: boolean;
}

export function GarticGame({
  myId,
  myName,
  players,
  seed,
  subscribeEvent,
  sendEvent,
  onScoreSaved,
}: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const pendingStrokesRef = useRef<
    Array<[number, number, number, number, string, number]>
  >([]);
  const flushTimerRef = useRef<number | null>(null);
  const savedRef = useRef(false);

  const roster = players.length > 0 ? players : [{ id: myId, name: myName }];
  const totalRounds = Math.min(6, Math.max(3, roster.length));

  const [round, setRound] = useState(0);
  const [timeLeft, setTimeLeft] = useState(55);
  const [color, setColor] = useState("#111111");
  const [brushSize, setBrushSize] = useState(4);
  const [guess, setGuess] = useState("");
  const [logs, setLogs] = useState<GuessLog[]>([]);
  const [guessedIds, setGuessedIds] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<string, { name: string; pts: number }>>(() =>
    Object.fromEntries(roster.map((p) => [p.id, { name: p.name, pts: 0 }]))
  );
  const [finished, setFinished] = useState(false);

  const rng = makeSeededRng(seed + round * 31);
  const currentWord = WORDS[Math.floor(rng() * WORDS.length)];
  const drawer = roster[round % roster.length];
  const isDrawer = drawer.id === myId;
  const alreadyGuessed = guessedIds.includes(myId);

  const clearCanvasLocal = useCallback(() => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, cv.width, cv.height);
  }, []);

  const drawSegment = useCallback(
    (x1: number, y1: number, x2: number, y2: number, c: string, sz: number) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.strokeStyle = c;
      ctx.lineWidth = sz;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },
    []
  );

  useEffect(() => {
    clearCanvasLocal();
    setTimeLeft(55);
    setGuessedIds([]);
    setLogs([
      {
        id: `r-${round}`,
        name: "ระบบ",
        text: `รอบที่ ${round + 1}/${totalRounds} · ${drawer.name} เป็นคนวาด!`,
      },
    ]);
  }, [clearCanvasLocal, drawer.name, round, totalRounds]);

  // Timer per round
  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (round + 1 >= totalRounds) {
            setFinished(true);
            return 0;
          }
          setRound((r) => r + 1);
          return 55;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, round, totalRounds]);

  // Save final score
  useEffect(() => {
    if (!finished || savedRef.current) return;
    savedRef.current = true;
    const sorted = Object.entries(scores).sort((a, b) => b[1].pts - a[1].pts);
    const mine = scores[myId]?.pts ?? 0;
    if (mine > 0) {
      const won = sorted[0]?.[0] === myId;
      void submitArcadeScore("gartic", mine, won ? "win" : "play").then(() =>
        onScoreSaved?.()
      );
    }
  }, [finished, myId, onScoreSaved, scores]);

  // Incoming strokes & guesses
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "strokes") {
        const segs = pkt.data?.segs as
          | Array<[number, number, number, number, string, number]>
          | undefined;
        if (Array.isArray(segs)) {
          for (const [x1, y1, x2, y2, c, sz] of segs) {
            drawSegment(x1, y1, x2, y2, c || "#111", Number(sz) || 4);
          }
        }
      } else if (pkt.action === "stroke") {
        const d = pkt.data as {
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          color: string;
          size: number;
        };
        if (typeof d?.x1 === "number") {
          drawSegment(d.x1, d.y1, d.x2, d.y2, d.color || "#111", Number(d.size) || 4);
        }
      } else if (pkt.action === "clear") {
        clearCanvasLocal();
      } else if (pkt.action === "guess") {
        const text = String(pkt.data?.text ?? "").trim();
        const correct = Boolean(pkt.data?.correct);
        const pts = Number(pkt.data?.pts) || 0;
        if (correct) {
          setGuessedIds((prev) =>
            prev.includes(pkt.fromId) ? prev : [...prev, pkt.fromId]
          );
          setScores((prev) => ({
            ...prev,
            [pkt.fromId]: {
              name: pkt.fromName,
              pts: (prev[pkt.fromId]?.pts ?? 0) + pts,
            },
            [drawer.id]: {
              name: drawer.name,
              pts: (prev[drawer.id]?.pts ?? 0) + 35,
            },
          }));
        }
        setLogs((prev) => [
          ...prev.slice(-30),
          {
            id: `${Date.now()}-${Math.random()}`,
            name: pkt.fromName,
            text: correct ? "🎉 ทายถูกแล้ว!" : text,
            correct,
          },
        ]);
      }
    });
  }, [clearCanvasLocal, drawSegment, drawer.id, drawer.name, myId, subscribeEvent]);

  const flushStrokes = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (pendingStrokesRef.current.length === 0) return;
    const batch = pendingStrokesRef.current.splice(0, 60);
    sendEvent("strokes", { segs: batch });
  }, [sendEvent]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * cv.width) / r.width,
      y: ((e.clientY - r.top) * cv.height) / r.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawer || finished) return;
    drawingRef.current = true;
    lastPtRef.current = getPos(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !isDrawer || !lastPtRef.current) return;
    const pt = getPos(e);
    const dx = pt.x - lastPtRef.current.x;
    const dy = pt.y - lastPtRef.current.y;
    if (dx * dx + dy * dy < 9) return; // skip sub-3px jitter
    drawSegment(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y, color, brushSize);
    pendingStrokesRef.current.push([
      Math.round(lastPtRef.current.x),
      Math.round(lastPtRef.current.y),
      Math.round(pt.x),
      Math.round(pt.y),
      color,
      brushSize,
    ]);
    if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(flushStrokes, 110);
    }
    lastPtRef.current = pt;
  }

  function handlePointerUp() {
    drawingRef.current = false;
    lastPtRef.current = null;
    flushStrokes();
  }

  function submitGuess(e: React.FormEvent) {
    e.preventDefault();
    const text = guess.trim();
    if (!text || isDrawer || alreadyGuessed || finished) return;
    const correct = text.toLowerCase() === currentWord.toLowerCase();
    const pts = correct ? Math.max(40, 100 - guessedIds.length * 20) : 0;
    if (correct) {
      setGuessedIds((prev) => [...prev, myId]);
      setScores((prev) => ({
        ...prev,
        [myId]: { name: myName, pts: (prev[myId]?.pts ?? 0) + pts },
        [drawer.id]: {
          name: drawer.name,
          pts: (prev[drawer.id]?.pts ?? 0) + 35,
        },
      }));
    }
    setLogs((prev) => [
      ...prev.slice(-30),
      {
        id: `${Date.now()}-${Math.random()}`,
        name: myName,
        text: correct ? `🎉 ทายถูก! (+${pts})` : text,
        correct,
      },
    ]);
    sendEvent("guess", { text: correct ? "" : text, correct, pts });
    setGuess("");
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1].pts - a[1].pts);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#ffd43a]">
          {finished
            ? `🏆 จบเกม! ผู้ชนะ: ${ranked[0]?.[1].name ?? ""}`
            : isDrawer
            ? `🎨 คำที่ต้องวาด: "${currentWord}"`
            : `🤔 ทายคำ (${currentWord.length} ตัวอักษร) · ${drawer.name} กำลังวาด`}
        </span>
        <span className="rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]">
          ⏱ {timeLeft}s · รอบ {round + 1}/{totalRounds}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={480}
        height={260}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`w-full touch-none rounded-xl border border-[#594d31] bg-[#fffdf7] ${
          isDrawer ? "cursor-crosshair" : "cursor-default"
        }`}
      />

      {isDrawer && !finished && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-5 w-5 rounded-full border-2 ${
                  color === c ? "border-[#ffd43a] scale-110" : "border-[#41403c]"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {[3, 6, 12].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setBrushSize(sz)}
                className={`rounded px-2 py-0.5 text-[10px] ${
                  brushSize === sz
                    ? "bg-[#ffd43a] font-bold text-[#272116]"
                    : "bg-[#262627] text-[#bab5a9]"
                }`}
              >
                {sz}px
              </button>
            ))}
            <button
              type="button"
              onClick={() => setColor("#fffdf7")}
              className="rounded bg-[#262627] p-1 text-[#bab5a9]"
              title="ยางลบ"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                clearCanvasLocal();
                sendEvent("clear");
              }}
              className="rounded bg-[#262627] p-1 text-rose-400"
              title="ล้างกระดาน"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Guess log + input */}
      <div className="max-h-24 space-y-0.5 overflow-y-auto rounded-lg bg-[#262627] p-2 text-[11px]">
        {logs.map((l) => (
          <p key={l.id} className={l.correct ? "font-bold text-emerald-400" : ""}>
            <b className="text-[#ffd43a]">{l.name}:</b> {l.text}
          </p>
        ))}
      </div>

      {!isDrawer && !finished && (
        <form onSubmit={submitGuess} className="flex gap-1.5">
          <input
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            disabled={alreadyGuessed}
            placeholder={alreadyGuessed ? "คุณทายถูกแล้ว! รอรอบถัดไป…" : "พิมพ์คำตอบแล้วกด Enter…"}
            className="min-w-0 flex-1 rounded-lg border border-[#41403c] bg-[#262627] px-2.5 py-1.5 text-xs text-[#f8f3e8]"
          />
          <button
            type="submit"
            disabled={alreadyGuessed || !guess.trim()}
            className="rounded-lg bg-[#ffd43a] px-3 py-1.5 text-xs font-bold text-[#272116] disabled:opacity-40"
          >
            ทาย
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {ranked.map(([uid, s], i) => (
          <span key={uid} className="rounded-full bg-[#262627] px-2 py-0.5 font-bold">
            {i === 0 ? "🥇" : ""} {s.name}: {s.pts}
          </span>
        ))}
      </div>
    </div>
  );
}
