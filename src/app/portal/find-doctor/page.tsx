import Link from "next/link";
import { Icon } from "@/components/app/ui";
import { findBookableDoctors, placeOptions } from "@/lib/portal-find-doctor";
import DoctorSearchForm from "@/components/portal/doctor-search-form";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Find a doctor | Patient portal" };

// Searches live data, so it is rendered per request.
export const instant = false;

export default async function FindDoctorPage({ searchParams }: { searchParams: Promise<{ q?: string; country?: string; state?: string; speciality?: string }> }) {
  const { q = "", country = "", state = "", speciality = "" } = await searchParams;
  const [places, results] = await Promise.all([placeOptions(), findBookableDoctors(q, { country, region: state, speciality })]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Find a doctor</h1>
        <p className="font-body text-body-md text-on-surface-variant">Search doctors who take online bookings, by name, speciality or clinic.</p>
      </div>

      <DoctorSearchForm q={q} country={country} state={state} speciality={speciality} places={places} />

      {results.length === 0 ? (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
          {q ? `No doctors match “${q}” who take online bookings.` : "No doctors are taking online bookings yet."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          {results.map((d) => {
            const href = d.bookingTypeId ? `/book/${d.bookingSlug}?type=${d.bookingTypeId}` : `/book/${d.bookingSlug}`;
            return (
              <li key={d.doctorId} className="card-shadow flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                <div className="flex items-start gap-gutter-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                    <Icon name="stethoscope" className="text-title-md" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-title text-title-md text-on-surface">{d.name}</p>
                    <p className="truncate font-body text-body-sm text-on-surface-variant">{d.speciality}</p>
                    <p className="truncate font-body text-body-sm text-on-surface-variant">{d.clinicName}</p>
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {d.bookingTypeName ?? "Visit"}
                    {d.fee !== null && ` · ${formatMoney(d.fee, d.currency)}`}
                  </p>
                  <Link
                    href={href}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    <Icon name="calendar_add_on" className="text-title-md" />
                    Book
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
