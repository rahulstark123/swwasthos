"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../ui";
import CalendarTab from "./calendar-tab";
import BookingTypesTab, { bookingLink } from "./booking-types-tab";
import AvailabilityTab from "./availability-tab";
import { CLINIC_SLUG } from "@/lib/booking-data";

const tabs = [
  { id: "calendar", label: "Calendar", icon: "calendar_month" },
  { id: "types", label: "Booking types", icon: "category" },
  { id: "availability", label: "Availability", icon: "schedule" },
] as const;
type TabId = (typeof tabs)[number]["id"];

function ShareCard() {
  const [copied, setCopied] = useState(false);
  const path = `/book/${CLINIC_SLUG}`;

  const copy = async () => {
    const url = bookingLink();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your booking link", url);
    }
  };
  const share = async () => {
    const url = bookingLink();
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

  return (
    <section aria-label="Your booking page" className="card-shadow flex flex-col gap-gutter-md rounded-lg bg-primary p-gutter-lg text-on-primary md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-gutter-md">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-emerald text-on-emerald">
          <Icon name="public" className="text-title-lg" />
        </span>
        <div className="min-w-0">
          <p className="font-title text-title-md text-on-primary">Your online booking page</p>
          <p className="font-body text-body-sm text-soft-mint">Share it on your website, social media, messages or a printed QR at the front desk. Patients pick a service, mode, time and outlet.</p>
          <p className="mt-1 truncate font-mono text-mono-md text-on-primary">…{path}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-gutter-sm">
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
