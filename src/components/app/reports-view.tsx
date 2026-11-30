"use client";

import { useMemo, useState } from "react";
import BarChart from "./charts/bar-chart";
import TrendChart from "./patient/trend-chart";
import { Card, CardHeader, Icon } from "./ui";
import { Pagination, usePagination } from "./pagination";
import { useCurrentOutlet } from "./outlet-switcher";
import { doctors } from "@/lib/mock-data";
import {
  bucketize,
  dayLabel,
  doctorBreakdown,
  formatMoney,
  formatMoneyCompact,
  paymentMix,
  pct,
  ranges,
  selectRows,
  sumRows,
  topDiagnoses,
  type RangeKey,
} from "@/lib/reports-data";

const BLUE = "#2a78d6";
const ORANGE = "#eb6834";

type Delta = { text: string; tone: "good" | "bad" | "flat" };

function percentDelta(cur: number, prev: number, goodWhenUp: boolean, period: string): Delta {
  if (prev === 0) return { text: `No data for previous ${period}`, tone: "flat" };
  const change = ((cur - prev) / prev) * 100;
  if (Math.abs(change) < 0.5) return { text: `No change vs previous ${period}`, tone: "flat" };
  const up = change > 0;
  return { text: `${up ? "+" : ""}${change.toFixed(0)}% vs previous ${period}`, tone: up === goodWhenUp ? "good" : "bad" };
}

function pointDelta(cur: number, prev: number, goodWhenUp: boolean, period: string): Delta {
  const diff = cur - prev;
  if (Math.abs(diff) < 0.1) return { text: `No change vs previous ${period}`, tone: "flat" };
  const up = diff > 0;
  return { text: `${up ? "+" : ""}${diff.toFixed(1)} pts vs previous ${period}`, tone: up === goodWhenUp ? "good" : "bad" };
}

const deltaStyle = {
  good: { cls: "text-success" },
  bad: { cls: "text-error" },
  flat: { cls: "text-on-surface-variant" },
} as const;

function Kpi({ label, value, hint, delta, icon }: { label: string; value: string; hint?: string; delta: Delta; icon: string }) {
  const isUp = delta.text.startsWith("+");
  const style = deltaStyle[delta.tone];
  return (
    <div className="card-shadow flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface p-gutter-lg">
      <div className="flex items-start justify-between gap-gutter-sm">
        <p className="font-label text-label-md text-on-surface-variant">{label}</p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
          <Icon name={icon} className="text-title-md" />
        </span>
      </div>
      <p className="font-headline text-headline-md tabular-nums text-on-surface">{value}</p>
      {hint && <p className="font-body text-body-sm text-on-surface-variant">{hint}</p>}
      <p className={`flex items-center gap-1 font-label text-label-md ${style.cls}`}>
        <Icon name={delta.tone === "flat" ? "trending_flat" : isUp ? "trending_up" : "trending_down"} className="text-title-md" />
        {delta.text}
      </p>
    </div>
  );
}

function HBar({ label, sub, value, display, max }: { label: string; sub?: string; value: number; display: string; max: number }) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <span className="min-w-0 truncate font-body text-body-md text-on-surface">
          {label}
          {sub && <span className="ml-1.5 font-mono text-mono-md text-on-surface-variant">{sub}</span>}
        </span>
        <span className="shrink-0 font-label text-label-lg tabular-nums text-on-surface">{display}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-surface-container" aria-hidden="true">
        <div className="h-2 rounded-full" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, background: BLUE }} />
      </div>
    </li>
  );
}

