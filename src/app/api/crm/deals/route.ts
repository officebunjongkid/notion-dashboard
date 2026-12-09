import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { createSalesDeal, listSalesDeals } from "@/lib/phase5-store";
import { canAccessCrmAndMargins } from "@/lib/rbac";
import type { CreateSalesDealInput, DealStage } from "@/types/phase5";

export const dynamic = "force-dynamic";

const VALID_STAGES: readonly DealStage[] = [
  "lead",
  "proposal",
  "negotiation",
  "won",
  "lost",
];

export async function GET() {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Sales Pipeline จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const deals = await listSalesDeals(auth.user);
    return NextResponse.json({ deals }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load deals";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessCrmAndMargins,
    "Forbidden: Sales Pipeline จำกัดเฉพาะ AE และ Executive"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Partial<CreateSalesDealInput>;
    const dealTitle =
      typeof body.dealTitle === "string" ? body.dealTitle.trim() : "";
    const clientName =
      typeof body.clientName === "string" ? body.clientName.trim() : "";

    if (!dealTitle || !clientName) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อดีลและชื่อลูกค้า" },
        { status: 400 }
      );
    }

    if (
      body.stage !== undefined &&
      !(VALID_STAGES as readonly string[]).includes(body.stage)
    ) {
      return NextResponse.json({ error: "Invalid deal stage" }, { status: 400 });
    }

    const deal = await createSalesDeal(auth.user, {
      clientName,
      dealTitle,
      contactName:
        typeof body.contactName === "string" ? body.contactName : undefined,
      contactInfo:
        typeof body.contactInfo === "string" ? body.contactInfo : undefined,
      stage: body.stage,
      estimatedValue: Number(body.estimatedValue ?? 0),
      probability:
        typeof body.probability === "number" ? body.probability : undefined,
      expectedCloseDate:
        typeof body.expectedCloseDate === "string"
          ? body.expectedCloseDate
          : null,
      ownerName:
        typeof body.ownerName === "string" ? body.ownerName : undefined,
      serviceScope:
        typeof body.serviceScope === "string" ? body.serviceScope : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
    });

    return NextResponse.json({ ok: true, deal }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create deal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
