import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { createInvoice, listInvoices } from "@/lib/invoice-data";
import { BILLING_ROLES, isUuid, type InvoiceInput, type PaymentMethodKey, PAYMENT_METHODS } from "@/lib/invoice-form";

const NO_STORE = { "Cache-Control": "no-store" };
const METHODS = PAYMENT_METHODS.map((m) => m.value as string);

/** GET /api/invoices?outletId=&patientId=: invoices for one location, or for one patient. Billing staff only. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!(BILLING_ROLES as readonly string[]).includes(viewer.role)) {
    return NextResponse.json({ error: "Your role does not include billing." }, { status: 403, headers: NO_STORE });
  }

  const outletId = request.nextUrl.searchParams.get("outletId") ?? "";
  const patientId = request.nextUrl.searchParams.get("patientId") ?? "";
  if ((outletId && !isUuid(outletId)) || (patientId && !isUuid(patientId))) {
    return NextResponse.json({ error: "That location or patient is not valid." }, { status: 400, headers: NO_STORE });
  }
  if (!outletId && !patientId) {
    return NextResponse.json({ error: "Choose a location or a patient." }, { status: 400, headers: NO_STORE });
  }

  const result = await listInvoices(viewer.workspaceId, { outletId: outletId || undefined, patientId: patientId || undefined });
  return NextResponse.json(result, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN);

/** POST /api/invoices: create an invoice for a patient, with any payment received now. Billing staff only. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!(BILLING_ROLES as readonly string[]).includes(viewer.role)) {
    return NextResponse.json({ error: "Your role does not include billing." }, { status: 403, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the invoice as JSON." }, { status: 400, headers: NO_STORE });

  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
  const method = METHODS.includes(text(body.method)) ? (text(body.method) as PaymentMethodKey) : null;
  const input: InvoiceInput = {
    outletId: text(body.outletId),
    patientId: text(body.patientId),
    items: rawItems.map((i) => ({ label: text(i.label), quantity: num(i.quantity), unitPrice: num(i.unitPrice) })),
    tax: body.tax === undefined || body.tax === "" ? 0 : num(body.tax),
    paidNow: body.paidNow === undefined || body.paidNow === "" ? 0 : num(body.paidNow),
    method,
    reference: text(body.reference),
  };
  if ((input.outletId && !isUuid(input.outletId)) || (input.patientId && !isUuid(input.patientId))) {
    return NextResponse.json({ error: "That location or patient is not valid." }, { status: 400, headers: NO_STORE });
  }

  const result = await createInvoice(viewer.workspaceId, viewer.profileId, input);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json(result, { status: 201, headers: NO_STORE });
}
