import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { deleteSalesDeal, updateSalesDeal } from "@/lib/phase5-store";
import { canAccessCrmAndMargins } from "@/lib/rbac";
import type { DealStage, UpdateSalesDealInput } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_STAGES: readonly DealStage[] = [
  "lead",
  "proposal",
  "negotiation",
  "won",
  "lost",
];

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Sales Pipeline จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing deal id" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as UpdateSalesDealInput;
    if (
      body.stage !== undefined &&
      !(VALID_STAGES as readonly string[]).includes(body.stage)
    ) {
      return NextResponse.json({ error: "Invalid deal stage" }, { status: 400 });
    }

    const deal = await updateSalesDeal(auth.user, id, {
      clientName:
        typeof body.clientName === "string" ? body.clientName : undefined,
      dealTitle: typeof body.dealTitle === "string" ? body.dealTitle : undefined,
      contactName:
        typeof body.contactName === "string" ? body.contactName : undefined,
      contactInfo:
        typeof body.contactInfo === "string" ? body.contactInfo : undefined,
      stage: body.stage,
      estimatedValue:
        typeof body.estimatedValue === "number"
          ? body.estimatedValue
          : undefined,
      probability:
        typeof body.probability === "number" ? body.probability : undefined,
      expectedCloseDate:
        body.expectedCloseDate === null ||
        typeof body.expectedCloseDate === "string"
          ? body.expectedCloseDate
          : undefined,
      ownerName: typeof body.ownerName === "string" ? body.ownerName : undefined,
      serviceScope:
        typeof body.serviceScope === "string" ? body.serviceScope : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
    });

    if (!deal) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, deal }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update deal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Sales Pipeline จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing deal id" }, { status: 400 });
  }

  try {
    const deleted = await deleteSalesDeal(auth.user, id);
    if (!deleted) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete deal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
