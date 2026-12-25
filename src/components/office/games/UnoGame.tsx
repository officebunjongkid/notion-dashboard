"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

type UnoColor = "red" | "yellow" | "green" | "blue" | "wild";
type UnoValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "rev"
  | "+2"
  | "wild"
  | "+4";

interface UnoCard {
  id: string;
  color: UnoColor;
  value: UnoValue;
}

const COLOR_STYLES: Record<UnoColor, string> = {
  red: "bg-[#e74c3c] text-white border-[#ff7979]",
  yellow: "bg-[#f1c40f] text-[#1e1d1b] border-[#ffeaa7]",
  green: "bg-[#2ecc71] text-[#111] border-[#7bed9f]",
  blue: "bg-[#3498db] text-white border-[#74b9ff]",
  wild: "bg-gradient-to-br from-[#e74c3c] via-[#f1c40f] to-[#3498db] text-white border-white",
};

const COLOR_DOT: Record<Exclude<UnoColor, "wild">, string> = {
  red: "#e74c3c",
  yellow: "#f1c40f",
  green: "#2ecc71",
  blue: "#3498db",
};

function cardLabel(v: UnoValue): string {
  if (v === "skip") return "🚫";
  if (v === "rev") return "🔄";
  if (v === "wild") return "🌈";
  return v;
}

