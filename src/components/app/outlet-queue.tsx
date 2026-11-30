"use client";

import QueueBoard from "./queue-board";
import { Icon } from "./ui";
import { useCurrentOutlet } from "./outlet-switcher";
import { doctors, patients, queue } from "@/lib/mock-data";

/** Queue board for the selected outlet. Remounts on switch so each outlet keeps its own queue. */
export default function OutletQueue() {
  const outlet = useCurrentOutlet();
  const entries = queue.filter((q) => q.outletId === outlet.id);
  return (
    <>
      <p className="flex items-center gap-2 font-body text-body-md text-on-surface-variant">
        <Icon name="storefront" className="text-title-md text-primary" />
        {outlet.name}, {outlet.branch} · {outlet.session}, {outlet.hours}
        {entries.length === 0 && " · No patients in the queue today."}
      </p>
      <QueueBoard key={outlet.id} initial={entries} patients={patients} doctors={doctors.filter((d) => outlet.doctorIds.includes(d.id))} />
    </>
  );
}
