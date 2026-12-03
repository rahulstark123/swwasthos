"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import QrUpload from "../qr-upload";
import type { NewServiceInput, PaymentSetup } from "@/lib/services-shared";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";
const checkbox = "mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20 disabled:opacity-50";

/**
 * The online payment choices for a booking type: Razorpay (only once the clinic has linked its account) and UPI
 * (a UPI ID, a QR code, or both). Shown only when the service is paid online.
 */
export default function PaymentMethodsField({
  form,
  update,
  payments,
  storedQr,
  errorFor,
}: {
  form: NewServiceInput;
  update: (patch: Partial<NewServiceInput>) => void;
  payments: PaymentSetup;
  /** The service already has a QR code saved on the server. */
  storedQr: boolean;
  errorFor: (key: string) => ReactNode;
}) {
  if (form.paymentMode !== "ONLINE") return null;

  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="font-label text-label-lg text-on-surface">Ways patients can pay</legend>

      <div className="rounded-md border border-outline-variant p-gutter-md">
        <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
          <input
            type="checkbox"
            checked={form.acceptsRazorpay}
            disabled={!payments.razorpayConnected}
            onChange={(e) => update({ acceptsRazorpay: e.target.checked })}
            className={checkbox}
          />
          <span>
            <span className="block font-label text-label-lg text-on-surface">Razorpay</span>
            <span className="block font-body text-body-sm text-on-surface-variant">Cards, UPI and net banking. The money goes to your own Razorpay bank account.</span>
          </span>
        </label>
        {!payments.razorpayConnected && (
          <p className="mt-2 pl-7 font-body text-body-sm text-on-surface-variant">
            Not connected yet.{" "}
            <Link href="/settings/integrations" className="text-primary underline underline-offset-4">
              Link your Razorpay account
            </Link>{" "}
            to take payment this way.
          </p>
        )}
        {errorFor("acceptsRazorpay")}
      </div>

      <div className="rounded-md border border-outline-variant p-gutter-md">
        <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
          <input type="checkbox" checked={form.acceptsUpi} onChange={(e) => update({ acceptsUpi: e.target.checked })} className={checkbox} />
          <span>
            <span className="block font-label text-label-lg text-on-surface">UPI</span>
            <span className="block font-body text-body-sm text-on-surface-variant">Patients pay straight to your UPI ID, or scan your QR code.</span>
          </span>
        </label>

        {form.acceptsUpi && (
          <div className="mt-gutter-md flex flex-col gap-gutter-md pl-7">
            <label className={label}>
              UPI ID
              <input value={form.upiId} onChange={(e) => update({ upiId: e.target.value })} placeholder="yourname@okbank" autoComplete="off" spellCheck={false} className={input} />
              <span className="font-body text-body-sm font-normal text-on-surface-variant">
                {payments.savedUpiId
                  ? "Starts from the UPI ID saved in Settings. Changing it here only affects this service."
                  : "You can save a UPI ID in Settings, Integrations & Payments to reuse it on every service."}
              </span>
              {errorFor("upiId")}
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-on-surface">QR code (optional if you add a UPI ID)</span>
              <QrUpload id="service-upi-qr" value={form.upiQr} storedOnServer={storedQr} onChange={(v) => update({ upiQr: v })} />
              {errorFor("upiQr")}
            </div>
          </div>
        )}
      </div>

    </fieldset>
  );
}
