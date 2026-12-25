"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const SYLLABLES = [
  "กา",
  "มา",
  "ใจ",
  "รัก",
  "งาน",
  "ไฟ",
  "น้ำ",
  "ดี",
  "บ้าน",
  "รถ",
  "ตา",
  "สี",
  "กิน",
  "เดิน",
  "วัน",
  "คน",
  "an",
  "in",
  "ar",
  "er",
  "on",
  "st",
  "co",
  "re",
];

interface PartyPlayer {
  id: string;
  name: string;
  hearts: number;
  words: number;
}

export function BombPartyGame({
  myId,
  myName,
  matchId,
  players,
  seed,
  subscribeEvent,
  sendEvent,
  onScoreSaved,
}: GameComponentProps) {
  const rngRef = useRef(makeSeededRng(seed));
  const savedRef = useRef(false);

  const [roster, setRoster] = useState<PartyPlayer[]>(() => {
    const base = players.length > 0 ? players : [{ id: myId, name: myName }];
    return base.slice(0, 10).map((p) => ({ ...p, hearts: 3, words: 0 }));
  });
  const [turnIdx, setTurnIdx] = useState(0);
  const [prompt, setPrompt] = useState(() => SYLLABLES[Math.floor(makeSeededRng(seed)() * SYLLABLES.length)]);
  const [timeLeft, setTimeLeft] = useState(10);
  const [draft, setDraft] = useState("");
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState("พิมพ์คำที่มีพยางค์นี้ให้ทันก่อนระเบิด!");
  const [winner, setWinner] = useState<PartyPlayer | null>(null);

  const nextSyllable = useCallback(() => {
    return SYLLABLES[Math.floor(rngRef.current() * SYLLABLES.length)];
  }, []);

  const reset = useCallback(
    (s: number) => {
      rngRef.current = makeSeededRng(s);
      const base = players.length > 0 ? players : [{ id: myId, name: myName }];
      setRoster(base.slice(0, 10).map((p) => ({ ...p, hearts: 3, words: 0 })));
      setTurnIdx(0);
      setPrompt(SYLLABLES[Math.floor(rngRef.current() * SYLLABLES.length)]);
      setTimeLeft(10);
      setDraft("");
      setUsedWords([]);
      setStatusMsg("พิมพ์คำที่มีพยางค์นี้ให้ทันก่อนระเบิด!");
      setWinner(null);
      savedRef.current = false;
    },
    [myId, myName, players]
  );

  useEffect(() => {
    reset(seed);
  }, [reset, seed]);

  const advanceTurn = useCallback(
    (updatedRoster: PartyPlayer[], curIdx: number, nextPrompt: string) => {
      const alive = updatedRoster.filter((p) => p.hearts > 0);
      if (updatedRoster.length >= 2 && alive.length <= 1) {
        const win = alive[0] ?? null;
        setWinner(win);
        if (win?.id === myId && !savedRef.current) {
          savedRef.current = true;
          void submitArcadeScore("bombparty", Math.max(10, win.words * 10), "win").then(
            () => onScoreSaved?.()
          );
        }
        return;
      }
      if (updatedRoster.length === 1 && alive.length === 0) {
        const me = updatedRoster[0];
        setWinner(me);
        if (!savedRef.current && me.words > 0) {
          savedRef.current = true;
          void submitArcadeScore("bombparty", me.words * 10, "play").then(() =>
            onScoreSaved?.()
          );
        }
        return;
      }
      let next = (curIdx + 1) % updatedRoster.length;
      for (let i = 0; i < updatedRoster.length; i++) {
        if (updatedRoster[next].hearts > 0) break;
        next = (next + 1) % updatedRoster.length;
      }
      setTurnIdx(next);
      setPrompt(nextPrompt);
      setTimeLeft(10);
    },
    [myId, onScoreSaved]
  );

  const activePlayer = roster[turnIdx];
  const isMyTurn = activePlayer?.id === myId && !winner;

  // Countdown tick
  useEffect(() => {
    if (winner) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (isMyTurn) {
            const np = nextSyllable();
            const nextRoster = roster.map((p, i) =>
              i === turnIdx ? { ...p, hearts: Math.max(0, p.hearts - 1) } : p
            );
            setRoster(nextRoster);
            setStatusMsg(`💥 ${activePlayer.name} ไม่ทัน! เสีย 1 หัวใจ`);
            sendEvent("boom", { victimIdx: turnIdx, nextPrompt: np });
            advanceTurn(nextRoster, turnIdx, np);
          }
          return 10;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activePlayer?.name, advanceTurn, isMyTurn, nextSyllable, roster, sendEvent, turnIdx, winner]);

  const remoteHandlerRef = useRef<(pkt: import("./types").ArcadeGameEvent) => void>(() => {});
  remoteHandlerRef.current = (pkt) => {
    if (pkt.fromId === myId) return;
    if (pkt.action === "word") {
      const word = String(pkt.data?.word ?? "");
      const np = String(pkt.data?.nextPrompt ?? nextSyllable());
      const idx = Number(pkt.data?.turnIdx ?? turnIdx);
      const nextRoster = roster.map((p, i) =>
        i === idx ? { ...p, words: p.words + 1 } : p
      );
      setRoster(nextRoster);
      setUsedWords((prev) => [...prev, word.toLowerCase()]);
      setStatusMsg(`✅ ${pkt.fromName}: "${word}"`);
      advanceTurn(nextRoster, idx, np);
    } else if (pkt.action === "boom") {
      const idx = Number(pkt.data?.victimIdx ?? turnIdx);
      const np = String(pkt.data?.nextPrompt ?? nextSyllable());
      const nextRoster = roster.map((p, i) =>
        i === idx ? { ...p, hearts: Math.max(0, p.hearts - 1) } : p
      );
      setRoster(nextRoster);
      setStatusMsg(`💥 ${pkt.fromName} ระเบิด! เสีย 1 หัวใจ`);
      advanceTurn(nextRoster, idx, np);
    }
  };

  // Remote packets (imperative subscription — no infinite loop or dropped packets)
  useEffect(() => {
    return subscribeEvent((pkt) => remoteHandlerRef.current(pkt));
  }, [subscribeEvent]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isMyTurn) return;
    const word = draft.trim();
    const lower = word.toLowerCase();
    if (word.length < prompt.length + 1) {
      setStatusMsg(`⚠️ คำต้องยาวกว่าพยางค์ "${prompt}"`);
      return;
    }
    if (!lower.includes(prompt.toLowerCase())) {
      setStatusMsg(`⚠️ ต้องมีคำว่า "${prompt}" อยู่ในคำตอบ`);
      return;
    }
    if (usedWords.includes(lower)) {
      setStatusMsg(`⚠️ "${word}" ถูกใช้ไปแล้ว!`);
      return;
    }
    const np = nextSyllable();
    const nextRoster = roster.map((p, i) =>
      i === turnIdx ? { ...p, words: p.words + 1 } : p
    );
    setRoster(nextRoster);
    setUsedWords((prev) => [...prev, lower]);
    setDraft("");
    setStatusMsg(`✅ ${myName}: "${word}"`);
    sendEvent("word", { word, turnIdx, nextPrompt: np });
    advanceTurn(nextRoster, turnIdx, np);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          {winner
            ? roster.length === 1
              ? `💥 จบเกม! ตอบได้ ${winner.words} คำ`
              : `🏆 ผู้ชนะ: ${winner.name}`
            : isMyTurn
            ? "⚡ ตาคุณ!"
            : `⏳ ตา ${activePlayer?.name ?? ""}`}
        </span>
        {!matchId && (
          <button
            type="button"
            onClick={() => reset(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      {/* Bomb prompt */}
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#806b3e] bg-[#26231c] py-5 text-center">
        <p className="text-[11px] text-[#bab5a9]">พิมพ์คำที่มีพยางค์นี้</p>
        <p className="mt-1 text-4xl font-extrabold tracking-wider text-[#ffd43a]">
          {prompt}
        </p>
        <p
          className={`mt-2 text-sm font-bold ${
            timeLeft <= 3 ? "animate-pulse text-rose-400" : "text-[#f8f3e8]"
          }`}
        >
          💣 {timeLeft}s
        </p>
      </div>

      <p className="text-center text-xs text-[#f7cf50]">{statusMsg}</p>

      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!isMyTurn}
          placeholder={isMyTurn ? `พิมพ์คำที่มี "${prompt}" แล้วกด Enter…` : `รอ ${activePlayer?.name ?? "เพื่อน"} ตอบ…`}
          className="min-w-0 flex-1 rounded-lg border border-[#41403c] bg-[#262627] px-3 py-2 text-xs text-[#f8f3e8] disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!isMyTurn || !draft.trim()}
          className="rounded-lg bg-[#ffd43a] px-4 py-2 text-xs font-bold text-[#272116] disabled:opacity-40"
        >
          ส่ง!
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {roster.map((p, idx) => (
          <span
            key={p.id}
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              idx === turnIdx && !winner
                ? "border border-[#ffd43a] bg-[#3b3222] text-[#ffd43a]"
                : p.hearts > 0
                ? "bg-[#262627]"
                : "bg-[#262627]/40 text-[#bab5a9] line-through"
            }`}
          >
            {p.name} {"❤️".repeat(p.hearts)} ({p.words})
          </span>
        ))}
      </div>
    </div>
  );
}
