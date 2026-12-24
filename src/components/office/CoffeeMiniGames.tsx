"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, RotateCcw, Swords, Trophy, Users, X } from "lucide-react";

export type MiniGameId = "catch" | "ox" | "memory" | "leaderboard";

export type GamePacket =
  | {
      type: "ox-challenge";
      matchId: string;
      fromId: string;
      fromName: string;
      toId: string; // userId or "all"
    }
  | {
      type: "ox-accept";
      matchId: string;
      fromId: string;
      fromName: string;
      toId: string;
    }
  | {
      type: "ox-move";
      matchId: string;
      fromId: string;
      idx: number;
      mark: "X" | "O";
    }
  | {
      type: "ox-rematch";
      matchId: string;
      fromId: string;
      nextMatchId: string;
    }
  | {
      type: "catch-invite";
      matchId: string;
      fromId: string;
      fromName: string;
      toId: string;
    }
  | {
      type: "catch-join";
      matchId: string;
      fromId: string;
      fromName: string;
    }
  | {
      type: "catch-start";
      matchId: string;
      fromId: string;
      fromName: string;
      startAt: number;
    }
  | {
      type: "catch-score";
      matchId: string;
      fromId: string;
      fromName: string;
      score: number;
      done: boolean;
    }
  | {
      type: "memory-invite";
      matchId: string;
      fromId: string;
      fromName: string;
      toId: string;
    }
  | {
      type: "memory-join";
      matchId: string;
      fromId: string;
      fromName: string;
    }
  | {
      type: "memory-start";
      matchId: string;
      fromId: string;
      fromName: string;
      icons: string[];
    }
  | {
      type: "memory-progress";
      matchId: string;
      fromId: string;
      fromName: string;
      pairs: number;
      moves: number;
      done: boolean;
      sec: number;
    };

async function submitOfficeScore(
  game: "catch" | "ox" | "memory",
  score: number,
  detail = ""
) {
  try {
    await fetch("/api/office/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game, score, detail }),
    });
  } catch {
    // Ignore transient network errors
  }
}

export interface OnlinePeerBrief {
  id: string;
  name: string;
}

interface CoffeeMiniGamesProps {
  initialGame: MiniGameId;
  initialInvite?: GamePacket | null;
  myId: string;
  myName: string;
  onlinePeers: OnlinePeerBrief[];
  sendGamePacket: (pkt: GamePacket) => void;
  registerListener: (fn: ((pkt: GamePacket) => void) | null) => void;
  onClose: () => void;
}

function makeMatchId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ==================== 1. COFFEE CATCH (SOLO + LIVE BATTLE) ====================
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

