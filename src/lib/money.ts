/**
 * Money across the clinic app. Each clinic picks one currency in Settings > Profile and every amount uses it.
 * The list of currency codes and their names come from the browser's built-in Intl data (ECMA-402, an open
 * standard), so no extra package is needed and the list covers every ISO 4217 currency.
 *
 * Plain functions only: safe to import from both the browser and the server.
 */

export const DEFAULT_CURRENCY = "INR";

const FALLBACK_CODES = ["AED", "EUR", "GBP", "INR", "USD"];
const CODES: string[] = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : FALLBACK_CODES;
const CODE_SET = new Set(CODES);
const NAMES = new Intl.DisplayNames(["en"], { type: "currency" });

export function isCurrencyCode(code: unknown): code is string {
  return typeof code === "string" && /^[A-Z]{3}$/.test(code) && CODE_SET.has(code);
}

/** Indian grouping (1,00,000) for rupees; standard grouping for everything else. */
function localeFor(currency: string): string {
  return currency === "INR" ? "en-IN" : "en";
}

export function currencyName(code: string): string {
  return NAMES.of(code) ?? code;
}

/** Every currency, sorted by name, for the dropdown: "Indian Rupee (INR)". */
export function currencyOptions(): { code: string; label: string }[] {
  const collator = new Intl.Collator("en");
  return CODES.map((code) => ({ code, label: `${currencyName(code)} (${code})` })).sort((a, b) => collator.compare(a.label, b.label));
}

/** The symbol shown before amounts, e.g. ₹ for INR, $ for USD, AED for the UAE dirham. */
export function currencySymbol(currency: string): string {
  const safe = isCurrencyCode(currency) ? currency : DEFAULT_CURRENCY;
  const part = new Intl.NumberFormat(localeFor(safe), { style: "currency", currency: safe }).formatToParts(0).find((p) => p.type === "currency");
  return part?.value ?? safe;
}

/** A whole-unit amount with the clinic's currency, e.g. ₹1,500. Paise and cents are rounded away, as before. */
export function formatMoney(amount: number, currency: string): string {
  const safe = isCurrencyCode(currency) ? currency : DEFAULT_CURRENCY;
  return new Intl.NumberFormat(localeFor(safe), { style: "currency", currency: safe, maximumFractionDigits: 0 }).format(
    Number.isFinite(amount) ? Math.round(amount) : 0,
  );
}

/** A short amount for charts and tiles, e.g. ₹1.5L or $1.5K. */
export function formatMoneyCompact(amount: number, currency: string): string {
  const safe = isCurrencyCode(currency) ? currency : DEFAULT_CURRENCY;
  return new Intl.NumberFormat(localeFor(safe), { style: "currency", currency: safe, notation: "compact", maximumFractionDigits: 1 }).format(
    Number.isFinite(amount) ? amount : 0,
  );
}
