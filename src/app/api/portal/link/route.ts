import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { redeemPortalCode } from "@/lib/portal-link";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/portal/link: the signed-in patient enters the code their clinic gave them. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  if (!body || typeof body.code !== "string") return NextResponse.json({ error: "Enter the code your clinic gave you." }, { status: 400, headers: NO_STORE });

  const meta = user.user_metadata ?? {};
  const fullName = `${String(meta.first_name ?? "")} ${String(meta.last_name ?? "")}`.trim();
  const result = await redeemPortalCode(user.id, user.email ?? null, fullName, body.code.slice(0, 32));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers: NO_STORE });
  return NextResponse.json({ ok: true, patientId: result.patientId }, { headers: NO_STORE });
}
