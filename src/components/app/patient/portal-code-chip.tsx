"use client";

import { useState } from "react";
import { Icon } from "@/components/app/ui";

/** The patient's permanent portal code. Staff can copy it and give it to the patient, who enters it once. */
export default function PortalCodeChip({ code, className = "" }: { code: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const shown = `${code.slice(0, 4)} ${code.slice(4)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this patient code", code);
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-outline-variant bg-surface-container-low py-1 pl-3 pr-1 font-body text-body-sm text-on-surface-variant ${className}`}
    >
      Portal code
      <span className="font-mono text-mono-md tracking-wider text-on-surface">{shown}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Portal code copied" : "Copy portal code"}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      >
        <Icon name={copied ? "check" : "link"} className="text-title-md" />
      </button>
    </span>
  );
}
