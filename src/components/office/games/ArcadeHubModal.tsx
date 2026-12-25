"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, Play, RotateCcw, Swords, Trophy, Users, X } from "lucide-react";
import {
  ARCADE_GAMES,
  type ArcadeGameEvent,
  type ArcadeGameId,
  type ArcadePacket,
  type ArcadePlayer,
  type ArcadeTabId,
} from "./types";

const loadingGame = () => (
  <p className="py-12 text-center text-xs text-[#bab5a9]">กำลังโหลดเกม…</p>
);

const WormsGame = dynamic(() => import("./WormsGame").then((m) => m.WormsGame), { ssr: false, loading: loadingGame });
const TetrisBattleGame = dynamic(() => import("./TetrisBattleGame").then((m) => m.TetrisBattleGame), { ssr: false, loading: loadingGame });
const PacmanArenaGame = dynamic(() => import("./PacmanArenaGame").then((m) => m.PacmanArenaGame), { ssr: false, loading: loadingGame });
const GarticGame = dynamic(() => import("./GarticGame").then((m) => m.GarticGame), { ssr: false, loading: loadingGame });
const SnakeArenaGame = dynamic(() => import("./SnakeArenaGame").then((m) => m.SnakeArenaGame), { ssr: false, loading: loadingGame });
const BombermanGame = dynamic(() => import("./BombermanGame").then((m) => m.BombermanGame), { ssr: false, loading: loadingGame });
const BombPartyGame = dynamic(() => import("./BombPartyGame").then((m) => m.BombPartyGame), { ssr: false, loading: loadingGame });
const UnoGame = dynamic(() => import("./UnoGame").then((m) => m.UnoGame), { ssr: false, loading: loadingGame });
const SpyfallGame = dynamic(() => import("./SpyfallGame").then((m) => m.SpyfallGame), { ssr: false, loading: loadingGame });
const FlappyRaceGame = dynamic(() => import("./FlappyRaceGame").then((m) => m.FlappyRaceGame), { ssr: false, loading: loadingGame });

interface ArcadeHubModalProps {
  initialTab: ArcadeTabId;
  initialInvite?: Extract<ArcadePacket, { type: "lobby-invite" }> | null;
  myId: string;
  myName: string;
  sendPacket: (pkt: ArcadePacket) => void;
  registerListener: (fn: ((pkt: ArcadePacket) => void) | null) => void;
  onClose: () => void;
}

type LeaderboardResponse = Record<
  ArcadeGameId,
  Array<{ userId: string; name: string; best: number; wins: number }>
>;

