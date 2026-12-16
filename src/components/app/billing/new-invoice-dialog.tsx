"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../ui";
import { useToast } from "@/components/toast";
import { invalidateApi } from "@/lib/use-api";
import { formatMoney } from "@/lib/money";
import {
  MAX_ITEMS,
  PAYMENT_METHODS,
  rupeesOf,
  totalsOf,
  validateInvoice,
  type InvoiceFieldErrors,
  type InvoiceInput,
  type PatientOption,
  type PaymentMethodKey,
} from "@/lib/invoice-form";

const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

type Line = { key: number; label: string; quantity: string; unitPrice: string };

let lineSeq = 0;
const newLine = (): Line => ({ key: ++lineSeq, label: "", quantity: "1", unitPrice: "" });

/** Empty means 0 for money fields. Anything else is read as a number, and NaN is caught by the checks. */
const amount = (s: string) => (s.trim() === "" ? 0 : Number(s));

/**
 * Billing, New invoice: a patient from this clinic, the items and their prices, and any payment already received.
 * The invoice is saved to the database. It then shows on the billing list and on the patient's record.
 */
export default function NewInvoiceDialog({
  outletId,
  outletLabel,
  currency,
  onClose,
  onDone,
}: {
  outletId: string;
  outletLabel: string;
  currency: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const money = (n: number) => formatMoney(n, currency);

  const [options, setOptions] = useState<PatientOption[] | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [patient, setPatient] = useState<PatientOption | null>(null);
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [tax, setTax] = useState("");
  const [paidNow, setPaidNow] = useState("");
  const [method, setMethod] = useState<PaymentMethodKey | "">("");
  const [reference, setReference] = useState("");
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<InvoiceFieldErrors>({});
  const [busy, setBusy] = useState(false);

  // Every patient in this clinic, for the dropdown. Loaded once when the form opens.
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/invoices/patients", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load patients. Try again.");
        setOptions((body?.items ?? []) as PatientOption[]);
        setOptionsError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setOptionsError(err instanceof Error ? err.message : "Could not load patients. Try again.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  // The dropdown keeps the chosen patient even when a new search does not return them.
  const choices = options ?? [];
  const shownPatients = patient && !choices.some((p) => p.id === patient.id) ? [patient, ...choices] : choices;

  const updateLine = (key: number, patch: Partial<Line>) => setLines((list) => list.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const removeLine = (key: number) => setLines((list) => (list.length > 1 ? list.filter((l) => l.key !== key) : list));

  const toInput = (): InvoiceInput => ({
    outletId,
    patientId: patient?.id ?? "",
    items: lines.map((l) => ({ label: l.label, quantity: amount(l.quantity), unitPrice: amount(l.unitPrice) })),
    tax: amount(tax),
    paidNow: amount(paidNow),
    method: method || null,
    reference,
  });

  const current = toInput();
  const totals = totalsOf(current.items, Number.isFinite(current.tax) ? current.tax : 0);
  const clientErrors = tried ? validateInvoice(current) : {};
  const errors: InvoiceFieldErrors = { ...clientErrors, ...serverErrors };
  const paidPositive = amount(paidNow) > 0;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setServerErrors({});
    const found = validateInvoice(toInput());
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toInput()),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        if (body?.fieldErrors) setServerErrors(body.fieldErrors as InvoiceFieldErrors);
        toast.error(body?.error ?? "The invoice could not be saved. Try again.");
        return;
      }
      toast.success(`Invoice ${body.number} created for ${body.patientName}.`);
      invalidateApi("/api/invoices");
      invalidateApi("/api/dashboard");
      onDone();
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const errorText = (key: string) => errors[key];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-gutter-md" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" className="card-shadow flex max-h-[92vh] w-full max-w-2xl flex-col gap-gutter-md overflow-y-auto rounded-lg bg-surface p-gutter-lg">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="invoice-dialog-title" className="font-title text-title-lg text-on-surface">
              New invoice
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">Billed at {outletLabel}.</p>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-sm p-1 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50">
            <Icon name="close" className="text-title-lg" />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-lg">
          {/* Patient */}
          <fieldset className="flex flex-col gap-gutter-sm">
            <legend className="font-title text-title-md text-on-surface">Patient</legend>
            <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
              Patient
              <select
                value={patient?.id ?? ""}
                onChange={(e) => {
                  const picked = shownPatients.find((p) => p.id === e.target.value) ?? null;
                  setPatient(picked);
                  setServerErrors((prev) => ({ ...prev, patientId: "" }));
                }}
                aria-invalid={errorText("patientId") ? true : undefined}
                className={input}
              >
                <option value="">{options === null ? "Loading patients…" : shownPatients.length === 0 ? "No patients yet" : "Choose a patient"}</option>
                {shownPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.mrn}
                  </option>
                ))}
              </select>
            </label>
            {options !== null && options.length === 0 && !optionsError && (
              <p className="font-body text-body-sm text-on-surface-variant">
                This clinic has no patients yet. Add a patient from the Patients page first, then come back to bill them.
              </p>
            )}
            {optionsError && (
              <p role="alert" className="font-body text-body-sm text-error">
                {optionsError}
              </p>
            )}
            {errorText("patientId") && (
              <p role="alert" className="font-body text-body-sm text-error">
                {errorText("patientId")}
              </p>
            )}
          </fieldset>

          {/* Items */}
          <fieldset className="flex flex-col gap-gutter-sm">
            <legend className="font-title text-title-md text-on-surface">Items</legend>
            <div className="hidden grid-cols-[1fr_5rem_7rem_6rem_2.5rem] gap-gutter-sm font-label text-label-md text-on-surface-variant sm:grid">
              <span>Description</span>
              <span>Qty</span>
              <span>Price</span>
              <span className="text-right">Amount</span>
              <span className="sr-only">Remove</span>
            </div>
            {lines.map((l, i) => {
              const lineAmount = amount(l.unitPrice) * amount(l.quantity);
              return (
                <div key={l.key} className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-[1fr_5rem_7rem_6rem_2.5rem] sm:items-start">
                  <div className="flex flex-col gap-1">
                    <input
                      aria-label={`Item ${i + 1} description`}
                      value={l.label}
                      onChange={(e) => updateLine(l.key, { label: e.target.value })}
                      placeholder="e.g. Consultation, dressing"
                      maxLength={200}
                      aria-invalid={errorText(`items.${i}.label`) ? true : undefined}
                      className={input}
                    />
                    {errorText(`items.${i}.label`) && <span role="alert" className="font-body text-body-sm text-error">{errorText(`items.${i}.label`)}</span>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <input
                      aria-label={`Item ${i + 1} quantity`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={l.quantity}
                      onChange={(e) => updateLine(l.key, { quantity: e.target.value })}
                      aria-invalid={errorText(`items.${i}.quantity`) ? true : undefined}
                      className={input}
                    />
                    {errorText(`items.${i}.quantity`) && <span role="alert" className="font-body text-body-sm text-error">{errorText(`items.${i}.quantity`)}</span>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <input
                      aria-label={`Item ${i + 1} price`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={l.unitPrice}
                      onChange={(e) => updateLine(l.key, { unitPrice: e.target.value })}
                      placeholder="0.00"
                      aria-invalid={errorText(`items.${i}.unitPrice`) ? true : undefined}
                      className={input}
                    />
                    {errorText(`items.${i}.unitPrice`) && <span role="alert" className="font-body text-body-sm text-error">{errorText(`items.${i}.unitPrice`)}</span>}
                  </div>
                  <p className="pt-2.5 text-right font-body text-body-md tabular-nums text-on-surface">{Number.isFinite(lineAmount) ? money(lineAmount) : "–"}</p>
                  <button
                    type="button"
                    aria-label={`Remove item ${i + 1}`}
                    disabled={lines.length === 1}
                    onClick={() => removeLine(l.key)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-error disabled:opacity-40"
                  >
                    <Icon name="delete" className="text-title-md" />
                  </button>
                </div>
              );
            })}
            {errorText("items") && (
              <p role="alert" className="font-body text-body-sm text-error">
                {errorText("items")}
              </p>
            )}
            <div>
              <button
                type="button"
                disabled={lines.length >= MAX_ITEMS}
                onClick={() => setLines((list) => [...list, newLine()])}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
              >
                <Icon name="add" className="text-title-md" />
                Add item
              </button>
            </div>
          </fieldset>

          {/* Totals */}
          <div className="flex flex-col gap-gutter-sm rounded-md bg-background p-gutter-md">
            <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface sm:max-w-xs">
              Tax (optional)
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                placeholder="0.00"
                aria-invalid={errorText("tax") ? true : undefined}
                className={input}
              />
              {errorText("tax") && <span role="alert" className="font-body text-body-sm text-error">{errorText("tax")}</span>}
            </label>
            <dl className="flex flex-col gap-1 font-body text-body-md">
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">Subtotal</dt>
                <dd className="tabular-nums">{money(rupeesOf(totals.subtotalPaise))}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">Tax</dt>
                <dd className="tabular-nums">{money(rupeesOf(totals.taxPaise))}</dd>
              </div>
              <div className="flex justify-between border-t border-outline-variant pt-1 font-title text-title-md">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(rupeesOf(totals.totalPaise))}</dd>
              </div>
            </dl>
          </div>

          {/* Payment received now */}
          <fieldset className="flex flex-col gap-gutter-sm">
            <legend className="font-title text-title-md text-on-surface">Payment received now</legend>
            <p className="font-body text-body-sm text-on-surface-variant">Leave this at 0 if the patient will pay later. You can record the payment on the bill later.</p>
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Amount received
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={paidNow}
                  onChange={(e) => setPaidNow(e.target.value)}
                  placeholder="0.00"
                  aria-invalid={errorText("paidNow") ? true : undefined}
                  className={input}
                />
                {errorText("paidNow") && <span role="alert" className="font-body text-body-sm font-normal text-error">{errorText("paidNow")}</span>}
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                How it was paid
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethodKey | "")} disabled={!paidPositive} aria-invalid={errorText("method") ? true : undefined} className={input}>
                  <option value="">{paidPositive ? "Choose" : "Not needed"}</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                {errorText("method") && <span role="alert" className="font-body text-body-sm font-normal text-error">{errorText("method")}</span>}
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Reference (optional)
                <input value={reference} onChange={(e) => setReference(e.target.value)} disabled={!paidPositive} maxLength={60} placeholder="Receipt or UTR no." className={input} />
              </label>
            </div>
          </fieldset>

          <div className="flex justify-end gap-gutter-sm">
            <button type="button" disabled={busy} onClick={onClose} className="rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              <Icon name="receipt_long" className="text-title-md" />
              {busy ? "Saving…" : "Create invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
