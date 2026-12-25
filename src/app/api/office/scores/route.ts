import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_GAMES = new Set([
  "worms",
  "tetris",
  "pacman",
  "gartic",
  "snake",
  "bomberman",
  "bombparty",
  "uno",
  "spyfall",
  "flappy",
]);

type GameType =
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

interface ScoreRow {
  userId: string;
  memberName: string;
  game: GameType;
  score: number;
  detail: string;
  createdAt: string;
}

const LOCAL_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "bunjongkid-os", "office-scores.local.json")
  : path.join(process.cwd(), "data", "office-scores.local.json");

async function readLocal(): Promise<ScoreRow[]> {
  try {
    const raw = await fs.readFile(LOCAL_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ScoreRow[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(rows: ScoreRow[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_PATH), { recursive: true });
  await fs.writeFile(LOCAL_PATH, JSON.stringify(rows.slice(0, 500), null, 2), "utf8");
}

function aggregateLeaderboard(rows: ScoreRow[]) {
  const byGame: Record<GameType, Map<string, { name: string; best: number; wins: number }>> = {
    worms: new Map(),
    tetris: new Map(),
    pacman: new Map(),
    gartic: new Map(),
    snake: new Map(),
    bomberman: new Map(),
    bombparty: new Map(),
    uno: new Map(),
    spyfall: new Map(),
    flappy: new Map(),
  };

  for (const r of rows) {
    const bucket = byGame[r.game];
    if (!bucket) continue;
    const prev = bucket.get(r.userId) ?? { name: r.memberName, best: 0, wins: 0 };
    const isWin = r.detail === "win";
    bucket.set(r.userId, {
      name: r.memberName,
      best: Math.max(prev.best, r.score),
      wins: prev.wins + (isWin ? 1 : 0),
    });
  }

  const out: Record<GameType, Array<{ userId: string; name: string; best: number; wins: number }>> = {
    worms: [],
    tetris: [],
    pacman: [],
    gartic: [],
    snake: [],
    bomberman: [],
    bombparty: [],
    uno: [],
    spyfall: [],
    flappy: [],
  };

  for (const game of Object.keys(byGame) as GameType[]) {
    out[game] = Array.from(byGame[game].entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.wins - a.wins || b.best - a.best)
      .slice(0, 10);
  }

  return out;
}

export async function GET() {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  try {
    if (isSupabaseConfigured() && !auth.user.isDemo) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from("office_game_scores")
        .select("user_id, member_name, game, score, detail, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      const rows: ScoreRow[] = (data ?? [])
        .filter((r) => VALID_GAMES.has(String(r.game)))
        .map((r) => ({
          userId: String(r.user_id),
          memberName: String(r.member_name),
          game: r.game as GameType,
          score: Number(r.score) || 0,
          detail: String(r.detail ?? ""),
          createdAt: String(r.created_at),
        }));
      return NextResponse.json(aggregateLeaderboard(rows), { status: 200 });
    }

    const rows = (await readLocal()).filter((r) => VALID_GAMES.has(r.game));
    return NextResponse.json(aggregateLeaderboard(rows), { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "โหลดตารางคะแนนไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const MAX_SCORE_BY_GAME: Record<GameType, number> = {
  worms: 2000,
  tetris: 100000,
  pacman: 5000,
  gartic: 5000,
  snake: 5000,
  bomberman: 2000,
  bombparty: 2000,
  uno: 1000,
  spyfall: 1000,
  flappy: 2000,
};

const VALID_DETAILS = new Set(["", "win", "play", "lose", "draw"]);
const lastSubmitByUser = new Map<string, number>();

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  const now = Date.now();
  const prevAt = lastSubmitByUser.get(auth.user.id) ?? 0;
  if (now - prevAt < 3000) {
    return NextResponse.json({ error: "Too many score submissions" }, { status: 429 });
  }
  lastSubmitByUser.set(auth.user.id, now);

  try {
    const body = (await request.json().catch(() => null)) as {
      game?: string;
      score?: number;
      detail?: string;
    } | null;

    if (!body?.game || !VALID_GAMES.has(body.game)) {
      return NextResponse.json({ error: "Invalid game" }, { status: 400 });
    }
    const game = body.game as GameType;
    const score = Math.round(Number(body.score));
    const maxScore = MAX_SCORE_BY_GAME[game] ?? 10000;
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
      return NextResponse.json({ error: "Invalid score" }, { status: 400 });
    }
    const rawDetail =
      typeof body.detail === "string"
        ? body.detail.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40)
        : "";
    const detail = VALID_DETAILS.has(rawDetail) ? rawDetail : "play";
    const memberName = (auth.user.fullName || auth.user.email).trim().slice(0, 40);

    if (isSupabaseConfigured() && !auth.user.isDemo) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.from("office_game_scores").insert({
        user_id: auth.user.id,
        member_name: memberName,
        game: body.game,
        score,
        detail,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const rows = await readLocal();
    rows.unshift({
      userId: auth.user.id,
      memberName,
      game: body.game as GameType,
      score,
      detail,
      createdAt: new Date().toISOString(),
    });
    await writeLocal(rows);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "บันทึกคะแนนไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