function CoffeeCatchGame({
  myId,
  myName,
  sendGamePacket,
  lastPacket,
  initialInvite,
}: {
  myId: string;
  myName: string;
  sendGamePacket: (pkt: GamePacket) => void;
  lastPacket: GamePacket | null;
  initialInvite?: GamePacket | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [lobbyHost, setLobbyHost] = useState(false);
  const [lobbyPlayers, setLobbyPlayers] = useState<Record<string, string>>({});
  const [inLobby, setInLobby] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [leaderboard, setLeaderboard] = useState<
    Record<string, { name: string; score: number; done: boolean }>
  >({});
  const [best, setBest] = useState(() => {
    try {
      return Number(window.localStorage.getItem("bjk_coffee_catch_best") || 0) || 0;
    } catch {
      return 0;
    }
  });

  const matchIdRef = useRef<string | null>(null);
  matchIdRef.current = matchId;

  const stateRef = useRef({
    trayX: 160,
    keys: { left: false, right: false },
    items: [] as FallingItem[],
    score: 0,
    lastSpawn: 0,
    flashUntil: 0,
  });

  const startRaceNow = useCallback(
    (activeMatchId: string | null) => {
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
      setCountdown(null);
      setMatchId(activeMatchId);
      if (activeMatchId) {
        setLeaderboard((prev) => ({
          ...prev,
          [myId]: { name: myName, score: 0, done: false },
        }));
        sendGamePacket({
          type: "catch-score",
          matchId: activeMatchId,
          fromId: myId,
          fromName: myName,
          score: 0,
          done: false,
        });
      } else {
        setLeaderboard({});
      }
      setRunning(true);
    },
    [myId, myName, sendGamePacket]
  );

  const joinBattle = useCallback(
    (id: string, hostId: string, hostName: string, startAt: number) => {
      setMatchId(id);
      setLeaderboard({
        [hostId]: { name: hostName, score: 0, done: false },
        [myId]: { name: myName, score: 0, done: false },
      });
      const waitMs = Math.max(0, startAt - Date.now());
      if (waitMs < 300) {
        startRaceNow(id);
      } else {
        setRunning(false);
        setCountdown(Math.ceil(waitMs / 1000));
      }
    },
    [myId, myName, startRaceNow]
  );

  // Auto-join lobby if opened from an invite
  useEffect(() => {
    if (initialInvite?.type === "catch-invite") {
      setMatchId(initialInvite.matchId);
      setLobbyHost(false);
      setInLobby(true);
      setLobbyPlayers({
        [initialInvite.fromId]: initialInvite.fromName,
        [myId]: myName,
      });
      sendGamePacket({
        type: "catch-join",
        matchId: initialInvite.matchId,
        fromId: myId,
        fromName: myName,
      });
    } else if (initialInvite?.type === "catch-start") {
      joinBattle(
        initialInvite.matchId,
        initialInvite.fromId,
        initialInvite.fromName,
        initialInvite.startAt
      );
    }
  }, [initialInvite, joinBattle, myId, myName, sendGamePacket]);

  // Countdown tick for synchronized battle start
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      startRaceNow(matchIdRef.current);
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [countdown, startRaceNow]);

  // Handle incoming catch packets
  useEffect(() => {
    if (!lastPacket) return;
    if (lastPacket.type === "catch-join" && lastPacket.matchId === matchIdRef.current) {
      setLobbyPlayers((prev) => ({
        ...prev,
        [lastPacket.fromId]: lastPacket.fromName,
      }));
    } else if (lastPacket.type === "catch-start" && lastPacket.matchId === matchIdRef.current) {
      setInLobby(false);
      joinBattle(lastPacket.matchId, lastPacket.fromId, lastPacket.fromName, lastPacket.startAt);
    } else if (lastPacket.type === "catch-score" && lastPacket.matchId === matchIdRef.current) {
      setLeaderboard((prev) => ({
        ...prev,
        [lastPacket.fromId]: {
          name: lastPacket.fromName,
          score: lastPacket.score,
          done: lastPacket.done,
        },
      }));
    }
  }, [joinBattle, lastPacket]);

  function openBattleLobby() {
    const id = makeMatchId();
    setMatchId(id);
    setLobbyHost(true);
    setInLobby(true);
    setLobbyPlayers({ [myId]: myName });
    sendGamePacket({
      type: "catch-invite",
      matchId: id,
      fromId: myId,
      fromName: myName,
      toId: "all",
    });
  }

  function launchBattleFromLobby() {
    if (!matchIdRef.current) return;
    const startAt = Date.now() + 2500;
    setInLobby(false);
    sendGamePacket({
      type: "catch-start",
      matchId: matchIdRef.current,
      fromId: myId,
      fromName: myName,
      startAt,
    });
    joinBattle(matchIdRef.current, myId, myName, startAt);
  }

  // Timer + periodic battle score broadcast
  useEffect(() => {
    if (!running) return;
    let tickCount = 0;
    const timer = window.setInterval(() => {
      tickCount += 1;
      setTimeLeft((prev) => {
        const curScore = stateRef.current.score;
        if (prev <= 1) {
          setRunning(false);
          if (matchIdRef.current) {
            setLeaderboard((lb) => ({
              ...lb,
              [myId]: { name: myName, score: curScore, done: true },
            }));
            sendGamePacket({
              type: "catch-score",
              matchId: matchIdRef.current,
              fromId: myId,
              fromName: myName,
              score: curScore,
              done: true,
            });
          }
          if (curScore > 0) void submitOfficeScore("catch", curScore);
          setBest((b) => {
            const next = Math.max(b, curScore);
            try {
              window.localStorage.setItem("bjk_coffee_catch_best", String(next));
            } catch {
              // Ignore storage quota errors
            }
            return next;
          });
          return 0;
        }
        if (matchIdRef.current && tickCount % 2 === 0) {
          setLeaderboard((lb) => ({
            ...lb,
            [myId]: { name: myName, score: curScore, done: false },
          }));
          sendGamePacket({
            type: "catch-score",
            matchId: matchIdRef.current,
            fromId: myId,
            fromName: myName,
            score: curScore,
            done: false,
          });
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [myId, myName, running, sendGamePacket]);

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
    const H = 300;
    const TRAY_W = 66;
    const TRAY_Y = H - 28;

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
        ctx.fillStyle = "#2b2825";
        for (let y = 0; y < H; y += 20) {
          for (let x = 0; x < W; x += 20) {
            if ((x + y) % 40 === 0) ctx.fillRect(x, y, 19, 19);
          }
        }
        ctx.fillStyle = "#ffd43a";
        ctx.beginPath();
        ctx.roundRect(st.trayX - TRAY_W / 2, TRAY_Y, TRAY_W, 14, 7);
        ctx.fill();
        ctx.fillStyle = "#272116";
        ctx.fillRect(st.trayX - TRAY_W / 2 + 8, TRAY_Y + 4, TRAY_W - 16, 3);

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

  const ranked = Object.entries(leaderboard).sort((a, b) => b[1].score - a[1].score);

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
          height={300}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          className="h-[280px] w-[300px] touch-none rounded-xl border border-[#594d31] bg-[#22201e] sm:h-[300px] sm:w-[320px]"
        />
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/75 p-4 text-center">
            {inLobby ? (
              <>
                <p className="text-sm font-extrabold text-[#ffd43a]">
                  ⚔️ ห้องรอแข่งรับกาแฟ ({Object.keys(lobbyPlayers).length} คน)
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {Object.entries(lobbyPlayers).map(([uid, name]) => (
                    <span
                      key={uid}
                      className="rounded-full bg-[#3b3222] px-2.5 py-0.5 text-[11px] font-bold text-[#ffd43a]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
                {lobbyHost ? (
                  <button
                    type="button"
                    onClick={launchBattleFromLobby}
                    className="mt-2 rounded-full bg-[#ffd43a] px-5 py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
                  >
                    🚀 เริ่มแข่งพร้อมกันเลย!
                  </button>
                ) : (
                  <p className="mt-1 text-[11px] text-[#bab5a9]">
                    รอหัวห้องกดเริ่มแข่ง…
                  </p>
                )}
              </>
            ) : countdown !== null ? (
              <>
                <p className="text-xs font-bold text-[#f7cf50]">⚔️ กำลังเริ่มแข่งพร้อมกัน!</p>
                <p className="text-4xl font-extrabold text-[#ffd43a]">{countdown}</p>
              </>
            ) : (
              <>
                <p className="text-base font-extrabold text-[#ffd43a]">
                  {timeLeft === 0 ? `หมดเวลา! ได้ ${score} คะแนน` : "☕ รับแก้วกาแฟ"}
                </p>
                <p className="text-[11px] text-[#bab5a9]">
                  ☕ +1 · 🥐 +2 · 🍵 +3 · หลบ 🔥 (-2)
                  <br />
                  เลื่อนเมาส์ / นิ้ว หรือกด ← → เพื่อรับ
                </p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startRaceNow(null)}
                    className="rounded-full bg-[#262627] border border-[#41403c] px-4 py-1.5 text-xs font-bold text-[#f8f3e8] hover:border-[#ffd43a]"
                  >
                    เล่นเดี่ยว
                  </button>
                  <button
                    type="button"
                    onClick={openBattleLobby}
                    className="inline-flex items-center gap-1 rounded-full bg-[#ffd43a] px-4 py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    สร้างห้องชวนแข่ง!
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {ranked.length > 0 && (
        <div className="rounded-xl border border-[#41403c] bg-[#262627] p-2.5 text-xs">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#ffd43a]">
            <Trophy className="h-3 w-3" />
            ตารางคะแนนสด (Battle)
          </p>
          <div className="space-y-1">
            {ranked.map(([uid, entry], i) => (
              <div key={uid} className="flex items-center justify-between">
                <span>
                  {i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"} {entry.name}
                  {uid === myId ? " (คุณ)" : ""}
                </span>
                <span className="font-bold text-[#ffd43a]">
                  {entry.score} {entry.done ? "✓" : "…"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== 2. TIC-TAC-TOE (BOT + 1v1 REALTIME BATTLE) ====================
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
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;
  if (!hard && Math.random() < 0.45) return empty[Math.floor(Math.random() * empty.length)];
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = "O";
    if (checkOxWinner(copy)?.winner === "O") return idx;
  }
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

function OxGame({
  myId,
  myName,
  onlinePeers,
  sendGamePacket,
  lastPacket,
  initialInvite,
}: {
  myId: string;
  myName: string;
  onlinePeers: OnlinePeerBrief[];
  sendGamePacket: (pkt: GamePacket) => void;
  lastPacket: GamePacket | null;
  initialInvite?: GamePacket | null;
}) {
  const [mode, setMode] = useState<"bot" | "pvp">(
    initialInvite?.type === "ox-challenge" ? "pvp" : "bot"
  );
  const [board, setBoard] = useState<Array<"X" | "O" | null>>(Array(9).fill(null));
  const [hard, setHard] = useState(true);
  const [stats, setStats] = useState({ win: 0, draw: 0, lose: 0 });

  // PvP state
  const [pvpMatchId, setPvpMatchId] = useState<string | null>(null);
  const [myMark, setMyMark] = useState<"X" | "O">("X");
  const [opponentName, setOpponentName] = useState<string | null>(null);
  const [waitingAccept, setWaitingAccept] = useState(false);

  const pvpMatchRef = useRef<string | null>(null);
  pvpMatchRef.current = pvpMatchId;

  const result = checkOxWinner(board);
  const xCount = board.filter((c) => c === "X").length;
  const oCount = board.filter((c) => c === "O").length;
  const currentTurn: "X" | "O" = xCount <= oCount ? "X" : "O";
  const isMyPvpTurn = mode === "pvp" && Boolean(pvpMatchId) && !waitingAccept && currentTurn === myMark;

  // Auto-accept when opened from an incoming OX challenge
  useEffect(() => {
    if (initialInvite?.type === "ox-challenge") {
      setMode("pvp");
      setPvpMatchId(initialInvite.matchId);
      setMyMark("O");
      setOpponentName(initialInvite.fromName);
      setWaitingAccept(false);
      setBoard(Array(9).fill(null));
      sendGamePacket({
        type: "ox-accept",
        matchId: initialInvite.matchId,
        fromId: myId,
        fromName: myName,
        toId: initialInvite.fromId,
      });
    }
  }, [initialInvite, myId, myName, sendGamePacket]);

  // Listen to live PvP packets
  useEffect(() => {
    if (!lastPacket) return;
    if (
      lastPacket.type === "ox-accept" &&
      lastPacket.matchId === pvpMatchRef.current &&
      lastPacket.toId === myId
    ) {
      setOpponentName(lastPacket.fromName);
      setWaitingAccept(false);
      setBoard(Array(9).fill(null));
    } else if (
      lastPacket.type === "ox-move" &&
      lastPacket.matchId === pvpMatchRef.current &&
      lastPacket.fromId !== myId
    ) {
      setBoard((prev) => {
        if (prev[lastPacket.idx]) return prev;
        const next = [...prev];
        next[lastPacket.idx] = lastPacket.mark;
        return next;
      });
    } else if (
      lastPacket.type === "ox-rematch" &&
      lastPacket.matchId === pvpMatchRef.current
    ) {
      setPvpMatchId(lastPacket.nextMatchId);
      setMyMark((m) => (m === "X" ? "O" : "X"));
      setBoard(Array(9).fill(null));
    }
  }, [lastPacket, myId]);

  function sendChallenge(toId: string) {
    const id = makeMatchId();
    setMode("pvp");
    setPvpMatchId(id);
    setMyMark("X");
    setOpponentName(
      toId === "all"
        ? "ใครก็ได้ในออฟฟิศ"
        : onlinePeers.find((p) => p.id === toId)?.name || "เพื่อน"
    );
    setWaitingAccept(true);
    setBoard(Array(9).fill(null));
    sendGamePacket({
      type: "ox-challenge",
      matchId: id,
      fromId: myId,
      fromName: myName,
      toId,
    });
  }

  function handleRematch() {
    if (mode === "bot") {
      setBoard(Array(9).fill(null));
      return;
    }
    if (!pvpMatchId) return;
    const nextId = makeMatchId();
    sendGamePacket({
      type: "ox-rematch",
      matchId: pvpMatchId,
      fromId: myId,
      nextMatchId: nextId,
    });
    setPvpMatchId(nextId);
    setMyMark((m) => (m === "X" ? "O" : "X"));
    setBoard(Array(9).fill(null));
  }

  function handleCellClick(idx: number) {
    if (board[idx] || result) return;
    if (mode === "pvp") {
      if (!isMyPvpTurn || !pvpMatchId) return;
      const next = [...board];
      next[idx] = myMark;
      setBoard(next);
      sendGamePacket({
        type: "ox-move",
        matchId: pvpMatchId,
        fromId: myId,
        idx,
        mark: myMark,
      });
      if (checkOxWinner(next)?.winner === myMark) {
        void submitOfficeScore("ox", 1, "pvp");
      }
      return;
    }
    const afterPlayer = [...board];
    afterPlayer[idx] = "X";
    const pRes = checkOxWinner(afterPlayer);
    if (pRes) {
      setBoard(afterPlayer);
      if (pRes.winner === "X") void submitOfficeScore("ox", 1, "bot");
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
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("bot");
              setPvpMatchId(null);
              setWaitingAccept(false);
              setBoard(Array(9).fill(null));
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              mode === "bot"
                ? "bg-[#ffd43a] text-[#272116]"
                : "bg-[#262627] text-[#bab5a9]"
            }`}
          >
            🤖 บอท
          </button>
          <button
            type="button"
            onClick={() => setMode("pvp")}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
              mode === "pvp"
                ? "bg-[#ffd43a] text-[#272116]"
                : "bg-[#262627] text-[#bab5a9]"
            }`}
          >
            <Swords className="h-3 w-3" />
            แข่งกับเพื่อน
          </button>
        </div>

        {mode === "bot" ? (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setHard(false)}
              className={`rounded-full px-2 py-0.5 text-[10px] ${
                !hard ? "bg-[#3b3222] text-[#ffd43a]" : "text-[#bab5a9]"
              }`}
            >
              ชิล
            </button>
            <button
              type="button"
              onClick={() => setHard(true)}
              className={`rounded-full px-2 py-0.5 text-[10px] ${
                hard ? "bg-[#3b3222] text-[#ffd43a]" : "text-[#bab5a9]"
              }`}
            >
              โหด
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-[#bab5a9]">
            {opponentName ? `vs ${opponentName}` : "เลือกคู่แข่ง"}
          </span>
        )}
      </div>

      {mode === "pvp" && !pvpMatchId && (
        <div className="space-y-2 rounded-xl border border-[#41403c] bg-[#262627] p-3 text-xs">
          <p className="font-bold text-[#ffd43a]">⚔️ ท้าแข่ง OX 1v1:</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => sendChallenge("all")}
              className="inline-flex items-center gap-1 rounded-full bg-[#ffd43a] px-3 py-1 text-[11px] font-bold text-[#272116]"
            >
              <Users className="h-3 w-3" />
              ท้าทุกคนในออฟฟิศ
            </button>
            {onlinePeers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => sendChallenge(p.id)}
                className="rounded-full border border-[#41403c] bg-[#19191b] px-3 py-1 text-[11px] text-[#f8f3e8] hover:border-[#ffd43a]"
              >
                ท้า {p.name}
              </button>
            ))}
          </div>
          {onlinePeers.length === 0 && (
            <p className="text-[11px] text-[#bab5a9]">
              ยังไม่มีเพื่อนออนไลน์ในออฟฟิศตอนนี้
            </p>
          )}
        </div>
      )}

      {(mode === "bot" || pvpMatchId) && (
        <>
          <div className="mx-auto grid w-[240px] grid-cols-3 gap-2">
            {board.map((cell, idx) => {
              const highlight = result?.line.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={mode === "pvp" && (!isMyPvpTurn || Boolean(cell))}
                  onClick={() => handleCellClick(idx)}
                  className={`flex h-[74px] items-center justify-center rounded-xl border text-3xl font-extrabold transition disabled:cursor-default ${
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

          <div className="flex items-center justify-between text-xs">
            <p className="font-bold text-[#f7cf50]">
              {mode === "pvp" && waitingAccept
                ? `⏳ รอ ${opponentName} กดรับคำท้า…`
                : !result
                ? mode === "bot"
                  ? `ตาคุณ (X) · ชนะ ${stats.win} แพ้ ${stats.lose}`
                  : isMyPvpTurn
                  ? `ตาคุณ (${myMark})`
                  : `รอตา ${opponentName} (${myMark === "X" ? "O" : "X"})…`
                : result.winner === "draw"
                ? "🤝 เสมอกัน"
                : mode === "bot"
                ? result.winner === "X"
                  ? "🎉 คุณชนะ!"
                  : "☕ บอทกาแฟชนะ!"
                : result.winner === myMark
                ? "🎉 คุณชนะ!"
                : `🏆 ${opponentName} ชนะ!`}
            </p>
            <button
              type="button"
              onClick={handleRematch}
              className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-3 py-1 text-xs text-[#f8f3e8] hover:bg-[#32302a]"
            >
              <RotateCcw className="h-3 w-3" />
              {mode === "pvp" ? "รีแมตช์" : "เริ่มใหม่"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ==================== 3. MEMORY MATCH (SOLO + SAME-DECK RACE) ====================
const MEMORY_ICONS = ["☕", "🥐", "🍵", "🍩", "🧁", "🍪"];

interface CardItem {
  id: number;
  icon: string;
  matched: boolean;
}

function makeShuffledIcons(): string[] {
  const doubled = [...MEMORY_ICONS, ...MEMORY_ICONS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

function iconsToDeck(icons: string[]): CardItem[] {
  return icons.map((icon, id) => ({ id, icon, matched: false }));
}

function MemoryMatchGame({
  myId,
  myName,
  sendGamePacket,
  lastPacket,
  initialInvite,
}: {
  myId: string;
  myName: string;
  sendGamePacket: (pkt: GamePacket) => void;
  lastPacket: GamePacket | null;
  initialInvite?: GamePacket | null;
}) {
  const [deck, setDeck] = useState<CardItem[]>(() => iconsToDeck(makeShuffledIcons()));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [lobbyHost, setLobbyHost] = useState(false);
  const [inLobby, setInLobby] = useState(false);
  const [lobbyPlayers, setLobbyPlayers] = useState<Record<string, string>>({});
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [raceBoard, setRaceBoard] = useState<
    Record<string, { name: string; pairs: number; moves: number; done: boolean; sec: number }>
  >({});
  const [bestMoves, setBestMoves] = useState<number | null>(() => {
    try {
      const v = Number(window.localStorage.getItem("bjk_coffee_memory_best") || 0);
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  });

  const matchIdRef = useRef<string | null>(null);
  matchIdRef.current = matchId;

  const startDeck = useCallback(
    (icons: string[], activeMatchId: string | null, host?: { id: string; name: string }) => {
      setDeck(iconsToDeck(icons));
      setFlipped([]);
      setMoves(0);
      setLocked(false);
      setMatchId(activeMatchId);
      setStartedAt(Date.now());
      if (activeMatchId) {
        const initBoard: Record<
          string,
          { name: string; pairs: number; moves: number; done: boolean; sec: number }
        > = {
          [myId]: { name: myName, pairs: 0, moves: 0, done: false, sec: 0 },
        };
        if (host && host.id !== myId) {
          initBoard[host.id] = { name: host.name, pairs: 0, moves: 0, done: false, sec: 0 };
        }
        setRaceBoard(initBoard);
        sendGamePacket({
          type: "memory-progress",
          matchId: activeMatchId,
          fromId: myId,
          fromName: myName,
          pairs: 0,
          moves: 0,
          done: false,
          sec: 0,
        });
      } else {
        setRaceBoard({});
      }
    },
    [myId, myName, sendGamePacket]
  );

  useEffect(() => {
    if (initialInvite?.type === "memory-invite") {
      setMatchId(initialInvite.matchId);
      setLobbyHost(false);
      setInLobby(true);
      setLobbyPlayers({
        [initialInvite.fromId]: initialInvite.fromName,
        [myId]: myName,
      });
      sendGamePacket({
        type: "memory-join",
        matchId: initialInvite.matchId,
        fromId: myId,
        fromName: myName,
      });
    } else if (initialInvite?.type === "memory-start" && initialInvite.icons.length === 12) {
      setInLobby(false);
      startDeck(initialInvite.icons, initialInvite.matchId, {
        id: initialInvite.fromId,
        name: initialInvite.fromName,
      });
    }
  }, [initialInvite, myId, myName, sendGamePacket, startDeck]);

  useEffect(() => {
    if (!lastPacket || lastPacket.matchId !== matchIdRef.current) return;
    if (lastPacket.type === "memory-join") {
      setLobbyPlayers((prev) => ({
        ...prev,
        [lastPacket.fromId]: lastPacket.fromName,
      }));
    } else if (lastPacket.type === "memory-start" && lastPacket.icons.length === 12) {
      setInLobby(false);
      startDeck(lastPacket.icons, lastPacket.matchId, {
        id: lastPacket.fromId,
        name: lastPacket.fromName,
      });
    } else if (lastPacket.type === "memory-progress") {
      setRaceBoard((prev) => ({
        ...prev,
        [lastPacket.fromId]: {
          name: lastPacket.fromName,
          pairs: lastPacket.pairs,
          moves: lastPacket.moves,
          done: lastPacket.done,
          sec: lastPacket.sec,
        },
      }));
    }
  }, [lastPacket, startDeck]);

  function openMemoryLobby() {
    const id = makeMatchId();
    setMatchId(id);
    setLobbyHost(true);
    setInLobby(true);
    setLobbyPlayers({ [myId]: myName });
    sendGamePacket({
      type: "memory-invite",
      matchId: id,
      fromId: myId,
      fromName: myName,
      toId: "all",
    });
  }

  function launchMemoryFromLobby() {
    if (!matchIdRef.current) return;
    const icons = makeShuffledIcons();
    setInLobby(false);
    sendGamePacket({
      type: "memory-start",
      matchId: matchIdRef.current,
      fromId: myId,
      fromName: myName,
      icons,
    });
    startDeck(icons, matchIdRef.current);
  }

  const won = deck.every((c) => c.matched);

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
        const pairs = nextDeck.filter((c) => c.matched).length / 2;
        const done = pairs === MEMORY_ICONS.length;
        const sec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        if (matchIdRef.current) {
          setRaceBoard((prev) => ({
            ...prev,
            [myId]: { name: myName, pairs, moves: nextMoves, done, sec },
          }));
          sendGamePacket({
            type: "memory-progress",
            matchId: matchIdRef.current,
            fromId: myId,
            fromName: myName,
            pairs,
            moves: nextMoves,
            done,
            sec,
          });
        }
        if (done) {
          void submitOfficeScore("memory", nextMoves, String(sec));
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

  const ranked = Object.entries(raceBoard).sort((a, b) => {
    if (a[1].done !== b[1].done) return a[1].done ? -1 : 1;
    if (a[1].done && b[1].done) return a[1].sec - b[1].sec || a[1].moves - b[1].moves;
    return b[1].pairs - a[1].pairs || a[1].moves - b[1].moves;
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">เปิดไปแล้ว: {moves} ครั้ง</span>
        <span className="text-[11px] text-[#bab5a9]">
          สถิติน้อยสุด: {bestMoves ?? "—"} ครั้ง
        </span>
      </div>

      {inLobby ? (
        <div className="space-y-2 rounded-xl border border-[#806b3e] bg-[#262627] p-4 text-center">
          <p className="text-sm font-extrabold text-[#ffd43a]">
            🧠 ห้องรอแข่งจับคู่การ์ด ({Object.keys(lobbyPlayers).length} คน)
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {Object.entries(lobbyPlayers).map(([uid, name]) => (
              <span
                key={uid}
                className="rounded-full bg-[#3b3222] px-2.5 py-0.5 text-[11px] font-bold text-[#ffd43a]"
              >
                {name}
              </span>
            ))}
          </div>
          {lobbyHost ? (
            <button
              type="button"
              onClick={launchMemoryFromLobby}
              className="mt-2 rounded-full bg-[#ffd43a] px-5 py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
            >
              🚀 แจกการ์ดเริ่มแข่งเลย!
            </button>
          ) : (
            <p className="text-[11px] text-[#bab5a9]">รอหัวห้องกดเริ่มแข่ง…</p>
          )}
        </div>
      ) : (
        <div className="mx-auto grid w-[276px] grid-cols-4 gap-2">
          {deck.map((card, idx) => {
            const open = card.matched || flipped.includes(idx);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => flipCard(idx)}
                className={`flex h-[60px] items-center justify-center rounded-xl border text-2xl transition ${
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
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#f7cf50]">
          {won ? `🎉 ครบใน ${moves} ครั้ง!` : "จับคู่ให้ครบ 6 คู่"}
        </p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setInLobby(false);
              startDeck(makeShuffledIcons(), null);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-3 py-1 text-xs text-[#f8f3e8]"
          >
            <RotateCcw className="h-3 w-3" />
            เดี่ยว
          </button>
          <button
            type="button"
            onClick={openMemoryLobby}
            className="inline-flex items-center gap-1 rounded-full bg-[#ffd43a] px-3 py-1 text-xs font-bold text-[#272116]"
          >
            <Swords className="h-3 w-3" />
            สร้างห้องแข่ง!
          </button>
        </div>
      </div>

      {ranked.length > 0 && (
        <div className="rounded-xl border border-[#41403c] bg-[#262627] p-2.5 text-xs">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#ffd43a]">
            <Trophy className="h-3 w-3" />
            อันดับแข่งจับคู่ (ชุดการ์ดเดียวกัน)
          </p>
          <div className="space-y-1">
            {ranked.map(([uid, entry], i) => (
              <div key={uid} className="flex items-center justify-between">
                <span>
                  {i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"} {entry.name}
                  {uid === myId ? " (คุณ)" : ""}
                </span>
                <span className="font-bold text-[#ffd43a]">
                  {entry.done
                    ? `จบ ${entry.sec}s (${entry.moves} ครั้ง)`
                    : `${entry.pairs}/6 คู่`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== 4. OFFICE LEADERBOARD ====================
interface LeaderboardData {
  catch: Array<{ userId: string; name: string; score: number }>;
  ox: Array<{ userId: string; name: string; wins: number }>;
  memory: Array<{ userId: string; name: string; moves: number; sec: number }>;
}

function OfficeLeaderboard({ myId }: { myId: string }) {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/office/scores", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as LeaderboardData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return <p className="py-8 text-center text-xs text-[#bab5a9]">กำลังโหลดตารางคะแนน…</p>;
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <p className="font-bold text-[#ffd43a]">🏆 ตารางคะแนนรวมออฟฟิศ</p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-1 text-[11px] text-[#f8f3e8]"
        >
          <RotateCcw className="h-3 w-3" />
          รีเฟรช
        </button>
      </div>

      {[
        {
          title: "☕ รับแก้วกาแฟ (คะแนนสูงสุด)",
          rows: (data?.catch ?? []).map((r) => ({
            id: r.userId,
            name: r.name,
            val: `${r.score} แต้ม`,
          })),
        },
        {
          title: "⭕❌ OX (ชนะสะสม)",
          rows: (data?.ox ?? []).map((r) => ({
            id: r.userId,
            name: r.name,
            val: `${r.wins} ครั้ง`,
          })),
        },
        {
          title: "🧠 จับคู่การ์ด (น้อยครั้งสุด)",
          rows: (data?.memory ?? []).map((r) => ({
            id: r.userId,
            name: r.name,
            val: `${r.moves} ครั้ง${r.sec ? ` (${r.sec}s)` : ""}`,
          })),
        },
      ].map((sec) => (
        <div key={sec.title} className="rounded-xl border border-[#41403c] bg-[#262627] p-2.5">
          <p className="mb-1.5 text-[11px] font-bold text-[#f7cf50]">{sec.title}</p>
          {sec.rows.length === 0 ? (
            <p className="text-[11px] text-[#bab5a9]">ยังไม่มีสถิติ — มาเป็นคนแรกเลย!</p>
          ) : (
            <div className="space-y-1">
              {sec.rows.slice(0, 5).map((r, i) => (
                <div key={r.id} className="flex items-center justify-between">
                  <span>
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}{" "}
                    {r.name}
                    {r.id === myId ? " (คุณ)" : ""}
                  </span>
                  <span className="font-bold text-[#ffd43a]">{r.val}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ==================== MODAL SHELL ====================
export function CoffeeMiniGames({
  initialGame,
  initialInvite,
  myId,
  myName,
  onlinePeers,
  sendGamePacket,
  registerListener,
  onClose,
}: CoffeeMiniGamesProps) {
  const [game, setGame] = useState<MiniGameId>(initialGame);
  const [lastPacket, setLastPacket] = useState<GamePacket | null>(null);

  useEffect(() => {
    registerListener((pkt) => setLastPacket(pkt));
    return () => registerListener(null);
  }, [registerListener]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-2xl border-2 border-[#806b3e] bg-[#19191b] p-5 text-[#f8f3e8] shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#ffd43a]">
            <Coffee className="h-4 w-4" />
            มุมเกมกาแฟ (Solo & Battle)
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

        <div className="mb-4 grid grid-cols-4 gap-1.5">
          {(
            [
              ["catch", "☕ รับกาแฟ"],
              ["ox", "⭕❌ OX"],
              ["memory", "🧠 จับคู่"],
              ["leaderboard", "🏆 อันดับ"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGame(id)}
              className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                game === id
                  ? "bg-[#ffd43a] text-[#272116]"
                  : "bg-[#262627] text-[#bab5a9] hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {game === "catch" && (
          <CoffeeCatchGame
            myId={myId}
            myName={myName}
            sendGamePacket={sendGamePacket}
            lastPacket={lastPacket}
            initialInvite={initialInvite}
          />
        )}
        {game === "ox" && (
          <OxGame
            myId={myId}
            myName={myName}
            onlinePeers={onlinePeers}
            sendGamePacket={sendGamePacket}
            lastPacket={lastPacket}
            initialInvite={initialInvite}
          />
        )}
        {game === "memory" && (
          <MemoryMatchGame
            myId={myId}
            myName={myName}
            sendGamePacket={sendGamePacket}
            lastPacket={lastPacket}
            initialInvite={initialInvite}
          />
        )}
        {game === "leaderboard" && <OfficeLeaderboard myId={myId} />}
      </div>
    </div>
  );
}
