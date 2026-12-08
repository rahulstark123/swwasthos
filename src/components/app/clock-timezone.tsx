"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Icon } from "./ui";

// The chosen time zone is a per-device display preference, kept in localStorage.
// A clinic-wide default time zone belongs in Settings once the backend exists.
const STORAGE_KEY = "swwasth:timezone";
const TZ_EVENT = "swwasth:timezone-change";

const popular: { zone: string; country: string }[] = [
  { zone: "Asia/Kolkata", country: "India" },
  { zone: "Europe/London", country: "United Kingdom" },
  { zone: "America/New_York", country: "United States (Eastern)" },
  { zone: "America/Chicago", country: "United States (Central)" },
  { zone: "America/Los_Angeles", country: "United States (Pacific)" },
  { zone: "Asia/Dubai", country: "United Arab Emirates" },
  { zone: "Asia/Riyadh", country: "Saudi Arabia" },
  { zone: "Asia/Singapore", country: "Singapore" },
  { zone: "Europe/Berlin", country: "Germany" },
  { zone: "Australia/Sydney", country: "Australia (Sydney)" },
  { zone: "Africa/Nairobi", country: "Kenya" },
  { zone: "Asia/Dhaka", country: "Bangladesh" },
  { zone: "Asia/Kathmandu", country: "Nepal" },
];

// --- external stores ---
const subscribeClock = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};
const minuteNow = () => Math.floor(Date.now() / 60000); // stable within a minute
const minuteServer = () => 0;

const subscribeZone = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(TZ_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(TZ_EVENT, cb);
  };
};
const readZone = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};

// --- helpers ---
// Browsers sometimes report legacy zone names; show the current official name instead.
const zoneAliases: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
};
const deviceZone = () => {
  const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zoneAliases[z] ?? z;
};

/** Current minute and chosen time zone, or null before the browser has rendered. */
export function useZoneNow() {
  const minute = useSyncExternalStore(subscribeClock, minuteNow, minuteServer);
  const saved = useSyncExternalStore(subscribeZone, readZone, () => "");
  if (!minute) return null;
  return { now: new Date(minute * 60000), zone: saved && isValidZone(saved) ? saved : deviceZone() };
}

/** Greeting that follows the viewer's chosen time zone. */
export function Greeting({ name }: { name: string }) {
  const z = useZoneNow();
  if (!z) return <>Hello, {name}</>;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: z.zone }).format(z.now));
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <>
      {part}, {name}
    </>
  );
}

function isValidZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function offsetOf(zone: string, date: Date) {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
      .formatToParts(date)
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

const cityOf = (zone: string) => (zone.split("/").pop() ?? zone).replace(/_/g, " ");
const timeIn = (zone: string, date: Date) => new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(date);

function saveZone(zone: string | null) {
  try {
    if (zone) localStorage.setItem(STORAGE_KEY, zone);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage blocked: the choice lasts until reload */
  }
  window.dispatchEvent(new Event(TZ_EVENT));
}

export default function ClockTimezone() {
  const minute = useSyncExternalStore(subscribeClock, minuteNow, minuteServer);
  const saved = useSyncExternalStore(subscribeZone, readZone, () => "");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const allZones = useMemo(() => {
    if (!open) return [] as string[];
    const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : popular.map((p) => p.zone);
    return list;
  }, [open]);

  // Server render and first paint: no clock yet (time depends on the viewer's device).
  if (minute === 0) return <span className="h-6 w-56 rounded-sm bg-surface-container-low" aria-hidden="true" />;

  const device = deviceZone();
  const zone = saved && isValidZone(saved) ? saved : device;
  const now = new Date(minute * 60000);
  const dateText = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(now);
  const shortDate = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: zone }).format(now);
  const timeText = timeIn(zone, now);
  const offset = offsetOf(zone, now);
  const zoneName = popular.find((p) => p.zone === zone)?.country ?? cityOf(zone);

  const q = query.trim().toLowerCase().replace(/_/g, " ");
  const matches = (z: string, extra = "") => !q || z.toLowerCase().replace(/_/g, " ").includes(q) || extra.toLowerCase().includes(q);
  const popularHits = popular.filter((p) => matches(p.zone, p.country));
  const popularSet = new Set(popular.map((p) => p.zone));
  const otherHits = allZones.filter((z) => !popularSet.has(z) && matches(z)).slice(0, 60);

  const choose = (z: string | null) => {
    saveZone(z);
    setOpen(false);
    setQuery("");
  };

  const renderRow = (z: string, title: string) => {
    const selected = z === zone && (z !== device || !!saved);
    return (
      <li key={z}>
        <button
          type="button"
          onClick={() => choose(z)}
          aria-current={selected ? "true" : undefined}
          className={`flex w-full items-center justify-between gap-gutter-md rounded-sm px-gutter-sm py-2 text-left hover:bg-surface-container-low ${selected ? "bg-soft-mint" : ""}`}
        >
          <span className="min-w-0">
            <span className="block truncate font-label text-label-lg text-on-surface">{title}</span>
            <span className="block truncate font-body text-body-sm text-on-surface-variant">{z.replace(/_/g, " ")}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-right">
            <span className="flex flex-col items-end">
              <span className="font-label text-label-md tabular-nums text-on-surface">{timeIn(z, now)}</span>
              <span className="font-body text-body-sm text-on-surface-variant">{offsetOf(z, now)}</span>
            </span>
            {selected && <Icon name="check" className="text-title-md text-primary" />}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${dateText}, ${timeText}, time zone ${zoneName} ${offset}. Change time zone`}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-gutter-sm whitespace-nowrap rounded-sm px-gutter-sm py-1.5 transition-colors duration-state-change hover:bg-surface-container-low"
      >
        <Icon name="schedule" className="text-title-md text-on-surface-variant" />
        <span className="hidden font-body text-body-md text-on-surface-variant 2xl:inline">{dateText}</span>
        <span className="hidden font-body text-body-md text-on-surface-variant xl:inline 2xl:hidden">{shortDate}</span>
        <span className="hidden text-outline xl:inline" aria-hidden="true">·</span>
        <span className="font-label text-label-lg tabular-nums text-on-surface">{timeText}</span>
        <span className="hidden rounded-full bg-surface-container-low px-2 py-0.5 font-label text-label-md text-on-surface-variant 2xl:inline">
          {zoneName} · {offset}
        </span>
        <Icon name="expand_more" className={`text-title-md text-on-surface-variant transition-transform duration-state-change ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose time zone" className="saas-shadow absolute left-0 top-full z-50 mt-2 w-[min(92vw,400px)] rounded-lg border border-outline-variant bg-surface">
          <div className="border-b border-outline-variant p-gutter-md">
            <p className="font-title text-title-md text-on-surface">Time zone</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Showing {zoneName} ({offset}). This changes how the date and time show for you on this device.
            </p>
            <label className="mt-gutter-sm flex items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
              <Icon name="search" className="text-title-md text-on-surface-variant" />
              <span className="sr-only">Search country or city</span>
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or city, e.g. London"
                className="w-full border-0 bg-transparent py-2 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
              />
            </label>
          </div>

          <div className="max-h-80 overflow-y-auto p-gutter-sm">
            {!q && (
              <button
                type="button"
                onClick={() => choose(null)}
                className={`mb-gutter-sm flex w-full items-center justify-between gap-gutter-md rounded-sm px-gutter-sm py-2 text-left hover:bg-surface-container-low ${!saved ? "bg-soft-mint" : ""}`}
              >
                <span className="flex items-center gap-2">
                  <Icon name="my_location" className="text-title-md text-primary" />
                  <span>
                    <span className="block font-label text-label-lg text-on-surface">Use my device time zone</span>
                    <span className="block font-body text-body-sm text-on-surface-variant">{device.replace(/_/g, " ")} · {offsetOf(device, now)}</span>
                  </span>
                </span>
                {!saved && <Icon name="check" className="text-title-md text-primary" />}
              </button>
            )}

            {popularHits.length > 0 && (
              <>
                <p className="px-gutter-sm pb-1 pt-gutter-sm font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Popular</p>
                <ul>
                  {popularHits.map((p) => renderRow(p.zone, p.country))}
                </ul>
              </>
            )}

            {otherHits.length > 0 && (
              <>
                <p className="px-gutter-sm pb-1 pt-gutter-sm font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  {q ? "All time zones" : "More time zones"}
                </p>
                <ul>
                  {otherHits.map((z) => renderRow(z, cityOf(z)))}
                </ul>
              </>
            )}

            {popularHits.length === 0 && otherHits.length === 0 && (
              <p className="px-gutter-sm py-gutter-md font-body text-body-md text-on-surface-variant">No time zone matches &ldquo;{query}&rdquo;. Try a major city near you.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
