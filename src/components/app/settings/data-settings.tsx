"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "../ui";
import { Field, input, Notice, Section, Toggle } from "./settings-ui";
import { CLINIC_SLUG } from "@/lib/booking-data";
import { clinic } from "@/lib/mock-data";
import DeletionRequestSection from "./deletion-request";

const datasets = [
  { key: "patients", label: "Patients and contact details" },
  { key: "records", label: "Consultations, prescriptions and lab results" },
  { key: "appointments", label: "Appointments and bookings" },
  { key: "billing", label: "Invoices and payments" },
  { key: "audit", label: "Audit log" },
];

export default function DataSettings() {
  const [chosen, setChosen] = useState<string[]>(datasets.map((d) => d.key));
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState(
    `${clinic.name} uses your details only to manage your appointments, treatment and bills. We share them only with people involved in your care, or when the law requires it. You can ask to see, correct or export your information at any time.`,
  );
  const [consentRequired, setConsentRequired] = useState(true);

  return (
    <>
      <Section title="Export your data" description="Download a copy of your clinic's data. Exports include patient information, so store the file securely.">
        <fieldset>
          <legend className="font-label text-label-lg text-on-surface">What to include</legend>
          <div className="mt-1 grid grid-cols-1 gap-1 md:grid-cols-2">
            {datasets.map((d) => (
              <label key={d.key} className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                <input
                  type="checkbox"
                  checked={chosen.includes(d.key)}
                  onChange={() => setChosen((c) => (c.includes(d.key) ? c.filter((x) => x !== d.key) : [...c, d.key]))}
                  className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
                />
                {d.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-wrap items-center gap-gutter-sm">
          <legend className="mb-1 font-label text-label-lg text-on-surface">Format</legend>
          {(["csv", "json"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={format === f}
              onClick={() => setFormat(f)}
              className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg ${format === f ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
            >
              {f === "csv" ? "CSV (spreadsheets)" : "JSON (other software)"}
            </button>
          ))}
        </fieldset>
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body text-body-sm text-on-surface-variant">Only clinic owners can export. Each export is recorded in the audit log.</p>
          <button
            type="button"
            disabled={chosen.length === 0}
            onClick={() => setExportNotice(`Export requested (${chosen.length} item${chosen.length === 1 ? "" : "s"}, ${format.toUpperCase()}). A secure download link is emailed to you once the backend is connected.`)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            <Icon name="download" className="text-title-md" />
            Request export
          </button>
        </div>
        {exportNotice && <Notice tone="success">{exportNotice}</Notice>}
      </Section>

      <Section title="Privacy notice for patients" description="Shown on your booking page and patient portal. Have it checked against the privacy law where you practise." onSave={() => {}}>
        <Field label="Notice text">
          <textarea rows={5} value={privacy} onChange={(e) => setPrivacy(e.target.value)} className={`${input} resize-y`} />
        </Field>
        <Toggle checked={consentRequired} onChange={setConsentRequired} label="Ask patients to agree before booking online" description="Adds the consent checkbox to the booking page." />
        <Link href={`/book/${CLINIC_SLUG}`} target="_blank" className="inline-flex w-fit items-center gap-1.5 font-label text-label-lg text-primary underline underline-offset-4">
          <Icon name="open_in_new" className="text-title-md" />
          See it on the booking page
        </Link>
      </Section>

      <Section title="How long records are kept">
        <p className="font-body text-body-md text-on-surface">
          Medical records are kept for at least as long as the law where you practise requires, even if a patient stops visiting. Deleted bookings and drafts are removed permanently after 30 days.
        </p>
        <Notice>Retention rules differ by country. Contact us before changing them for your clinic.</Notice>
      </Section>

      <DeletionRequestSection />
    </>
  );
}
