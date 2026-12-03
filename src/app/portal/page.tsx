import Link from "next/link";
import { Greeting } from "@/components/app/clock-timezone";
import { Badge, Card, CardHeader, Icon } from "@/components/app/ui";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";
import { plainFrequency } from "@/lib/portal-format";
import { formatMoney } from "@/lib/money";
import { formatClinicDate } from "@/lib/date-format";

export const metadata = { title: "Home | Patient portal" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalHome() {
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;
  const money = (n: number) => formatMoney(n, view.patient.currency);
  const fmt = (iso: string) => formatClinicDate(iso, view.patient.dateFormat);

  const firstName = view.patient.name.split(" ")[0];
  const next = view.upcoming[0];
  const latestRx = view.prescriptions[0];
  const due = view.invoices.reduce((s, i) => s + Math.max(0, i.total - i.paid), 0);
  const latestLab = view.labs
    .map((l) => ({ lab: l, result: l.results[l.results.length - 1] }))
    .filter((x) => x.result)
    .sort((a, b) => b.result.date.localeCompare(a.result.date))[0];

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <p className="font-label text-label-sm uppercase tracking-wider text-success">Your health, from {view.patient.clinicName}</p>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">
          <Greeting name={firstName} />
        </h1>
      </div>

      {/* Next appointment: the most useful thing for a patient */}
      {next ? (
        <section aria-labelledby="next-appt" className="card-shadow overflow-hidden rounded-xl bg-primary text-on-primary">
          <div className="flex flex-col gap-gutter-lg p-gutter-xl md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-gutter-lg">
              <div className="flex w-20 shrink-0 flex-col items-center rounded-md bg-surface py-gutter-sm text-on-surface">
                <span className="font-label text-label-md uppercase text-on-surface-variant">
                  {new Date(`${next.date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}
                </span>
                <span className="font-headline text-headline-md tabular-nums">{Number(next.date.slice(8, 10))}</span>
              </div>
              <div className="flex flex-col gap-1">
                <p id="next-appt" className="font-label text-label-sm uppercase tracking-wider text-soft-mint">
                  {next.date === view.todayISO ? "Your appointment today" : "Your next appointment"}
                </p>
                <p className="font-headline text-headline-md text-on-primary">
                  {fmt(next.date)} at {next.time}
                </p>
                <p className="font-body text-body-md text-soft-mint">
                  {next.doctorName}, {next.speciality}
                  {next.outletName ? ` · ${next.outletName}` : ""}
                </p>
                <p className="font-body text-body-md text-on-primary">{next.reason}</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-gutter-sm md:items-end">
              <span className={`rounded-full px-3 py-1 font-label text-label-md ${next.status === "confirmed" ? "bg-success-container text-on-success-container" : "bg-warning-container text-on-warning-container"}`}>
                {next.status === "confirmed" ? "Confirmed" : "Waiting for clinic to confirm"}
              </span>
              <Link href="/portal/appointments" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-soft-mint">
                View or change
                <Icon name="arrow_forward" className="text-title-md" />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <Card className="p-gutter-xl">
          <p className="font-title text-title-md text-on-surface">No upcoming appointments</p>
          <Link href="/portal/appointments" className="mt-2 inline-block font-label text-label-lg text-primary underline underline-offset-4">
            Request an appointment
          </Link>
        </Card>
      )}

      {view.allergies.length > 0 && (
        <div role="note" className="flex items-start gap-gutter-sm rounded-md border border-error/30 bg-error-container/60 px-gutter-lg py-gutter-md text-on-error-container">
          <Icon name="warning" className="mt-0.5 text-title-lg" />
          <p className="font-body text-body-md">
            Your clinic has recorded an allergy to <strong>{view.allergies.map((a) => a.substance).join(", ")}</strong>. Always tell a new doctor or pharmacist about it.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
        <Link href="/portal/prescriptions" className="card-shadow flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-colors hover:border-emerald">
          <span className="flex items-center gap-2 font-label text-label-md text-on-surface-variant">
            <Icon name="prescriptions" className="text-title-md text-primary" />
            Latest prescription
          </span>
          {latestRx ? (
            <>
              <span className="font-title text-title-md text-on-surface">{fmt(latestRx.date)}</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {latestRx.items.length} medicine{latestRx.items.length === 1 ? "" : "s"} · {latestRx.doctorName}
              </span>
            </>
          ) : (
            <span className="font-body text-body-md text-on-surface-variant">None yet</span>
          )}
        </Link>
        <Link href="/portal/bills" className="card-shadow flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-colors hover:border-emerald">
          <span className="flex items-center gap-2 font-label text-label-md text-on-surface-variant">
            <Icon name="receipt_long" className="text-title-md text-primary" />
            Amount due
          </span>
          <span className="font-title text-title-md tabular-nums text-on-surface">{money(due)}</span>
          <span className="font-body text-body-sm text-on-surface-variant">{due > 0 ? "See your bills" : "You're all paid up"}</span>
        </Link>
        <Link href="/portal/health" className="card-shadow flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-colors hover:border-emerald">
          <span className="flex items-center gap-2 font-label text-label-md text-on-surface-variant">
            <Icon name="lab_profile" className="text-title-md text-primary" />
            Latest test result
          </span>
          {latestLab ? (
            <>
              <span className="font-title text-title-md text-on-surface">
                {latestLab.lab.test}: {latestLab.result.value} {latestLab.lab.unit}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">{fmt(latestLab.result.date)}</span>
            </>
          ) : (
            <span className="font-body text-body-md text-on-surface-variant">No results yet</span>
          )}
        </Link>
      </div>

      <Card>
        <CardHeader title="Medicines you are taking" action={<Badge tone="neutral">From your clinic record</Badge>} />
        {view.medications.length === 0 ? (
          <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No current medicines.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {view.medications.map((m) => (
              <li key={m.name} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                <div>
                  <p className="font-label text-label-lg text-on-surface">
                    {m.name} {m.strength}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">{m.how ? plainFrequency(m.how) : "As directed"}</p>
                </div>
                {m.since && <span className="font-body text-body-sm text-on-surface-variant">Since {fmt(m.since)}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
          Do not stop or change a medicine without talking to your doctor.
        </p>
      </Card>
    </>
  );
}
