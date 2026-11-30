import { Icon } from "@/components/app/ui";
import type { BookingSource, BookingStatus, VisitMode } from "@/lib/booking-data";

export const modeMeta: Record<VisitMode | "walk-in", { label: string; icon: string; hint: string }> = {
  "in-clinic": { label: "In clinic", icon: "storefront", hint: "Visit the clinic in person" },
  video: { label: "Video", icon: "videocam", hint: "Video call link sent before the visit" },
  phone: { label: "Phone", icon: "call", hint: "The doctor calls you at the booked time" },
  "walk-in": { label: "Walk-in", icon: "directions_walk", hint: "No booking needed; joins the live queue" },
};

export function ModeBadge({ mode }: { mode: VisitMode | "walk-in" }) {
  const m = modeMeta[mode];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-outline-variant bg-surface px-2 py-0.5 font-label text-label-md text-on-surface">
      <Icon name={m.icon} className="text-[14px] text-primary" />
      {m.label}
    </span>
  );
}

export const statusMeta: Record<BookingStatus, { label: string; tone: "success" | "warning" | "error" | "neutral" | "info" }> = {
  confirmed: { label: "Confirmed", tone: "info" },
  pending: { label: "Needs approval", tone: "warning" },
  "checked-in": { label: "Checked in", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  "no-show": { label: "No-show", tone: "error" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const sourceLabel: Record<BookingSource, string> = {
  online: "Booked online",
  "front-desk": "Front desk",
  "patient-portal": "Patient portal",
};
