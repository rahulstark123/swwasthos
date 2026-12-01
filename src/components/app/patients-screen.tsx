"use client";

import { useCallback, useState } from "react";
import { PageHeader, Icon } from "./ui";
import PatientList from "./patient-list";
import RegisterPatientModal, { type RegisteredPatient } from "./register-patient-modal";
import PatientImportDialog from "./patient-import-dialog";

/** The Patients page: header, register and import buttons, the success notice, and the list. */
export default function PatientsScreen() {
  const [registering, setRegistering] = useState(false);
  const [importing, setImporting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const close = useCallback(() => setRegistering(false), []);
  const closeImport = useCallback(() => setImporting(false), []);

  const onRegistered = (p: RegisteredPatient) => {
    setRegistering(false);
    setNotice(`${p.fullName} is registered as ${p.mrn}.`);
    setRefreshKey((n) => n + 1);
  };

  const onImported = (count: number) => {
    setNotice(`${count} ${count === 1 ? "patient" : "patients"} imported.`);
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
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setImporting(true);
              }}
              className="inline-flex items-center gap-2 rounded-sm border border-primary px-gutter-lg py-2.5 font-label text-label-lg text-primary hover:bg-soft-mint"
            >
              <Icon name="upload_file" className="text-title-md" />
              Import patients
            </button>
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setRegistering(true);
              }}
              className="inline-flex items-center gap-2 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              <Icon name="person_add" className="text-title-md" />
              Register patient
            </button>
          </div>
        }
      />

      {notice && (
        <p role="status" className="flex items-center justify-between gap-gutter-md rounded-md bg-soft-mint px-gutter-lg py-gutter-sm font-body text-body-md text-on-soft-mint">
          {notice}
          <button type="button" onClick={() => setNotice(null)} className="font-label text-label-md underline underline-offset-4">
            Dismiss
          </button>
        </p>
      )}

      <PatientList refreshKey={refreshKey} />

      {registering && <RegisterPatientModal onClose={close} onRegistered={onRegistered} />}
      {importing && <PatientImportDialog onClose={closeImport} onImported={onImported} />}
    </>
  );
}
