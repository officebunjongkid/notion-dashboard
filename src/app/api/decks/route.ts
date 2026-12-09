import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  createPresentationDeck,
  listPresentationDecks,
} from "@/lib/phase5-store";
import { canAccessSlideStudio } from "@/lib/rbac";
import type { CreatePresentationDeckInput, SlideThemeId } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_THEMES: readonly SlideThemeId[] = [
  "midnight_cobalt",
  "warm_editorial",
  "emerald_sage",
  "noir_gold",
  "swiss_crimson",
  "clean_mono",
];

export async function GET() {
  const auth = await requireApiUser(
    canAccessSlideStudio,
    "Forbidden: Slide Studio จำกัดเฉพาะ Creative, AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const decks = await listPresentationDecks(auth.user);
    return NextResponse.json({ decks }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load decks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessSlideStudio,
    "Forbidden: Slide Studio จำกัดเฉพาะ Creative, AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Partial<CreatePresentationDeckInput>;
    const title = typeof body.title === "string" ? body.title.trim() : "";

    if (!title) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อ Presentation Deck" },
        { status: 400 }
      );
    }

    if (
      body.themeId !== undefined &&
      !(VALID_THEMES as readonly string[]).includes(body.themeId)
    ) {
      return NextResponse.json({ error: "Invalid themeId" }, { status: 400 });
    }

    const deck = await createPresentationDeck(auth.user, {
      title,
      clientName:
        typeof body.clientName === "string" ? body.clientName : undefined,
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : undefined,
      themeId: body.themeId,
      accentColor:
        typeof body.accentColor === "string" ? body.accentColor : undefined,
      slides: Array.isArray(body.slides) ? body.slides : [],
    });

    return NextResponse.json({ ok: true, deck }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create deck";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
