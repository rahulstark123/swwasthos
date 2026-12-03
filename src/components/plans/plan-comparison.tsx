"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/app/ui";
import { formatCount, MODULE_ROWS, planByKey, PLAN_ORDER, type ModuleRow, type Plan, type PlanCell, type PlanKey } from "@/lib/plans";

function every(f: (p: Plan) => PlanCell): Record<PlanKey, PlanCell> {
  return { free: f(planByKey("free")), basic: f(planByKey("basic")), growth: f(planByKey("growth")), max_pro: f(planByKey("max_pro")) };
}

/** The limits come from the plan data, so the table and the plan cards cannot disagree. */
const LIMIT_ROWS: ModuleRow[] = [
  { group: "Plan limits", label: "Active patients", values: every((p) => `Up to ${formatCount(p.patientLimit)}`) },
  {
    group: "Plan limits",
    label: "Locations",
    values: every((p) => (p.locationLimit === null ? "Unlimited" : p.locationLimit === 1 ? "1 location" : `Up to ${p.locationLimit}`)),
  },
  { group: "Plan limits", label: "Staff logins (doctors are unlimited)", values: every((p) => (p.staffLimit === null ? "Unlimited" : `Up to ${p.staffLimit}`)) },
];

function CellValue({ value }: { value: PlanCell }) {
  if (value === true) {
    return (
      <>
        <Icon name="check" className="text-title-md text-success" />
        <span className="sr-only">Included</span>
      </>
    );
  }
  if (value === false) return <span className="font-body text-body-md text-on-surface-variant" aria-label="Not included">–</span>;
  return <span className="font-body text-body-sm text-on-surface">{value}</span>;
}

/**
 * Which modules each plan includes, as a table. Used on the public pricing and in plan settings.
 * It starts collapsed so the page stays short; the header opens and closes it.
 * On a phone the table scrolls sideways inside its own box; the page does not scroll sideways.
 */
export default function PlanComparison({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const rows = [...LIMIT_ROWS, ...MODULE_ROWS];
  const plans = PLAN_ORDER.map((k) => planByKey(k));
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className="rounded-md border border-outline-variant bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-surface-container-low"
      >
        <span className="min-w-0">
          <span className="block font-title text-title-md text-on-surface">Compare all plans, module by module</span>
          <span className="block font-body text-body-sm text-on-surface-variant">{open ? "Hide the comparison" : "Show what each plan includes and its limits"}</span>
        </span>
        <Icon name="chevron_right" className={`shrink-0 text-title-lg text-on-surface-variant transition-transform duration-state-change ${open ? "rotate-90" : ""}`} />
      </button>

      {open && (
      <div id={panelId} className="overflow-x-auto border-t border-outline-variant">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <caption className="sr-only">What each plan includes</caption>
        <thead className="bg-background">
          <tr>
            <th scope="col" className="w-2/5 px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
              Included
            </th>
            {plans.map((p) => (
              <th key={p.key} scope="col" className={`px-gutter-md py-gutter-md text-center font-label text-label-lg ${p.featured ? "text-primary" : "text-on-surface"}`}>
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {rows.map((row, i) => {
            const newGroup = row.group !== rows[i - 1]?.group;
            return (
              <tr key={`${row.group}-${row.label}`} className={newGroup ? "border-t-2 border-outline-variant" : ""}>
                <th scope="row" className="px-gutter-lg py-gutter-sm font-body text-body-md font-normal text-on-surface">
                  {newGroup && <span className="mb-0.5 block font-label text-label-md uppercase tracking-wider text-on-surface-variant">{row.group}</span>}
                  {row.label}
                </th>
                {PLAN_ORDER.map((k) => (
                  <td key={k} className={`px-gutter-md py-gutter-sm text-center ${planByKey(k).featured ? "bg-soft-mint/30" : ""}`}>
                    <CellValue value={row.values[k]} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      )}
    </div>
  );
}
