/**
 * Invoice rules shared by the billing screen (to show errors beside the fields) and the server (which saves).
 * Money is worked in whole paise (1/100 rupee) so totals never drift by a paisa.
 */

export const BILLING_ROLES = ["OWNER", "ADMIN", "RECEPTIONIST"] as const;

export const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "UPI_WALLET", label: "UPI or wallet" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "OTHER", label: "Other" },
] as const;
export type PaymentMethodKey = (typeof PAYMENT_METHODS)[number]["value"];

export const INVOICE_STATUS_LABEL: Record<InvoiceStatusKey, string> = {
  DRAFT: "Draft",
  ISSUED: "Due",
  PARTIALLY_PAID: "Partial",
  PAID: "Paid",
  VOID: "Void",
};
export type InvoiceStatusKey = "DRAFT" | "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";

export const MAX_ITEMS = 20;
const MAX_LABEL = 120;
const MAX_QTY = 999;
const MAX_AMOUNT = 1_000_000;
const MAX_REFERENCE = 60;

export type InvoiceItemInput = { label: string; quantity: number; unitPrice: number };

export type InvoiceInput = {
  outletId: string;
  patientId: string;
  items: InvoiceItemInput[];
  tax: number;
  /** Money received now, in rupees. 0 means nothing received yet. */
  paidNow: number;
  method: PaymentMethodKey | null;
  reference: string;
};

export type InvoiceFieldErrors = Record<string, string>;

/** One invoice line as the billing list shows it. */
export type InvoiceListRow = {
  id: string;
  number: string;
  status: InvoiceStatusKey;
  issuedAt: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  outletName: string;
  outletBranch: string;
  total: number;
  paid: number;
  method: PaymentMethodKey | null;
  itemCount: number;
};

export type BillingSummary = { invoices: number; billed: number; collected: number; outstanding: number };

export type InvoicesResponse = { invoices: InvoiceListRow[]; summary: BillingSummary | null };

export type PatientOption = { id: string; name: string; mrn: string };

export const paiseOf = (rupees: number) => Math.round(rupees * 100);
export const rupeesOf = (paise: number) => paise / 100;

/** Subtotal, tax and total in paise, from the line items and the tax. */
export function totalsOf(items: InvoiceItemInput[], tax: number) {
  const subtotalPaise = items.reduce((sum, i) => sum + paiseOf(i.unitPrice) * i.quantity, 0);
  const taxPaise = paiseOf(tax);
  return { subtotalPaise, taxPaise, totalPaise: subtotalPaise + taxPaise };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/** Checks an invoice before it is saved. Returns one message per field that needs fixing; empty when it is fine. */
export function validateInvoice(input: InvoiceInput): InvoiceFieldErrors {
  const errors: InvoiceFieldErrors = {};
  if (!input.outletId) errors.outletId = "Choose a location.";
  if (!input.patientId) errors.patientId = "Choose a patient.";

  if (input.items.length === 0) errors.items = "Add at least one item.";
  if (input.items.length > MAX_ITEMS) errors.items = `An invoice can have up to ${MAX_ITEMS} items.`;
  input.items.forEach((item, i) => {
    const label = item.label.trim();
    if (!label) errors[`items.${i}.label`] = "Describe this item.";
    else if (label.length > MAX_LABEL) errors[`items.${i}.label`] = `Keep the description under ${MAX_LABEL} characters.`;
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QTY) {
      errors[`items.${i}.quantity`] = `Quantity must be a whole number from 1 to ${MAX_QTY}.`;
    }
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0 || item.unitPrice > MAX_AMOUNT) {
      errors[`items.${i}.unitPrice`] = `Enter a price from 0 to ${MAX_AMOUNT.toLocaleString("en-IN")}.`;
    }
  });

  if (!Number.isFinite(input.tax) || input.tax < 0 || input.tax > MAX_AMOUNT) {
    errors.tax = `Enter a tax from 0 to ${MAX_AMOUNT.toLocaleString("en-IN")}.`;
  }

  const { totalPaise } = totalsOf(input.items, Number.isFinite(input.tax) ? input.tax : 0);
  if (!errors.items && totalPaise <= 0) errors.items = "The total must be more than zero.";

  if (!Number.isFinite(input.paidNow) || input.paidNow < 0) {
    errors.paidNow = "Enter the amount received, or 0.";
  } else if (paiseOf(input.paidNow) > totalPaise) {
    errors.paidNow = "The amount received cannot be more than the total.";
  } else if (paiseOf(input.paidNow) > 0 && !input.method) {
    errors.method = "Choose how the payment was made.";
  }

  if (input.reference.trim().length > MAX_REFERENCE) errors.reference = `Keep the reference under ${MAX_REFERENCE} characters.`;
  return errors;
}

/** Which status an invoice gets when it is saved, from what has been paid. */
export function statusFor(totalPaise: number, paidPaise: number): "PAID" | "PARTIALLY_PAID" | "ISSUED" {
  if (paidPaise >= totalPaise) return "PAID";
  if (paidPaise > 0) return "PARTIALLY_PAID";
  return "ISSUED";
}
