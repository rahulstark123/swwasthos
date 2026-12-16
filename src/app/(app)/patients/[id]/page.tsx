"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useApi } from "@/lib/use-api";
import { Avatar, Badge, Icon } from "@/components/app/ui";
import ConsultationWizard, { draftKey, readDraft, subscribeStorage } from "@/components/app/patient/consultation-wizard";
import SummaryPanel from "@/components/app/patient/summary-panel";
import PortalCodeChip from "@/components/app/patient/portal-code-chip";
import { AuditTab, DocumentsTab, LabsTab, TimelineTab } from "@/components/app/patient/record-sections";
import PatientBills from "@/components/app/patient/patient-bills";
import { sexLabel } from "@/components/app/patient/clinical-helpers";
import { useDateFormatter, useWorkspace } from "@/components/app/workspace-context";
import { useToast } from "@/components/toast";
import { doctors, getPatient, type Patient, type Visit } from "@/lib/mock-data";
import { clinicTodayISO, DEFAULT_TIME_ZONE } from "@/lib/date-format";

const tabs = [
  { id: "timeline", label: "Timeline", icon: "timeline" },
  { id: "labs", label: "Labs", icon: "lab_profile" },
  { id: "documents", label: "Documents", icon: "folder_open" },
  { id: "audit", label: "Audit log", icon: "manage_history" },
] as const;
/** Shown only for patients saved in this clinic, to people whose menu includes billing. */
const billsTab = { id: "bills", label: "Bills", icon: "receipt_long" } as const;
type TabId = (typeof tabs)[number]["id"] | typeof billsTab.id;

function followUpBadge(p: Patient, today: string, fmtDate: (iso: string) => string) {
  if (!p.nextFollowUp) return null;
  if (p.nextFollowUp < today) return <Badge tone="error">Follow-up overdue since {fmtDate(p.nextFollowUp)}</Badge>;
  if (p.nextFollowUp === today) return <Badge tone="warning">Follow-up due today</Badge>;
  return <Badge tone="neutral">Follow-up {fmtDate(p.nextFollowUp)}</Badge>;
}

function PatientRecord({ patient, saved }: { patient: Patient; saved: boolean }) {
  const fmtDate = useDateFormatter();
  const { load } = useWorkspace();
  const canBill = load.status === "ready" && load.data.nav.includes("/billing");
  const today = clinicTodayISO(load.status === "ready" ? load.data.workspace.timeZone : DEFAULT_TIME_ZONE);
  const shownTabs: ReadonlyArray<{ id: TabId; label: string; icon: string }> = saved && canBill ? [...tabs, billsTab] : tabs;
  const [tab, setTab] = useState<TabId>("timeline");
  const [consultOpen, setConsultOpen] = useState(false);
  const [visits, setVisits] = useState<Visit[]>(patient.visits);
  const toast = useToast();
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

  const onSigned = useCallback(
    (visit: Visit) => {
      setVisits((list) => [visit, ...list]);
      setTab("timeline");
      toast.success("Today's consultation was signed and added to the timeline.");
    },
    [toast],
  );

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (index + dir + shownTabs.length) % shownTabs.length;
    setTab(shownTabs[next].id);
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
                {patient.portalCode && <PortalCodeChip code={patient.portalCode} />}
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                {patient.age !== null ? `${patient.age} y` : "Age not recorded"} · {sexLabel(patient.sex)} · DOB {patient.dob ? fmtDate(patient.dob) : "not recorded"} · Blood group{" "}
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
                {followUpBadge(patient, today, fmtDate)}
              </div>
            </div>
          </div>
          <button
            ref={openButtonRef}
            type="button"
            onClick={() => setConsultOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover"
          >
            <Icon name={hasDraft ? "edit_note" : "add"} className="text-title-lg" />
            {hasDraft ? "Resume consultation" : "New consultation"}
          </button>
        </div>

        <div role="tablist" aria-label="Patient record sections" className="flex gap-1 overflow-x-auto border-t border-outline-variant px-gutter-md">
          {shownTabs.map((t, i) => {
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

      <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
        <aside className="order-2 xl:order-none xl:col-span-4" aria-label="Patient summary">
          <SummaryPanel patient={patient} />
        </aside>

        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-w-0 flex-col gap-gutter-lg xl:col-span-8">
          {tab === "timeline" && <TimelineTab patient={record} />}
          {tab === "labs" && <LabsTab patient={record} />}
          {tab === "documents" && <DocumentsTab patient={record} />}
          {tab === "audit" && <AuditTab patient={record} viewer={`${doctor.name} (Doctor)`} />}
          {tab === "bills" && saved && canBill && <PatientBills patientId={patient.id} />}
        </div>
      </div>

      {consultOpen && (
        <ConsultationWizard patient={patient} doctorName={load.status === "ready" ? load.data.profile.name : doctor.name} onClose={closeConsult} onSigned={onSigned} />
      )}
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
    return <PatientRecord key={sample.id} patient={sample} saved={false} />;
  }
  return <SavedPatient key={id} id={id} />;
}

/**
 * A patient saved in this clinic's database, from /api/patients/[id]. Cached, so going back to a record
 * you just opened shows it at once.
 */
function SavedPatient({ id }: { id: string }) {
  const { data: patient, error, errorStatus } = useApi<Patient>(`/api/patients/${encodeURIComponent(id)}`);

  if (patient) return <PatientRecord key={patient.id} patient={patient} saved />;
  if (errorStatus === 404) return <NotFound />;
  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-outline-variant bg-surface p-gutter-xl text-center">
        <p className="font-body text-body-md text-on-surface">{error}</p>
      </div>
    );
  }
  return (
    <p role="status" className="font-body text-body-md text-on-surface-variant">
      Loading patient…
    </p>
  );
}
