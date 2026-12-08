import { Badge, Card, CardHeader, Icon } from "../ui";
import TrendChart from "./trend-chart";
import { bmiCategory, bpFlag, dobLabel, flagClass, flagIcon, pulseFlag, spo2Flag, tempFlag, type Flag } from "./clinical-helpers";
import { bmi, type Patient } from "@/lib/mock-data";
import { useDateFormatter } from "../workspace-context";

const severityTone = { severe: "error", moderate: "warning", mild: "neutral" } as const;
const problemTone = { active: "warning", controlled: "success", resolved: "neutral" } as const;

function FlagText({ flag }: { flag: Flag }) {
  if (!flag.label) return null;
  return (
    <span className={`inline-flex items-center gap-0.5 font-label text-label-md ${flagClass[flag.level]}`}>
      <Icon name={flagIcon[flag.level]} className="text-[14px]" />
      {flag.label}
    </span>
  );
}

export default function SummaryPanel({ patient }: { patient: Patient }) {
  const fmtDate = useDateFormatter();
  const latest = patient.vitals[patient.vitals.length - 1];
  const b = latest ? bmi(latest.weightKg, latest.heightCm) : 0;
  const activeProblems = patient.problems.filter((p) => p.status !== "resolved");
  const pastProblems = patient.problems.filter((p) => p.status === "resolved");

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Allergies first: the most safety-critical information */}
      <Card className={patient.allergies.length ? "border-error/40" : ""}>
        <CardHeader title="Allergies" />
        {patient.allergies.length === 0 ? (
          <p className="flex items-center gap-2 px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
            <Icon name="check_circle" className="text-title-md text-success" />
            No known allergies recorded
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {patient.allergies.map((a) => (
              <li key={a.substance} className="flex items-start justify-between gap-gutter-md bg-error-container/40 px-gutter-lg py-gutter-md">
                <div>
                  <p className="flex items-center gap-1.5 font-label text-label-lg text-on-error-container">
                    <Icon name="warning" className="text-title-md" />
                    {a.substance}
                  </p>
                  <p className="font-body text-body-sm text-on-surface">{a.reaction}</p>
                </div>
                <Badge tone={severityTone[a.severity]}>{a.severity[0].toUpperCase() + a.severity.slice(1)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Problem list" />
        {activeProblems.length === 0 && pastProblems.length === 0 ? (
          <p className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">No problems recorded.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {[...activeProblems, ...pastProblems].map((p) => (
              <li key={p.name} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                <div className="min-w-0">
                  <p className={`font-label text-label-lg ${p.status === "resolved" ? "text-on-surface-variant" : "text-on-surface"}`}>{p.name}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    <span className="font-mono text-mono-md">{p.icd}</span> · since {p.since}
                  </p>
                </div>
                <Badge tone={problemTone[p.status]}>{p.status[0].toUpperCase() + p.status.slice(1)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Current medicines" />
        {patient.medications.length === 0 ? (
          <p className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">No current medicines.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {patient.medications.map((m) => (
              <li key={m.name} className="px-gutter-lg py-gutter-md">
                <p className="font-label text-label-lg text-on-surface">
                  {m.name} <span className="font-body text-body-md font-normal text-on-surface-variant">{m.strength}</span>
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {m.frequency}
                  {m.since ? ` · since ${fmtDate(m.since)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {latest && (
        <Card>
          <CardHeader title="Last recorded vitals" action={<span className="font-body text-body-sm text-on-surface-variant">{fmtDate(latest.date)}, {latest.time}</span>} />
          <dl className="grid grid-cols-2 gap-px bg-outline-variant">
            {[
              { label: "Blood pressure", value: `${latest.systolic}/${latest.diastolic}`, unit: "mmHg", flag: bpFlag(latest.systolic, latest.diastolic) },
              // A reading that was not taken is stored as 0, so it shows as a dash instead of a value.
              { label: "Pulse", value: latest.pulse ? String(latest.pulse) : "–", unit: latest.pulse ? "bpm" : "", flag: latest.pulse ? pulseFlag(latest.pulse) : ({ level: "ok", label: "" } as Flag) },
              { label: "Temperature", value: latest.tempF ? latest.tempF.toFixed(1) : "–", unit: latest.tempF ? "°F" : "", flag: latest.tempF ? tempFlag(latest.tempF) : ({ level: "ok", label: "" } as Flag) },
              { label: "SpO₂", value: latest.spo2 ? String(latest.spo2) : "–", unit: latest.spo2 ? "%" : "", flag: latest.spo2 ? spo2Flag(latest.spo2) : ({ level: "ok", label: "" } as Flag) },
              { label: "Weight", value: latest.weightKg ? String(latest.weightKg) : "–", unit: latest.weightKg ? "kg" : "", flag: { level: "ok", label: "" } as Flag },
              { label: "BMI", value: b ? b.toFixed(1) : "–", unit: "kg/m²", flag: bmiCategory(b) },
            ].map((v) => (
              <div key={v.label} className="bg-surface px-gutter-md py-gutter-sm">
                <dt className="font-label text-label-md text-on-surface-variant">{v.label}</dt>
                <dd className="flex flex-wrap items-baseline gap-x-1.5">
                  <span className="font-title text-title-md tabular-nums text-on-surface">{v.value}</span>
                  <span className="font-body text-body-sm text-on-surface-variant">{v.unit}</span>
                </dd>
                <dd><FlagText flag={v.flag} /></dd>
              </div>
            ))}
          </dl>
          {patient.vitals.length > 1 && (
            <div className="border-t border-outline-variant p-gutter-lg">
              <p className="mb-gutter-sm font-label text-label-lg text-on-surface">Blood pressure trend (mmHg)</p>
              <TrendChart
                labels={patient.vitals.map((v) => fmtDate(v.date))}
                series={[
                  { name: "Systolic", color: "#2a78d6", values: patient.vitals.map((v) => v.systolic) },
                  { name: "Diastolic", color: "#eb6834", values: patient.vitals.map((v) => v.diastolic) },
                ]}
                unit="mmHg"
                ariaLabel={`Blood pressure over ${patient.vitals.length} visits. Latest ${latest.systolic}/${latest.diastolic} mmHg. Full readings are in the Timeline tab.`}
              />
            </div>
          )}
        </Card>
      )}

      <Card>
        <CardHeader title="Contact and identity" />
        <dl className="flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md font-body text-body-md">
          {[
            ["Date of birth", dobLabel(patient.dob, patient.age, fmtDate)],
            ["Phone", patient.phone],
            ["Email", patient.email],
            ["Emergency contact", `${patient.emergencyContact.name} (${patient.emergencyContact.relation}) · ${patient.emergencyContact.phone}`],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="font-label text-label-md text-on-surface-variant">{k}</dt>
              <dd className="break-words text-on-surface">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
