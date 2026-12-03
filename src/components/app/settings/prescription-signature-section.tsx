"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Icon } from "../ui";
import { Notice, Section } from "./settings-ui";
import SignaturePad from "./signature-pad";
import { MAX_SIGNATURE_CHARS } from "@/lib/profile-form";
import { compressImageFile, fileToDataUrl } from "@/lib/image-compress-client";
import type { ProfileView } from "@/lib/profile-data";
import { useToast } from "@/components/toast";

const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";

/**
 * The doctor's signature for prescriptions, on the clinic settings page. Only the doctor's own signature
 * is shown and changed here.
 */
export default function PrescriptionSignatureSection() {
  const [view, setView] = useState<ProfileView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"draw" | "upload">("draw");
  const [busy, setBusy] = useState(false);
  // File-type and size problems are shown under the upload control; save results are toasts.
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    fetch("/api/profile", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "Could not load your signature.");
        setView(body as ProfileView);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err.message : "Could not load your signature.");
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const saveSignature = async (method: "DRAWN" | "UPLOADED", image: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/profile/signature", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, image }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not save the signature.");
        return;
      }
      setReloadKey((n) => n + 1);
      toast.success("Signature saved. It will appear on prescriptions you sign.");
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const removeSignature = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/profile/signature", { method: "DELETE", cache: "no-store" });
      if (!res.ok) {
        toast.error("Could not remove the signature. Try again.");
        return;
      }
      setReloadKey((n) => n + 1);
      toast.success("Signature removed.");
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setUploadError(null);
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setUploadError("Upload a PNG or JPEG image.");
      return;
    }
    // A signature only needs to be about 800 px wide. Shrinking it here lets a phone photo of a signature
    // be used directly; the server trims and compresses it again.
    const small = await compressImageFile(file, { maxEdge: 800, type: "image/png" });
    const result = await fileToDataUrl(small).catch(() => "");
    if (!result || result.length > MAX_SIGNATURE_CHARS * 10) {
      setUploadError("That image is too large. Use a smaller photo of the signature.");
      return;
    }
    void saveSignature("UPLOADED", result);
  };

  if (loadError) {
    return (
      <Section title="Prescription signature" description="Added to prescriptions you sign. Only you can use it.">
        <Notice tone="warning">{loadError}</Notice>
      </Section>
    );
  }

  if (!view) {
    return (
      <Section title="Prescription signature" description="Added to prescriptions you sign. Only you can use it.">
        <Notice>Loading your signature…</Notice>
      </Section>
    );
  }

  return (
    <Section title="Prescription signature" description="Added to prescriptions you sign. Only you can use it.">
      {!view.isDoctor ? (
        <Notice>Only doctors can add a signature.</Notice>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {view.signature && (
            <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
              <div className="flex h-24 w-72 items-center justify-center rounded-md border border-outline-variant bg-surface p-2">
                {/* Signature preview from the database; a data URL, not a remote image. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={view.signature.image} alt="Your saved signature" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="font-label text-label-lg text-on-surface">Saved signature</p>
                <p className="font-body text-body-sm text-on-surface-variant">{view.signature.method === "DRAWN" ? "Drawn here" : "Uploaded"}</p>
                <button type="button" onClick={removeSignature} disabled={busy} className="w-fit font-label text-label-lg text-error underline underline-offset-4 disabled:opacity-50">
                  Remove signature
                </button>
              </div>
            </div>
          )}

          <div role="tablist" aria-label="How to add your signature" className="flex gap-gutter-sm">
            {(["draw", "upload"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
                  tab === t ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {t === "draw" ? "Draw signature" : "Upload image"}
              </button>
            ))}
          </div>

          {tab === "draw" ? (
            <SignaturePad onSave={(img) => saveSignature("DRAWN", img)} saving={busy} />
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-outline-variant bg-background px-gutter-lg py-gutter-lg text-center hover:border-emerald focus-within:border-emerald">
                <Icon name="upload" className="text-title-lg text-primary" />
                <span className="font-label text-label-lg text-on-surface">Choose a PNG or JPEG image</span>
                <span className="font-body text-body-sm text-on-surface-variant">A clear signature on white paper works best. Under 250 KB.</span>
                <input type="file" accept="image/png,image/jpeg" onChange={onUpload} disabled={busy} className="sr-only" />
              </label>
              {uploadError && <Notice tone="warning">{uploadError}</Notice>}
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
