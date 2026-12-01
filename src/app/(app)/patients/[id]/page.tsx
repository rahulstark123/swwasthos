"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Avatar, Badge, Icon } from "@/components/app/ui";
import ConsultationWizard, { draftKey, readDraft, subscribeStorage } from "@/components/app/patient/consultation-wizard";
import SummaryPanel from "@/components/app/patient/summary-panel";
import { AuditTab, DocumentsTab, LabsTab, TimelineTab } from "@/components/app/patient/record-sections";
import { sexLabel, shortDate } from "@/components/app/patient/clinical-helpers";
import { clinic, doctors, getPatient, type Patient, type Visit } from "@/lib/mock-data";

const tabs = [
  { id: "timeline", label: "Timeline", icon: "timeline" },
  { id: "labs", label: "Labs", icon: "lab_profile" },
  { id: "documents", label: "Documents", icon: "folder_open" },
  { id: "audit", label: "Audit log", icon: "manage_history" },
] as const;
type TabId = (typeof tabs)[number]["id"];

function followUpBadge(p: Patient) {
  if (!p.nextFollowUp) return null;
  if (p.nextFollowUp < clinic.todayISO) return <Badge tone="error">Follow-up overdue since {shortDate(p.nextFollowUp)}</Badge>;
  if (p.nextFollowUp === clinic.todayISO) return <Badge tone="warning">Follow-up due today</Badge>;
  return <Badge tone="neutral">Follow-up {shortDate(p.nextFollowUp)}</Badge>;
}

function PatientRecord({ patient }: { patient: Patient }) {
  const [tab, setTab] = useState<TabId>("timeline");
  const [consultOpen, setConsultOpen] = useState(false);
  const [visits, setVisits] = useState<Visit[]>(patient.visits);
  const [justSigned, setJustSigned] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const doctor = doctors[0];
  const hasDraft = !!useSyncExternalStore(subscribeStorage, () => readDraft(draftKey(patient.id)), () => null);

  const record: Patient = { ...patient, visits };

  const closeConsult = useCallback(() => {
    setConsultOpen(false);
    // return focus to the button that opened the dialog
    requestAnimationFrame(() => openButtonRef.current?.focus());
  }, []);

  const onSigned = useCallback((visit: Visit) => {
    setVisits((list) => [visit, ...list]);
    setTab("timeline");
    setJustSigned(true);
  }, []);

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (index + dir + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <>
      <Link href="/patients" className="inline-flex w-fit items-center gap-1.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface">
        <Icon name="arrow_back" className="text-title-md" />
        All patients
      </Link>

      {/* Patient banner: identity, safety facts and the main action */}
      <section className="card-shadow z-30 rounded-lg border border-outline-variant bg-surface lg:sticky lg:top-16" aria-label="Patient banner">
        <div className="flex flex-col gap-gutter-md p-gutter-lg lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-gutter-md">
            <Avatar name={patient.name} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-gutter-sm">
                <h1 className="font-headline text-headline-md text-on-surface">{patient.name}</h1>
                <span className="font-mono text-mono-md text-on-surface-variant">{patient.mrn}</span>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                {patient.age !== null ? `${patient.age} y` : "Age not recorded"} · {sexLabel(patient.sex)} · DOB {patient.dob ? shortDate(patient.dob) : "not recorded"} · Blood group{" "}
                {patient.bloodGroup || "not recorded"}
              </p>
              <div className="mt-gutter-xs flex flex-wrap items-center gap-gutter-sm">
                {patient.allergies.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-error-container px-3 py-1 font-label text-label-md text-on-error-container">
                    <Icon name="warning" className="text-title-md" />
                    Allergy: {patient.allergies.map((a) => a.substance).join(", ")}
                  </span>
                ) : (
                  <Badge tone="success">No known allergies</Badge>
                )}
                {followUpBadge(patient)}
              </div>
            </div>
          </div>
          <button
            ref={openButtonRef}
            type="button"
            onClick={() => setConsultOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover"
          >
            <Icon name={hasDraft ? "edit_note" : "add"} className="text-title-lg" />
            {hasDraft ? "Resume consultation" : "New consultation"}
          </button>
        </div>

        <div role="tablist" aria-label="Patient record sections" className="flex gap-1 overflow-x-auto border-t border-outline-variant px-gutter-md">
          {tabs.map((t, i) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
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
      </section>

      {justSigned && (
        <div role="status" className="flex items-center justify-between gap-gutter-md rounded-md bg-success-container px-gutter-lg py-gutter-md text-on-success-container">
          <p className="flex items-center gap-2 font-label text-label-lg">
            <Icon name="verified" className="text-title-lg" />
            Today&apos;s consultation was signed and added to the timeline.
          </p>
          <button type="button" onClick={() => setJustSigned(false)} className="font-label text-label-md underline underline-offset-4">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
        <aside className="order-2 xl:order-none xl:col-span-4" aria-label="Patient summary">
          <SummaryPanel patient={patient} />
        </aside>

        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-w-0 flex-col gap-gutter-lg xl:col-span-8">
          {tab === "timeline" && <TimelineTab patient={record} />}
          {tab === "labs" && <LabsTab patient={record} />}
          {tab === "documents" && <DocumentsTab patient={record} />}
          {tab === "audit" && <AuditTab patient={record} viewer={`${doctor.name} (Doctor)`} />}
        </div>
      </div>

      {consultOpen && <ConsultationWizard patient={patient} doctorName={doctor.name} onClose={closeConsult} onSigned={onSigned} />}
    </>
  );
}

function NotFound() {
  return (
    <div className="rounded-lg border border-dashed border-outline-variant bg-surface p-gutter-xl text-center">
      <p className="font-title text-title-md text-on-surface">Patient not found</p>
      <Link href="/patients" className="mt-2 inline-block font-label text-label-lg text-primary underline underline-offset-4">
        Back to patients
      </Link>
    </div>
  );
}

export default function PatientPage() {
  const { id } = useParams<{ id: string }>();
  // Sample patients ship with the app. Patients added to the clinic are loaded from the database.
  const sample = getPatient(id);
  if (sample) {
    // key resets all record state when moving between patients
    return <PatientRecord key={sample.id} patient={sample} />;
  }
  return <SavedPatient key={id} id={id} />;
}

/** A patient saved in this clinic's database, loaded from /api/patients/[id]. */
function SavedPatient({ id }: { id: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "missing" } | { status: "error"; message: string } | { status: "ready"; patient: Patient }>({
    status: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/patients/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (res.status === 404) {
          setState({ status: "missing" });
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load this patient. Try again.");
        setState({ status: "ready", patient: body as Patient });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: err instanceof Error ? err.message : "Could not load this patient. Try again." });
      });
    return () => controller.abort();
  }, [id]);

  if (state.status === "loading") {
    return (
      <p role="status" className="font-body text-body-md text-on-surface-variant">
        Loading patient…
      </p>
    );
  }
  if (state.status === "missing") return <NotFound />;
  if (state.status === "error") {
    return (
      <div role="alert" className="rounded-lg border border-outline-variant bg-surface p-gutter-xl text-center">
        <p className="font-body text-body-md text-on-surface">{state.message}</p>
      </div>
    );
  }
  return <PatientRecord key={state.patient.id} patient={state.patient} />;
}
