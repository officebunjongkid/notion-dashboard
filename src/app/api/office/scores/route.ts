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

type GameType = "catch" | "ox" | "memory";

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
  await fs.writeFile(LOCAL_PATH, JSON.stringify(rows.slice(0, 300), null, 2), "utf8");
}

function aggregateLeaderboard(rows: ScoreRow[]) {
  const catchBest = new Map<string, { name: string; score: number }>();
  const oxWins = new Map<string, { name: string; wins: number }>();
  const memoryBest = new Map<string, { name: string; moves: number; sec: number }>();

  for (const r of rows) {
    if (r.game === "catch") {
      const prev = catchBest.get(r.userId);
      if (!prev || r.score > prev.score) {
        catchBest.set(r.userId, { name: r.memberName, score: r.score });
      }
    } else if (r.game === "ox") {
      const prev = oxWins.get(r.userId);
      oxWins.set(r.userId, {
        name: r.memberName,
        wins: (prev?.wins ?? 0) + (r.score > 0 ? 1 : 0),
      });
    } else if (r.game === "memory" && r.score > 0) {
      const sec = Number(r.detail) || 0;
      const prev = memoryBest.get(r.userId);
      if (!prev || r.score < prev.moves || (r.score === prev.moves && sec < prev.sec)) {
        memoryBest.set(r.userId, { name: r.memberName, moves: r.score, sec });
      }
    }
  }

  return {
    catch: Array.from(catchBest.entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10),
    ox: Array.from(oxWins.entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .filter((v) => v.wins > 0)
      .sort((a, b) => b.wins - a.wins)
      .slice(0, 10),
    memory: Array.from(memoryBest.entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => a.moves - b.moves || a.sec - b.sec)
      .slice(0, 10),
  };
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
        .limit(300);
      if (error) throw new Error(error.message);
      const rows: ScoreRow[] = (data ?? []).map((r) => ({
        userId: String(r.user_id),
        memberName: String(r.member_name),
        game: r.game as GameType,
        score: Number(r.score) || 0,
        detail: String(r.detail ?? ""),
        createdAt: String(r.created_at),
      }));
      return NextResponse.json(aggregateLeaderboard(rows), { status: 200 });
    }

    const rows = await readLocal();
    return NextResponse.json(aggregateLeaderboard(rows), { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "โหลดตารางคะแนนไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;

  try {
    const body = (await request.json().catch(() => null)) as {
      game?: string;
      score?: number;
      detail?: string;
    } | null;

    if (!body || (body.game !== "catch" && body.game !== "ox" && body.game !== "memory")) {
      return NextResponse.json({ error: "Invalid game" }, { status: 400 });
    }
    const score = Math.round(Number(body.score));
    if (!Number.isFinite(score) || score < 0 || score > 10000) {
      return NextResponse.json({ error: "Invalid score" }, { status: 400 });
    }
    const detail =
      typeof body.detail === "string"
        ? body.detail.replace(/[\u0000-\u001f]/g, "").slice(0, 40)
        : "";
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
      game: body.game,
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
