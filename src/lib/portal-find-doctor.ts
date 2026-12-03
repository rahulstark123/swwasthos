import "server-only";
import { db } from "@/lib/db";
import { SPECIALITY_GROUPS } from "@/lib/onboarding/validation";
import { COUNTRY_OPTIONS } from "@/lib/phone";
import { addressFormatFor } from "@/lib/address";

/**
 * Doctors a patient can book online, across clinics. Only doctors who are active, whose clinic has a public
 * booking page, and who have at least one service switched on are listed.
 *
 * A place filter (country, and optionally state) keeps doctors who have an in-clinic service at a branch in that
 * place. Online-only doctors have no place, so they only appear when no place is chosen.
 */

export type DoctorPlace = { country: string; region: string; speciality: string };

export type FoundDoctor = {
  doctorId: string;
  name: string;
  speciality: string;
  clinicName: string;
  bookingSlug: string;
  currency: string;
  bookingTypeId: string | null;
  bookingTypeName: string | null;
  fee: number | null;
};

/** Countries and states that have a branch with a bookable doctor. Used to fill the filter dropdowns. */
export type PlaceOptions = {
  countries: { code: string; name: string }[];
  regionsByCountry: Record<string, string[]>;
  /** Every doctor type from the clinic setup list, plus any custom ones doctors have entered. */
  specialityGroups: { label: string; options: string[] }[];
};

/** Branches that have a bookable doctor on a public booking page. */
const bookableBranch = {
  archivedAt: null,
  countryCode: { not: null },
  bookingTypeLinks: {
    some: {
      bookingType: {
        active: true,
        doctor: { membership: { status: "ACTIVE" as const } },
        workspace: { bookingSlug: { not: null } },
      },
    },
  },
};

export async function placeOptions(): Promise<PlaceOptions> {
  // Every country the app knows, so the list is complete even before a clinic has a branch there.
  const countries = COUNTRY_OPTIONS.map((c) => ({ code: c.code, name: c.name }));

  // States: the fixed list for countries that have one, plus any state a bookable branch has entered.
  const regionsByCountry: Record<string, string[]> = {};
  const addRegion = (code: string, region: string) => {
    const list = (regionsByCountry[code] ??= []);
    if (region && !list.includes(region)) list.push(region);
  };
  for (const c of countries) {
    const field = addressFormatFor(c.code).fields.find((f) => f.key === "region");
    for (const option of field?.options ?? []) addRegion(c.code, option);
  }
  const branches = await db.outlet.findMany({ where: bookableBranch, select: { countryCode: true, region: true } });
  for (const b of branches) if (b.countryCode && b.region?.trim()) addRegion(b.countryCode, b.region.trim());
  for (const list of Object.values(regionsByCountry)) list.sort((a, b) => a.localeCompare(b));

  // Every doctor type from the setup list is always offered. Custom types that doctors typed in are added under Other.
  const listed = new Set(SPECIALITY_GROUPS.flatMap((g) => g.options));
  const doctors = await db.doctorProfile.findMany({ where: { membership: { status: "ACTIVE" } }, select: { speciality: true } });
  const custom = [...new Set(doctors.map((d) => d.speciality.trim()).filter((s) => s && !listed.has(s)))].sort((a, b) => a.localeCompare(b));
  const specialityGroups = custom.length > 0 ? [...SPECIALITY_GROUPS, { label: "Other", options: custom }] : SPECIALITY_GROUPS;
  return { countries, regionsByCountry, specialityGroups };
}

export async function findBookableDoctors(query: string, place: Partial<DoctorPlace> = {}): Promise<FoundDoctor[]> {
  const q = query.trim().slice(0, 100);
  const country = place.country?.trim().toUpperCase() || "";
  const region = place.region?.trim().slice(0, 100) || "";
  const speciality = place.speciality?.trim().slice(0, 100) || "";

  // The service must be at a branch in the chosen place, when a place is chosen.
  const placeFilter = country
    ? { outlets: { some: { outlet: { countryCode: country, ...(region ? { region } : {}) } } } }
    : {};

  const doctors = await db.doctorProfile.findMany({
    where: {
      membership: { status: "ACTIVE" },
      workspace: { bookingSlug: { not: null } },
      ...(speciality ? { speciality: { equals: speciality, mode: "insensitive" as const } } : {}),
      bookingTypes: { some: { active: true, ...placeFilter } },
      ...(q
        ? {
            OR: [
              { speciality: { contains: q, mode: "insensitive" as const } },
              { membership: { profile: { fullName: { contains: q, mode: "insensitive" as const } } } },
              { workspace: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    take: 50,
    select: {
      id: true,
      speciality: true,
      membership: { select: { profile: { select: { fullName: true } } } },
      workspace: { select: { name: true, bookingSlug: true, currency: true } },
      bookingTypes: { where: { active: true, ...placeFilter }, orderBy: { createdAt: "asc" }, take: 1, select: { id: true, name: true, price: true } },
    },
  });

  return doctors
    .flatMap((d) => {
      const slug = d.workspace.bookingSlug;
      if (!slug) return [];
      const service = d.bookingTypes[0] ?? null;
      return [
        {
          doctorId: d.id,
          name: d.membership.profile.fullName,
          speciality: d.speciality,
          clinicName: d.workspace.name,
          bookingSlug: slug,
          currency: d.workspace.currency,
          bookingTypeId: service?.id ?? null,
          bookingTypeName: service?.name ?? null,
          fee: service ? Number(service.price) : null,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
