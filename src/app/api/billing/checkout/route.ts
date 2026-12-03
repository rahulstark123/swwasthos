import { NextResponse, type NextRequest } from "next/server";
import { currentUserStrict as currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { startCheckout } from "@/lib/billing/service";
import { PAID_PLAN_ORDER, type PaidPlanKey } from "@/lib/plans";
import type { Cycle } from "@/lib/billing/change";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/billing/checkout { plan, cycle }: starts a payment. Upgrades only; downgrades are refused here too. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (viewer.role !== "OWNER") return NextResponse.json({ error: "Only the clinic owner can change the plan." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { plan?: unknown; cycle?: unknown } | null;
  const plan = body?.plan as PaidPlanKey;
  const cycle = body?.cycle === "ANNUAL" ? "ANNUAL" : body?.cycle === "MONTHLY" ? "MONTHLY" : null;
  if (!PAID_PLAN_ORDER.includes(plan) || !cycle) {
    return NextResponse.json({ error: "Choose a plan and a billing cycle." }, { status: 400, headers: NO_STORE });
  }

  const result = await startCheckout({ workspaceId: viewer.workspaceId, profileId: viewer.profileId, plan, cycle: cycle as Cycle });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(
    { orderId: result.orderId, amountPaise: result.amountPaise, currency: result.currency, keyId: result.keyId, planName: result.planName, cycle: result.cycle },
    { status: 201, headers: NO_STORE },
  );
}
