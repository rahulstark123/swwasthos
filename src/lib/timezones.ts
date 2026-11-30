import { getTimeZones } from "@vvo/tzdb";

/**
 * Time zones from the open-source IANA time zone database, via the MIT-licensed @vvo/tzdb package.
 * Shared by the browser and the server. The value stored is the IANA name, such as "Asia/Kolkata",
 * which keeps daylight saving changes correct.
 */

export type TimeZoneOption = { value: string; label: string };

function utcOffset(minutes: number) {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, "0");
  const mins = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${mins}`;
}

const zones = getTimeZones();

/**
 * Labelled by country first, so typing a country name in the open dropdown jumps to it,
 * then the main cities and the offset: "India — Mumbai, Delhi, Bengaluru (UTC+05:30)".
 */
export const TIME_ZONE_OPTIONS: TimeZoneOption[] = zones
  .map((z) => {
    const places = z.mainCities.slice(0, 3).join(", ") || z.alternativeName;
    return {
      value: z.name,
      label: `${z.countryName} — ${places} (${utcOffset(z.rawOffsetInMinutes)})`,
    };
  })
  .sort((a, b) => a.label.localeCompare(b.label, "en"));

const VALUES = new Set(TIME_ZONE_OPTIONS.map((z) => z.value));

export function isTimeZone(value: string): boolean {
  return VALUES.has(value);
}
