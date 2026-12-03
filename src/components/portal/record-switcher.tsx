"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/app/ui";
import { rememberActiveRecord } from "@/lib/portal-records";

/**
 * In the portal sidebar, the same switcher the clinic uses for branches: a card showing the current record, and a
 * list to switch between linked clinics or doctors, with a link to add another one. Shown even with one record.
 */
export default function RecordSwitcher({ records, activeId }: { records: { patientId: string; clinicName: string }[]; activeId: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = records.find((r) => r.patientId === activeId) ?? records[0];

  const choose = (patientId: string) => {
    rememberActiveRecord(patientId);
    setOpen(false);
    router.refresh();
  };

  return (
    <div
      className="relative mx-gutter-md"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current ? `Current clinic: ${current.clinicName}. Switch clinic` : "Switch clinic"}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center gap-gutter-sm rounded-md border bg-background px-gutter-sm py-gutter-sm text-left transition-colors duration-state-change hover:border-outline ${
          open ? "border-primary" : "border-outline-variant"
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
          <Icon name="storefront" className="text-title-md" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-title text-title-md text-on-surface">{current?.clinicName ?? "No clinic linked"}</span>
          <span className="block truncate font-body text-body-sm text-on-surface-variant">Your health record</span>
        </span>
        <Icon name="unfold_more" className="text-title-md text-on-surface-variant" />
      </button>

      {open && (
        <div className="saas-shadow absolute left-0 top-full z-50 mt-2 w-[min(88vw,340px)] rounded-lg border border-outline-variant bg-surface p-2">
          <p className="px-gutter-sm pb-1 pt-1 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Your clinics ({records.length})</p>
          <ul role="listbox" aria-label="Clinics">
            {records.map((r) => {
              const selected = r.patientId === current?.patientId;
              return (
                <li key={r.patientId} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => choose(r.patientId)}
                    className={`flex w-full items-start gap-gutter-sm rounded-sm px-gutter-sm py-2 text-left hover:bg-surface-container-low ${selected ? "bg-soft-mint" : ""}`}
                  >
                    <Icon name="storefront" className={`mt-0.5 text-title-md ${selected ? "text-primary" : "text-on-surface-variant"}`} />
                    <span className="min-w-0 flex-1 font-label text-label-lg text-on-surface">{r.clinicName}</span>
                    {selected && <Icon name="check" className="mt-0.5 text-title-md text-primary" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <Link
            href="/portal/link"
            onClick={() => setOpen(false)}
            className="mt-1 flex w-full items-center gap-gutter-sm rounded-sm border-t border-outline-variant px-gutter-sm pb-1 pt-2 text-left font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          >
            <Icon name="add_business" className="text-title-md" />
            Link another doctor
          </Link>
        </div>
      )}
    </div>
  );
}