export default function ReportsView() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [pickedDoctor, setDoctorId] = useState("all");
  const outlet = useCurrentOutlet();
  const outletDoctors = doctors.filter((d) => outlet.doctorIds.includes(d.id));
  // If the chosen doctor does not work at this outlet, fall back to all doctors here.
  const doctorId = pickedDoctor === "all" || outlet.doctorIds.includes(pickedDoctor) ? pickedDoctor : "all";
  const r = ranges.find((x) => x.key === range) ?? ranges[1];
  const period = `${r.days} days`;

  const data = useMemo(() => {
    const rows = selectRows(r.days, 0, doctorId, outlet.id);
    const prevRows = selectRows(r.days, r.days, doctorId, outlet.id);
    return {
      cur: sumRows(rows),
      prev: sumRows(prevRows),
      buckets: bucketize(rows, r.days),
      diagnoses: topDiagnoses(rows),
      doctorsTable: doctorBreakdown(r.days, outlet.id),
    };
  }, [r.days, doctorId, outlet.id]);

  const { cur, prev, buckets, diagnoses, doctorsTable } = data;
  const openBuckets = buckets.filter((b) => b.visits > 0);
  const dataRows = usePagination([...buckets].reverse(), 10);
  const doctorRows = usePagination(doctorsTable, 10);
  const collectionRate = pct(cur.collected, cur.billed);
  const noShowRate = pct(cur.noShows, cur.scheduled);
  const followRate = pct(cur.followUpsKept, cur.followUpsDue);
  const outstanding = cur.billed - cur.collected;
  const scope = `${outlet.branch} · ${doctorId === "all" ? "all doctors" : (doctors.find((d) => d.id === doctorId)?.name ?? "")}`;

  const exportCsv = () => {
    const header = ["Period start", "Period end", "Visits", "New patients", "Returning patients", "Billed", "Collected", "Scheduled", "No-shows"];
    const lines = buckets.map((b) => [b.from, b.to, b.visits, b.newPatients, b.visits - b.newPatients, b.billed, b.collected, b.scheduled, b.noShows].join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swwasth-report-${outlet.id}-${range}-${doctorId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Filters: one row above all charts */}
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div role="group" aria-label="Date range" className="inline-flex rounded-full border border-outline-variant bg-surface-container-low p-1">
            {ranges.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-pressed={range === x.key}
                onClick={() => setRange(x.key)}
                className={`whitespace-nowrap rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
                  range === x.key ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {x.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 font-label text-label-lg text-on-surface">
            <span className="sr-only">Doctor</span>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="rounded-sm border border-outline bg-surface px-gutter-md py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20"
            >
              <option value="all">All doctors</option>
              {outletDoctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-gutter-md">
          <p className="whitespace-nowrap font-body text-body-sm text-on-surface-variant">
            To {dayLabel(buckets[buckets.length - 1]?.to ?? "")} · {scope}
          </p>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-outline-variant bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
          >
            <Icon name="download" className="text-title-md" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
        <Kpi label="Patients seen" icon="group" value={cur.visits.toLocaleString("en-IN")} delta={percentDelta(cur.visits, prev.visits, true, period)} />
        <Kpi
          label="New patients"
          icon="person_add"
          value={cur.newPatients.toLocaleString("en-IN")}
          hint={`${pct(cur.newPatients, cur.visits).toFixed(0)}% of all visits`}
          delta={percentDelta(cur.newPatients, prev.newPatients, true, period)}
        />
        <Kpi
          label="Revenue collected"
          icon="payments"
          value={formatMoney(cur.collected)}
          hint={`${formatMoney(cur.billed)} billed · ${formatMoney(outstanding)} outstanding`}
          delta={percentDelta(cur.collected, prev.collected, true, period)}
        />
        <Kpi label="Collection rate" icon="price_check" value={`${collectionRate.toFixed(1)}%`} hint="Collected as a share of billed" delta={pointDelta(collectionRate, pct(prev.collected, prev.billed), true, period)} />
        <Kpi
          label="No-show rate"
          icon="event_busy"
          value={`${noShowRate.toFixed(1)}%`}
          hint={`${cur.noShows} of ${cur.scheduled} booked appointments missed`}
          delta={pointDelta(noShowRate, pct(prev.noShows, prev.scheduled), false, period)}
        />
        <Kpi
          label="Follow-ups kept"
          icon="event_repeat"
          value={`${followRate.toFixed(1)}%`}
          hint={`${cur.followUpsKept} of ${cur.followUpsDue} due follow-ups attended`}
          delta={pointDelta(followRate, pct(prev.followUpsKept, prev.followUpsDue), true, period)}
        />
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={r.days > 30 ? "Patient visits per week" : "Patient visits per day"} />
          <div className="p-gutter-lg">
            <BarChart
              labels={buckets.map((b) => b.label)}
              series={[
                { name: "Returning patients", color: BLUE, values: buckets.map((b) => b.visits - b.newPatients) },
                { name: "New patients", color: ORANGE, values: buckets.map((b) => b.newPatients) },
              ]}
              ariaLabel={`Patient visits for ${r.label.toLowerCase()}, split into new and returning patients. ${cur.visits} visits in total, ${cur.newPatients} new. Data table below.`}
            />
            {r.days <= 30 && <p className="mt-gutter-sm font-body text-body-sm text-on-surface-variant">Days without bars are days {outlet.branch} is closed. It opens {outlet.openDays.includes(1) ? `Monday to ${outlet.openDays.includes(6) ? "Saturday" : "Friday"}` : "only at weekends (Saturday and Sunday)"}.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment methods" />
          <ul className="flex flex-col gap-gutter-md p-gutter-lg">
            {paymentMix.map((p) => (
              <HBar key={p.method} label={p.method} value={p.share} max={paymentMix[0].share} display={`${formatMoney(cur.collected * p.share)} · ${(p.share * 100).toFixed(0)}%`} />
            ))}
          </ul>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Billed vs collected" />
          <div className="p-gutter-lg">
            {openBuckets.length > 1 ? (
              <TrendChart
                labels={openBuckets.map((b) => b.label)}
                series={[
                  { name: "Billed", color: BLUE, values: openBuckets.map((b) => b.billed) },
                  { name: "Collected", color: ORANGE, values: openBuckets.map((b) => b.collected) },
                ]}
                unit=""
                format={formatMoneyCompact}
                height={200}
                ariaLabel={`Billed and collected revenue for ${r.label.toLowerCase()}. ${formatMoney(cur.billed)} billed, ${formatMoney(cur.collected)} collected. Data table below.`}
              />
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">Not enough data in this range.</p>
            )}
            <p className="mt-gutter-sm font-body text-body-sm text-on-surface-variant">The gap between the lines is money billed but not yet collected. Closed days are left out.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Top diagnoses" />
          {diagnoses.length === 0 ? (
            <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No diagnoses in this range.</p>
          ) : (
            <ul className="flex flex-col gap-gutter-md p-gutter-lg">
              {diagnoses.map((d) => (
                <HBar key={d.code} label={d.label} sub={d.code} value={d.count} max={diagnoses[0].count} display={d.count.toLocaleString("en-IN")} />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title={`Doctor performance · ${r.label.toLowerCase()}`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <caption className="sr-only">Patients, revenue and attendance per doctor for {r.label.toLowerCase()}</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                {["Doctor", "Patients", "New", "Collected", "Avg per visit", "No-show rate", "Follow-ups kept"].map((h, i) => (
                  <th key={h} scope="col" className={`px-gutter-lg py-gutter-sm font-semibold ${i > 0 ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md tabular-nums text-on-surface">
              {doctorRows.pageItems.map(({ doctor, totals: t }) => (
                <tr key={doctor.id} className={doctorId !== "all" && doctorId !== doctor.id ? "text-on-surface-variant" : ""}>
                  <th scope="row" className="px-gutter-lg py-gutter-md text-left font-normal">
                    <span className="block font-label text-label-lg">{doctor.name}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">{doctor.speciality}</span>
                  </th>
                  <td className="px-gutter-lg py-gutter-md text-right">{t.visits.toLocaleString("en-IN")}</td>
                  <td className="px-gutter-lg py-gutter-md text-right">{pct(t.newPatients, t.visits).toFixed(0)}%</td>
                  <td className="px-gutter-lg py-gutter-md text-right">{formatMoney(t.collected)}</td>
                  <td className="px-gutter-lg py-gutter-md text-right">{formatMoney(t.visits ? t.collected / t.visits : 0)}</td>
                  <td className="px-gutter-lg py-gutter-md text-right">{pct(t.noShows, t.scheduled).toFixed(1)}%</td>
                  <td className="px-gutter-lg py-gutter-md text-right">{pct(t.followUpsKept, t.followUpsDue).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination p={doctorRows} noun="doctors" />
      </Card>

      <details className="group rounded-lg border border-outline-variant bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md font-title text-title-md text-on-surface hover:bg-surface-container-low">
          <span className="flex items-center gap-2">
            <Icon name="table_view" className="text-title-lg text-on-surface-variant" />
            Show the data as a table
          </span>
          <Icon name="expand_more" className="text-title-lg text-on-surface-variant transition-transform duration-state-change group-open:rotate-180" />
        </summary>
        <div className="overflow-x-auto border-t border-outline-variant">
          <table className="w-full min-w-[720px] text-left">
            <caption className="sr-only">Visits and revenue per {r.days > 30 ? "week" : "day"}</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                {["Period", "Visits", "New", "Returning", "Billed", "Collected", "No-shows"].map((h, i) => (
                  <th key={h} scope="col" className={`px-gutter-lg py-gutter-sm font-semibold ${i > 0 ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md tabular-nums text-on-surface">
              {dataRows.pageItems.map((b) => (
                <tr key={b.to}>
                  <th scope="row" className="px-gutter-lg py-gutter-sm text-left font-normal">{b.label}</th>
                  <td className="px-gutter-lg py-gutter-sm text-right">{b.visits}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right">{b.newPatients}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right">{b.visits - b.newPatients}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right">{formatMoney(b.billed)}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right">{formatMoney(b.collected)}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right">{b.noShows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination p={dataRows} noun={r.days > 30 ? "weeks" : "days"} />
      </details>

      <p className="font-body text-body-sm text-on-surface-variant">All figures are generated sample data. Real reports will be calculated from clinic records once the backend is connected.</p>
    </div>
  );
}
