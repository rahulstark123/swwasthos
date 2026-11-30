"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, Badge, Icon } from "./ui";
import { Pagination, type Paged } from "./pagination";
import { Skeleton } from "./skeleton";
import PatientPortalCode from "./patient-portal-code";
import { DEFAULT_PATIENT_PAGE_SIZE, PATIENT_PAGE_SIZES, type PatientPage, type PatientRow } from "@/lib/patient-types";

type Result = { key: string; data: PatientPage | null; error: string | null };

/** The clinic's patients, fetched from /api/patients one page at a time. Search is debounced. */
export default function PatientList({ refreshKey = 0 }: { refreshKey?: number }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [allergiesOnly, setAllergiesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PATIENT_PAGE_SIZE);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  // Bumped in the background (every 30 seconds, and when the tab comes back), so new patients appear
  // without a reload. The list stays on screen while it refreshes.
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const refresh = () => setTick((n) => n + 1);
    const timer = setInterval(refresh, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Wait a moment after typing before searching, so each keystroke does not make a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const key = `${debounced}|${allergiesOnly ? 1 : 0}|${page}|${pageSize}|${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: debounced, page: String(page), pageSize: String(pageSize) });
    if (allergiesOnly) params.set("allergies", "1");
    fetch(`/api/patients?${params.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load patients. Try again.");
        setResult({ key, data: body as PatientPage, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ key, data: null, error: err instanceof Error ? err.message : "Could not load patients. Try again." });
      });
    return () => controller.abort();
  }, [key, debounced, allergiesOnly, page, pageSize, refreshKey, tick]);

  // The answer for the current search and page. Until it arrives, skeletons show.
  const current = result && result.key === key ? result : null;
  const data = current?.data ?? null;
  const loading = current === null;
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
            onClick={() => setAttempt((n) => n + 1)}
            className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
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
                <li key={p.id} className="relative">
                  <Link
                    href={`/patients/${p.id}`}
                    className="card-shadow flex h-full items-start gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-colors duration-state-change hover:border-emerald"
                  >
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <p className="truncate font-title text-title-md text-on-surface">{p.name}</p>
                        <span className="shrink-0 font-body text-body-sm text-on-surface-variant">
                          {[p.age !== null ? `${p.age} yrs` : null, p.sex || null].filter(Boolean).join(" · ")}
                        </span>
                      </div>
                      <p className="truncate font-body text-body-sm text-on-surface-variant">
                        {p.mrn}
                        {p.email ? ` · ${p.email}` : p.phone ? ` · ${p.phone}` : ""}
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
                  <PatientPortalCode patientId={p.id} patientName={p.name} className="absolute bottom-3 right-3" />
                </li>
              ))}
            </ul>
          )}

          {!loading && total > 0 && <Pagination p={paged} noun="patients" className="rounded-lg border border-outline-variant bg-surface" />}
        </>
      )}
    </div>
  );
}
