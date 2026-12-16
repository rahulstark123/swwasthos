"use client";

import Link from "next/link";
import { Avatar, Badge, Icon } from "./ui";
import type { QueueRow, QueueStatusKey } from "@/lib/queue-types";

const columns: { status: QueueStatusKey; title: string; tone: "warning" | "info" | "success" }[] = [
  { status: "waiting", title: "Waiting", tone: "warning" },
  { status: "in-room", title: "In consultation", tone: "info" },
  { status: "done", title: "Completed", tone: "success" },
];

/** Today's queue in three columns. Moving a patient saves the change straight away. */
export default function QueueBoard({
  entries,
  busyId,
  onMove,
  canAct,
}: {
  entries: QueueRow[];
  busyId: string | null;
  onMove: (id: string, next: QueueStatusKey) => void;
  /** False for future dates: tokens can be seen, but patients are only called in on their day. */
  canAct: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
      {columns.map((col) => {
        const items = entries.filter((e) => e.status === col.status);
        return (
          <section key={col.status} aria-labelledby={`col-${col.status}`} className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
            <header className="flex items-center justify-between px-gutter-sm">
              <h2 id={`col-${col.status}`} className="font-title text-title-md text-on-surface">
                {col.title}
              </h2>
              <Badge tone={col.tone}>{items.length}</Badge>
            </header>

            {items.length === 0 && (
              <p className="rounded-md border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">No patients here</p>
            )}

            <ul className="flex flex-col gap-gutter-sm">
              {items.map((e) => {
                const busy = busyId === e.id;
                return (
                  <li key={e.id} className="card-shadow flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface p-gutter-md">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex min-w-0 items-center gap-gutter-sm">
                        <Avatar name={e.patientName} size="sm" />
                        <div className="min-w-0">
                          <Link href={`/patients/${e.patientId}`} className="block truncate font-label text-label-lg text-on-surface hover:text-primary">
                            {e.patientName}
                          </Link>
                          <p className="truncate font-body text-body-sm text-on-surface-variant">
                            {[e.reason, e.doctorName].filter(Boolean).join(" · ") || "No reason or doctor yet"}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-mono-md font-bold text-primary">{e.token}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <p className="flex min-w-0 items-center gap-1 font-body text-body-sm text-on-surface-variant">
                        <Icon name="schedule" className="text-title-md" />
                        {canAct ? "Arrived" : "Token issued"} {e.arrivedAt}
                      </p>
                      {canAct && col.status === "waiting" && (
                        <button type="button" disabled={busy} onClick={() => onMove(e.id, "in-room")} className="shrink-0 whitespace-nowrap rounded-full bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                          Call in
                        </button>
                      )}
                      {canAct && col.status === "in-room" && (
                        <button type="button" disabled={busy} onClick={() => onMove(e.id, "done")} className="shrink-0 whitespace-nowrap rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
                          Mark complete
                        </button>
                      )}
                      {canAct && col.status === "done" && (
                        <button type="button" disabled={busy} onClick={() => onMove(e.id, "waiting")} className="shrink-0 whitespace-nowrap font-label text-label-md text-on-surface-variant underline underline-offset-4 hover:text-on-surface disabled:opacity-50">
                          Undo
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
