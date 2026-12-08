import { Card, CardHeader } from "../ui";
import { ANNOUNCEMENTS } from "@/lib/updates";

/** Dates are fixed to UTC so the server and the browser print the same day. */
export const formatUpdateDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function AnnouncementsList() {
  return (
    <Card>
      <CardHeader title="Announcements" />
      {ANNOUNCEMENTS.length === 0 ? (
        <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">No announcements right now.</p>
      ) : (
        <ul className="divide-y divide-outline-variant">
          {ANNOUNCEMENTS.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 px-gutter-lg py-gutter-md">
              <p className="font-label text-label-lg text-on-surface">{a.title}</p>
              <p className="font-body text-body-md text-on-surface-variant">{a.body}</p>
              <p className="font-body text-body-sm text-on-surface-variant">{formatUpdateDate(a.date)}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
