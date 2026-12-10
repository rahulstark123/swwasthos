import Link from "next/link";
import { db } from "@/lib/db";
import { formatCount } from "@/lib/plans";
import { setSubscription } from "../../actions";
import { PLAN_LABEL, PageHeader, Panel, StatusBadge, fmtDate, inputClass, buttonClass, tdClass, thClass } from "../admin-ui";

export default async function SubscriptionsPage() {
  const subs = await db.subscription.findMany({
    orderBy: [{ status: "asc" }, { currentPeriodEnd: "asc" }],
    select: {
      workspaceId: true,
      plan: true,
      cycle: true,
      status: true,
      currentPeriodEnd: true,
      workspace: { select: { name: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Subscriptions"
        description={`${formatCount(subs.length)} clinics on a plan. Change a plan here to upgrade or downgrade it. The change applies right away.`}
      />

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                <th className={thClass}>Clinic</th>
                <th className={thClass}>Current</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Period ends</th>
                <th className={thClass}>Change plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {subs.map((s) => (
                <tr key={s.workspaceId} className="hover:bg-surface-container-low">
                  <td className={tdClass}>
                    <Link href={`/adminpanel/workspaces/${s.workspaceId}`} className="font-label text-label-lg text-primary hover:underline">
                      {s.workspace.name}
                    </Link>
                    <p className="font-body text-body-sm text-on-surface-variant">#{s.workspaceId}</p>
                  </td>
                  <td className={tdClass}>
                    {PLAN_LABEL[s.plan]} <span className="text-on-surface-variant">• {s.cycle === "ANNUAL" ? "yearly" : "monthly"}</span>
                  </td>
                  <td className={tdClass}>
                    <StatusBadge value={s.status} />
                  </td>
                  <td className={tdClass}>{fmtDate(s.currentPeriodEnd)}</td>
                  <td className={tdClass}>
                    <form action={setSubscription} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="workspaceId" value={s.workspaceId} />
                      <input type="hidden" name="status" value={s.status} />
                      <input type="hidden" name="cycle" value={s.cycle} />
                      <input type="hidden" name="periodEnd" value={s.currentPeriodEnd.toISOString().slice(0, 10)} />
                      <select name="plan" defaultValue={s.plan} aria-label={`Plan for ${s.workspace.name}`} className={`${inputClass} h-9`}>
                        <option value="BASIC">Basic</option>
                        <option value="GROWTH">Growth</option>
                        <option value="MAX_PRO">Max Pro</option>
                      </select>
                      <button className={`${buttonClass} h-9 px-3 text-body-sm`} type="submit">
                        Save
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {subs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-10 text-center font-body text-body-md text-on-surface-variant">
                    No subscriptions yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
