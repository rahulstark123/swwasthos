"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { WorkspaceResponse } from "@/lib/workspace-types";
import { setApiCacheOwner } from "@/lib/use-api";

export type WorkspaceLoad =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: WorkspaceResponse };

type WorkspaceContextValue = { load: WorkspaceLoad; reload: () => void };

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

/**
 * Shares the signed-in person's clinic with the menu, the branch switcher and the pages. The server sends
 * it with the first HTML (initial), so the clinic pages render straight away. It is fetched from
 * /api/workspace only when there was no server copy, or when a page asks for a reload.
 */
export function WorkspaceProvider({ children, initial = null }: { children: ReactNode; initial?: WorkspaceResponse | null }) {
  // Before any page reads cached data: if a different person is now signed in, empty the cache.
  if (initial) setApiCacheOwner(initial.profile.id);
  const [load, setLoad] = useState<WorkspaceLoad>(initial ? { status: "ready", data: initial } : { status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // The first render already has the server's copy: nothing to fetch.
    if (attempt === 0 && initial) return;
    const controller = new AbortController();
    fetch("/api/workspace", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load your clinic. Try again.");
        setLoad({ status: "ready", data: body as WorkspaceResponse });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ status: "error", message: err instanceof Error ? err.message : "Could not load your clinic. Try again." });
      });
    return () => controller.abort();
  }, [attempt, initial]);

  // Keeps the current data on screen while the fresh copy loads, so a reload never blanks the app.
  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(() => ({ load, reload }), [load, reload]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  return ctx;
}

/** The clinic's public booking page address (e.g. "sanjeevani-k7p2qx"), or null until it is created. */
export function useBookingSlug(): string | null {
  const { load } = useWorkspace();
  return load.status === "ready" ? load.data.workspace.bookingSlug : null;
}
