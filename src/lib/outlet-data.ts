import "server-only";
import { db } from "@/lib/db";
import type { OpeningHours } from "@/lib/opening-hours";
import { outletRecord, type OutletInput, type OutletRow } from "@/lib/outlet-form";

const SELECT = {
  id: true,
  name: true,
  branch: true,
  address: true,
  countryCode: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  region: true,
  postalCode: true,
  latitude: true,
  longitude: true,
  sessionLabel: true,
  openDays: true,
  hoursLabel: true,
  openingHours: true,
  archivedAt: true,
} as const;

type Stored = {
  id: string;
  name: string;
  branch: string;
  address: string;
  countryCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  sessionLabel: string | null;
  openDays: number[];
  hoursLabel: string | null;
  openingHours: unknown;
  archivedAt: Date | null;
};

function toRow(o: Stored): OutletRow {
  const hours = o.openingHours && typeof o.openingHours === "object" && !Array.isArray(o.openingHours) ? (o.openingHours as OpeningHours) : {};
  return {
    id: o.id,
    name: o.name,
    branch: o.branch,
    address: o.address,
    countryCode: o.countryCode,
    line1: o.addressLine1 ?? o.address,
    line2: o.addressLine2 ?? "",
    city: o.city ?? "",
    region: o.region ?? "",
    postalCode: o.postalCode ?? "",
    latitude: o.latitude,
    longitude: o.longitude,
    sessionLabel: o.sessionLabel ?? "",
    openDays: o.openDays,
    hoursLabel: o.hoursLabel ?? "",
    openingHours: hours,
    archived: o.archivedAt !== null,
  };
}

/** The clinic's locations. Archived ones are included only when asked for. */
export async function listOutlets(workspaceId: number, includeArchived: boolean): Promise<OutletRow[]> {
  const outlets = await db.outlet.findMany({
    where: { workspaceId, ...(includeArchived ? {} : { archivedAt: null }) },
    orderBy: { createdAt: "asc" },
    select: SELECT,
  });
  return outlets.map(toRow);
}

export async function createOutlet(workspaceId: number, input: OutletInput): Promise<OutletRow> {
  const created = await db.outlet.create({
    data: { workspaceId, ...outletRecord(input) },
    select: SELECT,
  });
  return toRow(created);
}

/** Updates a location's details. Returns null if it is not in this clinic. */
export async function updateOutlet(workspaceId: number, id: string, input: OutletInput): Promise<OutletRow | null> {
  const existing = await db.outlet.findFirst({ where: { id, workspaceId }, select: { id: true } });
  if (!existing) return null;
  const updated = await db.outlet.update({ where: { id }, data: outletRecord(input), select: SELECT });
  return toRow(updated);
}

/**
 * Archives or restores a location. Archived locations keep their history but take no new bookings.
 * The last active location cannot be archived, so the clinic always has somewhere to work.
 */
export async function setOutletArchived(workspaceId: number, id: string, archived: boolean): Promise<OutletRow | "not-found" | "last-active"> {
  const target = await db.outlet.findFirst({ where: { id, workspaceId }, select: SELECT });
  if (!target) return "not-found";
  if (archived) {
    const activeCount = await db.outlet.count({ where: { workspaceId, archivedAt: null } });
    if (activeCount <= 1 && target.archivedAt === null) return "last-active";
  }
  const updated = await db.outlet.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
    select: SELECT,
  });
  return toRow(updated);
}
