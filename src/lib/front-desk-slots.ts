import "server-only";
import { db } from "@/lib/db";
import { getPublicBookingPage } from "@/lib/public-booking";
import { slotsFor, toMinutes, type VisitMode } from "@/lib/booking-data";
import { ONLINE_LOCATION } from "@/lib/public-booking-types";
import { zonedToUtc } from "@/lib/clinic-time";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_LIKE = /^[0-9a-f-]{36}$/i;

export type FreeSlotsInput = { typeId: string; mode: VisitMode; outletId: string | null; date: string };
export type FreeSlotsResult = { ok: true; slots: { time: string; startsAt: string }[] } | { ok: false; status: 400 | 404; error: string };

/**
 * Free start times for a service on one day, for the front desk's New booking dialog. It reads the same booking
 * page data the public page uses (hours, booked times, notice rules, days off), so both agree. Each time comes
 * with its start as an ISO instant, ready to save.
 */
export async function freeSlotsForClinic(workspaceId: number, input: FreeSlotsInput): Promise<FreeSlotsResult> {
  const workspace = await db.workspace.findUnique({ where: { id: workspaceId }, select: { bookingSlug: true } });
  if (!workspace?.bookingSlug) return { ok: false, status: 404, error: "No clinic is linked to this account." };
  if (!ISO_DATE.test(input.date)) return { ok: false, status: 400, error: "Choose a day." };
  if (!UUID_LIKE.test(input.typeId)) return { ok: false, status: 400, error: "Choose a service." };

  const page = await getPublicBookingPage(workspace.bookingSlug);
  if (!page) return { ok: false, status: 404, error: "The booking page could not be loaded." };

  const type = page.bookingTypes.find((t) => t.id === input.typeId);
  if (!type || !type.modes.includes(input.mode)) return { ok: false, status: 400, error: "That service is not offered this way." };

  let locationId = ONLINE_LOCATION;
  if (input.mode === "in-clinic") {
    if (!input.outletId || !type.outletIds.includes(input.outletId)) {
      return { ok: false, status: 400, error: "Choose a location for this visit." };
    }
    locationId = input.outletId;
  }

  const free = slotsFor({
    type,
    locationId,
    date: input.date,
    taken: page.busy,
    avail: page.availability,
    rules: page.rules,
    off: page.daysOff,
    now: page.now,
  });
  return {
    ok: true,
    slots: free.map((time) => ({ time, startsAt: zonedToUtc(input.date, toMinutes(time), page.timeZone).toISOString() })),
  };
}
