import { db } from "@/lib/db";
import { displayPhone } from "@/lib/phone";
import { formatCount } from "@/lib/plans";
import { setDemoContacted } from "../../actions";
import { PageHeader, Panel, buttonClass, fmtDateTime, tdClass, thClass } from "../admin-ui";

export default async function DemoRequestsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter = "all" } = await searchParams;
  const onlyOpen = filter === "open";

  const requests = await db.demoRequest.findMany({
    where: onlyOpen ? { contactedAt: null } : {},
    orderBy: { createdAt: "desc" },
    take: 300,
    select: { id: true, name: true, organisation: true, workEmail: true, phone: true, source: true, createdAt: true, contactedAt: true },
  });

  return (
    <>
      <PageHeader
        title="Demo requests"
        description={`${formatCount(requests.length)} shown. Newest first.`}
        action={
          <div className="flex gap-2">
            <a
              href="/adminpanel/demo-requests?filter=all"
              className={`rounded-md border px-3 py-2 font-label text-label-lg ${!onlyOpen ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface"}`}
            >
              All
            </a>
            <a
              href="/adminpanel/demo-requests?filter=open"
              className={`rounded-md border px-3 py-2 font-label text-label-lg ${onlyOpen ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface"}`}
            >
              Not contacted
            </a>
          </div>
        }
      />

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                <th className={thClass}>Name</th>
                <th className={thClass}>Organisation</th>
                <th className={thClass}>Work email</th>
                <th className={thClass}>Mobile</th>
                <th className={thClass}>Source</th>
                <th className={thClass}>Requested</th>
                <th className={thClass}>Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-low">
                  <td className={tdClass}>{r.name}</td>
                  <td className={tdClass}>{r.organisation ?? "—"}</td>
                  <td className={tdClass}>
                    <a href={`mailto:${r.workEmail}`} className="text-primary hover:underline">
                      {r.workEmail}
                    </a>
                  </td>
                  <td className={tdClass}>{displayPhone(r.phone) || "—"}</td>
                  <td className={tdClass}>{r.source === "HERO" ? "Website form" : "Demo popup"}</td>
                  <td className={tdClass}>{fmtDateTime(r.createdAt)}</td>
                  <td className={tdClass}>
                    <form action={setDemoContacted}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="contacted" value={r.contactedAt ? "0" : "1"} />
                      <button
                        type="submit"
                        className={`${buttonClass} h-9 px-3 text-body-sm ${r.contactedAt ? "bg-surface-container-high text-on-surface hover:bg-surface-container-highest" : ""}`}
                      >
                        {r.contactedAt ? `Contacted ${fmtDateTime(r.contactedAt)}` : "Mark contacted"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-gutter-md py-10 text-center font-body text-body-md text-on-surface-variant">
                    No demo requests yet.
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
