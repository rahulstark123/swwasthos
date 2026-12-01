"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../ui";
import CalendarTab from "./calendar-tab";
import BookingTypesTab, { bookingLink } from "./booking-types-tab";
import AvailabilityTab from "./availability-tab";
import { useBookingSlug, useWorkspace } from "../workspace-context";

const tabs = [
  { id: "calendar", label: "Calendar", icon: "calendar_month" },
  { id: "types", label: "Booking types", icon: "category" },
  { id: "availability", label: "Availability", icon: "schedule" },
] as const;
type TabId = (typeof tabs)[number]["id"];

/** Roles that can create the clinic's public booking page. */
const CAN_CREATE_ROLES = ["OWNER", "ADMIN"];

/** The clinic's public booking page: the link once it exists, or a button to create it (with a 6-character code). */
function ShareCard() {
  const { load, reload } = useWorkspace();
  const slug = useBookingSlug();
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (load.status !== "ready") return null;
  const canCreate = CAN_CREATE_ROLES.includes(load.data.profile.role);
  const path = slug ? `/book/${slug}` : "";

  const copy = async () => {
    if (!slug) return;
    const url = bookingLink(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your booking link", url);
    }
  };
  const share = async () => {
    if (!slug) return;
    const url = bookingLink(slug);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Book an appointment", text: "Book your visit online:", url });
      } catch {
        /* share sheet closed */
      }
    } else {
      copy();
    }
  };
  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/booking-page", { method: "POST", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not create the booking page. Try again.");
        setCreating(false);
        return;
      }
      reload();
    } catch {
      setError("Oops, looks like your internet is not working. Check the connection and try again.");
    }
    setCreating(false);
  };

  return (
    <section aria-label="Your booking page" className="card-shadow flex flex-col gap-gutter-md rounded-lg bg-primary p-gutter-lg text-on-primary md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-gutter-md">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-emerald text-on-emerald">
          <Icon name="public" className="text-title-lg" />
        </span>
        <div className="min-w-0">
          <p className="font-title text-title-md text-on-primary">Your online booking page</p>
          {slug ? (
            <>
              <p className="font-body text-body-sm text-soft-mint">Share it on your website, social media, messages or a printed QR at the front desk. Patients pick a service, mode, time and outlet.</p>
              <p className="mt-1 truncate font-mono text-mono-md text-on-primary">…{path}</p>
            </>
          ) : (
            <p className="font-body text-body-sm text-soft-mint">
              {canCreate
                ? "Create your booking page to get a link for your website, social media and a printed QR. The address is your clinic name with a 6-character code, for example sanjeevani-k7p2qx."
                : "Your clinic has no booking page yet. Ask the clinic owner or an administrator to create one."}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-2 rounded-sm bg-error-container px-gutter-sm py-1 font-body text-body-sm text-on-error-container">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-gutter-sm">
        {slug ? (
          <>
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-sm bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-soft-mint">
              <Icon name={copied ? "check" : "link"} className="text-title-md" />
              {copied ? "Copied" : "Copy link"}
            </button>
            <button type="button" onClick={share} className="inline-flex items-center gap-1.5 rounded-sm border border-emerald px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
              <Icon name="share" className="text-title-md" />
              Share
            </button>
            <Link href={path} target="_blank" className="inline-flex items-center gap-1.5 rounded-sm border border-emerald px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
              <Icon name="open_in_new" className="text-title-md" />
              Open
            </Link>
          </>
        ) : (
          canCreate && (
            <button type="button" onClick={create} disabled={creating} className="inline-flex items-center gap-1.5 rounded-sm bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-soft-mint disabled:opacity-60">
              <Icon name="add" className="text-title-md" />
              {creating ? "Creating…" : "Create booking page"}
            </button>
          )
        )}
      </div>
    </section>
  );
}

export default function AppointmentsView() {
  const [tab, setTab] = useState<TabId>("calendar");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <>
      <ShareCard />
      <div role="tablist" aria-label="Appointments" className="flex gap-1 overflow-x-auto border-b border-outline-variant">
        {tabs.map((t, i) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`appt-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`appt-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-gutter-md py-3 font-label text-label-lg transition-colors duration-state-change ${
                active ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Icon name={t.icon} className="text-title-md" />
              {t.label}
            </button>
          );
        })}
      </div>
      <div id={`appt-panel-${tab}`} role="tabpanel" aria-labelledby={`appt-tab-${tab}`}>
        {tab === "calendar" && <CalendarTab />}
        {tab === "types" && <BookingTypesTab />}
        {tab === "availability" && <AvailabilityTab />}
      </div>
    </>
  );
}
