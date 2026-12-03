"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Card, CardHeader, Icon } from "../ui";
import { Pagination, usePagination } from "../pagination";
import { useWorkspace } from "../workspace-context";
import SideNavLayout, { type SideNavItem } from "../side-nav-layout";
import {
  DESCRIPTION_MAX,
  REPLY_MAX,
  SUBJECT_MAX,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_LINK,
  TICKET_CATEGORIES,
  helpTopics,
  ticketStatusMeta,
  validateTicket,
  type TicketCategory,
  type TicketDetail,
  type TicketPriority,
  type TicketSummary,
} from "@/lib/support-data";
import { OFFLINE_MESSAGE, invalidateApi, useApi } from "@/lib/use-api";
import { useToast } from "@/components/toast";

const TICKETS_URL = "/api/support/tickets";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

const PRIORITY_OPTIONS: { value: TicketPriority; label: string }[] = [
  { value: "LOW", label: "Can wait" },
  { value: "NORMAL", label: "Normal" },
  { value: "URGENT", label: "Urgent: patients affected" },
];

type Section = "tickets" | "new" | "help" | "contact";

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type Outcome<T> = { ok: true; body: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Sends a JSON request to the support API. Network failures come back as the app's offline message. */
async function send<T>(url: string, method: "POST" | "PATCH", data: unknown): Promise<Outcome<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as (T & { error?: string; fieldErrors?: Record<string, string> }) | null;
    if (!res.ok || !body) return { ok: false, error: body?.error ?? "Could not save. Try again.", fieldErrors: body?.fieldErrors };
    return { ok: true, body };
  } catch {
    return { ok: false, error: OFFLINE_MESSAGE };
  }
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="font-body text-body-sm text-error">{message}</p>;
}

