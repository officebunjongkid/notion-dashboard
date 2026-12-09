import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  deletePresentationDeck,
  updatePresentationDeck,
} from "@/lib/phase5-store";
import { canAccessSlideStudio } from "@/lib/rbac";
import type { SlideThemeId, UpdatePresentationDeckInput } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_THEMES: readonly SlideThemeId[] = [
  "midnight_cobalt",
  "warm_editorial",
  "emerald_sage",
  "noir_gold",
  "swiss_crimson",
  "clean_mono",
];

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessSlideStudio,
    "Forbidden: Slide Studio จำกัดเฉพาะ Creative, AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing deck id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as UpdatePresentationDeckInput;
    if (
      body.themeId !== undefined &&
      !(VALID_THEMES as readonly string[]).includes(body.themeId)
    ) {
      return NextResponse.json({ error: "Invalid themeId" }, { status: 400 });
    }

    const deck = await updatePresentationDeck(auth.user, id, {
      title: typeof body.title === "string" ? body.title : undefined,
      clientName:
        typeof body.clientName === "string" ? body.clientName : undefined,
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle : undefined,
      themeId: body.themeId,
      accentColor:
        typeof body.accentColor === "string" ? body.accentColor : undefined,
      slides: Array.isArray(body.slides) ? body.slides : undefined,
    });

    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, deck }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update deck";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessSlideStudio,
    "Forbidden: Slide Studio จำกัดเฉพาะ Creative, AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing deck id" }, { status: 400 });
  }

  try {
    const deleted = await deletePresentationDeck(auth.user, id);
    if (!deleted) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete deck";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