function makeMatchId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function ArcadeLeaderboard({ myId, refreshKey }: { myId: string; refreshKey: number }) {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/office/scores", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as LeaderboardResponse);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  if (loading && !data) {
    return <p className="py-10 text-center text-xs text-[#bab5a9]">กำลังโหลดตารางคะแนน…</p>;
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 font-bold text-[#ffd43a]">
          <Trophy className="h-4 w-4" />
          ตารางคะแนนรวมมุมกาแฟ (10 เกม)
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-1 text-[11px] text-[#f8f3e8]"
        >
          <RotateCcw className="h-3 w-3" />
          รีเฟรช
        </button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {ARCADE_GAMES.map((g) => {
          const rows = data?.[g.id] ?? [];
          return (
            <div key={g.id} className="rounded-xl border border-[#41403c] bg-[#262627] p-2.5">
              <p className="mb-1.5 text-[11px] font-bold text-[#f7cf50]">
                {g.icon} {g.label}
              </p>
              {rows.length === 0 ? (
                <p className="text-[11px] text-[#bab5a9]">ยังไม่มีสถิติ</p>
              ) : (
                <div className="space-y-1">
                  {rows.slice(0, 5).map((r, i) => (
                    <div key={r.userId} className="flex items-center justify-between text-[11px]">
                      <span className="truncate pr-2">
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}{" "}
                        {r.name}
                        {r.userId === myId ? " (คุณ)" : ""}
                      </span>
                      <span className="shrink-0 font-bold text-[#ffd43a]">
                        {r.wins > 0 ? `🏆${r.wins} · ` : ""}
                        {r.best}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ArcadeHubModal({
  initialTab,
  initialInvite,
  myId,
  myName,
  sendPacket,
  registerListener,
  onClose,
}: ArcadeHubModalProps) {
  const [tab, setTab] = useState<ArcadeTabId>(
    initialInvite ? initialInvite.game : initialTab
  );
  const [phase, setPhase] = useState<"menu" | "lobby" | "playing">("menu");
  const [matchId, setMatchId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [lobbyPlayers, setLobbyPlayers] = useState<ArcadePlayer[]>([
    { id: myId, name: myName },
  ]);
  const [seed, setSeed] = useState<number>(() => Date.now() & 0xfffffff);
  const [lbRefresh, setLbRefresh] = useState(0);

  const eventListenersRef = useRef<Set<(pkt: ArcadeGameEvent) => void>>(new Set());
  const subscribeEvent = useCallback((fn: (pkt: ArcadeGameEvent) => void) => {
    eventListenersRef.current.add(fn);
    return () => {
      eventListenersRef.current.delete(fn);
    };
  }, []);

  const matchIdRef = useRef<string | null>(null);
  matchIdRef.current = matchId;
  const tabRef = useRef<ArcadeTabId>(tab);
  tabRef.current = tab;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const joinedInviteIdRef = useRef<string | null>(null);

  // Auto-join lobby ONCE per invite (never reset mid-game on parent re-renders)
  useEffect(() => {
    if (!initialInvite || joinedInviteIdRef.current === initialInvite.matchId) return;
    joinedInviteIdRef.current = initialInvite.matchId;
    setTab(initialInvite.game);
    setMatchId(initialInvite.matchId);
    setIsHost(false);
    setPhase("lobby");
    setLobbyPlayers([
      { id: initialInvite.fromId, name: initialInvite.fromName },
      { id: myId, name: myName },
    ]);
    sendPacket({
      type: "lobby-join",
      game: initialInvite.game,
      matchId: initialInvite.matchId,
      fromId: myId,
      fromName: myName,
    });
  }, [initialInvite, myId, myName, sendPacket]);

  // Listen to incoming arcade packets
  useEffect(() => {
    registerListener((pkt) => {
      if (pkt.type === "lobby-join" && pkt.matchId === matchIdRef.current) {
        setLobbyPlayers((prev) =>
          prev.some((p) => p.id === pkt.fromId)
            ? prev
            : [...prev, { id: pkt.fromId, name: pkt.fromName }]
        );
      } else if (pkt.type === "lobby-start" && pkt.matchId === matchIdRef.current) {
        setTab(pkt.game);
        setLobbyPlayers(pkt.players);
        setSeed(pkt.seed);
        setPhase("playing");
      } else if (
        pkt.type === "game-event" &&
        pkt.matchId === matchIdRef.current &&
        pkt.game === tabRef.current
      ) {
        for (const fn of eventListenersRef.current) {
          fn(pkt);
        }
      }
    });
    return () => registerListener(null);
  }, [registerListener]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phaseRef.current !== "playing") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  const activeMeta = ARCADE_GAMES.find((g) => g.id === tab) ?? null;

  function switchTab(next: ArcadeTabId) {
    setTab(next);
    setPhase("menu");
    setMatchId(null);
    setIsHost(false);
  }

  function startSolo() {
    setMatchId(null);
    setIsHost(true);
    setLobbyPlayers([{ id: myId, name: myName }]);
    setSeed(Date.now() & 0xfffffff);
    setPhase("playing");
  }

  function createMultiplayerLobby() {
    if (tab === "leaderboard") return;
    const id = makeMatchId();
    setMatchId(id);
    setIsHost(true);
    setLobbyPlayers([{ id: myId, name: myName }]);
    setPhase("lobby");
    sendPacket({
      type: "lobby-invite",
      game: tab,
      matchId: id,
      fromId: myId,
      fromName: myName,
    });
  }

  function launchMultiplayerMatch() {
    if (tab === "leaderboard" || !matchId) return;
    const matchSeed = Date.now() & 0xfffffff;
    setSeed(matchSeed);
    setPhase("playing");
    sendPacket({
      type: "lobby-start",
      game: tab,
      matchId,
      fromId: myId,
      fromName: myName,
      players: lobbyPlayers,
      seed: matchSeed,
    });
  }

  const sendEvent = useCallback(
    (action: string, data?: Record<string, unknown>) => {
      if (!matchIdRef.current || tabRef.current === "leaderboard") return;
      sendPacket({
        type: "game-event",
        game: tabRef.current,
        matchId: matchIdRef.current,
        fromId: myId,
        fromName: myName,
        action,
        data,
      });
    },
    [myId, myName, sendPacket]
  );

  const gameProps = {
    myId,
    myName,
    matchId,
    isHost,
    players: lobbyPlayers,
    seed,
    subscribeEvent,
    sendEvent,
    onScoreSaved: () => setLbRefresh((k) => k + 1),
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="max-h-[92vh] w-full max-w-[600px] overflow-y-auto rounded-2xl border-2 border-[#806b3e] bg-[#19191b] p-4 text-[#f8f3e8] shadow-2xl sm:p-5">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#ffd43a]">
            <Coffee className="h-4 w-4" />
            BUNJONGKID Coffee Arcade (2–10 คน)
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

        {/* Game Switcher Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          {ARCADE_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => switchTab(g.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                tab === g.id
                  ? "bg-[#ffd43a] text-[#272116]"
                  : "bg-[#262627] text-[#bab5a9] hover:text-white"
              }`}
            >
              {g.icon} {g.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => switchTab("leaderboard")}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              tab === "leaderboard"
                ? "bg-[#ffd43a] text-[#272116]"
                : "bg-[#262627] text-[#bab5a9] hover:text-white"
            }`}
          >
            🏆 อันดับ
          </button>
        </div>

        {/* Body */}
        {tab === "leaderboard" ? (
          <ArcadeLeaderboard myId={myId} refreshKey={lbRefresh} />
        ) : phase === "menu" && activeMeta ? (
          <div className="space-y-4 rounded-2xl border border-[#41403c] bg-[#262627] p-5 text-center">
            <p className="text-4xl">{activeMeta.icon}</p>
            <div>
              <h4 className="text-lg font-extrabold text-[#ffd43a]">
                {activeMeta.label} ({activeMeta.players})
              </h4>
              <p className="mt-1 text-xs text-[#bab5a9]">{activeMeta.desc}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={startSolo}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#41403c] bg-[#19191b] px-4 py-2 text-xs font-bold text-[#f8f3e8] hover:border-[#ffd43a]"
              >
                <Play className="h-3.5 w-3.5" />
                เล่นเดี่ยว / ซ้อมบอท
              </button>
              <button
                type="button"
                onClick={createMultiplayerLobby}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ffd43a] px-5 py-2 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
              >
                <Swords className="h-3.5 w-3.5" />
                สร้างห้องชวนทีมแข่ง!
              </button>
            </div>
          </div>
        ) : phase === "lobby" && activeMeta ? (
          <div className="space-y-4 rounded-2xl border border-[#806b3e] bg-[#262627] p-5 text-center">
            <p className="text-sm font-extrabold text-[#ffd43a]">
              {activeMeta.icon} ห้องรอแข่ง {activeMeta.label} ({lobbyPlayers.length} คน)
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {lobbyPlayers.map((p, i) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1 rounded-full bg-[#3b3222] px-3 py-1 text-xs font-bold text-[#ffd43a]"
                >
                  <Users className="h-3 w-3" />
                  {p.name}
                  {i === 0 ? " (หัวห้อง)" : ""}
                </span>
              ))}
            </div>
            {isHost ? (
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    sendPacket({
                      type: "lobby-invite",
                      game: activeMeta.id,
                      matchId: matchId!,
                      fromId: myId,
                      fromName: myName,
                    })
                  }
                  className="rounded-full border border-[#41403c] bg-[#19191b] px-3.5 py-1.5 text-xs text-[#f8f3e8]"
                >
                  📣 ชวนซ้ำอีกครั้ง
                </button>
                <button
                  type="button"
                  onClick={launchMultiplayerMatch}
                  className="rounded-full bg-[#ffd43a] px-5 py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
                >
                  🚀 เริ่มเกมเลย!
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#bab5a9]">
                เข้าร่วมห้องแล้ว · รอหัวห้องกดเริ่มเกม…
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {tab === "worms" && <WormsGame {...gameProps} />}
            {tab === "tetris" && <TetrisBattleGame {...gameProps} />}
            {tab === "pacman" && <PacmanArenaGame {...gameProps} />}
            {tab === "gartic" && <GarticGame {...gameProps} />}
            {tab === "snake" && <SnakeArenaGame {...gameProps} />}
            {tab === "bomberman" && <BombermanGame {...gameProps} />}
            {tab === "bombparty" && <BombPartyGame {...gameProps} />}
            {tab === "uno" && <UnoGame {...gameProps} />}
            {tab === "spyfall" && <SpyfallGame {...gameProps} />}
            {tab === "flappy" && <FlappyRaceGame {...gameProps} />}

            <div className="flex justify-end border-t border-[#41403c] pt-2">
              <button
                type="button"
                onClick={() => switchTab(tab)}
                className="text-[11px] text-[#bab5a9] hover:text-white"
              >
                ← กลับหน้าเลือกโหมด / สร้างห้องใหม่
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
