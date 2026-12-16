"use client";

import { useState, type ChangeEvent } from "react";
import { Badge, Card, CardHeader, Icon } from "../ui";
import TrendChart from "./trend-chart";
import { Pagination, usePagination } from "../pagination";
import { useDateFormatter } from "../workspace-context";
import { bmi, getDoctor, type Patient, type PatientDocument } from "@/lib/mock-data";

export function TimelineTab({ patient }: { patient: Patient }) {
  const fmtDate = useDateFormatter();
  const visitsPaged = usePagination(patient.visits, 5, [5, 10, 25]);
  const vitalsPaged = usePagination([...patient.vitals].reverse(), 10);
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Card>
        <CardHeader title="Visit timeline" />
        {patient.visits.length === 0 ? (
          <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No previous visits.</p>
        ) : (
          <ol className="flex flex-col gap-gutter-lg p-gutter-lg">
            {visitsPaged.pageItems.map((v) => (
              <li key={v.date + v.diagnosis} className="relative border-l-2 border-emerald pl-gutter-lg">
                <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-surface bg-emerald" aria-hidden="true" />
                <p className="font-label text-label-md text-on-surface-variant">
                  {fmtDate(v.date)} · {v.doctorName ?? getDoctor(v.doctorId)?.name}
                </p>
                <p className="font-title text-title-md text-on-surface">
                  {v.diagnosis} <span className="font-mono text-mono-md text-primary">{v.icd}</span>
                </p>
                <p className="font-body text-body-sm text-on-surface">
                  <span className="text-on-surface-variant">Complaint: </span>
                  {v.complaint}
                </p>
                <p className="font-body text-body-sm text-on-surface">
                  <span className="text-on-surface-variant">Notes: </span>
                  {v.notes}
                </p>
                {v.prescribed.length > 0 && (
                  <ul className="mt-gutter-sm flex flex-wrap gap-1.5">
                    {v.prescribed.map((rx) => (
                      <li key={rx}>
                        <Badge tone="neutral">{rx}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
        <Pagination p={visitsPaged} noun="visits" />
      </Card>

      <Card>
        <CardHeader title="Vitals history" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left">
            <caption className="sr-only">All recorded vitals for {patient.name}, newest first</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                {["Date", "BP (mmHg)", "Pulse", "Temp (°F)", "SpO₂", "Weight", "BMI"].map((h) => (
                  <th key={h} scope="col" className="px-gutter-lg py-gutter-sm font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md tabular-nums text-on-surface">
              {vitalsPaged.pageItems.map((r) => (
                <tr key={r.date + r.time}>
                  <td className="px-gutter-lg py-gutter-sm">{fmtDate(r.date)}, {r.time}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.systolic}/{r.diastolic}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.pulse || "–"}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.tempF ? r.tempF.toFixed(1) : "–"}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.spo2 ? `${r.spo2}%` : "–"}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.weightKg ? `${r.weightKg} kg` : "–"}</td>
                  <td className="px-gutter-lg py-gutter-sm">{r.weightKg && r.heightCm ? bmi(r.weightKg, r.heightCm).toFixed(1) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination p={vitalsPaged} noun="readings" />
      </Card>
    </div>
  );
}

function rangeStatus(value: number, low: number, high: number) {
  if (value > high) return { tone: "warning" as const, label: "Above range", icon: "arrow_upward" };
  if (value < low) return { tone: "warning" as const, label: "Below range", icon: "arrow_downward" };
  return { tone: "success" as const, label: "In range", icon: "check" };
}

function LabResultsTable({ lab }: { lab: Patient["labs"][number] }) {
  const fmtDate = useDateFormatter();
  const paged = usePagination([...lab.results].reverse(), 5, [5, 10, 25]);
  return (
    <div>
      <table className="w-full text-left">
        <caption className="sr-only">{lab.test} results</caption>
        <thead className="font-label text-label-md text-on-surface-variant">
          <tr>
            <th scope="col" className="py-1 font-semibold">Date</th>
            <th scope="col" className="py-1 text-right font-semibold">Result</th>
            <th scope="col" className="py-1 text-right font-semibold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant font-body text-body-sm tabular-nums text-on-surface">
          {paged.pageItems.map((r) => {
            const rs = rangeStatus(r.value, lab.low, lab.high);
            return (
              <tr key={r.date}>
                <td className="py-1.5">{fmtDate(r.date)}</td>
                <td className="py-1.5 text-right">
                  {r.value} {lab.unit}
                </td>
                <td className={`py-1.5 text-right ${rs.tone === "warning" ? "text-warning" : "text-success"}`}>
                  <span className="inline-flex items-center gap-0.5">
                    <Icon name={rs.icon} className="text-[14px]" />
                    {rs.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Pagination p={paged} noun="results" className="-mx-gutter-lg -mb-gutter-lg mt-gutter-sm" />
    </div>
  );
}

export function LabsTab({ patient }: { patient: Patient }) {
  const fmtDate = useDateFormatter();
  if (patient.labs.length === 0) {
    return (
      <Card>
        <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">No lab results recorded yet. Ordered tests will appear here.</p>
      </Card>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-2">
      {patient.labs.map((lab) => {
        const latest = lab.results[lab.results.length - 1];
        const s = rangeStatus(latest.value, lab.low, lab.high);
        return (
          <Card key={lab.test}>
            <CardHeader title={lab.test} action={<Badge tone={s.tone}>{s.label}</Badge>} />
            <div className="flex flex-col gap-gutter-md p-gutter-lg">
              <div className="flex items-baseline gap-2">
                <span className="font-headline text-headline-md tabular-nums text-on-surface">{latest.value}</span>
                <span className="font-body text-body-md text-on-surface-variant">{lab.unit}</span>
                <span className="font-body text-body-sm text-on-surface-variant">· {fmtDate(latest.date)}</span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Reference range {lab.low}–{lab.high} {lab.unit}
              </p>
              {lab.results.length > 1 && (
                <TrendChart
                  labels={lab.results.map((r) => fmtDate(r.date))}
                  series={[{ name: lab.test, color: "#2a78d6", values: lab.results.map((r) => r.value) }]}
                  unit={lab.unit}
                  band={{ low: lab.low, high: lab.high, label: "Reference range" }}
                  ariaLabel={`${lab.test} over ${lab.results.length} tests. Latest ${latest.value} ${lab.unit}, ${s.label.toLowerCase()}.`}
                  height={130}
                />
              )}
              <LabResultsTable lab={lab} />
            </div>
          </Card>
        );
      })}
    </div>
  );
}

const kindIcon: Record<PatientDocument["kind"], string> = {
  "Lab report": "lab_profile",
  Imaging: "radiology",
  "Referral letter": "forward_to_inbox",
  Prescription: "prescriptions",
  Other: "description",
};

export function DocumentsTab({ patient }: { patient: Patient }) {
  const fmtDate = useDateFormatter();
  const [docs, setDocs] = useState<PatientDocument[]>(patient.documents);

  const onUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const added = files.map<PatientDocument>((f) => ({
      name: f.name,
      kind: f.type.startsWith("image/") ? "Imaging" : "Lab report",
      date: new Date().toISOString().slice(0, 10),
      size: f.size > 1_000_000 ? `${(f.size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1000))} KB`,
    }));
    setDocs((d) => [...added, ...d]);
    e.target.value = "";
  };

  return (
    <Card>
      <CardHeader title="Documents" />
      <div className="p-gutter-lg">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-outline-variant bg-background px-gutter-lg py-gutter-xl text-center hover:border-emerald focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
          <Icon name="upload_file" className="text-headline-md text-primary" />
          <span className="font-label text-label-lg text-on-surface">Upload lab reports, scans or referral letters</span>
          <span className="font-body text-body-sm text-on-surface-variant">PDF or image. Files stay on this screen until storage is connected.</span>
          <input type="file" accept="application/pdf,image/*" multiple onChange={onUpload} className="sr-only" />
        </label>
      </div>
      {docs.length === 0 ? (
        <p className="px-gutter-lg pb-gutter-lg font-body text-body-md text-on-surface-variant">No documents yet.</p>
      ) : (
        <ul className="divide-y divide-outline-variant border-t border-outline-variant">
          {docs.map((d) => (
            <li key={d.name + d.date} className="flex items-center gap-gutter-md px-gutter-lg py-gutter-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                <Icon name={kindIcon[d.kind]} className="text-title-lg" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-label text-label-lg text-on-surface">{d.name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {d.kind} · {fmtDate(d.date)} · {d.size}
                </p>
              </div>
              <button type="button" disabled title="Opens once storage is connected" className="rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface disabled:opacity-50">
                View
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function AuditTab({ patient, viewer }: { patient: Patient; viewer: string }) {
  const entries = [{ when: "Now", who: viewer, action: "Viewed clinical record" }, ...patient.audit];
  const paged = usePagination(entries, 10);
  return (
    <Card>
      <CardHeader title="Access and change log" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left">
          <caption className="sr-only">Who opened or changed this record, newest first</caption>
          <thead className="bg-background font-label text-label-md text-on-surface-variant">
            <tr>
              <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">When</th>
              <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Who</th>
              <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
            {paged.pageItems.map((e, i) => (
              <tr key={paged.start + i}>
                <td className="whitespace-nowrap px-gutter-lg py-gutter-sm tabular-nums text-on-surface-variant">{e.when}</td>
                <td className="px-gutter-lg py-gutter-sm">{e.who}</td>
                <td className="px-gutter-lg py-gutter-sm">{e.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination p={paged} noun="entries" />
      <p className="border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
        Entries are sample data. Real logging is written by the server and cannot be edited from this screen.
      </p>
    </Card>
  );
}
