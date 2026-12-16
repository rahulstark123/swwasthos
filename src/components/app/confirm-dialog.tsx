"use client";

import { useState } from "react";
import { useToast } from "@/components/toast";

/**
 * A confirmation before a change that matters to patients. `onConfirm` returns an error message to show, or null
 * when the change went through (the caller then closes the dialog).
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busyLabel,
  danger = false,
  onConfirm,
  onClose,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busyLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    const message = await onConfirm();
    if (message) {
      toast.error(message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="alertdialog" aria-modal="true" aria-labelledby="cd-title" aria-describedby="cd-desc" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <h2 id="cd-title" className="font-headline text-headline-md text-on-surface">
          {title}
        </h2>
        <p id="cd-desc" className="mt-2 font-body text-body-md text-on-surface-variant">
          {body}
        </p>
        <div className="mt-gutter-lg flex justify-end gap-gutter-sm">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className={`rounded-full px-gutter-lg py-2.5 font-label text-label-lg disabled:opacity-50 ${danger ? "bg-error text-on-error hover:opacity-90" : "bg-primary text-on-primary hover:bg-primary-hover"}`}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
