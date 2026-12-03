"use client";

import { useState, type KeyboardEvent } from "react";
import { Icon } from "../ui";

/** Qualifications are saved as one comma-separated text, so the chips and the saved value always agree. */
const SEPARATOR = ", ";

/** Splits saved text such as "MBBS, MD" into one entry per qualification. */
export function parseQualifications(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinQualifications(list: string[]): string {
  return list.join(SEPARATOR);
}

/**
 * Chip input for qualifications. Pressing Enter or typing a comma turns the text before it into a chip.
 * Backspace on an empty box removes the last chip, and leaving the box keeps whatever was typed.
 */
export function QualificationsInput({
  id,
  value,
  onChange,
  invalid = false,
  placeholder = "For example, MBBS",
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const items = parseQualifications(value);

  // Adds each name as a chip, skipping blanks and anything already listed (ignoring letter case).
  const addAll = (names: string[]) => {
    const next = [...items];
    for (const name of names.map((s) => s.trim()).filter(Boolean)) {
      if (!next.some((n) => n.toLowerCase() === name.toLowerCase())) next.push(name);
    }
    if (next.length !== items.length) onChange(joinQualifications(next));
  };

  const commitDraft = () => {
    addAll([draft]);
    setDraft("");
  };

  // Typing or pasting a comma commits every complete entry before it; the text after the last comma stays in the box.
  const onDraftChange = (text: string) => {
    if (!text.includes(",")) {
      setDraft(text);
      return;
    }
    const parts = text.split(",");
    addAll(parts.slice(0, -1));
    setDraft(parts[parts.length - 1].trimStart());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitDraft();
    } else if (e.key === "Backspace" && draft === "" && items.length > 0) {
      onChange(joinQualifications(items.slice(0, -1)));
    }
  };

  const remove = (index: number) => onChange(joinQualifications(items.filter((_, i) => i !== index)));

  return (
    <div
      className={`flex min-h-10 flex-wrap items-center gap-1.5 rounded-sm border bg-surface px-2 py-1.5 focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20 ${
        invalid ? "border-error" : "border-outline"
      }`}
    >
      {items.map((q, i) => (
        <span key={`${q}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-soft-mint py-1 pl-3 pr-1 font-label text-label-md text-on-surface">
          {q}
          <button
            type="button"
            onClick={() => remove(i)}
            aria-label={`Remove ${q}`}
            className="flex h-5 w-5 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          >
            <Icon name="close" className="text-[14px] leading-none" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commitDraft}
        placeholder={items.length ? "Add another" : placeholder}
        autoComplete="off"
        className="min-w-[8rem] flex-1 border-0 bg-transparent p-1 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
      />
    </div>
  );
}
