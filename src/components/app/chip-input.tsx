"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { parseList } from "@/lib/patient-form";
import { Icon } from "./ui";

const MAX_ITEMS = 20;

/**
 * A list of short items shown as removable chips. Type an item, then press Enter or a comma to add it; Backspace
 * in an empty box removes the last chip. The value is the same comma-separated text the form already sends.
 */
export default function ChipInput({ id, value, onChange, placeholder, describedBy }: { id: string; value: string; onChange: (next: string) => void; placeholder?: string; describedBy?: string }) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const items = parseList(value);

  /** Adds the typed items that are not already in the list. */
  const add = (raw: string) => {
    const merged = [...items];
    for (const item of parseList(raw)) {
      if (!merged.some((m) => m.toLowerCase() === item.toLowerCase())) merged.push(item);
    }
    if (merged.length !== items.length) onChange(merged.slice(0, MAX_ITEMS).join(", "));
  };

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index).join(", "));

  const onInput = (text: string) => {
    if (text.includes(",")) {
      // Everything before the last comma becomes chips; what follows stays in the box.
      const parts = text.split(",");
      const tail = parts.pop() ?? "";
      add(parts.join(","));
      setDraft(tail);
      return;
    }
    setDraft(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add(draft);
      setDraft("");
    } else if (e.key === "Backspace" && draft === "" && items.length > 0) {
      remove(items.length - 1);
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="flex min-h-[44px] cursor-text flex-wrap items-center gap-1.5 rounded-sm border border-outline bg-surface px-2 py-1.5 focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20"
    >
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-soft-mint py-1 pl-3 pr-1 font-label text-label-md text-on-soft-mint">
          {item}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              remove(i);
            }}
            aria-label={`Remove ${item}`}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-on-soft-mint/10"
          >
            <Icon name="close" className="text-label-md" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        value={draft}
        onChange={(e) => onInput(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          add(draft);
          setDraft("");
        }}
        placeholder={items.length === 0 ? placeholder : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        className="min-w-[140px] flex-1 border-0 bg-transparent px-1 py-1 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
      />
    </div>
  );
}
