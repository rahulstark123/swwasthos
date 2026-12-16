"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/app/ui";
import { fileToDataUrl } from "@/lib/image-compress-client";
import type { PublicPaymentStart } from "@/lib/public-booking-types";
import { useToast } from "@/components/toast";

/**
 * The last step of a visit booked with "pay online": the patient pays by Razorpay (confirmed at once) or by UPI
 * (they send a screenshot, and the clinic checks it). The card details are typed in Razorpay's window, never here.
 */

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(event: "payment.failed", cb: (r: { error?: { description?: string } }) => void): void };
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;
type RazorpayOrder = { keyId: string; orderId: string; amount: number; currency: string; clinicName: string; description: string; prefill: { name: string; email: string } };

const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";
const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

function loadCheckout(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  const failed = "The payment window could not load. Check your connection and try again.";
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new Error(failed)));
    script.onerror = () => reject(new Error(failed));
    document.body.appendChild(script);
  });
}

export default function BookingPayment({
  slug,
  clinicName,
  visitId,
  start,
  money,
  onPaid,
}: {
  slug: string;
  clinicName: string;
  visitId: string;
  start: PublicPaymentStart;
  money: (n: number) => string;
  onPaid: (via: "razorpay" | "upi") => void;
}) {
  const [method, setMethod] = useState<"razorpay" | "upi">(start.razorpay ? "razorpay" : "upi");
  const toast = useToast();

  // Razorpay
  const [paying, setPaying] = useState(false);

  const payWithRazorpay = async () => {
    setPaying(true);
    try {
      const orderRes = await fetch(`/api/book/${slug}/payment/razorpay/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: visitId, token: start.token }),
        cache: "no-store",
      });
      const order = (await orderRes.json().catch(() => null)) as RazorpayOrder | { error?: string } | null;
      if (!orderRes.ok || !order || !("orderId" in order)) {
        throw new Error((order && "error" in order && order.error) || "The payment could not be started. Try again.");
      }

      const Checkout = await loadCheckout();
      const razorpay = new Checkout({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: order.clinicName || clinicName,
        description: order.description,
        order_id: order.orderId,
        prefill: order.prefill,
        theme: { color: "#0f766e" },
        handler: async (r: RazorpayResponse) => {
          try {
            const res = await fetch(`/api/book/${slug}/payment/razorpay/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: visitId,
                token: start.token,
                razorpay_order_id: r.razorpay_order_id,
                razorpay_payment_id: r.razorpay_payment_id,
                razorpay_signature: r.razorpay_signature,
              }),
              cache: "no-store",
            });
            const body = (await res.json().catch(() => null)) as { error?: string } | null;
            if (!res.ok) {
              toast.error(body?.error ?? "The payment could not be confirmed. If money was taken, contact the clinic.");
              setPaying(false);
              return;
            }
            onPaid("razorpay");
          } catch {
            toast.error("The payment went through but could not be confirmed here. Contact the clinic with your payment receipt.");
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      razorpay.on("payment.failed", (r) => {
        toast.error(r.error?.description ?? "The payment did not go through. You can try again.");
      });
      razorpay.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The payment could not be started. Try again.");
      setPaying(false);
    }
  };

  // UPI
  const [proof, setProof] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [sending, setSending] = useState(false);
  // Problems with the chosen file, shown under the upload control.
  const [fileError, setFileError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const pickScreenshot = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setFileError("Use a PNG or JPEG screenshot.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("That image is over 5 MB. Use a smaller screenshot.");
      return;
    }
    try {
      setProof(await fileToDataUrl(file));
    } catch {
      setFileError("Could not read that file. Try another screenshot.");
    }
  };

  const sendScreenshot = async (e: FormEvent) => {
    e.preventDefault();
    if (!proof || sending) return;
    setSending(true);
    setFieldErrors({});
    try {
      const res = await fetch(`/api/book/${slug}/payment/upi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: visitId, token: start.token, proof, reference: reference.trim() }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as { error?: string; fieldErrors?: Record<string, string> } | null;
      if (!res.ok) {
        setFieldErrors(body?.fieldErrors ?? {});
        toast.error(body?.error ?? "The screenshot could not be sent. Try again.");
        return;
      }
      onPaid("upi");
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setSending(false);
    }
  };

  const copyUpiId = async () => {
    if (!start.upi?.id) return;
    try {
      await navigator.clipboard.writeText(start.upi.id);
      setCopied(true);
      toast.success("UPI ID copied.");
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-labelledby="pay-title" className="flex flex-col gap-gutter-lg">
      <div>
        <h2 id="pay-title" className="font-title text-title-md text-on-surface">
          Pay to confirm your visit
        </h2>
        <p className="mt-1 font-body text-body-md text-on-surface-variant">
          {money(start.amount)} to {clinicName}. Your time is held for 30 minutes while you pay.
        </p>
      </div>

      {start.razorpay && start.upi && (
        <div role="group" aria-label="How to pay" className="flex flex-wrap gap-gutter-sm">
          {(
            [
              { v: "razorpay", l: "Card, UPI or net banking" },
              { v: "upi", l: "Pay to UPI ID or QR" },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              aria-pressed={method === o.v}
              onClick={() => setMethod(o.v)}
              className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg ${method === o.v ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
            >
              {o.l}
            </button>
          ))}
        </div>
      )}

      {method === "razorpay" && start.razorpay && (
        <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant p-gutter-md">
          <p className="font-body text-body-md text-on-surface-variant">
            Pay securely in Razorpay&apos;s window. Your visit is confirmed as soon as the payment goes through.
          </p>
          <div>
            <button
              type="button"
              disabled={paying}
              onClick={payWithRazorpay}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              <Icon name="credit_card" className="text-title-md" />
              {paying ? "Opening payment…" : `Pay ${money(start.amount)}`}
            </button>
          </div>
        </div>
      )}

      {method === "upi" && start.upi && (
        <div className="flex flex-col gap-gutter-lg rounded-md border border-outline-variant p-gutter-md">
          <div className="flex flex-col items-start gap-gutter-md sm:flex-row">
            {start.upi.qr && (
              // eslint-disable-next-line @next/next/no-img-element -- the clinic's own QR code, stored as a data URL
              <img src={start.upi.qr} alt={`UPI QR code to pay ${clinicName}`} width={176} height={176} className="h-44 w-44 shrink-0 rounded-md border border-outline-variant bg-white object-contain p-2" />
            )}
            <div className="flex min-w-0 flex-col gap-gutter-sm">
              {start.upi.id ? (
                <>
                  <p className="font-label text-label-md text-on-surface-variant">UPI ID</p>
                  <p className="break-all font-title text-title-md text-on-surface">{start.upi.id}</p>
                  <button type="button" onClick={copyUpiId} className="inline-flex w-fit items-center gap-1 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                    {copied ? "Copied" : "Copy UPI ID"}
                  </button>
                </>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant">Scan the QR code with any UPI app.</p>
              )}
              <p className="font-body text-body-sm text-on-surface-variant">
                Pay exactly {money(start.amount)} in any UPI app. Then upload a screenshot of the payment below. The clinic checks it and confirms your visit.
              </p>
            </div>
          </div>

          <form onSubmit={sendScreenshot} noValidate className="flex flex-col gap-gutter-md border-t border-outline-variant pt-gutter-lg">
            <p className="font-title text-title-md text-on-surface">Upload your payment screenshot</p>
            <div className="flex flex-wrap items-center gap-gutter-md">
              {proof && (
                // eslint-disable-next-line @next/next/no-img-element -- a screenshot the patient chose, as a data URL
                <img src={proof} alt="Your payment screenshot" className="h-28 w-20 rounded-sm border border-outline-variant object-cover" />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low focus-within:ring-[3px] focus-within:ring-emerald/20">
                <Icon name="attach_file" className="text-title-md" />
                {proof ? "Choose another" : "Choose screenshot"}
                <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => {
                  void pickScreenshot(e.target.files?.[0]);
                  e.target.value = "";
                }} />
              </label>
            </div>
            {(fileError || fieldErrors.proof) && <p className="font-body text-body-sm text-error">{fileError ?? fieldErrors.proof}</p>}

            <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
              UPI reference number (optional)
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                placeholder="12-digit UTR from your UPI app"
                className={input}
              />
              <span className="font-body text-body-sm font-normal text-on-surface-variant">It helps the clinic find your payment quickly.</span>
            </label>
            {fieldErrors.reference && <p className="font-body text-body-sm text-error">{fieldErrors.reference}</p>}

            <div>
              <button
                type="submit"
                disabled={!proof || sending}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <Icon name="upload_file" className="text-title-md" />
                {sending ? "Sending…" : "Send screenshot"}
              </button>
            </div>
          </form>
        </div>
      )}

      {method === "upi" && !start.upi && (
        <p className="font-body text-body-md text-on-surface-variant">UPI is not available for this visit. Choose the card option above.</p>
      )}
    </section>
  );
}
