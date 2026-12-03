"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "./app/ui";

/**
 * Short messages for the result of an action: saved, deleted, connected, or a failure. Shown at the bottom of the
 * screen, then gone. Use useToast().success / error / info. Problems with a specific field stay beside that field.
 */

type Tone = "success" | "error" | "info";
type Toast = { id: number; tone: Tone; text: string };
export type ToastApi = { success: (text: string) => void; error: (text: string) => void; info: (text: string) => void };

const ToastContext = createContext<ToastApi | null>(null);
/** Errors stay longer, so they can be read and understood. */
const DURATION_MS: Record<Tone, number> = { success: 4000, info: 4000, error: 7000 };
const MAX_VISIBLE = 4;

const STYLE: Record<Tone, { box: string; icon: string }> = {
  success: { box: "bg-success-container text-on-success-container", icon: "check_circle" },
  error: { box: "bg-error-container text-on-error-container", icon: "warning" },
  info: { box: "bg-surface-container-high text-on-surface", icon: "info" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (tone: Tone, text: string) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, tone, text }]);
      window.setTimeout(() => dismiss(id), DURATION_MS[tone]);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (text) => show("success", text),
      error: (text) => show("error", text),
      info: (text) => show("info", text),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-gutter-sm p-gutter-md sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={`saas-shadow pointer-events-auto flex w-full max-w-md items-start gap-gutter-sm rounded-md px-gutter-md py-gutter-sm font-body text-body-md ${STYLE[t.tone].box}`}
          >
            <Icon name={STYLE[t.tone].icon} className="mt-0.5 shrink-0 text-title-md" />
            <p className="min-w-0 flex-1 break-words">{t.text}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="-mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm hover:bg-black/10"
            >
              <Icon name="close" className="text-title-md" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside ToastProvider.");
  return api;
}
