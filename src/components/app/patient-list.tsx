"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Avatar, Badge, Icon } from "./ui";
import { Pagination, type Paged } from "./pagination";
import { Skeleton } from "./skeleton";
import { DEFAULT_PATIENT_PAGE_SIZE, PATIENT_PAGE_SIZES, type PatientPage, type PatientRow } from "@/lib/patient-types";
import { invalidateApi, useApi } from "@/lib/use-api";
import PortalCodeChip from "./patient/portal-code-chip";
import { ConfirmDialog } from "./confirm-dialog";
import EditPatientDialog from "./edit-patient-dialog";
import { useToast } from "@/components/toast";

/**
 * The clinic's patients, from /api/patients one page at a time. Search is debounced. Each search and page
 * is cached, so going back to a page you have seen shows it at once while it refreshes in the background.
 */
export default function PatientList({ refreshKey = 0 }: { refreshKey?: number }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [allergiesOnly, setAllergiesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PATIENT_PAGE_SIZE);
  const [editing, setEditing] = useState<PatientRow | null>(null);
  const [deleting, setDeleting] = useState<PatientRow | null>(null);
  const toast = useToast();

  // Wait a moment after typing before searching, so each keystroke does not make a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const params = new URLSearchParams({ q: debounced, page: String(page), pageSize: String(pageSize) });
  if (allergiesOnly) params.set("allergies", "1");
  const { data: fetched, error, loading, reload } = useApi<PatientPage>(`/api/patients?${params.toString()}`);

  // A patient was registered or imported: every cached patient list is out of date.
  useEffect(() => {
    if (refreshKey > 0) invalidateApi("/api/patients");
  }, [refreshKey]);

  const data = fetched ?? null;
  const current = error && !data ? { error } : null;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const paged: Paged<PatientRow> = {
    pageItems: data?.items ?? [],
    page: Math.min(page, pages),
    pages,
    size: pageSize,
    total,
    start: (Math.min(page, pages) - 1) * pageSize,
    sizes: PATIENT_PAGE_SIZES,
    setPage: (p) => setPage(Math.min(Math.max(1, p), pages)),
    setSize: (s) => {
      setPageSize(s);
      setPage(1);
    },
  };

  const searching = debounced !== "" || allergiesOnly;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md md:flex-row md:items-center md:justify-between">
        <label className="flex h-11 w-full items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20 md:max-w-md">
          <Icon name="search" className="text-title-md text-on-surface-variant" />
          <span className="sr-only">Search patients by name, patient ID, email or condition</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, patient ID, email or condition"
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
          />
        </label>
        <div role="group" aria-label="Filter patients" className="flex flex-wrap gap-gutter-sm">
          <button
            type="button"
            aria-pressed={!allergiesOnly}
            onClick={() => {
              setAllergiesOnly(false);
              setPage(1);
            }}
            className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
              !allergiesOnly ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
            }`}
          >
            All patients
          </button>
          <button
            type="button"
            aria-pressed={allergiesOnly}
            onClick={() => {
              setAllergiesOnly(true);
              setPage(1);
            }}
            className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
              allergiesOnly ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
            }`}
          >
            Has allergies
          </button>
        </div>
      </div>

      {current?.error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-outline-variant bg-surface p-gutter-lg">
          <p className="font-title text-title-md text-on-surface">We could not load your patients.</p>
          <p className="font-body text-body-md text-on-surface-variant">{current.error}</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div aria-live="polite" className="font-body text-body-sm text-on-surface-variant">
            {loading ? (
              <Skeleton className="h-4 w-36" />
            ) : total === 0 ? (
              searching ? "No patients match" : "No patients yet"
            ) : (
              `${total} ${total === 1 ? "patient" : "patients"}${searching ? " match" : ""}`
            )}
          </div>

          {loading ? (
            <ul aria-hidden="true" className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex items-start gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                    <div className="flex gap-2 pt-1">
                      <Skeleton className="h-5 w-20 rounded-full" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : total === 0 ? (
            <div className="rounded-lg border border-dashed border-outline-variant bg-surface p-gutter-xl text-center">
              <p className="font-title text-title-md text-on-surface">{searching ? "No patients match this search" : "No patients yet"}</p>
              <p className="mt-1 font-body text-body-md text-on-surface-variant">
                {searching ? "Try a different name, patient ID, email or condition." : "Patients your clinic registers will appear here."}
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              {paged.pageItems.map((p) => (
                <li key={p.id} className="card-shadow flex h-full flex-col rounded-lg border border-outline-variant bg-surface transition-colors duration-state-change hover:border-emerald">
                  <Link href={`/patients/${p.id}`} className="flex flex-1 items-start gap-gutter-md rounded-lg p-gutter-lg">
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <p className="truncate font-title text-title-md text-on-surface">{p.name}</p>
                        <span className="shrink-0 font-body text-body-sm text-on-surface-variant">
                          {[p.age !== null ? `${p.age} yrs` : null, p.sex || null].filter(Boolean).join(" · ")}
                        </span>
                      </div>
                      <p className="truncate font-body text-body-sm text-on-surface-variant">
                        {p.email ? p.email : p.phone ? p.phone : ""}
                      </p>
                      <div className="mt-gutter-sm flex flex-wrap gap-1.5">
                        {p.problems.map((c) => (
                          <Badge key={c.name} tone="info">
                            {c.name}
                          </Badge>
                        ))}
                        {p.allergies.length > 0 && <Badge tone="error">Allergy: {p.allergies.map((a) => a.substance).join(", ")}</Badge>}
                      </div>
                    </div>
                  </Link>
                  <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-sm">
                    {p.portalCode ? <PortalCodeChip code={p.portalCode} /> : <span />}
                    <CardMenu name={p.name} onEdit={() => setEditing(p)} onDelete={() => setDeleting(p)} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!loading && total > 0 && <Pagination p={paged} noun="patients" className="rounded-lg border border-outline-variant bg-surface" />}
        </>
      )}

      {editing && (
        <EditPatientDialog
          patientId={editing.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            invalidateApi("/api/patients");
            void reload();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          body="This removes the patient from your clinic and cannot be undone. A patient with visits or bills on record cannot be deleted; their details can still be edited."
          confirmLabel="Delete patient"
          busyLabel="Deleting…"
          danger
          onConfirm={async () => {
            try {
              const res = await fetch(`/api/patients/${deleting.id}`, { method: "DELETE", cache: "no-store" });
              const body = await res.json().catch(() => null);
              if (!res.ok) return (body?.error as string | undefined) ?? "Could not delete this patient. Try again.";
              toast.success(`${deleting.name} has been deleted.`);
              setDeleting(null);
              invalidateApi("/api/patients");
              void reload();
              return null;
            } catch {
              return "Oops, looks like your internet is not working. Check the connection and try again.";
            }
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** The three-dot menu on each patient card: edit the details, or delete the patient (after a confirmation). */
function CardMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={`Actions for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
      >
        <Icon name="more_vert" className="text-title-lg" />
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={`Actions for ${name}`} className="saas-shadow absolute right-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-md border border-outline-variant bg-surface py-1">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full items-center gap-2 px-gutter-md py-2.5 text-left font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            <Icon name="edit" className="text-title-md text-on-surface-variant" />
            Edit details
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 px-gutter-md py-2.5 text-left font-body text-body-md text-error hover:bg-error-container/40"
          >
            <Icon name="delete" className="text-title-md" />
            Delete patient
          </button>
        </div>
      )}
    </div>
  );
}
