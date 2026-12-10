"use client";

import Link from "next/link";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Icon } from "./ui";
import { doctors, outlets as sampleOutlets, type Outlet } from "@/lib/mock-data";
import { useWorkspace } from "./workspace-context";
import type { WorkspaceBranch } from "@/lib/workspace-types";

// The selected outlet is remembered per device for now. With the backend, it will come from the
// signed-in user's outlet access and filter the queue, patients, billing and reports.
const STORAGE_KEY = "swwasth:outlet";
const OUTLET_EVENT = "swwasth:outlet-change";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(OUTLET_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(OUTLET_EVENT, cb);
  };
};
const read = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};

/** The clinic's branches, from the signed-in workspace. Empty while it loads. */
export function toOutlet(b: WorkspaceBranch): Outlet {
  return {
    id: b.id,
    name: b.name,
    branch: b.branch,
    address: b.address,
    session: "",
    hours: b.hoursLabel ?? "",
    doctorIds: [],
    openDays: b.openDays,
    appointmentsToday: 0,
  };
}

export function useBranches(): Outlet[] {
  const { load } = useWorkspace();
  return useMemo(() => (load.status === "ready" ? load.data.branches.map(toOutlet) : []), [load]);
}

/** Currently selected branch (falls back to the first one). Sample data is shown only until the clinic loads. */
export function useCurrentOutlet(): Outlet {
  const branches = useBranches();
  const id = useSyncExternalStore(subscribe, read, () => "");
  return branches.find((o) => o.id === id) ?? branches[0] ?? sampleOutlets[0];
}

function choose(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* storage blocked: choice lasts until reload */
  }
  window.dispatchEvent(new Event(OUTLET_EVENT));
}

export default function OutletSwitcher({ onSwitched }: { onSwitched?: () => void }) {
  const current = useCurrentOutlet();
  const branches = useBranches();
  const [open, setOpen] = useState(false);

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
        aria-label={`Current outlet: ${current.name}, ${current.branch}. Switch outlet`}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center gap-gutter-sm rounded-md border bg-background px-gutter-sm py-gutter-sm text-left transition-colors duration-state-change hover:border-outline ${
          open ? "border-primary" : "border-outline-variant"
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
          <Icon name="storefront" className="text-title-md" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-title text-title-md text-on-surface">{current.name}</span>
          <span className="block truncate font-body text-body-sm text-on-surface-variant">
            {[current.branch, current.session].filter(Boolean).join(" · ")}
          </span>
        </span>
        <Icon name="unfold_more" className="text-title-md text-on-surface-variant" />
      </button>

      {open && (
        <div className="saas-shadow absolute left-0 top-full z-50 mt-2 w-[min(88vw,340px)] rounded-lg border border-outline-variant bg-surface p-2">
          <p className="px-gutter-sm pb-1 pt-1 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Your branches ({branches.length})</p>
          <ul role="listbox" aria-label="Branches">
            {branches.map((o) => {
              const selected = o.id === current.id;
              const team = o.doctorIds.map((id) => doctors.find((d) => d.id === id)?.name.replace("Dr. ", "Dr ")).filter(Boolean).join(", ");
              return (
                <li key={o.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      choose(o.id);
                      setOpen(false);
                      onSwitched?.();
                    }}
                    className={`flex w-full items-start gap-gutter-sm rounded-sm px-gutter-sm py-2 text-left hover:bg-surface-container-low ${selected ? "bg-soft-mint" : ""}`}
                  >
                    <Icon name="location_on" className={`mt-0.5 text-title-md ${selected ? "text-primary" : "text-on-surface-variant"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-label text-label-lg text-on-surface">
                        {o.name} · {o.branch}
                      </span>
                      <span className="block font-body text-body-sm text-on-surface-variant">{o.address}</span>
                      {[o.session, o.hours].some(Boolean) && (
                        <span className="block font-body text-body-sm text-on-surface-variant">{[o.session, o.hours].filter(Boolean).join(", ")}</span>
                      )}
                      <span className="block font-body text-body-sm text-on-surface-variant">{team}</span>
                    </span>
                    {selected && <Icon name="check" className="mt-0.5 text-title-md text-primary" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <Link href="/settings/outlets" onClick={() => { setOpen(false); onSwitched?.(); }} className="mt-1 flex w-full items-center gap-gutter-sm rounded-sm border-t border-outline-variant px-gutter-sm pb-1 pt-2 text-left font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface">
            <Icon name="add_business" className="text-title-md" />
            Add or manage outlets
          </Link>
        </div>
      )}
    </div>
  );
}
