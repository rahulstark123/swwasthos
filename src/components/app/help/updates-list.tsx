import { Badge, Card, CardHeader } from "../ui";
import { ANNOUNCEMENTS, WHATS_NEW, WHATS_NEW_KIND_LABEL, type Announcement, type WhatsNewEntry } from "@/lib/updates";

/** Dates are fixed to UTC so the server and the browser print the same day. */
export const formatUpdateDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function EntryList({ items, empty, kind }: { items: (WhatsNewEntry | Announcement)[]; empty: string; kind: boolean }) {
  if (items.length === 0) {
    return <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-outline-variant">
      {items.map((item) => {
        const k = kind && "kind" in item ? WHATS_NEW_KIND_LABEL[item.kind] : null;
        return (
          <li key={item.id} className="flex flex-col gap-1 px-gutter-lg py-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <p className="font-label text-label-lg text-on-surface">{item.title}</p>
              {k && <Badge tone={k.tone}>{k.label}</Badge>}
            </div>
            <p className="font-body text-body-md text-on-surface-variant">{item.body}</p>
            <p className="font-body text-body-sm text-on-surface-variant">{formatUpdateDate(item.date)}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function WhatsNewList() {
  return (
    <Card>
      <CardHeader title="Latest changes" />
      <EntryList items={WHATS_NEW} empty="Nothing new yet." kind />
    </Card>
  );
}

export function AnnouncementsList() {
  return (
    <Card>
      <CardHeader title="Announcements" />
      <EntryList items={ANNOUNCEMENTS} empty="No announcements right now." kind={false} />
    </Card>
  );
}
