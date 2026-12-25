export type ArcadeGameId =
  | "worms"
  | "tetris"
  | "pacman"
  | "gartic"
  | "snake"
  | "bomberman"
  | "bombparty"
  | "uno"
  | "spyfall"
  | "flappy";

export type ArcadeTabId = ArcadeGameId | "leaderboard";

export interface ArcadePlayer {
  id: string;
  name: string;
}

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  icon: string;
  label: string;
  players: string;
  desc: string;
}

export const ARCADE_GAMES: readonly ArcadeGameMeta[] = [
  {
    id: "worms",
    icon: "🪱",
    label: "Worms",
    players: "1–8 คน",
    desc: "หนอนปาระเบิด สลับตายิง บาซูก้า/ระเบิดมือ พื้นดินพังจริง",
  },
  {
    id: "tetris",
    icon: "🧱",
    label: "Tetris",
    players: "1–10 คน",
    desc: "ต่อบล็อกแข่งกัน ลบ 2+ แถวส่งแถวขยะแกล้งเพื่อน",
  },
  {
    id: "pacman",
    icon: "👻",
    label: "Pac-Man",
    players: "1–10 คน",
    desc: "วิ่งแย่งกินจุดในเขาวงกต กินเม็ดใหญ่ไล่งับเพื่อนได้",
  },
  {
    id: "gartic",
    icon: "🎨",
    label: "วาดทายคำ",
    players: "2–10 คน",
    desc: "สลับกันวาดบนกระดาน ทีมพิมพ์ทายแข่งไว",
  },
  {
    id: "snake",
    icon: "🐍",
    label: "Snake",
    players: "1–10 คน",
    desc: "งูวิ่งกินกาแฟในสนามเดียว ดักตัดหน้าเพื่อน",
  },
  {
    id: "bomberman",
    icon: "💣",
    label: "Bomberman",
    players: "1–8 คน",
    desc: "วางระเบิดทำลายกล่องเก็บพลัง ดักระเบิดเพื่อน",
  },
  {
    id: "bombparty",
    icon: "⚡",
    label: "Bomb Party",
    players: "2–10 คน",
    desc: "ต่อคำตามพยางค์ก่อนระเบิดเวลาหมด 3 หัวใจ",
  },
  {
    id: "uno",
    icon: "🃏",
    label: "UNO การ์ดสี",
    players: "1–8 คน",
    desc: "ลงการ์ดสี/เลข +2 +4 ข้ามตา กลับทิศ หมดมือก่อนชนะ",
  },
  {
    id: "spyfall",
    icon: "🕵️",
    label: "สายลับออฟฟิศ",
    players: "3–10 คน",
    desc: "ทุกคนรู้สถานที่ลับ ยกเว้นสายลับ 1 คน ถามตอบแล้วโหวตจับ!",
  },
  {
    id: "flappy",
    icon: "🐤",
    label: "Flappy Race",
    players: "1–10 คน",
    desc: "นกกระโดดลอดท่อด่านเดียวกันพร้อมกัน เห็นเงาเพื่อนบินสดๆ",
  },
];

export type ArcadePacket =
  | {
      type: "lobby-invite";
      game: ArcadeGameId;
      matchId: string;
      fromId: string;
      fromName: string;
    }
  | {
      type: "lobby-join";
      game: ArcadeGameId;
      matchId: string;
      fromId: string;
      fromName: string;
    }
  | {
      type: "lobby-start";
      game: ArcadeGameId;
      matchId: string;
      fromId: string;
      fromName: string;
      players: ArcadePlayer[];
      seed: number;
    }
  | {
      type: "game-event";
      game: ArcadeGameId;
      matchId: string;
      fromId: string;
      fromName: string;
      action: string;
      data?: Record<string, unknown>;
    };

export type ArcadeGameEvent = Extract<ArcadePacket, { type: "game-event" }>;

export interface GameComponentProps {
  myId: string;
  myName: string;
  matchId: string | null;
  isHost: boolean;
  players: ArcadePlayer[];
  seed: number;
  subscribeEvent: (fn: (pkt: ArcadeGameEvent) => void) => () => void;
  sendEvent: (action: string, data?: Record<string, unknown>) => void;
  onScoreSaved?: () => void;
}

export async function submitArcadeScore(
  game: ArcadeGameId,
  score: number,
  detail = ""
): Promise<void> {
  try {
    await fetch("/api/office/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game, score: Math.max(0, Math.round(score)), detail }),
    });
  } catch {
    // Ignore transient network errors
  }
}

export function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
