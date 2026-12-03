"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/app/ui";

export type Choice = { value: string; label: string; group?: string };

const MAX_SHOWN = 200;

/**
 * A dropdown with a search box: type to narrow the list, then pick. Submits its value in a hidden field named `name`,
 * so it works in a plain GET form. An empty value means "all" (the first row, labelled `allLabel`).
 */
export default function SearchableSelect({
  name,
  label,
  choices,
  defaultValue = "",
  allLabel,
  disabled = false,
  onChange,
}: {
  name: string;
  label: string;
  choices: Choice[];
  defaultValue?: string;
  allLabel: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();

  // A value that is not in the list (for example a state from another country) counts as "all".
  const selected = choices.find((c) => c.value === value);
  const shownValue = selected ? value : "";
  const selectedLabel = selected?.label ?? allLabel;

  const needle = query.trim().toLowerCase();
  const matches = choices.filter((c) => !needle || c.label.toLowerCase().includes(needle)).slice(0, MAX_SHOWN);
  const showAll = !needle || allLabel.toLowerCase().includes(needle);

  const choose = (next: string) => {
    setValue(next);
    setQuery("");
    setOpen(false);
    onChange?.(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (matches[0]) choose(matches[0].value);
      else if (showAll) choose("");
    }
  };

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setQuery("");
        }
      }}
    >
      <input type="hidden" name={name} value={shownValue} />
      <label className="block">
        <span className="sr-only">{label}</span>
        <span className="relative block">
          <input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
            disabled={disabled}
            value={open ? query : ""}
            placeholder={selectedLabel}
            onFocus={() => {
              setOpen(true);
              setQuery("");
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            aria-label={label}
            className="w-full rounded-sm border border-outline bg-surface py-2.5 pl-3 pr-9 font-body text-body-md text-on-surface placeholder:text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20 disabled:opacity-60"
          />
          <Icon name="unfold_more" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-title-md text-on-surface-variant" />
        </span>
      </label>

      {open && !disabled && (
        <ul id={listId} role="listbox" aria-label={label} className="saas-shadow absolute left-0 top-full z-50 mt-1 max-h-72 w-full min-w-[220px] overflow-y-auto rounded-md border border-outline-variant bg-surface py-1">
          {showAll && (
            <li role="option" aria-selected={shownValue === ""}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose("")} className="flex w-full items-center justify-between px-3 py-2 text-left font-body text-body-md text-on-surface hover:bg-surface-container-low">
                {allLabel}
                {shownValue === "" && <Icon name="check" className="text-title-md text-primary" />}
              </button>
            </li>
          )}
          {matches.map((c, i) => (
            <li key={`${c.group ?? ""}-${c.value}`} role="option" aria-selected={c.value === shownValue}>
              {c.group && c.group !== matches[i - 1]?.group && (
                <p className="px-3 pb-1 pt-2 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{c.group}</p>
              )}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c.value)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left font-body text-body-md text-on-surface hover:bg-surface-container-low ${c.value === shownValue ? "bg-soft-mint" : ""}`}
              >
                {c.label}
                {c.value === shownValue && <Icon name="check" className="text-title-md text-primary" />}
              </button>
            </li>
          ))}
          {matches.length === 0 && !showAll && <li className="px-3 py-2 font-body text-body-sm text-on-surface-variant">No match</li>}
        </ul>
      )}
    </div>
  );
}
