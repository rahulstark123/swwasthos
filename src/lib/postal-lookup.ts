import { addressFormatFor, partsFromMap, matchRegion } from "@/lib/address";

/**
 * Looks up the city and state (region) for a postal code in any country.
 *
 * Source: OpenStreetMap Nominatim, which covers most of the world and is free and open source.
 * It returns the postcode's location, which is then reverse-looked-up for the city and state.
 * Zippopotam.us is a fallback, which knows some countries Nominatim misses; its place names are
 * localities, so it only fills the state when it finds one.
 *
 * Usage limits: Nominatim allows about one request per second and asks for light use. One lookup
 * runs when a postal code is entered. A commercial postal-code service with an API key is the
 * right choice for a high-volume launch.
 */

export type PostalLookup = { city?: string; region?: string; source: "nominatim" | "zippopotam" };

const NOMINATIM = "https://nominatim.openstreetmap.org";
const ZIPPOPOTAM = "https://api.zippopotam.us";

async function getJson(url: string, timeoutMs = 7000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { "Accept-Language": "en" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function lookupPostalCode(country: string, code: string): Promise<PostalLookup | null> {
  const cc = country.toUpperCase();
  const postal = code.trim();
  if (!postal) return null;

  // 1. Nominatim: find the postcode, then ask where it is.
  const search = (await getJson(`${NOMINATIM}/search?format=jsonv2&limit=1&country=${cc}&postalcode=${encodeURIComponent(postal)}`)) as
    | { lat: string; lon: string }[]
    | null;
  const hit = Array.isArray(search) ? search[0] : undefined;
  if (hit) {
    await wait(1100); // one request per second, as Nominatim asks
    const reverse = (await getJson(
      `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=12&lat=${hit.lat}&lon=${hit.lon}`,
    )) as { address?: Record<string, string> } | null;
    if (reverse?.address) {
      const parts = partsFromMap(cc, reverse.address);
      if (parts.city || parts.region) return { city: parts.city, region: parts.region, source: "nominatim" };
    }
  }

  // 2. Zippopotam.us: fallback for countries Nominatim does not index well.
  const zippo = (await getJson(`${ZIPPOPOTAM}/${cc}/${encodeURIComponent(postal)}`)) as
    | { places?: { "place name"?: string; state?: string }[] }
    | null;
  const place = zippo?.places?.[0];
  if (place) {
    const hasOptions = addressFormatFor(cc).fields.some((f) => f.key === "region" && f.options);
    const region = place.state && hasOptions ? matchRegion(cc, place.state) : undefined;
    return { city: undefined, region, source: "zippopotam" };
  }

  return null;
}
