/**
 * How an online payment is shown to the clinic. Shared by the server and the browser, so it holds no secrets and
 * never the screenshot itself (that is fetched only when the clinic opens a visit).
 */

export type PaymentView = {
  /** awaiting: the patient has not paid yet. to-verify: a UPI screenshot is waiting. paid: money confirmed. */
  status: "awaiting" | "to-verify" | "paid";
  method: "razorpay" | "upi" | null;
  /** The visit's price, in the clinic's currency. */
  amount: number;
  currency: string;
  /** The Razorpay payment ID, or the UPI reference the patient typed. */
  reference: string | null;
  hasProof: boolean;
  receivedAt: string | null;
};

type PaymentRow = {
  paymentStatus: "NOT_REQUIRED" | "AWAITING_PAYMENT" | "PROOF_SUBMITTED" | "PAID";
  paymentMethod: "RAZORPAY" | "UPI" | null;
  paymentAmount: { toString(): string } | null;
  paymentCurrency: string | null;
  paymentReference: string | null;
  razorpayPaymentId: string | null;
  paymentProofAt: Date | null;
  paymentReceivedAt: Date | null;
};

/** The payment view for one visit. Null when the visit is paid at the clinic. */
export function paymentView(row: PaymentRow): PaymentView | null {
  if (row.paymentStatus === "NOT_REQUIRED") return null;
  const status = row.paymentStatus === "PAID" ? "paid" : row.paymentStatus === "PROOF_SUBMITTED" ? "to-verify" : "awaiting";
  return {
    status,
    method: row.paymentMethod === "RAZORPAY" ? "razorpay" : row.paymentMethod === "UPI" ? "upi" : null,
    amount: row.paymentAmount ? Number(row.paymentAmount.toString()) : 0,
    currency: row.paymentCurrency ?? "INR",
    reference: row.paymentMethod === "RAZORPAY" ? row.razorpayPaymentId : row.paymentReference,
    hasProof: Boolean(row.paymentProofAt),
    receivedAt: row.paymentReceivedAt ? row.paymentReceivedAt.toISOString() : null,
  };
}
