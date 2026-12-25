"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const W = 440;
const H = 280;
const PIPE_W = 42;
const GAP = 84;
const SPEED = 2.4;
const GRAVITY = 0.32;
const FLAP = -5.6;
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

interface GhostBird {
  id: string;
  name: string;
  y: number;
  score: number;
  alive: boolean;
  color: string;
}

function generatePipes(seed: number) {
  const rng = makeSeededRng(seed);
  return Array.from({ length: 60 }, (_, i) => ({
    x: 280 + i * 165,
    gapY: 46 + Math.floor(rng() * (H - GAP - 92)),
  }));
}

export function FlappyRaceGame({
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
  const pipesRef = useRef(generatePipes(seed));
  const birdYRef = useRef(H / 2);
  const birdVyRef = useRef(0);
  const scrollXRef = useRef(0);
  const aliveRef = useRef(true);
  const scoreRef = useRef(0);
  const lastSendRef = useRef(0);
  const savedRef = useRef(false);
  const ghostsRef = useRef<Map<string, GhostBird>>(new Map());

  const [score, setScore] = useState(0);
  const [alive, setAlive] = useState(true);
  const [standings, setStandings] = useState<GhostBird[]>([]);

  const initRace = useCallback(
    (s: number) => {
      pipesRef.current = generatePipes(s);
      birdYRef.current = H / 2;
      birdVyRef.current = 0;
      scrollXRef.current = 0;
      aliveRef.current = true;
      scoreRef.current = 0;
      savedRef.current = false;
      setScore(0);
      setAlive(true);
      const map = new Map<string, GhostBird>();
      players.forEach((p, i) => {
        if (p.id !== myId) {
          map.set(p.id, {
            id: p.id,
            name: p.name,
            y: H / 2,
            score: 0,
            alive: true,
            color: COLORS[(i + 1) % COLORS.length],
          });
        }
      });
      ghostsRef.current = map;
      setStandings([
        { id: myId, name: myName, y: H / 2, score: 0, alive: true, color: "#ffd43a" },
        ...Array.from(map.values()),
      ]);
    },
    [myId, myName, players]
  );

  useEffect(() => {
    initRace(seed);
  }, [initRace, seed]);

  const flap = useCallback(() => {
    if (!aliveRef.current) return;
    birdVyRef.current = FLAP;
  }, []);

  // Remote bird positions
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "bird") {
        const d = pkt.data as { y?: number; score?: number; alive?: boolean };
        const prev = ghostsRef.current.get(pkt.fromId);
        ghostsRef.current.set(pkt.fromId, {
          id: pkt.fromId,
          name: pkt.fromName,
          y: Number(d?.y) || H / 2,
          score: Number(d?.score) || 0,
          alive: Boolean(d?.alive),
          color: prev?.color || COLORS[ghostsRef.current.size % COLORS.length],
        });
      }
    });
  }, [myId, subscribeEvent]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flap]);

  useEffect(() => {
    let raf = 0;
    let frame = 0;
    let lastT = performance.now();

    const loop = (t: number) => {
      const dtScale = Math.min(2.5, Math.max(0.25, (t - lastT) / 16.6667));
      lastT = t;
      if (aliveRef.current) {
        birdVyRef.current += GRAVITY * dtScale;
        birdYRef.current += birdVyRef.current * dtScale;
        scrollXRef.current += SPEED * dtScale;

        const bx = 95;
        const by = birdYRef.current;
        let passed = 0;
        let hit = by < 10 || by > H - 10;

        for (const p of pipesRef.current) {
          const px = p.x - scrollXRef.current;
          if (px + PIPE_W < bx) passed += 1;
          if (bx + 10 > px && bx - 10 < px + PIPE_W) {
            if (by - 10 < p.gapY || by + 10 > p.gapY + GAP) hit = true;
          }
        }

        if (passed !== scoreRef.current) {
          scoreRef.current = passed;
          setScore(passed);
        }

        if (hit) {
          aliveRef.current = false;
          setAlive(false);
          if (matchId) {
            sendEvent("bird", {
              y: Math.round(birdYRef.current),
              score: scoreRef.current,
              alive: false,
            });
          }
          if (!savedRef.current && scoreRef.current > 0) {
            savedRef.current = true;
            const othersBest = Math.max(
              0,
              ...Array.from(ghostsRef.current.values()).map((g) => g.score)
            );
            const won =
              matchId &&
              ghostsRef.current.size > 0 &&
              scoreRef.current >= othersBest;
            void submitArcadeScore(
              "flappy",
              scoreRef.current,
              won ? "win" : "play"
            ).then(() => onScoreSaved?.());
          }
        } else if (matchId && t - lastSendRef.current > 130) {
          lastSendRef.current = t;
          sendEvent("bird", {
            y: Math.round(birdYRef.current),
            score: scoreRef.current,
            alive: true,
          });
        }
      }

      frame += 1;
      if (frame % 15 === 0) {
        setStandings(
          [
            {
              id: myId,
              name: `${myName} (คุณ)`,
              y: birdYRef.current,
              score: scoreRef.current,
              alive: aliveRef.current,
              color: "#ffd43a",
            },
            ...Array.from(ghostsRef.current.values()),
          ].sort((a, b) => Number(b.alive) - Number(a.alive) || b.score - a.score)
        );
      }

      // Draw
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "#1c2541");
        grad.addColorStop(1, "#3a506b");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Pipes
        for (const p of pipesRef.current) {
          const px = p.x - scrollXRef.current;
          if (px < -PIPE_W || px > W + 20) continue;
          ctx.fillStyle = "#52b788";
          ctx.fillRect(px, 0, PIPE_W, p.gapY);
          ctx.fillRect(px, p.gapY + GAP, PIPE_W, H - (p.gapY + GAP));
          ctx.fillStyle = "#2d6a4f";
          ctx.fillRect(px - 3, p.gapY - 12, PIPE_W + 6, 12);
          ctx.fillRect(px - 3, p.gapY + GAP, PIPE_W + 6, 12);
        }

        // Ghost teammate birds
        for (const g of ghostsRef.current.values()) {
          if (!g.alive) continue;
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(95, g.y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "700 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff";
          ctx.fillText(g.name.slice(0, 8), 95, g.y - 13);
          ctx.globalAlpha = 1;
        }

        // My bird
        ctx.fillStyle = aliveRef.current ? "#ffd43a" : "#ff6b81";
        ctx.beginPath();
        ctx.arc(95, birdYRef.current, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#272116";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(99, birdYRef.current - 3, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(100, birdYRef.current - 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff9f43";
        ctx.fillRect(104, birdYRef.current - 1, 6, 4);
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [matchId, myId, myName, onScoreSaved, sendEvent]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          {alive ? `🐤 คะแนน: ${score}` : `💥 ชนท่อ! ได้ ${score} คะแนน`}
        </span>
        {!matchId && (
          <button
            type="button"
            onClick={() => initRace(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onPointerDown={flap}
        className="mx-auto w-full max-w-[440px] cursor-pointer touch-none rounded-xl border border-[#594d31]"
      />

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {standings.map((s) => (
          <span
            key={s.id}
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              s.alive ? "bg-[#262627]" : "bg-[#262627]/40 text-[#bab5a9] line-through"
            }`}
          >
            <span style={{ color: s.color }}>●</span> {s.name}: {s.score}
          </span>
        ))}
      </div>
      <p className="text-[10px] text-[#bab5a9]">
        คลิก / แตะจอ หรือกด Space / ↑ เพื่อกระโดดลอดท่อ (ด่านเดียวกันกับเพื่อนทุกคน!)
      </p>
    </div>
  );
}
