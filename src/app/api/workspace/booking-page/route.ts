import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { newBookingSlug } from "@/lib/booking-slug";
import { viewerFor } from "@/lib/staff-data";

const NO_STORE = { "Cache-Control": "no-store" };
const MANAGER_ROLES = ["OWNER", "ADMIN"];
const TRIES = 5;

/**
 * POST: create the clinic's public booking page address, e.g. "sanjeevani-k7p2qx". Owners and
 * administrators only. Once created it stays the same, so links shared with patients keep working.
 */
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!MANAGER_ROLES.includes(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can create the booking page." }, { status: 403, headers: NO_STORE });
  }

  const workspace = await db.workspace.findUnique({ where: { id: viewer.workspaceId }, select: { name: true, bookingSlug: true } });
  if (!workspace) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (workspace.bookingSlug) {
    return NextResponse.json({ error: "This clinic already has a booking page.", bookingSlug: workspace.bookingSlug }, { status: 409, headers: NO_STORE });
  }

  for (let attempt = 0; attempt < TRIES; attempt++) {
    const bookingSlug = newBookingSlug(workspace.name);
    try {
      // Only fills the address if it is still empty, so two requests cannot replace each other.
      const { count } = await db.workspace.updateMany({
        where: { id: viewer.workspaceId, bookingSlug: null },
        data: { bookingSlug },
      });
      if (count === 0) {
        return NextResponse.json({ error: "This clinic already has a booking page." }, { status: 409, headers: NO_STORE });
      }
      return NextResponse.json({ bookingSlug }, { status: 201, headers: NO_STORE });
    } catch (err) {
      // The random code was already taken by another clinic. Try a new one.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue;
      throw err;
    }
  }
  return NextResponse.json({ error: "Could not create the booking page. Try again." }, { status: 500, headers: NO_STORE });
}