function buildDeck(seed: number): UnoCard[] {
  const rng = makeSeededRng(seed);
  const colors: Array<Exclude<UnoColor, "wild">> = ["red", "yellow", "green", "blue"];
  const vals: UnoValue[] = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "rev", "+2"];
  const deck: UnoCard[] = [];
  let seq = 0;
  for (const c of colors) {
    for (const v of vals) {
      deck.push({ id: `c${seq++}`, color: c, value: v });
      if (v !== "0") deck.push({ id: `c${seq++}`, color: c, value: v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `w${seq++}`, color: "wild", value: "wild" });
    deck.push({ id: `w4${seq++}`, color: "wild", value: "+4" });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function canPlay(card: UnoCard, top: UnoCard, activeColor: Exclude<UnoColor, "wild">): boolean {
  if (card.color === "wild") return true;
  if (card.color === activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export function UnoGame({
  myId,
  myName,
  matchId,
  players,
  seed,
  subscribeEvent,
  sendEvent,
  onScoreSaved,
}: GameComponentProps) {
  const savedRef = useRef(false);
  const [roster, setRoster] = useState<Array<{ id: string; name: string; isBot?: boolean }>>([]);
  const [hands, setHands] = useState<Record<string, UnoCard[]>>({});
  const [pile, setPile] = useState<UnoCard[]>([]);
  const [drawPile, setDrawPile] = useState<UnoCard[]>([]);
  const [activeColor, setActiveColor] = useState<Exclude<UnoColor, "wild">>("red");
  const [turnIdx, setTurnIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [pendingWild, setPendingWild] = useState<UnoCard | null>(null);
  const [status, setStatus] = useState("เริ่มเกม UNO!");
  const [winner, setWinner] = useState<string | null>(null);

  const initGame = useCallback(
    (s: number) => {
      const list =
        players.length >= 2
          ? players.slice(0, 8).map((p) => ({ ...p, isBot: false }))
          : [
              { id: myId, name: myName, isBot: false },
              { id: "bot-1", name: "🤖 บอทแดง", isBot: true },
              { id: "bot-2", name: "🤖 บอทฟ้า", isBot: true },
            ];
      const deck = buildDeck(s);
      const dealt: Record<string, UnoCard[]> = {};
      for (const p of list) dealt[p.id] = deck.splice(0, 7);
      let first = deck.pop()!;
      while (first.color === "wild") {
        deck.unshift(first);
        first = deck.pop()!;
      }
      setRoster(list);
      setHands(dealt);
      setPile([first]);
      setDrawPile(deck);
      setActiveColor(first.color as Exclude<UnoColor, "wild">);
      setTurnIdx(0);
      setDir(1);
      setPendingWild(null);
      setWinner(null);
      setStatus(`เริ่มเกม! ตา ${list[0].name}`);
      savedRef.current = false;
    },
    [myId, myName, players]
  );

  useEffect(() => {
    initGame(seed);
  }, [initGame, seed]);

  const topCard = pile[pile.length - 1];
  const currentPlayer = roster[turnIdx];
  const isMyTurn = currentPlayer?.id === myId && !winner;

  const applyPlay = useCallback(
    (
      playerId: string,
      cardId: string,
      chosenColor?: Exclude<UnoColor, "wild">
    ) => {
      const pIdx = roster.findIndex((p) => p.id === playerId);
      if (pIdx === -1) return;
      const hand = hands[playerId] ?? [];
      const card = hand.find((c) => c.id === cardId);
      if (!card) return;

      const nextHand = hand.filter((c) => c.id !== cardId);
      const nextColor: Exclude<UnoColor, "wild"> =
        card.color === "wild" ? chosenColor || "red" : card.color;
      let nextDir = dir;
      let step = 1;
      let drawPenalty = 0;

      if (card.value === "rev") {
        if (roster.length === 2) step = 2;
        else nextDir = (dir * -1) as 1 | -1;
      } else if (card.value === "skip") {
        step = 2;
      } else if (card.value === "+2") {
        drawPenalty = 2;
        step = 2;
      } else if (card.value === "+4") {
        drawPenalty = 4;
        step = 2;
      }

      const nextDraw = [...drawPile];
      const nextHands: Record<string, UnoCard[]> = { ...hands, [playerId]: nextHand };
      if (drawPenalty > 0) {
        const victimIdx = (pIdx + nextDir + roster.length) % roster.length;
        const victimId = roster[victimIdx].id;
        const extra = nextDraw.splice(0, drawPenalty);
        nextHands[victimId] = [...(nextHands[victimId] ?? []), ...extra];
      }

      setHands(nextHands);
      setPile((prev) => [...prev, card]);
      setDrawPile(nextDraw);
      setActiveColor(nextColor);
      setDir(nextDir);

      if (nextHand.length === 0) {
        setWinner(roster[pIdx].name);
        setStatus(`🎉 ${roster[pIdx].name} UNO ชนะแล้ว!`);
        if (playerId === myId && !savedRef.current) {
          savedRef.current = true;
          void submitArcadeScore("uno", 100, "win").then(() => onScoreSaved?.());
        }
        return;
      }

      const nextIdx = (pIdx + nextDir * step + roster.length * 4) % roster.length;
      setTurnIdx(nextIdx);
      setStatus(
        `${roster[pIdx].name} ลง ${cardLabel(card.value)}${
          nextHand.length === 1 ? " · UNO!!" : ""
        }${drawPenalty ? ` (เพื่อนจั่ว +${drawPenalty}!)` : ""}`
      );
    },
    [dir, drawPile, hands, myId, onScoreSaved, roster]
  );

  const applyDraw = useCallback(
    (playerId: string) => {
      const pIdx = roster.findIndex((p) => p.id === playerId);
      if (pIdx === -1) return;
      const nextDraw = [...drawPile];
      const drawn = nextDraw.shift();
      if (drawn) {
        setHands((prev) => ({
          ...prev,
          [playerId]: [...(prev[playerId] ?? []), drawn],
        }));
      }
      setDrawPile(nextDraw);
      const nextIdx = (pIdx + dir + roster.length) % roster.length;
      setTurnIdx(nextIdx);
      setStatus(`${roster[pIdx].name} จั่วการ์ด 1 ใบ`);
    },
    [dir, drawPile, roster]
  );

  const applyPlayRef = useRef(applyPlay);
  applyPlayRef.current = applyPlay;
  const applyDrawRef = useRef(applyDraw);
  applyDrawRef.current = applyDraw;

  // Remote sync (imperative subscription — prevents infinite re-run loop & dropped events)
  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "play") {
        const d = pkt.data as { cardId?: string; color?: Exclude<UnoColor, "wild"> };
        if (d?.cardId) applyPlayRef.current(pkt.fromId, d.cardId, d.color);
      } else if (pkt.action === "draw") {
        applyDrawRef.current(pkt.fromId);
      }
    });
  }, [myId, subscribeEvent]);

  // Solo bot turn
  useEffect(() => {
    if (!currentPlayer?.isBot || winner || !topCard) return;
    const id = window.setTimeout(() => {
      const botHand = hands[currentPlayer.id] ?? [];
      const playable = botHand.find((c) => canPlay(c, topCard, activeColor));
      if (playable) {
        const colors: Array<Exclude<UnoColor, "wild">> = ["red", "yellow", "green", "blue"];
        const chosen = colors[Math.floor(Math.random() * 4)];
        applyPlay(currentPlayer.id, playable.id, chosen);
      } else {
        applyDraw(currentPlayer.id);
      }
    }, 850);
    return () => window.clearTimeout(id);
  }, [activeColor, applyDraw, applyPlay, currentPlayer, hands, topCard, winner]);

  function handleCardClick(card: UnoCard) {
    if (!isMyTurn || !topCard || !canPlay(card, topCard, activeColor)) return;
    if (card.color === "wild") {
      setPendingWild(card);
      return;
    }
    applyPlay(myId, card.id);
    sendEvent("play", { cardId: card.id });
  }

  function handlePickWildColor(c: Exclude<UnoColor, "wild">) {
    if (!pendingWild) return;
    const card = pendingWild;
    setPendingWild(null);
    applyPlay(myId, card.id, c);
    sendEvent("play", { cardId: card.id, color: c });
  }

  function handleDrawClick() {
    if (!isMyTurn) return;
    applyDraw(myId);
    sendEvent("draw");
  }

  const myHand = hands[myId] ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#ffd43a]">
          {winner
            ? `🏆 ${winner} ชนะ!`
            : isMyTurn
            ? "🃏 ตาคุณ!"
            : `⏳ ตา ${currentPlayer?.name ?? "…"}`}
        </span>
        <span className="text-[11px] text-[#bab5a9]">{status}</span>
        {!matchId && (
          <button
            type="button"
            onClick={() => initGame(Date.now())}
            className="inline-flex items-center gap-1 rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            เริ่มใหม่
          </button>
        )}
      </div>

      {/* Players & card counts */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {roster.map((p, i) => {
          const cnt = hands[p.id]?.length ?? 0;
          return (
            <span
              key={p.id}
              className={`rounded-full px-2.5 py-0.5 font-bold ${
                i === turnIdx && !winner
                  ? "border border-[#ffd43a] bg-[#3b3222] text-[#ffd43a]"
                  : "bg-[#262627] text-[#bab5a9]"
              }`}
            >
              {p.name}: {cnt} ใบ{cnt === 1 ? " 🔥" : ""}
            </span>
          );
        })}
      </div>

      {/* Center table: top card + draw pile */}
      <div className="flex items-center justify-center gap-5 rounded-2xl border border-[#41403c] bg-[#22201e] py-4">
        <button
          type="button"
          disabled={!isMyTurn}
          onClick={handleDrawClick}
          className="flex h-24 w-16 flex-col items-center justify-center rounded-xl border-2 border-[#806b3e] bg-[#19191b] text-xs font-extrabold text-[#ffd43a] shadow transition hover:scale-105 disabled:opacity-50"
        >
          <span>🃏</span>
          <span className="mt-1 text-[10px]">จั่ว ({drawPile.length})</span>
        </button>

        {topCard && (
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`flex h-24 w-16 items-center justify-center rounded-xl border-2 text-2xl font-extrabold shadow-lg ${
                COLOR_STYLES[topCard.color]
              }`}
            >
              {cardLabel(topCard.value)}
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] text-[#bab5a9]">
              สีปัจจุบัน:{" "}
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: COLOR_DOT[activeColor] }}
              />
            </span>
          </div>
        )}
      </div>

      {/* Wild color picker */}
      {pendingWild && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#ffd43a] bg-[#262627] p-2.5 text-xs">
          <span className="font-bold text-[#ffd43a]">เลือกสี:</span>
          {(["red", "yellow", "green", "blue"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => handlePickWildColor(c)}
              className="h-7 w-7 rounded-full border-2 border-white shadow"
              style={{ backgroundColor: COLOR_DOT[c] }}
            />
          ))}
        </div>
      )}

      {/* My hand */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {myHand.map((card) => {
          const playable = isMyTurn && topCard && canPlay(card, topCard, activeColor);
          return (
            <button
              key={card.id}
              type="button"
              disabled={!playable}
              onClick={() => handleCardClick(card)}
              className={`flex h-20 w-13 items-center justify-center rounded-xl border-2 text-lg font-extrabold shadow transition ${
                COLOR_STYLES[card.color]
              } ${
                playable
                  ? "cursor-pointer hover:-translate-y-1.5 ring-2 ring-[#ffd43a]"
                  : "opacity-45 cursor-not-allowed"
              }`}
            >
              {cardLabel(card.value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
