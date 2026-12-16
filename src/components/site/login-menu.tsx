"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { LOGIN_LINKS } from "./site-links";

/** "Log in" with one coloured tile per sign-in: the clinic team and patients. */
export function LoginMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={wrapRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        buttonRef.current?.focus();
      }}
      onBlur={(event) => {
        // Close when keyboard focus leaves the control, so Tab does not leave a stray open menu.
        if (event.relatedTarget && !wrapRef.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className={cn("inline-flex cursor-pointer items-center gap-1", className)}
      >
        Log in
        <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform duration-300 motion-reduce:transition-none", open && "rotate-180")} />
      </button>

      {open && (
        <div id={menuId} className="animate-menu-in absolute right-0 top-full z-50 pt-4">
          <ul className="grid w-[27rem] grid-cols-2 gap-2 rounded-3xl border border-border bg-background p-3 shadow-2xl shadow-cobalt-950/15">
            {LOGIN_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group flex h-full min-h-44 flex-col rounded-2xl p-5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    link.tone,
                  )}
                >
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-5 self-end transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                  <span className="mt-auto font-display text-4xl font-light leading-none tracking-[-0.02em]">{link.label}</span>
                  <span className="mt-2 text-sm leading-snug text-current/85">{link.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
