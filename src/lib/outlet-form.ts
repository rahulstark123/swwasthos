import { addressFormatFor, formatAddress, validateAddress, type AddressParts } from "@/lib/address";
import { countryName, isCountry } from "@/lib/phone";
import { hoursError, openDaysOf, summarizeHours, type OpeningHours } from "@/lib/opening-hours";

/** Location (outlet) rules shared by the settings form and the API. Plain functions only. */

export type OutletRow = {
  id: string;
  name: string;
  branch: string;
  address: string;
  countryCode: string | null;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  sessionLabel: string;
  openDays: number[];
  hoursLabel: string;
  openingHours: OpeningHours;
  archived: boolean;
};

export type OutletInput = {
  name: string;
  branch: string;
  sessionLabel: string;
  countryCode: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  openingHours: OpeningHours;
};

export type OutletErrors = Record<string, string>;

export function validateOutlet(input: OutletInput): OutletErrors {
  const errors: OutletErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = "Enter the name patients will see.";
  else if (name.length > 120) errors.name = "Use 120 characters or fewer.";

  const branch = input.branch.trim();
  if (!branch) errors.branch = "Enter the branch name, for example City Centre.";
  else if (branch.length > 80) errors.branch = "Use 80 characters or fewer.";

  if (input.sessionLabel.trim().length > 60) errors.sessionLabel = "Use 60 characters or fewer.";

  if (!isCountry(input.countryCode)) errors.countryCode = "Choose the country this location is in.";
  else {
    const address = validateAddress(input.countryCode, {
      line1: input.line1,
      line2: input.line2,
      city: input.city,
      region: input.region,
      postalCode: input.postalCode,
    });
    Object.assign(errors, address);
  }

  const pinOk = (v: number | null, limit: number) => v === null || (Number.isFinite(v) && Math.abs(v) <= limit);
  if (!pinOk(input.latitude, 90)) errors.latitude = "The map pin is out of range. Set it again.";
  if (!pinOk(input.longitude, 180)) errors.longitude = "The map pin is out of range. Set it again.";
  if ((input.latitude === null) !== (input.longitude === null)) errors.latitude = "Set the pin on the map again, or clear it.";

  const hours = hoursError(input.openingHours);
  if (hours) errors.openingHours = hours;

  return errors;
}

/** The values stored for a location, including the one-line address and the summary shown to patients. */
export function outletRecord(input: OutletInput) {
  const parts: AddressParts = {
    line1: input.line1.trim(),
    line2: input.line2.trim(),
    city: input.city.trim(),
    region: input.region.trim(),
    postalCode: input.postalCode.trim(),
  };
  return {
    name: input.name.trim(),
    branch: input.branch.trim(),
    sessionLabel: input.sessionLabel.trim() || null,
    countryCode: input.countryCode,
    address: formatAddress(countryName(input.countryCode), parts),
    addressLine1: parts.line1 || null,
    addressLine2: parts.line2 || null,
    city: parts.city || null,
    region: parts.region || null,
    postalCode: parts.postalCode || null,
    latitude: input.latitude,
    longitude: input.longitude,
    openDays: openDaysOf(input.openingHours),
    hoursLabel: summarizeHours(input.openingHours) || null,
    openingHours: input.openingHours,
  };
}

/** Which address fields a country asks for, in the order to show them. */
export function addressFieldsFor(countryCode: string) {
  return addressFormatFor(countryCode).fields;
}

/** Reads a request body into a location input. Missing values become empty, so validation reports them. */
export function parseOutletInput(body: Record<string, unknown>): OutletInput {
  const text = (k: string) => (typeof body[k] === "string" ? (body[k] as string).trim() : "");
  const coord = (k: string): number | null => {
    const v = text(k);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : Number.NaN;
  };
  const openingHours = body.openingHours && typeof body.openingHours === "object" && !Array.isArray(body.openingHours) ? (body.openingHours as OpeningHours) : {};
  return {
    name: text("name"),
    branch: text("branch"),
    sessionLabel: text("sessionLabel"),
    countryCode: text("countryCode").toUpperCase(),
    line1: text("line1"),
    line2: text("line2"),
    city: text("city"),
    region: text("region"),
    postalCode: text("postalCode"),
    latitude: coord("latitude"),
    longitude: coord("longitude"),
    openingHours,
  };
}
