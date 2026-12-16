"use client";

import { useCallback, useState } from "react";
import { PageHeader, Icon } from "./ui";
import PatientList from "./patient-list";
import RegisterPatientModal, { type RegisteredPatient } from "./register-patient-modal";
import PatientImportDialog from "./patient-import-dialog";
import { useToast } from "@/components/toast";

/** The Patients page: header, register and import buttons, and the list. Results show as toasts. */
export default function PatientsScreen() {
  const [registering, setRegistering] = useState(false);
  const [importing, setImporting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const toast = useToast();

  const close = useCallback(() => setRegistering(false), []);
  const closeImport = useCallback(() => setImporting(false), []);

  const onRegistered = (p: RegisteredPatient) => {
    setRegistering(false);
    toast.success(`${p.fullName} is registered as ${p.mrn}.`);
    setRefreshKey((n) => n + 1);
  };

  const onImported = (count: number) => {
    toast.success(`${count} ${count === 1 ? "patient" : "patients"} imported.`);
    setRefreshKey((n) => n + 1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient records"
        title="Patients"
        description="Search the patient list, then open a record to start or review a consultation."
        actions={
          <div className="flex flex-wrap gap-gutter-sm">
            <button type="button" onClick={() => setImporting(true)}
              className="inline-flex items-center gap-2 rounded-full border border-primary px-gutter-lg py-2.5 font-label text-label-lg text-primary hover:bg-soft-mint"
            >
              <Icon name="upload_file" className="text-title-md" />
              Import patients
            </button>
            <button type="button" onClick={() => setRegistering(true)}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              <Icon name="person_add" className="text-title-md" />
              Register patient
            </button>
          </div>
        }
      />

      <PatientList refreshKey={refreshKey} />

      {registering && <RegisterPatientModal onClose={close} onRegistered={onRegistered} />}
      {importing && <PatientImportDialog onClose={closeImport} onImported={onImported} />}
    </>
  );
}
