"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Card, CardHeader, Icon, PageHeader } from "../ui";
import { Pagination, usePagination } from "../pagination";
import { helpTopics, ticketCategories, ticketStatusMeta, tickets as seedTickets, type Ticket, type TicketCategory, type TicketPriority } from "@/lib/support-data";
import { clinic, doctors } from "@/lib/mock-data";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

const nowStamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function NewTicketForm({ onCreate, onCancel }: { onCreate: (t: Ticket) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ subject: "", category: "Something else" as TicketCategory, priority: "normal" as TicketPriority, description: "", contact: doctors[0].name, phone: "" });
  const [files, setFiles] = useState<string[]>([]);
  const valid = form.subject.trim().length >= 5 && form.description.trim().length >= 10;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const id = `TK-${1043 + Math.floor(Math.random() * 900)}`;
    const at = nowStamp();
    const msgText = files.length ? `${form.description.trim()}\n\nAttachments: ${files.join(", ")}` : form.description.trim();
    onCreate({
      id,
      subject: form.subject.trim(),
      category: form.category,
      priority: form.priority,
      status: "open",
      createdAt: at,
      updatedAt: at,
      messages: [{ id: `${id}-1`, from: "you", name: form.contact, text: msgText, at }],
    });
  };

  return (
    <Card>
      <CardHeader title="Create a support ticket" action={<button type="button" onClick={onCancel} className="font-label text-label-lg text-on-surface-variant hover:text-on-surface">Cancel</button>} />
      <form onSubmit={submit} className="flex flex-col gap-gutter-md p-gutter-lg">
        <label className={label}>
          What is it about?
          <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Invoice shows the wrong amount" className={input} />
        </label>
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          <label className={label}>
            Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })} className={input}>
              {ticketCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">How urgent is it?</legend>
            <div className="mt-1 flex flex-wrap gap-gutter-sm">
              {([
                { v: "low", l: "Can wait" },
                { v: "normal", l: "Normal" },
                { v: "urgent", l: "Urgent: patients affected" },
              ] as const).map((o) => (
                <button
                  key={o.v}
                  type="button"
                  aria-pressed={form.priority === o.v}
                  onClick={() => setForm({ ...form, priority: o.v })}
                  className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg ${form.priority === o.v ? (o.v === "urgent" ? "bg-error text-on-error" : "bg-primary text-on-primary") : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <label className={label}>
          Describe the problem
          <textarea required rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What happened, what you expected, and the steps to reproduce it. Please don't include patients' full names or medical details." className={`${input} resize-y`} />
        </label>
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-lg text-on-surface">Screenshots (optional)</span>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-outline-variant bg-background px-gutter-lg py-gutter-md text-center hover:border-emerald focus-within:border-emerald">
            <Icon name="attach_file" className="text-title-lg text-primary" />
            <span className="font-body text-body-sm text-on-surface-variant">Add images that show the problem (PNG or JPG)</span>
            <input type="file" accept="image/png,image/jpeg" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []).map((f) => f.name))} className="sr-only" />
          </label>
          {files.length > 0 && <p className="font-body text-body-sm text-on-surface-variant">Attached: {files.join(", ")}</p>}
        </div>
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          <label className={label}>
            Who should we reply to?
            <input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className={input} />
          </label>
          <label className={label}>
            Phone (optional)
            <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="For urgent problems" className={input} />
          </label>
        </div>
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body text-body-sm text-on-surface-variant">Our team replies by email. Urgent problems that stop patient care should also be called in: the support line is in the help topics.</p>
          <button type="submit" disabled={!valid} className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
            <Icon name="send" className="text-title-md" />
            Send ticket
          </button>
        </div>
      </form>
    </Card>
  );
}

