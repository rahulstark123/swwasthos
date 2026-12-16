"use client";

import { useState } from "react";
import { Icon } from "./ui";
import { useToast } from "@/components/toast";
import { fileToDataUrl } from "@/lib/image-compress-client";

const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Upload a UPI QR code (PNG or JPEG). Shows the QR being set, or says one is already saved, and lets the person
 * replace or remove it. `value` is a data URL to show, undefined when nothing new was chosen, or null when removed.
 */
export default function QrUpload({
  id,
  value,
  storedOnServer,
  onChange,
  disabled = false,
}: {
  id: string;
  value: string | null | undefined;
  /** True when a QR code is already saved and no new one has been chosen. */
  storedOnServer: boolean;
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
}) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const preview = typeof value === "string" ? value : null;
  const hasQr = preview !== null || (value === undefined && storedOnServer);

  const pick = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setError("Use a PNG or JPEG image of the QR code.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That image is over 3 MB. Use a smaller image.");
      return;
    }
    try {
      onChange(await fileToDataUrl(file));
    } catch {
      toast.error("Could not read that file. Try another image.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-gutter-md">
      <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-dashed border-outline-variant bg-surface">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL made from the file the person chose
          <img src={preview} alt="UPI QR code" width={112} height={112} className="h-full w-full object-contain p-1" />
        ) : (
          <span className="px-2 text-center font-body text-body-sm text-on-surface-variant">{hasQr ? "QR saved" : "No QR yet"}</span>
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <label
          htmlFor={id}
          className={`inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low focus-within:ring-[3px] focus-within:ring-emerald/20 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <Icon name="attach_file" className="text-title-md" />
          {hasQr ? "Replace QR" : "Upload QR"}
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg"
            disabled={disabled}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="sr-only"
          />
        </label>
        {hasQr && (
          <button type="button" onClick={() => onChange(null)} disabled={disabled} className="font-label text-label-lg text-error hover:underline disabled:opacity-50">
            Remove QR
          </button>
        )}
        {error && (
          <span role="alert" className="font-body text-body-sm text-error">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
