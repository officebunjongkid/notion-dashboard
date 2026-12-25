"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, Vote } from "lucide-react";
import {
  makeSeededRng,
  submitArcadeScore,
  type GameComponentProps,
} from "./types";

const LOCATIONS: ReadonlyArray<{ place: string; roles: string[] }> = [
  { place: "ร้านกาแฟ", roles: ["บาริสต้า", "ลูกค้าประจำ", "คนส่งเมล็ดกาแฟ", "ฟรีแลนซ์นั่งทำงาน"] },
  { place: "กองถ่ายโฆษณา", roles: ["ผู้กำกับ", "ตากล้อง", "นักแสดง", "Art Director", "คนถือไมค์บูม"] },
  { place: "ชายหาดภูเก็ต", roles: ["ไลฟ์การ์ด", "นักท่องเที่ยว", "คนขายส้มตำ", "ครูสอนเซิร์ฟ"] },
  { place: "สถานีอวกาศ", roles: ["กัปตัน", "วิศวกร", "นักวิทยาศาสตร์", "เอเลี่ยนแฝงตัว"] },
  { place: "โรงภาพยนตร์", roles: ["คนขายป๊อปคอร์น", "คนฉายหนัง", "ผู้ชมแถวหน้า", "คนตรวจตั๋ว"] },
  { place: "สยามพารากอน", roles: ["รปภ.", "พนักงานช็อปหรู", "อินฟลูเอนเซอร์", "นักช้อป"] },
  { place: "โรงพยาบาล", roles: ["หมอ", "พยาบาล", "คนไข้", "เภสัชกร"] },
  { place: "สนามบินสุวรรณภูมิ", roles: ["กัปตัน", "แอร์โฮสเตส", "ตม.", "ผู้โดยสารตกเครื่อง"] },
  { place: "ออฟฟิศบรรจงคิด", roles: ["Art Director", "กราฟิก", "AE", "CEO", "บัญชี"] },
  { place: "ร้านหมูกระทะ", roles: ["เจ้าของร้าน", "เด็กเสิร์ฟ", "สายกินบุฟเฟต์", "คนย่างประจำโต๊ะ"] },
  { place: "คอนเสิร์ตใหญ่", roles: ["นักร้อง", "ซาวด์เอ็นจิเนียร์", "แฟนคลับแถวหน้า", "การ์ด"] },
  { place: "สวนสัตว์", roles: ["คนเลี้ยงช้าง", "นักท่องเที่ยว", "สัตวแพทย์", "ไกด์"] },
];

