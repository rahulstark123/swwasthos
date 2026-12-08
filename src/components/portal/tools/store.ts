"use client";

import { useSyncExternalStore } from "react";

/*
 * Patient tools keep their data in this browser (localStorage). Nothing is sent to the clinic.
 * Each tool keeps one key. Day-by-day data is stored per date (YYYY-MM-DD), and only the last 120 days are kept.
 */

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Reads and saves one value. Renders the fallback on the server and on the first paint, so there is no mismatch. */
export function useStored<T>(key: string, fallback: T): [T, (next: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  let value = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  const save = (next: T) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Storage is full or blocked. The screen still works for this visit. */
    }
    listeners.forEach((l) => l());
  };
  return [value, save];
}

export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export const todayKey = () => dayKey(new Date());

/** The last n days as date keys, oldest first. */
export function lastDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return dayKey(d);
  });
}

/** Keeps only the newest 120 days of a per-day record. */
export function keepRecent<T>(record: Record<string, T>): Record<string, T> {
  const keys = Object.keys(record).sort().slice(-120);
  return Object.fromEntries(keys.map((k) => [k, record[k]]));
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function dateOf(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** A date key (YYYY-MM-DD) written in words, for example "Mon, 2 Dec". */
export function dayLabel(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