function TicketThread({ ticket, onReply, onBack, onStatus }: { ticket: Ticket; onReply: (text: string) => void; onBack: () => void; onStatus: (s: Ticket["status"]) => void }) {
  const [text, setText] = useState("");
  const meta = ticketStatusMeta[ticket.status];
  return (
    <Card>
      <CardHeader
        title={ticket.subject}
        action={
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-label text-label-lg text-on-surface-variant hover:text-on-surface">
            <Icon name="arrow_back" className="text-title-md" />
            All tickets
          </button>
        }
      />
      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-on-surface-variant">
          <span className="font-mono text-mono-md">{ticket.id}</span>
          <span>· {ticket.category}</span>
          <span>· Opened {ticket.createdAt}</span>
          <Badge tone={meta.tone}>{meta.label}</Badge>
          {ticket.priority === "urgent" && <Badge tone="error">Urgent</Badge>}
        </div>

        <ol className="flex flex-col gap-gutter-md">
          {ticket.messages.map((m) => (
            <li key={m.id} className={`flex flex-col gap-1 rounded-md p-gutter-md ${m.from === "you" ? "ml-auto max-w-[85%] bg-soft-mint" : "mr-auto max-w-[85%] border border-outline-variant bg-background"}`}>
              <p className="font-label text-label-md text-on-surface-variant">
                {m.name} · {m.at}
              </p>
              <p className="whitespace-pre-line font-body text-body-md text-on-surface">{m.text}</p>
            </li>
          ))}
        </ol>

        {ticket.status !== "resolved" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              onReply(text.trim());
              setText("");
            }}
            className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md"
          >
            <label className={label}>
              Reply
              <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add more details or answer our question" className={`${input} resize-y`} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button type="button" onClick={() => onStatus("resolved")} className="font-label text-label-lg text-success hover:underline">
                Mark as resolved
              </button>
              <button type="submit" disabled={!text.trim()} className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                <Icon name="send" className="text-title-md" />
                Send reply
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant">This ticket is resolved.</p>
            <button type="button" onClick={() => onStatus("open")} className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Reopen ticket
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function SupportView() {
  const [list, setList] = useState<Ticket[]>(seedTickets);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<"all" | "open">("all");
  const [notice, setNotice] = useState<string | null>(null);
  const shown = useMemo(() => list.filter((t) => (filter === "all" ? true : t.status !== "resolved")), [list, filter]);
  const paged = usePagination(shown, 5);
  const selected = list.find((t) => t.id === selectedId) ?? null;

  const update = (id: string, fn: (t: Ticket) => Ticket) => setList((l) => l.map((t) => (t.id === id ? fn(t) : t)));

  return (
    <>
      <PageHeader
        eyebrow="Help"
        title="Support"
        description={`Tell us what's wrong and our team will reply. For a problem that stops patient care, mark it urgent.`}
        actions={
          !creating && !selected ? (
            <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-2 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
              <Icon name="add" className="text-title-md" />
              New ticket
            </button>
          ) : undefined
        }
      />

      {notice && (
        <p role="status" className="flex items-center justify-between gap-gutter-md rounded-md bg-success-container px-gutter-lg py-gutter-sm font-body text-body-md text-on-success-container">
          {notice}
          <button type="button" onClick={() => setNotice(null)} className="font-label text-label-md underline underline-offset-4">Dismiss</button>
        </p>
      )}

      {creating && (
        <NewTicketForm
          onCancel={() => setCreating(false)}
          onCreate={(t) => {
            setList((l) => [t, ...l]);
            setCreating(false);
            setSelectedId(t.id);
            setNotice(`Ticket ${t.id} created. We usually reply within one working day, and within two hours for urgent problems.`);
          }}
        />
      )}

      {selected && (
        <TicketThread
          ticket={selected}
          onBack={() => setSelectedId(null)}
          onReply={(text) => update(selected.id, (t) => ({ ...t, status: "in-progress", updatedAt: nowStamp(), messages: [...t.messages, { id: `${t.id}-${t.messages.length + 1}`, from: "you", name: doctors[0].name, text, at: nowStamp() }] }))}
          onStatus={(s) => {
            update(selected.id, (t) => ({ ...t, status: s, updatedAt: nowStamp() }));
            setNotice(s === "resolved" ? `Ticket ${selected.id} marked as resolved.` : `Ticket ${selected.id} reopened.`);
          }}
        />
      )}

      {!creating && !selected && (
        <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Your tickets"
              action={
                <div role="group" aria-label="Filter tickets" className="flex gap-1">
                  {(["all", "open"] as const).map((f) => (
                    <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`rounded-full px-gutter-md py-1 font-label text-label-md ${filter === f ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"}`}>
                      {f === "all" ? "All" : "Still open"}
                    </button>
                  ))}
                </div>
              }
            />
            {paged.pageItems.length === 0 ? (
              <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">No tickets here. Create one if something isn&apos;t working.</p>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {paged.pageItems.map((t) => {
                  const meta = ticketStatusMeta[t.status];
                  return (
                    <li key={t.id}>
                      <button type="button" onClick={() => setSelectedId(t.id)} className="flex w-full items-center gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-surface-container-low">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-label text-label-lg text-on-surface">{t.subject}</span>
                          <span className="block truncate font-body text-body-sm text-on-surface-variant">
                            <span className="font-mono text-mono-md">{t.id}</span> · {t.category} · Updated {t.updatedAt}
                          </span>
                        </span>
                        {t.priority === "urgent" && <Badge tone="error">Urgent</Badge>}
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <Pagination p={paged} noun="tickets" />
          </Card>

          <div className="flex flex-col gap-gutter-lg">
            <Card>
              <CardHeader title="Help topics" />
              <ul className="divide-y divide-outline-variant">
                {helpTopics.map((h) => (
                  <li key={h.title} className="px-gutter-lg py-gutter-md">
                    <p className="font-label text-label-lg text-on-surface">{h.title}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">{h.desc}</p>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Contact us" />
              <div className="flex flex-col gap-gutter-sm p-gutter-lg font-body text-body-md text-on-surface">
                <p className="flex items-center gap-2"><Icon name="mail" className="text-title-md text-primary" />support@swwasth.example</p>
                <p className="flex items-center gap-2"><Icon name="call" className="text-title-md text-primary" />Phone support: added with launch</p>
                <p className="text-on-surface-variant">Support for {clinic.name} runs {"Mon–Sat, 9 AM – 6 PM"} local time.</p>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