export function SpyfallGame({
  myId,
  myName,
  players,
  seed,
  subscribeEvent,
  sendEvent,
  onScoreSaved,
}: GameComponentProps) {
  const roster = useMemo(
    () => (players.length > 0 ? players.slice(0, 10) : [{ id: myId, name: myName }]),
    [myId, myName, players]
  );

  const assignment = useMemo(() => {
    const rng = makeSeededRng(seed);
    const loc = LOCATIONS[Math.floor(rng() * LOCATIONS.length)];
    const spyIdx = Math.floor(rng() * roster.length);
    const spy = roster[spyIdx];
    const myIdx = Math.max(0, roster.findIndex((p) => p.id === myId));
    return {
      loc,
      spy,
      isSpy: spy.id === myId,
      myRole: loc.roles[myIdx % loc.roles.length],
    };
  }, [myId, roster, seed]);

  const [hideCard, setHideCard] = useState(false);
  const [timeLeft, setTimeLeft] = useState(180);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [spyGuess, setSpyGuess] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const savedRef = useRef(false);

  useEffect(() => {
    setTimeLeft(180);
    setVotes({});
    setSpyGuess(null);
    setRevealed(false);
    savedRef.current = false;
  }, [seed]);

  useEffect(() => {
    if (revealed) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [revealed]);

  useEffect(() => {
    return subscribeEvent((pkt) => {
      if (pkt.fromId === myId) return;
      if (pkt.action === "vote") {
        const targetId = String(pkt.data?.targetId ?? "");
        if (targetId) {
          setVotes((prev) => ({ ...prev, [pkt.fromId]: targetId }));
        }
      } else if (pkt.action === "spy-guess") {
        const place = String(pkt.data?.place ?? "");
        if (place) {
          setSpyGuess(place);
          setRevealed(true);
        }
      } else if (pkt.action === "reveal") {
        setRevealed(true);
      }
    });
  }, [myId, subscribeEvent]);

  // Tally votes
  const tally: Record<string, number> = {};
  for (const targetId of Object.values(votes)) {
    tally[targetId] = (tally[targetId] ?? 0) + 1;
  }
  const allVoted = roster.length >= 2 && Object.keys(votes).length >= roster.length;
  const topVotedId = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];

  useEffect(() => {
    if (allVoted && !revealed) setRevealed(true);
  }, [allVoted, revealed]);

  const spyWon =
    revealed &&
    (spyGuess === assignment.loc.place ||
      (spyGuess === null && topVotedId !== assignment.spy.id));

  useEffect(() => {
    if (!revealed || savedRef.current) return;
    savedRef.current = true;
    const iWon = assignment.isSpy ? spyWon : !spyWon;
    if (iWon) {
      void submitArcadeScore("spyfall", 100, "win").then(() => onScoreSaved?.());
    }
  }, [assignment.isSpy, onScoreSaved, revealed, spyWon]);

  function castVote(targetId: string) {
    if (revealed) return;
    setVotes((prev) => ({ ...prev, [myId]: targetId }));
    sendEvent("vote", { targetId });
  }

  function submitSpyGuess(place: string) {
    if (!assignment.isSpy || revealed) return;
    setSpyGuess(place);
    setRevealed(true);
    sendEvent("spy-guess", { place });
  }

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#ffd43a]">
          🕵️ สายลับออฟฟิศ ({roster.length} คน)
        </span>
        <span className="rounded-full bg-[#262627] px-2.5 py-0.5 text-[11px]">
          ⏱ {mm}:{ss}
        </span>
      </div>

      {/* Secret Role Card */}
      <div className="rounded-2xl border-2 border-[#806b3e] bg-[#26231c] p-4 text-center">
        <div className="mb-1 flex justify-end">
          <button
            type="button"
            onClick={() => setHideCard((h) => !h)}
            className="inline-flex items-center gap-1 text-[11px] text-[#bab5a9] hover:text-white"
          >
            {hideCard ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {hideCard ? "เปิดดูการ์ด" : "ซ่อนการ์ด"}
          </button>
        </div>
        {hideCard ? (
          <p className="py-4 text-sm text-[#bab5a9]">🙈 ซ่อนบทบาทไว้ชั่วคราว</p>
        ) : assignment.isSpy ? (
          <div className="space-y-1 py-2">
            <p className="text-xl font-extrabold text-rose-400">🕵️ คุณคือสายลับ!</p>
            <p className="text-xs text-[#bab5a9]">
              เนียนตอบคำถามให้ได้ แล้วทายสถานที่ลับให้ถูกก่อนโดนจับ!
            </p>
          </div>
        ) : (
          <div className="space-y-1 py-2">
            <p className="text-xs text-[#bab5a9]">สถานที่ลับคือ</p>
            <p className="text-2xl font-extrabold text-[#ffd43a]">
              📍 {assignment.loc.place}
            </p>
            <p className="text-xs text-emerald-300">บทบาทของคุณ: {assignment.myRole}</p>
          </div>
        )}
      </div>

      {/* Result Banner */}
      {revealed ? (
        <div className="rounded-xl border border-[#ffd43a] bg-[#3b3222] p-3 text-center text-xs space-y-1">
          <p className="text-base font-extrabold text-[#ffd43a]">
            {spyWon ? `🕵️ สายลับ (${assignment.spy.name}) ชนะ!` : "🎉 ชาวออฟฟิศจับสายลับได้!"}
          </p>
          <p className="text-[#f8f3e8]">
            สถานที่ลับ: <b>{assignment.loc.place}</b> · สายลับคือ{" "}
            <b>{assignment.spy.name}</b>
            {spyGuess ? ` (สายลับทาย: ${spyGuess})` : ""}
          </p>
        </div>
      ) : (
        <>
          {/* Vote Suspect */}
          <div className="space-y-1.5 rounded-xl border border-[#41403c] bg-[#262627] p-3 text-xs">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1 font-bold text-[#f7cf50]">
                <Vote className="h-3.5 w-3.5" />
                โหวตจับสายลับ ({Object.keys(votes).length}/{roster.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  setRevealed(true);
                  sendEvent("reveal");
                }}
                className="text-[10px] text-[#bab5a9] underline hover:text-white"
              >
                เฉลยเลย
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roster.map((p) => {
                const selected = votes[myId] === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => castVote(p.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      selected
                        ? "bg-rose-500 text-white"
                        : "border border-[#41403c] bg-[#19191b] text-[#f8f3e8] hover:border-[#ffd43a]"
                    }`}
                  >
                    {p.name} {tally[p.id] ? `(${tally[p.id]})` : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spy Guess Panel */}
          {assignment.isSpy && (
            <div className="space-y-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs">
              <p className="font-bold text-rose-300">
                🎯 สายลับทายสถานที่ลับ (ทายถูกชนะทันที!):
              </p>
              <div className="flex flex-wrap gap-1">
                {LOCATIONS.map((l) => (
                  <button
                    key={l.place}
                    type="button"
                    onClick={() => submitSpyGuess(l.place)}
                    className="rounded-md bg-[#19191b] px-2 py-1 text-[10px] text-[#f8f3e8] hover:bg-[#ffd43a] hover:text-[#272116]"
                  >
                    {l.place}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className="text-[10px] text-[#bab5a9]">
        คุยกันผ่านไมค์/แชทออฟฟิศ ถามคำถามอ้อมๆ เพื่อหาว่าใครไม่รู้สถานที่ลับ!
      </p>
    </div>
  );
}
