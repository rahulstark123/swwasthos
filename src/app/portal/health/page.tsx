import { Badge, Card, CardHeader, Icon } from "@/components/app/ui";
import TrendChart from "@/components/app/patient/trend-chart";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";
import { formatClinicDate } from "@/lib/date-format";

export const metadata = { title: "Health record | Patient portal" };

const conditionWords = {
  active: { tone: "warning", label: "Ongoing" },
  controlled: { tone: "success", label: "Under control" },
  resolved: { tone: "neutral", label: "Resolved" },
} as const;

function rangeWords(value: number, low: number | null, high: number | null) {
  if (low === null || high === null) return null;
  if (value > high) return { tone: "warning" as const, label: "Higher than the usual range" };
  if (value < low) return { tone: "warning" as const, label: "Lower than the usual range" };
  return { tone: "success" as const, label: "Within the usual range" };
}

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalHealthPage() {
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;
  const fmt = (iso: string) => formatClinicDate(iso, view.patient.dateFormat);

  const latest = view.vitals[view.vitals.length - 1];
  const bpReadings = view.vitals.filter((v) => v.systolic !== null && v.diastolic !== null);
  const bmi = latest && latest.weightKg && latest.heightCm ? latest.weightKg / (latest.heightCm / 100) ** 2 : null;

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Health record</h1>
        <p className="font-body text-body-md text-on-surface-variant">What your clinic has recorded about your health. Your doctor can explain what it means for you.</p>
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        <Card>
          <CardHeader title="Allergies" />
          {view.allergies.length === 0 ? (
            <p className="p-gutter-lg font-body text-body-md text-on-surface">No allergies recorded.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {view.allergies.map((a) => (
                <li key={a.substance} className="flex items-start gap-gutter-sm px-gutter-lg py-gutter-md">
                  <Icon name="warning" className="mt-0.5 text-title-md text-error" />
                  <div>
                    <p className="font-label text-label-lg text-on-surface">{a.substance}</p>
                    <p className="font-body text-body-md text-on-surface-variant">{a.reaction ? `Reaction: ${a.reaction}` : "Reaction not recorded"}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
            If you think something is missing or wrong, tell your clinic at your next visit.
          </p>
        </Card>

        <Card>
          <CardHeader title="Conditions" />
          {view.problems.length === 0 ? (
            <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No conditions recorded.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {view.problems.map((p) => {
                const w = conditionWords[p.status];
                return (
                  <li key={p.name} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                    <div>
                      <p className="font-label text-label-lg text-on-surface">{p.name}</p>
                      {p.since && <p className="font-body text-body-sm text-on-surface-variant">Since {p.since}</p>}
                    </div>
                    <Badge tone={w.tone}>{w.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {latest && (
        <Card>
          <CardHeader title="Your measurements" action={<span className="font-body text-body-sm text-on-surface-variant">Last taken {fmt(latest.date)}</span>} />
          <dl className="grid grid-cols-2 gap-px bg-outline-variant sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Blood pressure", latest.systolic !== null && latest.diastolic !== null ? `${latest.systolic}/${latest.diastolic}` : null, "mmHg"],
              ["Pulse", latest.pulse !== null ? String(latest.pulse) : null, "beats/min"],
              ["Temperature", latest.tempF !== null ? latest.tempF.toFixed(1) : null, "°F"],
              ["Oxygen level", latest.spo2 !== null ? String(latest.spo2) : null, "%"],
              ["Weight", latest.weightKg !== null ? String(latest.weightKg) : null, "kg"],
              ["BMI", bmi !== null ? bmi.toFixed(1) : null, "kg/m²"],
            ].map(([k, v, u]) => (
              <div key={k as string} className="bg-surface px-gutter-md py-gutter-md">
                <dt className="font-label text-label-md text-on-surface-variant">{k}</dt>
                <dd className="font-title text-title-lg tabular-nums text-on-surface">
                  {v ?? "Not taken"} {v && <span className="font-body text-body-sm text-on-surface-variant">{u}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {bpReadings.length > 1 && (
            <div className="border-t border-outline-variant p-gutter-lg">
              <p className="mb-gutter-sm font-label text-label-lg text-on-surface">Blood pressure over your recent visits</p>
              <TrendChart
                labels={bpReadings.map((v) => fmt(v.date))}
                series={[
                  { name: "Systolic (top number)", color: "#2a78d6", values: bpReadings.map((v) => v.systolic as number) },
                  { name: "Diastolic (bottom number)", color: "#eb6834", values: bpReadings.map((v) => v.diastolic as number) },
                ]}
                unit="mmHg"
                height={170}
                ariaLabel={`Your blood pressure over ${bpReadings.length} visits.`}
              />
            </div>
          )}
        </Card>
      )}

      <section aria-labelledby="results-title" className="flex flex-col gap-gutter-md">
        <h2 id="results-title" className="font-headline text-headline-md text-on-surface">Test results</h2>
        {view.labs.length === 0 ? (
          <Card className="p-gutter-xl">
            <p className="font-body text-body-md text-on-surface-variant">No test results yet.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
            {view.labs.map((lab) => {
              const last = lab.results[lab.results.length - 1];
              const w = rangeWords(last.value, lab.low, lab.high);
              return (
                <Card key={lab.test}>
                  <CardHeader title={lab.test} action={w ? <Badge tone={w.tone}>{w.label}</Badge> : undefined} />
                  <div className="flex flex-col gap-gutter-md p-gutter-lg">
                    <p className="flex items-baseline gap-2">
                      <span className="font-headline text-headline-md tabular-nums text-on-surface">{last.value}</span>
                      <span className="font-body text-body-md text-on-surface-variant">
                        {lab.unit} · {fmt(last.date)}
                      </span>
                    </p>
                    {lab.low !== null && lab.high !== null && (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Usual range: {lab.low}–{lab.high} {lab.unit}
                      </p>
                    )}
                    {lab.results.length > 1 && (
                      <TrendChart
                        labels={lab.results.map((r) => fmt(r.date))}
                        series={[{ name: lab.test, color: "#2a78d6", values: lab.results.map((r) => r.value) }]}
                        unit={lab.unit}
                        band={lab.low !== null && lab.high !== null ? { low: lab.low, high: lab.high, label: "Usual range" } : undefined}
                        height={130}
                        ariaLabel={`${lab.test} over ${lab.results.length} tests. Latest ${last.value} ${lab.unit}.`}
                      />
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        <p className="flex items-start gap-2 font-body text-body-sm text-on-surface-variant">
          <Icon name="info" className="text-title-md" />
          A result outside the usual range is not always a problem. Your doctor will tell you if anything needs action.
        </p>
      </section>
    </>
  );
}
