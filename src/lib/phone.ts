import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import countryNames from "./country-names.json";

/**
 * International phone numbers. Works for every country: the person picks a country and types the
 * number as they would dial it locally, or types it with a leading + and the country code.
 * Shared by the browser and the server. Storage is always E.164 (for example +14155550123).
 */

export const DEFAULT_COUNTRY: CountryCode = "IN";

export type CountryOption = { code: CountryCode; name: string; dial: string; flag: string };

function flagFor(code: string) {
  // Two regional-indicator symbols spell the ISO country code, e.g. IN -> 🇮🇳
  return [...code].map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join("");
}

/**
 * English country names come from a fixed file, not Intl at run time. Browsers and Node ship
 * different names for a few countries, which made the server and browser disagree during
 * rendering. Regenerate the file if the phone library is upgraded.
 */
const NAMES: Record<string, string> = countryNames;

function nameFor(code: string) {
  return NAMES[code] ?? code;
}

/** Every country the library knows, sorted by name. Built once. */
export const COUNTRY_OPTIONS: CountryOption[] = getCountries()
  .map((code) => ({
    code,
    name: nameFor(code),
    dial: `+${getCountryCallingCode(code)}`,
    flag: flagFor(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export function countryName(code: string): string {
  return nameFor(code);
}

export function isCountry(value: string): value is CountryCode {
  return COUNTRY_OPTIONS.some((c) => c.code === value);
}

/**
 * Checks a phone number for a country. Returns an error message, or undefined when it is valid.
 * A number typed with a leading + is checked on its own, so the country code it carries wins.
 */
export function phoneError(country: string, national: string): string | undefined {
  const value = national.trim();
  if (!value) return "Enter a phone number.";
  if (!/^\+?[0-9 ()./-]+$/.test(value)) return "Use digits only. You can start with + and the country code.";
  const parsed = value.startsWith("+")
    ? parsePhoneNumberFromString(value)
    : isCountry(country)
      ? parsePhoneNumberFromString(value, country)
      : undefined;
  if (!parsed || !parsed.isValid()) {
    return `Enter a valid phone number for ${isCountry(country) ? countryName(country) : "that country"}.`;
  }
  return undefined;
}

/** The E.164 form (+ and digits only) for a valid number, or null if it is not valid. */
export function toE164(country: string, national: string): string | null {
  const value = national.trim();
  const parsed = value.startsWith("+")
    ? parsePhoneNumberFromString(value)
    : isCountry(country)
      ? parsePhoneNumberFromString(value, country)
      : undefined;
  return parsed && parsed.isValid() ? parsed.number : null;
}

/**
 * Splits a stored E.164 number back into a country and the national part, for editing.
 * Falls back to the default country when the value is empty or cannot be read.
 */
export function splitPhone(e164: string | null | undefined): { country: CountryCode; national: string } {
  if (e164) {
    const parsed = parsePhoneNumberFromString(e164);
    if (parsed?.country) return { country: parsed.country, national: parsed.nationalNumber };
  }
  return { country: DEFAULT_COUNTRY, national: "" };
}

/** Human-friendly display, e.g. "+91 98765 43210". */
export function displayPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const parsed = parsePhoneNumberFromString(e164);
  return parsed ? parsed.formatInternational() : e164;
}
