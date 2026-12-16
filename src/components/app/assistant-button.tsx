"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./ui";
import { invalidateApi, useApi } from "@/lib/use-api";
import { areaForPath } from "@/lib/assistant/questions";
import { useDateFormatter } from "./workspace-context";
import { useToast } from "@/components/toast";

type Question = { id: string; label: string; credits: number };
type Menu = {
  plan: string;
  allowance: number;
  balance: number;
  unlimited: boolean;
  resetsOn: string;
  freeTextCredits: number;
  freeTextMaxChars: number;
  questions: Question[];
};
type Answer = { question: string; text: string; creditsUsed: number; reused: boolean; matched: string | null };

const noun = (n: number) => (n === 1 ? "credit" : "credits");

/**
 * The AI assistant on every page. Shows the questions that fit the page, what each costs, and the credits
 * left this month. A typed question is matched to one of those questions first, so the answer always comes
 * from the same fixed facts. Nothing typed is passed to the model as data.
 */
export default function AssistantButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // The questions depend only on the page's area, so pages in one area share one cached menu. It loads in
  // the background when the page opens, so the modal shows it straight away.
  const { data: menu, error: loadError } = useApi<Menu>(`/api/assistant?area=${areaForPath(pathname)}`, 60_000);
  const [asking, setAsking] = useState<string | null>(null);
  const fmtDate = useDateFormatter();
  const toast = useToast();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [listOpen, setListOpen] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !asking) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, asking]);

  /** Sends either a question picked from the list, or a typed one. */
  const send = async (request: { questionId: string } | { text: string }, key: string, label: string) => {
    setAsking(key);
    setAnswer(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "The assistant could not answer. Try again.");
        return;
      }
      setAnswer({
        question: body.matched ? `${label} (matched from your question)` : label,
        text: body.answer,
        creditsUsed: body.creditsUsed,
        reused: body.reused,
        matched: body.matched ?? null,
      });
      if (typeof request === "object" && "text" in request) setTyped("");
      // The balance changed: refresh the cached menus (the one on screen reloads now).
      invalidateApi("/api/assistant");
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setAsking(null);
    }
  };

  const askListed = (q: Question) => send({ questionId: q.id }, q.id, q.label);

  const askTyped = () => {
    const text = typed.trim();
    if (text.length < 3) {
      setError("Type a question of at least 3 characters.");
      return;
    }
    send({ text }, "typed", text);
  };

  const freeTextCost = menu?.freeTextCredits ?? 2;
  const cannotAffordTyped = !!menu && menu.balance < freeTextCost;
  const maxChars = menu?.freeTextMaxChars ?? 300;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAnswer(null);
          setError(null);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        title="AI assistant"
        className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-outline-variant bg-surface px-gutter-md font-label text-label-lg text-on-surface hover:border-outline hover:bg-surface-container-low"
      >
        <Icon name="auto_awesome" className="text-title-md text-primary" />
        <span className="hidden 2xl:inline">Assistant</span>
      </button>

      {/* Rendered into the body: the app header uses backdrop-blur, which would otherwise trap this fixed overlay inside the header. */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-gutter-md" onMouseDown={(e) => e.target === e.currentTarget && !asking && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="assistant-title" className="card-shadow flex max-h-[90vh] w-full max-w-2xl flex-col gap-gutter-md overflow-y-auto rounded-lg bg-surface p-gutter-lg">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h2 id="assistant-title" className="flex items-center gap-2 font-title text-title-lg text-on-surface">
                  <Icon name="auto_awesome" className="text-title-lg text-primary" />
                  AI assistant
                </h2>
                {menu && (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {menu.unlimited ? (
                      <span className="font-label text-label-lg text-on-surface">Unlimited during your free trial</span>
                    ) : (
                      <>
                        <span className="font-label text-label-lg text-on-surface">
                          {menu.balance} of {menu.allowance} {noun(menu.allowance)} left
                        </span>{" "}
                        this month · resets{" "}
                        {fmtDate(menu.resetsOn)}
                      </>
                    )}
                  </p>
                )}
              </div>
              <button type="button" aria-label="Close" disabled={!!asking} onClick={() => setOpen(false)} className="rounded-sm p-1 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50">
                <Icon name="close" className="text-title-lg" />
              </button>
            </div>

            <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
              Answers use your clinic&apos;s counts and totals. No patient names, phone numbers or staff names are sent. The assistant does not give medical advice. The same question asked again today is free.
            </p>

            {loadError && (
              <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                {loadError}
              </p>
            )}

            {!menu && !loadError && <p role="status" className="font-body text-body-md text-on-surface-variant">Loading questions…</p>}
            {menu && menu.questions.length === 0 && <p className="font-body text-body-md text-on-surface-variant">There are no questions for this page that your role can ask.</p>}

            {menu && menu.questions.length > 0 && (
              <section aria-labelledby="quick-questions-heading" className="flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  id="quick-questions-heading"
                  aria-expanded={listOpen}
                  aria-controls="quick-questions"
                  onClick={() => setListOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-gutter-md rounded-md px-gutter-sm py-1 text-left hover:bg-surface-container-low"
                >
                  <span className="min-w-0">
                    <span className="block font-title text-title-md text-on-surface">Quick questions</span>
                    <span className="block font-body text-body-sm text-on-surface-variant">
                      Ready-made questions for this page, {menu.questions.length} in all. Each one costs the credits shown.
                    </span>
                  </span>
                  <Icon name="chevron_right" className={`shrink-0 text-title-md text-on-surface-variant transition-transform duration-state-change ${listOpen ? "rotate-90" : ""}`} />
                </button>
                {listOpen && (
              <ul id="quick-questions" className="flex flex-col gap-gutter-sm">
                {menu.questions.map((q) => {
                  const cannotAfford = menu.balance < q.credits;
                  return (
                    <li key={q.id}>
                      <button
                        type="button"
                        disabled={!!asking || cannotAfford}
                        onClick={() => askListed(q)}
                        className="flex w-full items-center justify-between gap-gutter-md rounded-md border border-outline-variant bg-surface px-gutter-md py-3 text-left hover:border-primary hover:bg-soft-mint disabled:opacity-50"
                      >
                        <span className="font-label text-label-lg text-on-surface">{asking === q.id ? "Thinking…" : q.label}</span>
                        <span className="shrink-0 font-body text-body-sm text-on-surface-variant">
                          {cannotAfford ? "Not enough credits" : `${q.credits} ${noun(q.credits)}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
                )}
              </section>
            )}

            {menu && (
              <section aria-label="Ask in your own words" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-md">
                <label htmlFor="assistant-typed" className="font-label text-label-lg text-on-surface">
                  Or ask in your own words
                </label>
                <textarea
                  id="assistant-typed"
                  rows={2}
                  maxLength={maxChars}
                  value={typed}
                  disabled={!!asking || cannotAffordTyped}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!asking && !cannotAffordTyped) askTyped();
                    }
                  }}
                  placeholder="e.g. How many new patients came in last week?"
                  className="w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20 disabled:opacity-50"
                />
                {error && (
                  <p role="alert" className="font-body text-body-sm text-error">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {cannotAffordTyped
                      ? `Not enough credits. A typed question needs ${freeTextCost}.`
                      : `${typed.length}/${maxChars} · costs ${freeTextCost} ${noun(freeTextCost)}, charged only if it is answered. Press Enter to ask.`}
                  </p>
                  <button
                    type="button"
                    disabled={!!asking || cannotAffordTyped || typed.trim().length < 3}
                    onClick={askTyped}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
                  >
                    <Icon name="auto_awesome" className="text-title-md" />
                    {asking === "typed" ? "Thinking…" : "Ask"}
                  </button>
                </div>
              </section>
            )}

            {answer && (
              <section aria-label="Answer" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-lg">
                <p className="font-label text-label-lg text-on-surface">{answer.question}</p>
                <p className="whitespace-pre-line font-body text-body-md text-on-surface">{answer.text}</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {answer.reused ? "Saved answer from earlier today. No credit used." : `Used ${answer.creditsUsed} ${noun(answer.creditsUsed)}.`}
                </p>
              </section>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
