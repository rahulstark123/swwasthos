"use client";

import { useEffect, useState } from "react";
import { Avatar } from "./ui";

export type PickedPatient = { id: string; name: string; mrn: string };

type Row = { id: string; name: string; mrn: string; age: number | null; phone: string | null };

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/** Finds a patient already in this clinic by name, MRN, phone or email. Searches as you type. */
export default function PatientPicker({ onPick }: { onPick: (patient: PickedPatient) => void }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Wait a moment after typing, so each keystroke does not make a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: debounced, page: "1", pageSize: "8" });
    fetch(`/api/patients?${params.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not search patients. Try again.");
        setRows((body?.items ?? []) as Row[]);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not search patients. Try again.");
      });
    return () => controller.abort();
  }, [debounced]);

  return (
    <div className="flex flex-col gap-gutter-sm">
      <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
        Find a patient
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, MRN, phone or email" autoComplete="off" className={input} />
      </label>

      {error && (
        <p role="alert" className="font-body text-body-sm text-error">
          {error}
        </p>
      )}

      {!error && rows === null && <p className="font-body text-body-sm text-on-surface-variant">Loading patients…</p>}
      {!error && rows !== null && rows.length === 0 && (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-md text-center font-body text-body-sm text-on-surface-variant">
          {debounced ? "No patient matches that search." : "No patients added yet. Add a patient from the Patients page first."}
        </p>
      )}

      {rows !== null && rows.length > 0 && (
        <ul role="listbox" aria-label="Matching patients" className="max-h-72 divide-y divide-outline-variant overflow-y-auto rounded-md border border-outline-variant bg-surface">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => onPick({ id: r.id, name: r.name, mrn: r.mrn })}
                className="flex w-full items-center gap-gutter-sm px-gutter-md py-2.5 text-left hover:bg-surface-container-low"
              >
                <Avatar name={r.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-label text-label-lg text-on-surface">{r.name}</span>
                  <span className="block truncate font-body text-body-sm text-on-surface-variant">
                    <span className="font-mono">{r.mrn}</span>
                    {r.age !== null ? ` · ${r.age} yrs` : ""}
                    {r.phone ? ` · ${r.phone}` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
