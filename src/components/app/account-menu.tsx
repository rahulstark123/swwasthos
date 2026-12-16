"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, Icon } from "./ui";
import AuthTransition from "@/components/auth/auth-transition";
import { useToast } from "@/components/toast";
import { signOutAction } from "@/lib/auth/actions";
import { clearApiCache } from "@/lib/use-api";

/**
 * Clears anything this tab kept about patients (unsigned drafts), ends the Supabase session,
 * then returns to `to`. Render `overlay` wherever the hook is used.
 */
export function useSignOut(to: string) {
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const signOut = async () => {
    if (pending) return;
    setPending(true);
    try {
      try {
        sessionStorage.clear();
      } catch {
        /* storage unavailable: nothing to clear */
      }
      // Clinic data cached in memory for fast page changes is dropped too.
      clearApiCache();
      // The server action clears the session cookie and redirects, so the loader stays up until the new page loads.
      await signOutAction(to);
    } catch {
      // Without this the loader would stay on screen with no way out. Put the screen back and say what happened.
      setPending(false);
      toast.error("Could not sign you out. Check the connection and try again.");
    }
  };
  const overlay = pending ? <AuthTransition title={"Signing you out"} detail={"Clearing your session on this device."} /> : null;
  return { signOut, pending, overlay };
}

export default function AccountMenu({ name, subtitle, signOutTo, settingsHref }: { name: string; subtitle: string; signOutTo: string; settingsHref?: string }) {
  const [open, setOpen] = useState(false);
  const { signOut, overlay } = useSignOut(signOutTo);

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
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((v) => !v)}
        className="flex shrink-0 items-center gap-gutter-sm rounded-sm py-1 pl-1 pr-2 transition-colors duration-state-change hover:bg-surface-container-low"
      >
        <Avatar name={name} size="sm" />
        <span className="hidden max-w-[160px] text-left xl:block">
          <span className="block truncate font-label text-label-lg text-on-surface">{name}</span>
          <span className="block truncate font-body text-body-sm text-on-surface-variant">{subtitle}</span>
        </span>
        <span className="hidden sm:inline-flex">
          <Icon name="expand_more" className={`text-title-md text-on-surface-variant transition-transform duration-state-change ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div role="menu" className="saas-shadow absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-outline-variant bg-surface p-2">
          <div className="flex items-center gap-gutter-sm border-b border-outline-variant px-gutter-sm pb-gutter-sm pt-1">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-label text-label-lg text-on-surface">{name}</p>
              <p className="truncate font-body text-body-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
          {settingsHref && (
            <Link
              href={settingsHref}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="mt-1 flex w-full items-center gap-gutter-sm rounded-sm px-gutter-sm py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              <Icon name="settings" className="text-title-md text-on-surface-variant" />
              {"Profile and settings"}
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              signOut();
            }}
            className="mt-1 flex w-full items-center gap-gutter-sm rounded-full px-gutter-sm py-2.5 text-left font-label text-label-lg text-error hover:bg-error-container/50"
          >
            <Icon name="logout" className="text-title-md" />
            {"Sign out"}
          </button>
        </div>
      )}
      {overlay}
    </div>
  );
}

/** Compact sign-out button, for the sidebar footer. */
export function SignOutButton({ to, label }: { to: string; label?: string }) {
  const { signOut, pending, overlay } = useSignOut(to);
  const text = label ?? "Sign out";
  return (
    <>
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        aria-label={text}
        title={text}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container/50 hover:text-error"
      >
        <Icon name="logout" className="text-title-md" />
      </button>
      {overlay}
    </>
  );
}
