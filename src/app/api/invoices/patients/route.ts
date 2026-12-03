import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { listPatientOptions } from "@/lib/invoice-data";
import { BILLING_ROLES } from "@/lib/invoice-form";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/invoices/patients?q=: the clinic's patients for the invoice dropdown. Billing staff only. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!(BILLING_ROLES as readonly string[]).includes(viewer.role)) {
    return NextResponse.json({ error: "Your role does not include billing." }, { status: 403, headers: NO_STORE });
  }

  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  const items = await listPatientOptions(viewer.workspaceId, q);
  return NextResponse.json({ items }, { headers: NO_STORE });
}
