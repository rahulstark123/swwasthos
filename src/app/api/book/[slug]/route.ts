import { NextResponse, type NextRequest } from "next/server";
import { bookPublicSlot, type PublicBookingInput } from "@/lib/public-booking";
import type { VisitMode } from "@/lib/booking-data";
import { currentUser } from "@/lib/auth/session";

const NO_STORE = { "Cache-Control": "no-store" };
const MODES: VisitMode[] = ["in-clinic", "video", "phone"];

/**
 * POST /api/book/[slug]: a patient books a visit on a clinic's public booking page. Public, so it takes
 * no sign-in. It saves the visit for the clinic; nothing is sent to the patient from here.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the booking as JSON." }, { status: 400, headers: NO_STORE });

  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "");
  const mode = body.mode as VisitMode;
  if (!MODES.includes(mode)) return NextResponse.json({ error: "Choose how you would like to be seen." }, { status: 400, headers: NO_STORE });

  const input: PublicBookingInput = {
    typeId: text("typeId"),
    locationId: text("locationId"),
    mode,
    date: text("date"),
    time: text("time"),
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    phoneCountry: text("phoneCountry"),
    note: text("note"),
    consent: body.consent === true,
    portalCode: text("portalCode"),
  };

  // Signed-in patients are recognised so their visit is linked to their own record. Guests stay unlinked.
  const viewer = await currentUser();
  const result = await bookPublicSlot(slug, input, viewer?.id ?? null);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json({ id: result.id, status: result.status, payment: result.payment }, { status: 201, headers: NO_STORE });
}