function NewTicketForm({ defaultName, onCreated, onCancel }: { defaultName: string; onCreated: (ticket: TicketDetail) => void; onCancel: () => void }) {
  const [form, setForm] = useState<{
    subject: string;
    category: TicketCategory;
    priority: TicketPriority;
    description: string;
    contactName: string;
    contactPhone: string;
  }>({ subject: "", category: "Something else", priority: "NORMAL", description: "", contactName: defaultName, contactPhone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const problems = validateTicket(form);
    setErrors(problems);
    setFormError(null);
    if (Object.keys(problems).length > 0) return;

    setSending(true);
    const out = await send<{ ticket: TicketDetail }>(TICKETS_URL, "POST", form);
    setSending(false);
    if (!out.ok) {
      setErrors(out.fieldErrors ?? {});
      setFormError(out.error);
      return;
    }
    onCreated(out.body.ticket);
  };

  return (
    <Card>
      <CardHeader
        title="Create a support ticket"
        action={
          <button type="button" onClick={onCancel} className="font-label text-label-lg text-on-surface-variant hover:text-on-surface">
            Cancel
          </button>
        }
      />
      <form noValidate onSubmit={submit} className="flex flex-col gap-gutter-md p-gutter-lg">
        <label className={label}>
          What is it about?
          <input
            value={form.subject}
            maxLength={SUBJECT_MAX}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="e.g. Invoice shows the wrong amount"
            aria-invalid={Boolean(errors.subject)}
            className={input}
          />
          <FieldError message={errors.subject} />
        </label>

        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          <label className={label}>
            Category
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })}
              aria-invalid={Boolean(errors.category)}
              className={input}
            >
              {TICKET_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <FieldError message={errors.category} />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">How urgent is it?</legend>
            <div className="mt-1 flex flex-wrap gap-gutter-sm">
              {PRIORITY_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={form.priority === o.value}
                  onClick={() => setForm({ ...form, priority: o.value })}
                  className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg ${
                    form.priority === o.value
                      ? o.value === "URGENT"
                        ? "bg-error text-on-error"
                        : "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface text-on-surface-variant"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <label className={label}>
          Describe the problem
          <textarea
            rows={5}
            value={form.description}
            maxLength={DESCRIPTION_MAX}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What happened, what you expected, and the steps to reproduce it. Please don't include patients' full names or medical details."
            aria-invalid={Boolean(errors.description)}
            className={`${input} resize-y`}
          />
          <FieldError message={errors.description} />
        </label>

        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          <label className={label}>
            Who should we reply to?
            <input
              value={form.contactName}
              maxLength={80}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              aria-invalid={Boolean(errors.contactName)}
              className={input}
            />
            <FieldError message={errors.contactName} />
          </label>
          <label className={label}>
            Phone (optional)
            <input
              type="tel"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              placeholder="For urgent problems"
              aria-invalid={Boolean(errors.contactPhone)}
              className={input}
            />
            <FieldError message={errors.contactPhone} />
          </label>
        </div>

        {formError && <p className="font-body text-body-md text-error">{formError}</p>}

        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body text-body-sm text-on-surface-variant">
            Replies appear on this screen. For a problem that stops patient care, also call {SUPPORT_PHONE_DISPLAY}.
          </p>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            <Icon name="send" className="text-title-md" />
            {sending ? "Sending…" : "Send ticket"}
          </button>
        </div>
      </form>
    </Card>
  );
}

function TicketThread({ ticket, onBack }: { ticket: TicketDetail; onBack: () => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const meta = ticketStatusMeta[ticket.status];
  const resolved = ticket.status === "RESOLVED";

  const reply = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !text.trim()) return;
    setSending(true);
    setReplyError(null);
    const out = await send(`${TICKETS_URL}/${ticket.id}/messages`, "POST", { body: text });
    setSending(false);
    if (!out.ok) {
      setReplyError(out.fieldErrors?.body ?? out.error);
      return;
    }
    setText("");
    invalidateApi(TICKETS_URL);
    toast.success("Reply sent to support.");
  };

  const setStatus = async (status: "RESOLVED" | "OPEN") => {
    setChanging(true);
    const out = await send(`${TICKETS_URL}/${ticket.id}`, "PATCH", { status });
    setChanging(false);
    if (!out.ok) {
      toast.error(out.error);
      return;
    }
    invalidateApi(TICKETS_URL);
    toast.success(status === "RESOLVED" ? `Ticket ${ticket.number} marked as resolved.` : `Ticket ${ticket.number} reopened.`);
  };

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
          <span className="font-mono text-mono-md">{ticket.number}</span>
          <span>· {ticket.category}</span>
          <span>· Opened {formatWhen(ticket.createdAt)}</span>
          <Badge tone={meta.tone}>{meta.label}</Badge>
          {ticket.priority === "URGENT" && <Badge tone="error">Urgent</Badge>}
        </div>

        <ol className="flex flex-col gap-gutter-md">
          {ticket.messages.map((m) => (
            <li
              key={m.id}
              className={`flex flex-col gap-1 rounded-md p-gutter-md ${
                m.fromSupport ? "mr-auto max-w-[85%] border border-outline-variant bg-background" : "ml-auto max-w-[85%] bg-soft-mint"
              }`}
            >
              <p className="font-label text-label-md text-on-surface-variant">
                {m.fromSupport ? "Swwasth OS support" : m.authorName} · {formatWhen(m.createdAt)}
              </p>
              <p className="whitespace-pre-line font-body text-body-md text-on-surface">{m.body}</p>
            </li>
          ))}
        </ol>

        {!resolved ? (
          <form noValidate onSubmit={reply} className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <label className={label}>
              Reply
              <textarea
                rows={3}
                value={text}
                maxLength={REPLY_MAX}
                onChange={(e) => setText(e.target.value)}
                placeholder="Add more details or answer our question"
                aria-invalid={Boolean(replyError)}
                className={`${input} resize-y`}
              />
              <FieldError message={replyError ?? undefined} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button
                type="button"
                disabled={changing}
                onClick={() => setStatus("RESOLVED")}
                className="font-label text-label-lg text-success hover:underline disabled:opacity-50"
              >
                Mark as resolved
              </button>
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <Icon name="send" className="text-title-md" />
                {sending ? "Sending…" : "Send reply"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant">This ticket is resolved.</p>
            <button
              type="button"
              disabled={changing}
              onClick={() => setStatus("OPEN")}
              className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
            >
              Reopen ticket
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function SupportView() {
  const { load } = useWorkspace();
  const toast = useToast();
  const tickets = useApi<{ tickets: TicketSummary[] }>(TICKETS_URL, 15_000);
  const [section, setSection] = useState<Section>("tickets");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open">("all");
  const detail = useApi<{ ticket: TicketDetail }>(section === "tickets" && selectedId ? `${TICKETS_URL}/${selectedId}` : null, 0);

  const list = useMemo(() => tickets.data?.tickets ?? [], [tickets.data]);
  const shown = useMemo(() => list.filter((t) => (filter === "all" ? true : t.status !== "RESOLVED")), [list, filter]);
  const paged = usePagination(shown, 5);
  const defaultName = load.status === "ready" ? load.data.profile.name : "";

  const go = (next: Section) => {
    setSection(next);
    setSelectedId(null);
  };

  const items: SideNavItem[] = [
    { id: "tickets", label: "Your tickets", icon: "inbox", group: "Tickets", active: section === "tickets", onSelect: () => go("tickets") },
    { id: "new", label: "New ticket", icon: "edit_note", group: "Tickets", active: section === "new", onSelect: () => go("new") },
    { id: "help", label: "Help topics", icon: "menu_book", group: "Help", active: section === "help", onSelect: () => go("help") },
    { id: "contact", label: "Contact us", icon: "call", group: "Help", active: section === "contact", onSelect: () => go("contact") },
  ];

  return (
    <SideNavLayout
      eyebrow="Help"
      title="Support"
      description="Tell us what's wrong and our team will reply here. For a problem that stops patient care, mark it urgent."
      label="Support"
      items={items}
    >
      {section === "new" && (
        <NewTicketForm
          defaultName={defaultName}
          onCancel={() => go("tickets")}
          onCreated={(ticket) => {
            invalidateApi(TICKETS_URL);
            setSection("tickets");
            setSelectedId(ticket.id);
            toast.success(`Ticket ${ticket.number} sent to support. Replies will appear on this screen.`);
          }}
        />
      )}

      {section === "tickets" &&
        selectedId &&
        (detail.data ? (
          <TicketThread key={detail.data.ticket.id} ticket={detail.data.ticket} onBack={() => setSelectedId(null)} />
        ) : (
          <Card>
            <div className="flex flex-col items-start gap-gutter-sm p-gutter-lg">
              <p className="font-body text-body-md text-on-surface-variant">{detail.error ?? "Loading ticket…"}</p>
              <button type="button" onClick={() => setSelectedId(null)} className="font-label text-label-lg text-primary hover:underline">
                Back to all tickets
              </button>
            </div>
          </Card>
        ))}

      {section === "tickets" && !selectedId && (
        <Card>
          <CardHeader
            title="Your tickets"
            action={
              <div role="group" aria-label="Filter tickets" className="flex gap-1">
                {(["all", "open"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-gutter-md py-1 font-label text-label-md ${
                      filter === f ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"
                    }`}
                  >
                    {f === "all" ? "All" : "Still open"}
                  </button>
                ))}
              </div>
            }
          />
          {tickets.error ? (
            <div className="flex flex-col items-start gap-gutter-sm p-gutter-xl">
              <p className="font-body text-body-md text-on-surface-variant">{tickets.error}</p>
              <button type="button" onClick={() => void tickets.reload()} className="font-label text-label-lg text-primary hover:underline">
                Try again
              </button>
            </div>
          ) : tickets.loading ? (
            <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">Loading your tickets…</p>
          ) : paged.pageItems.length === 0 ? (
            <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
              {list.length === 0 ? "No tickets yet. Create one if something isn't working." : "No tickets are still open."}
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {paged.pageItems.map((t) => {
                const meta = ticketStatusMeta[t.status];
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className="flex w-full items-center gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-surface-container-low"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-label text-label-lg text-on-surface">{t.subject}</span>
                        <span className="block truncate font-body text-body-sm text-on-surface-variant">
                          <span className="font-mono text-mono-md">{t.number}</span> · {t.category} · Updated {formatWhen(t.updatedAt)}
                        </span>
                      </span>
                      {t.priority === "URGENT" && <Badge tone="error">Urgent</Badge>}
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination p={paged} noun="tickets" />
        </Card>
      )}

      {section === "help" && (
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
      )}

      {section === "contact" && (
        <Card>
          <CardHeader title="Contact us" />
          <div className="flex flex-col gap-gutter-sm p-gutter-lg font-body text-body-md text-on-surface">
            <a href={`tel:${SUPPORT_PHONE_LINK}`} className="flex items-center gap-2 hover:underline">
              <Icon name="call" className="text-title-md text-primary" />
              {SUPPORT_PHONE_DISPLAY}
            </a>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 break-all hover:underline">
              <Icon name="mail" className="text-title-md text-primary" />
              {SUPPORT_EMAIL}
            </a>
            <p className="text-on-surface-variant">For a problem that stops patient care, call us.</p>
          </div>
        </Card>
      )}
    </SideNavLayout>
  );
}
