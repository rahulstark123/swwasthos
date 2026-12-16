import { Badge, Card, Icon } from "@/components/app/ui";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";
import { formatClinicDate } from "@/lib/date-format";

export const metadata = { title: "Prescriptions | Patient portal" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalPrescriptionsPage() {
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;
  const prescriptions = view.prescriptions;
  const fmt = (iso: string) => formatClinicDate(iso, view.patient.dateFormat);

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Prescriptions</h1>
        <p className="font-body text-body-md text-on-surface-variant">Only prescriptions your doctor has reviewed and signed appear here.</p>
      </div>

      {prescriptions.length === 0 ? (
        <Card className="p-gutter-xl">
          <p className="font-body text-body-md text-on-surface-variant">You don&apos;t have any prescriptions yet.</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-gutter-lg">
          {prescriptions.map((rx, i) => (
            <li key={rx.id}>
              <Card>
                <div className="flex flex-col gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="flex flex-wrap items-center gap-gutter-sm font-title text-title-md text-on-surface">
                      {fmt(rx.date)}
                      {i === 0 && <Badge tone="success">Most recent</Badge>}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {rx.doctorName}, {rx.speciality} · For: {rx.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled
                    title="Downloads are not available yet"
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface disabled:opacity-50"
                  >
                    <Icon name="download" className="text-title-md" />
                    Download PDF
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left">
                    <caption className="sr-only">Medicines prescribed on {fmt(rx.date)}</caption>
                    <thead className="bg-background font-label text-label-md text-on-surface-variant">
                      <tr>
                        <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Medicine</th>
                        <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">How to take it</th>
                        <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">For how long</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
                      {rx.items.map((item, n) => (
                        <tr key={`${item.medicine}-${n}`}>
                          <th scope="row" className="px-gutter-lg py-gutter-md text-left font-label text-label-lg">{item.medicine}</th>
                          <td className="px-gutter-lg py-gutter-md">{item.how || "As directed"}</td>
                          <td className="px-gutter-lg py-gutter-md">{item.duration || "As directed"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-start gap-2 font-body text-body-sm text-on-surface-variant">
        <Icon name="info" className="text-title-md" />
        If anything is unclear, ask your doctor or pharmacist before taking a medicine.
      </p>
    </>
  );
}
