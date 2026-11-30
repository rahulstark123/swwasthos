"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, Badge, Icon } from "./ui";
import type { Doctor, Patient, QueueEntry, QueueStatus } from "@/lib/mock-data";

const columns: { status: QueueStatus; title: string; tone: "warning" | "info" | "success" }[] = [
  { status: "waiting", title: "Waiting", tone: "warning" },
  { status: "in-room", title: "In consultation", tone: "info" },
  { status: "done", title: "Completed", tone: "success" },
];

export default function QueueBoard({ initial, patients, doctors }: { initial: QueueEntry[]; patients: Patient[]; doctors: Doctor[] }) {
  const [entries, setEntries] = useState(initial);
  const patientById = (id: string) => patients.find((p) => p.id === id);
  const doctorById = (id: string) => doctors.find((d) => d.id === id);

  const move = (id: string, next: QueueStatus) => setEntries((list) => list.map((e) => (e.id === id ? { ...e, status: next } : e)));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
      {columns.map((col) => {
        const items = entries.filter((e) => e.status === col.status);
        return (
          <section key={col.status} aria-labelledby={`col-${col.status}`} className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
            <header className="flex items-center justify-between px-gutter-sm">
              <h2 id={`col-${col.status}`} className="font-title text-title-md text-on-surface">{col.title}</h2>
              <Badge tone={col.tone}>{items.length}</Badge>
            </header>

            {items.length === 0 && <p className="rounded-md border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">No patients here</p>}

            <ul className="flex flex-col gap-gutter-sm">
              {items.map((e) => {
                const p = patientById(e.patientId);
                const d = doctorById(e.doctorId);
                return (
                  <li key={e.id} className="card-shadow flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface p-gutter-md">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex min-w-0 items-center gap-gutter-sm">
                        <Avatar name={p?.name ?? "?"} size="sm" />
                        <div className="min-w-0">
                          <Link href={`/patients/${e.patientId}`} className="block truncate font-label text-label-lg text-on-surface hover:text-primary">
                            {p?.name}
                          </Link>
                          <p className="truncate font-body text-body-sm text-on-surface-variant">{e.reason} · {d?.room}</p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-mono-md font-bold text-primary">{e.token}</span>
                    </div>
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <p className="flex items-center gap-1 font-body text-body-sm text-on-surface-variant">
                        <Icon name="schedule" className="text-title-md" />
                        Arrived {e.arrivedAt}
                      </p>
                      {col.status === "waiting" && (
                        <button type="button" onClick={() => move(e.id, "in-room")} className="rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                          Call in
                        </button>
                      )}
                      {col.status === "in-room" && (
                        <button type="button" onClick={() => move(e.id, "done")} className="rounded-sm border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                          Mark complete
                        </button>
                      )}
                      {col.status === "done" && (
                        <button type="button" onClick={() => move(e.id, "waiting")} className="font-label text-label-md text-on-surface-variant underline underline-offset-4 hover:text-on-surface">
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
