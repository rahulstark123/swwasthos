"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { WorkspaceResponse } from "@/lib/workspace-types";

export type WorkspaceLoad =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: WorkspaceResponse };

type WorkspaceContextValue = { load: WorkspaceLoad; reload: () => void };

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

/**
 * Loads the signed-in person's clinic from /api/workspace once the clinic pages open, and shares it
 * with the menu, the branch switcher and the pages. Reloads when asked.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [load, setLoad] = useState<WorkspaceLoad>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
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
  }, [attempt]);

  const reload = useCallback(() => {
    setLoad({ status: "loading" });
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
