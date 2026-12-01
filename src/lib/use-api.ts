"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

/**
 * A small shared cache for the app's GET requests ("stale while revalidate").
 *
 * - Coming back to a page shows its last data at once, then refreshes it in the background.
 * - Two parts of the screen asking for the same URL share one request.
 * - Data younger than maxAgeMs is not fetched again; older data is shown and refreshed.
 * - The cache lives in this browser tab only and is cleared when a different person signs in.
 *
 * It holds clinic data, so it never persists: no localStorage, nothing survives a page reload.
 */

type Entry = { data?: unknown; error?: string; status?: number; updatedAt: number; loading: boolean };

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Shown when a request never reached the server (no internet, or the connection dropped). */
export const OFFLINE_MESSAGE = "Oops, looks like your internet is not working. Check the connection and try again.";

const EMPTY: Entry =Object.freeze({ updatedAt: 0, loading: false }) as Entry;
const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<void>>();
const onScreen = new Map<string, number>();
const listeners = new Set<() => void>();
let owner: string | null = null;

function write(key: string, next: Entry) {
  entries.set(key, next);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Fetches a URL. Callers asking for a URL that is already loading share that request. */
export function loadApi(key: string): Promise<void> {
  const running = inflight.get(key);
  if (running) return running;
  write(key, { ...(entries.get(key) ?? EMPTY), loading: true });
  const request = fetch(key, { cache: "no-store" })
    .then(async (res) => {
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(body?.error ?? "Could not load. Try again.", res.status);
      write(key, { data: body, updatedAt: Date.now(), loading: false });
    })
    .catch((err: unknown) => {
      const current = entries.get(key) ?? EMPTY;
      // Anything that is not an HTTP error came from the network (the request never got an answer).
      const network = !(err instanceof ApiError);
      write(key, {
        ...current,
        error: network ? OFFLINE_MESSAGE : (err as Error).message,
        status: network ? 0 : (err as ApiError).status,
        loading: false,
      });
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, request);
  return request;
}

/**
 * Marks every cached URL that starts with prefix as out of date, and reloads the ones on screen now.
 * Call it after a change, for example after registering a patient: invalidateApi("/api/patients").
 */
export function invalidateApi(prefix: string) {
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix)) continue;
    entries.set(key, { ...entry, updatedAt: 0 });
    if ((onScreen.get(key) ?? 0) > 0) void loadApi(key);
  }
}

/** Empties the cache. Called on sign-out. */
export function clearApiCache() {
  owner = null;
  entries.clear();
  inflight.clear();
}

/** Empties the cache when the signed-in person changes, so one person never sees another's data. */
export function setApiCacheOwner(id: string) {
  if (owner === id) return;
  owner = id;
  entries.clear();
  inflight.clear();
}

export type ApiState<T> = {
  data: T | undefined;
  error: string | null;
  /** The HTTP status of the last failed request (for example 404), or 0 for a network error. */
  errorStatus: number | null;
  /** True only while there is nothing to show yet. */
  loading: boolean;
  /** True while a fresh copy is loading, even if older data is on screen. */
  refreshing: boolean;
  reload: () => Promise<void>;
};

/** Reads a GET endpoint through the cache. Pass null to fetch nothing. */
export function useApi<T>(key: string | null, maxAgeMs = 30_000): ApiState<T> {
  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key) ?? EMPTY) : EMPTY),
    () => EMPTY,
  );

  useEffect(() => {
    if (!key) return;
    onScreen.set(key, (onScreen.get(key) ?? 0) + 1);
    const current = entries.get(key);
    const stale = !current || current.updatedAt === 0 || current.error !== undefined || Date.now() - current.updatedAt > maxAgeMs;
    if (stale) void loadApi(key);
    return () => {
      onScreen.set(key, Math.max(0, (onScreen.get(key) ?? 1) - 1));
    };
  }, [key, maxAgeMs]);

  const reload = useCallback(() => (key ? loadApi(key) : Promise.resolve()), [key]);

  return {
    data: entry.data as T | undefined,
    error: entry.error ?? null,
    errorStatus: entry.error !== undefined ? (entry.status ?? 0) : null,
    loading: entry.data === undefined && entry.error === undefined,
    refreshing: entry.loading,
    reload,
  };
}
