"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const W = 520;
const H = 280;
const GRAVITY = 0.22;
const COLORS = [
  "#ffd43a",
  "#ff6b81",
  "#70a1ff",
  "#7bed9f",
  "#ffa502",
  "#eccc68",
  "#a29bfe",
  "#ff9ff3",
];

type Weapon = "bazooka" | "grenade";

interface Worm {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  hp: number;
  face: 1 | -1;
  angle: number; // degrees 0..85 upward
  isBot?: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  weapon: Weapon;
  bounces: number;
  ttl: number;
}

function generateTerrain(seed: number): Float32Array {
  const rng = makeSeededRng(seed);
  const heights = new Float32Array(W);
  const f1 = 0.012 + rng() * 0.008;
  const f2 = 0.03 + rng() * 0.015;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  for (let x = 0; x < W; x++) {
    const hill =
      175 + Math.sin(x * f1 + p1) * 42 + Math.sin(x * f2 + p2) * 18;
    heights[x] = Math.max(105, Math.min(H - 28, hill));
  }
  return heights;
}

export function WormsGame({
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
  const terrainRef = useRef<Float32Array>(generateTerrain(seed));
  const wormsRef = useRef<Worm[]>([]);
  const projRef = useRef<Projectile | null>(null);
  const explosionRef = useRef<{ x: number; y: number; r: number; t: number } | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const chargingRef = useRef(false);
  const powerRef = useRef(0);
  const lastMoveSentRef = useRef(0);
  const turnIdxRef = useRef(0);
  const windRef = useRef(0);
  const weaponRef = useRef<Weapon>("bazooka");
  const winnerRef = useRef<Worm | null>(null);
  const savedRef = useRef(false);

  const [turnIdx, setTurnIdx] = useState(0);
  const [wind, setWind] = useState(0);
  const [weapon, setWeapon] = useState<Weapon>("bazooka");
  const [powerUi, setPowerUi] = useState(0);
  const [winner, setWinner] = useState<Worm | null>(null);
  const [hpList, setHpList] = useState<Array<{ id: string; name: string; hp: number; color: string }>>([]);

  const syncHud = useCallback(() => {
    setHpList(
      wormsRef.current.map((w) => ({
        id: w.id,
        name: w.name,
        hp: w.hp,
        color: w.color,
      }))
    );
  }, []);

  const initMatch = useCallback(
    (s: number) => {
      const terrain = generateTerrain(s);
      terrainRef.current = terrain;
      const rng = makeSeededRng(s + 99);
      const roster =
        players.length >= 2
          ? players.slice(0, 8).map((p) => ({ ...p, isBot: false }))
          : [
              { id: myId, name: myName, isBot: false },
              { id: "bot-1", name: "🤖 บอทหนอน", isBot: true },
            ];
      const spacing = Math.floor((W - 80) / Math.max(1, roster.length - 1));
      wormsRef.current = roster.map((p, i) => {
        const x = Math.max(36, Math.min(W - 36, 40 + i * spacing));
        return {
          id: p.id,
          name: p.name,
          color: COLORS[i % COLORS.length],
          x,
          y: terrain[Math.round(x)] - 8,
          hp: 100,
          face: i % 2 === 0 ? 1 : -1,
          angle: 45,
          isBot: p.isBot,
        };
      });
      const initWind = Math.round((rng() - 0.5) * 14) / 100;
      windRef.current = initWind;
      setWind(initWind);
      turnIdxRef.current = 0;
      setTurnIdx(0);
      projRef.current = null;
      explosionRef.current = null;
      winnerRef.current = null;
      setWinner(null);
      savedRef.current = false;
      syncHud();
    },
    [myId, myName, players, syncHud]
  );

  useEffect(() => {
    initMatch(seed);
  }, [initMatch, seed]);

  const advanceTurn = useCallback(
    (nextWind?: number) => {
      const alive = wormsRef.current.filter((w) => w.hp > 0);
      if (alive.length <= 1) {
        const win = alive[0] ?? null;
        winnerRef.current = win;
        setWinner(win);
        if (win && win.id === myId && !savedRef.current) {
          savedRef.current = true;
          void submitArcadeScore("worms", win.hp, "win").then(() => onScoreSaved?.());
        }
        return;
      }
      let next = (turnIdxRef.current + 1) % wormsRef.current.length;
      for (let i = 0; i < wormsRef.current.length; i++) {
        if (wormsRef.current[next].hp > 0) break;
        next = (next + 1) % wormsRef.current.length;
      }
      turnIdxRef.current = next;
      setTurnIdx(next);
      if (typeof nextWind === "number") {
        windRef.current = nextWind;
        setWind(nextWind);
      }
    },
    [myId, onScoreSaved]
  );

  const launchProjectile = useCallback(
    (
      shooter: Worm,
      angleDeg: number,
      powerPct: number,
      wpn: Weapon,
      nextWind: number
    ) => {
      const rad = (angleDeg * Math.PI) / 180;
      const speed = 3.2 + (powerPct / 100) * 8.2;
      projRef.current = {
        x: shooter.x + shooter.face * 10,
        y: shooter.y - 10,
        vx: Math.cos(rad) * speed * shooter.face,
        vy: -Math.sin(rad) * speed,
        weapon: wpn,
        bounces: 0,
        ttl: 180,
      };
      // store nextWind on projectile via ref
      windRef.current = nextWind;
    },
    []
  );

  const fireMyShot = useCallback(() => {
    const active = wormsRef.current[turnIdxRef.current];
    if (!active || active.id !== myId || projRef.current || winnerRef.current) return;
    const pwr = Math.max(15, Math.min(100, powerRef.current || 55));
    const nextWind = Math.round((Math.random() - 0.5) * 14) / 100;
    const wpn = weaponRef.current;
    powerRef.current = 0;
    setPowerUi(0);
    chargingRef.current = false;
    launchProjectile(active, active.angle, pwr, wpn, nextWind);
    sendEvent("fire", {
      id: active.id,
      x: Math.round(active.x),
      face: active.face,
      angle: active.angle,
      power: pwr,
      weapon: wpn,
      nextWind,
    });
  }, [launchProjectile, myId, sendEvent]);

  // Bot turn automation in solo mode
  useEffect(() => {
    const active = wormsRef.current[turnIdx];
    if (!active?.isBot || active.hp <= 0 || winner) return;
    const target = wormsRef.current.find((w) => !w.isBot && w.hp > 0);
    if (!target) return;
    const id = window.setTimeout(() => {
      if (projRef.current || winnerRef.current) return;
      active.face = target.x >= active.x ? 1 : -1;
      const dist = Math.abs(target.x - active.x);
      const angle = 42 + Math.round((Math.random() - 0.5) * 14);
      const power = Math.max(25, Math.min(95, Math.round(dist * 0.19 + (Math.random() - 0.5) * 14)));
      active.angle = angle;
      const nextWind = Math.round((Math.random() - 0.5) * 14) / 100;
      launchProjectile(active, angle, power, Math.random() > 0.4 ? "bazooka" : "grenade", nextWind);
    }, 900);
    return () => window.clearTimeout(id);
  }, [launchProjectile, turnIdx, winner]);

  // Incoming multiplayer events
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "move") {
        const d = pkt.data as { id?: string; x?: number; face?: 1 | -1; angle?: number };
        const w = wormsRef.current.find((u) => u.id === d?.id);
        if (w && typeof d.x === "number") {
          w.x = Math.max(16, Math.min(W - 16, d.x));
          w.y = terrainRef.current[Math.round(w.x)] - 8;
          if (d.face === 1 || d.face === -1) w.face = d.face;
          if (typeof d.angle === "number") w.angle = d.angle;
        }
      } else if (pkt.action === "fire") {
        const d = pkt.data as {
          id?: string;
          x?: number;
          face?: 1 | -1;
          angle?: number;
          power?: number;
          weapon?: Weapon;
          nextWind?: number;
        };
        const shooter = wormsRef.current.find((u) => u.id === d?.id);
        if (!shooter) return;
        if (typeof d.x === "number") {
          shooter.x = Math.max(16, Math.min(W - 16, d.x));
          shooter.y = terrainRef.current[Math.round(shooter.x)] - 8;
        }
        if (d.face === 1 || d.face === -1) shooter.face = d.face;
        if (typeof d.angle === "number") shooter.angle = d.angle;
        launchProjectile(
          shooter,
          shooter.angle,
          Number(d.power) || 55,
          d.weapon === "grenade" ? "grenade" : "bazooka",
          typeof d.nextWind === "number" ? d.nextWind : 0
        );
      }
    });
  }, [launchProjectile, myId, subscribeEvent]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) {
        e.preventDefault();
      }
      if (k === " ") {
        const active = wormsRef.current[turnIdxRef.current];
        if (active?.id === myId && !projRef.current && !winnerRef.current) {
          chargingRef.current = true;
        }
        return;
      }
      keysRef.current[k] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === " " && chargingRef.current) {
        fireMyShot();
        return;
      }
      keysRef.current[k] = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [fireMyShot, myId]);

  // Physics + Render Loop
  useEffect(() => {
    let raf = 0;

    const explode = (ex: number, ey: number) => {
      const R = 28;
      explosionRef.current = { x: ex, y: ey, r: R, t: performance.now() };
      const terrain = terrainRef.current;
      for (let x = Math.max(0, Math.floor(ex - R)); x < Math.min(W, Math.ceil(ex + R)); x++) {
        const dx = x - ex;
        const dy = Math.sqrt(Math.max(0, R * R - dx * dx));
        const craterBottom = ey + dy;
        if (craterBottom > terrain[x]) {
          terrain[x] = Math.min(H - 6, craterBottom);
        }
      }
      for (const w of wormsRef.current) {
        if (w.hp <= 0) continue;
        const dist = Math.hypot(w.x - ex, w.y - ey);
        if (dist < R + 22) {
          const dmg = Math.max(8, Math.round((1 - dist / (R + 24)) * 48));
          w.hp = Math.max(0, w.hp - dmg);
          const push = w.x >= ex ? 1 : -1;
          w.x = Math.max(16, Math.min(W - 16, w.x + push * Math.round(dmg * 0.4)));
        }
        w.y = terrain[Math.round(w.x)] - 8;
        if (w.y >= H - 14) w.hp = 0;
      }
      projRef.current = null;
      syncHud();
      advanceTurn(windRef.current);
      setWind(windRef.current);
    };

    let lastT = performance.now();
    const loop = (t: number) => {
      const dtScale = Math.min(2.5, Math.max(0.25, (t - lastT) / 16.6667));
      lastT = t;
      const active = wormsRef.current[turnIdxRef.current];
      const keys = keysRef.current;

      // Active player movement / aiming
      if (active && active.id === myId && !projRef.current && !winnerRef.current) {
        let moved = false;
        if (keys.arrowleft || keys.a) {
          active.face = -1;
          active.x = Math.max(16, active.x - 1.6 * dtScale);
          moved = true;
        }
        if (keys.arrowright || keys.d) {
          active.face = 1;
          active.x = Math.min(W - 16, active.x + 1.6 * dtScale);
          moved = true;
        }
        if (keys.arrowup || keys.w) {
          active.angle = Math.min(85, active.angle + 1.5 * dtScale);
          moved = true;
        }
        if (keys.arrowdown || keys.s) {
          active.angle = Math.max(5, active.angle - 1.5 * dtScale);
          moved = true;
        }
        if (moved) {
          active.y = terrainRef.current[Math.round(active.x)] - 8;
          if (t - lastMoveSentRef.current > 120) {
            lastMoveSentRef.current = t;
            sendEvent("move", {
              id: active.id,
              x: Math.round(active.x),
              face: active.face,
              angle: Math.round(active.angle),
            });
          }
        }
        if (chargingRef.current) {
          powerRef.current = Math.min(100, powerRef.current + 1.8 * dtScale);
          setPowerUi(Math.round(powerRef.current));
          if (powerRef.current >= 100) fireMyShot();
        }
      }

      // Projectile physics
      const p = projRef.current;
      if (p) {
        p.ttl -= dtScale;
        if (p.weapon === "bazooka") p.vx += windRef.current * 0.14 * dtScale;
        p.vy += GRAVITY * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;

        const outOfBounds = p.x < -10 || p.x > W + 10 || p.y > H + 10;
        if (outOfBounds || p.ttl <= 0) {
          if (p.ttl <= 0 && !outOfBounds) explode(p.x, p.y);
          else {
            projRef.current = null;
            advanceTurn(windRef.current);
            setWind(windRef.current);
          }
        } else {
          const xi = Math.max(0, Math.min(W - 1, Math.round(p.x)));
          const hitTerrain = p.y >= terrainRef.current[xi];
          const hitWorm = wormsRef.current.some(
            (w) => w.hp > 0 && Math.hypot(w.x - p.x, w.y - p.y) < 11
          );
          if (hitWorm || (hitTerrain && (p.weapon === "bazooka" || p.bounces >= 2))) {
            explode(p.x, p.y);
          } else if (hitTerrain && p.weapon === "grenade") {
            p.y = terrainRef.current[xi] - 2;
            p.vy = -Math.abs(p.vy) * 0.52;
            p.vx *= 0.72;
            p.bounces += 1;
          }
        }
      }

      // Draw
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        // Sky gradient
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "#171c2b");
        grad.addColorStop(1, "#2f2c3f");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Terrain
        const terrain = terrainRef.current;
        ctx.fillStyle = "#5c3d2e";
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x < W; x++) ctx.lineTo(x, terrain[x]);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        // Grass cap
        ctx.strokeStyle = "#6ab04c";
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x < W; x++) {
          if (x === 0) ctx.moveTo(x, terrain[x]);
          else ctx.lineTo(x, terrain[x]);
        }
        ctx.stroke();

        // Worms
        for (const w of wormsRef.current) {
          if (w.hp <= 0) continue;
          const isTurn = wormsRef.current[turnIdxRef.current]?.id === w.id;
          // Body
          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.ellipse(w.x, w.y, 7, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isTurn ? "#ffffff" : "#222";
          ctx.lineWidth = isTurn ? 2 : 1.5;
          ctx.stroke();
          // Eye
          ctx.fillStyle = "#111";
          ctx.fillRect(w.x + w.face * 2, w.y - 4, 2.5, 2.5);

          // Aim reticle for active worm
          if (isTurn && !projRef.current) {
            const rad = (w.angle * Math.PI) / 180;
            const ax = w.x + Math.cos(rad) * 26 * w.face;
            const ay = w.y - 6 - Math.sin(rad) * 26;
            ctx.strokeStyle = "#ffd43a";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(w.x, w.y - 6);
            ctx.lineTo(ax, ay);
            ctx.stroke();
            ctx.fillStyle = "#ffd43a";
            ctx.beginPath();
            ctx.arc(ax, ay, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          // Name + HP bar
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff";
          ctx.fillText(w.name.slice(0, 10), w.x, w.y - 22);
          ctx.fillStyle = "#222";
          ctx.fillRect(w.x - 16, w.y - 18, 32, 4);
          ctx.fillStyle = w.hp > 40 ? "#61bc75" : "#f07d8d";
          ctx.fillRect(w.x - 16, w.y - 18, (32 * w.hp) / 100, 4);
        }

        // Projectile
        if (projRef.current) {
          ctx.fillStyle = projRef.current.weapon === "bazooka" ? "#ff9f43" : "#7bed9f";
          ctx.beginPath();
          ctx.arc(projRef.current.x, projRef.current.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Explosion flash
        if (explosionRef.current && t - explosionRef.current.t < 320) {
          const alpha = 1 - (t - explosionRef.current.t) / 320;
          ctx.fillStyle = `rgba(255, 190, 60, ${alpha})`;
          ctx.beginPath();
          ctx.arc(
            explosionRef.current.x,
            explosionRef.current.y,
            explosionRef.current.r * (1.2 - alpha * 0.4),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [advanceTurn, fireMyShot, myId, sendEvent, syncHud]);

  const activeWorm = wormsRef.current[turnIdx];
  const isMyTurn = activeWorm?.id === myId && !winner;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#ffd43a]">
          {winner
            ? `🏆 ${winner.name} ชนะ!`
            : isMyTurn
            ? `🎯 ตาคุณ! (${activeWorm.angle}°)`
            : `⏳ ตา ${activeWorm?.name ?? "…"}`}
        </span>
        <span className="rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px] text-[#bab5a9]">
          💨 ลม: {wind === 0 ? "นิ่ง" : wind > 0 ? `→ ${Math.round(wind * 100)}` : `← ${Math.round(-wind * 100)}`}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="w-full rounded-xl border border-[#594d31] bg-[#171c2b]"
      />

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(
            [
              ["bazooka", "🚀 บาซูก้า"],
              ["grenade", "💣 ระเบิดมือ"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                weaponRef.current = id;
                setWeapon(id);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                weapon === id
                  ? "bg-[#ffd43a] text-[#272116]"
                  : "bg-[#262627] text-[#bab5a9]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {isMyTurn && (
            <button
              type="button"
              onPointerDown={() => {
                chargingRef.current = true;
              }}
              onPointerUp={fireMyShot}
              onPointerLeave={() => {
                if (chargingRef.current) fireMyShot();
              }}
              className="rounded-full bg-rose-500 px-4 py-1 text-xs font-bold text-white hover:bg-rose-600"
            >
              🔥 กดค้างยิง {powerUi > 0 ? `(${powerUi}%)` : ""}
            </button>
          )}
          {!matchId && (
            <button
              type="button"
              onClick={() => initMatch(Date.now())}
              className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-3 py-1 text-[11px] text-[#f8f3e8]"
            >
              <RotateCcw className="h-3 w-3" />
              เริ่มใหม่
            </button>
          )}
        </div>
      </div>

      {isMyTurn && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:hidden">
          {(
            [
              ["arrowleft", "◀ เดินซ้าย"],
              ["arrowright", "เดินขวา ▶"],
              ["arrowup", "▲ องศาขึ้น"],
              ["arrowdown", "▼ องศาลง"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onPointerDown={() => {
                keysRef.current[key] = true;
              }}
              onPointerUp={() => {
                keysRef.current[key] = false;
              }}
              onPointerLeave={() => {
                keysRef.current[key] = false;
              }}
              className="rounded-lg border border-[#41403c] bg-[#262627] px-2.5 py-1.5 text-[11px] font-bold text-[#f8f3e8] select-none active:bg-[#ffd43a] active:text-[#272116]"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <p className="text-[10px] text-[#bab5a9]">
        ← → เดิน · ↑ ↓ ปรับองศา · กด Space ค้าง (หรือปุ่มแดง) ชาร์จแรงยิง
      </p>

      <div className="flex flex-wrap gap-1.5">
        {hpList.map((w) => (
          <span
            key={w.id}
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              w.hp > 0 ? "bg-[#262627] text-[#f8f3e8]" : "bg-[#262627]/40 text-[#bab5a9] line-through"
            }`}
          >
            <span style={{ color: w.color }}>●</span> {w.name}: {w.hp}
          </span>
        ))}
      </div>
    </div>
  );
}
