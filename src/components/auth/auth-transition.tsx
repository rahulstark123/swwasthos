"use client";

import BrandMark from "@/components/brand/brand-mark";
import { createPortal } from "react-dom";

/**
 * Full-screen branded loader shown while signing in, signing up or signing out.
 * Rendered into <body> so it covers every layout (sidebar, sticky headers, dialogs).
 * It stays until the next page replaces the current one, so there is no flash in between.
 */
export default function AuthTransition({ title, detail }: { title: string; detail: string }) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="auth-transition fixed inset-0 z-[100] flex items-center justify-center bg-background/95 px-gutter-md backdrop-blur-sm"
    >
      <div className="flex flex-col items-center gap-gutter-lg text-center">
        <div className="relative h-28 w-28">
          {/* soft glow */}
          <span className="absolute inset-3 rounded-full bg-soft-mint" aria-hidden="true" />
          {/* rotating arc */}
          <svg viewBox="0 0 112 112" className="auth-spin absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <linearGradient id="auth-arc" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity="0" />
                <stop offset="100%" stopColor="var(--brand)" />
              </linearGradient>
            </defs>
            <circle cx="56" cy="56" r="50" fill="none" stroke="var(--border)" strokeWidth="4" />
            <circle cx="56" cy="56" r="50" fill="none" stroke="url(#auth-arc)" strokeWidth="4" strokeLinecap="round" strokeDasharray="200 114" />
          </svg>
          {/* logo */}
          <BrandMark size={48} className="auth-breathe absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2" />
        </div>

        <div className="flex flex-col items-center gap-1">
          <p className="font-headline text-headline-md text-on-surface">
            {title}
            <span className="auth-dots ml-0.5 inline-flex gap-0.5 align-middle" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </p>
          <p className="max-w-xs font-body text-body-md text-on-surface-variant">{detail}</p>
        </div>

        <p className="flex items-center gap-1.5 font-label text-label-md text-on-surface-variant">
          <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
            lock
          </span>
          Secure connection
        </p>
      </div>
    </div>,
    document.body,
  );
}

/** Small wait used until real Supabase calls replace it, so the loader is visible in the preview. */
export const previewDelay = (ms = 900) => new Promise<void>((resolve) => setTimeout(resolve, ms));
