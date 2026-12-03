"use client";

import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { TOOLS, ToolView, type ToolId } from "./doctor-tool-views";

/**
 * A small tab on the right edge of the clinic app. Clicking it slides in the clinical tools panel: calculators
 * and reference values for the doctor. The panel covers the page rather than moving it, so nothing shifts.
 */
export default function DoctorTools() {
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<ToolId | null>(null);
  const [query, setQuery] = useState("");

  // Escape closes the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const current = TOOLS.find((t) => t.id === tool) ?? null;
  const needle = query.trim().toLowerCase();
  const matches = TOOLS.filter((t) => !needle || t.title.toLowerCase().includes(needle) || t.blurb.toLowerCase().includes(needle));
  const groups = ["Calculators", "Biology and references"] as const;

  return (
    <>
      {/* The small tab that is always there on the right edge. It hides while the panel is open. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="doctor-tools-panel"
        aria-label="Open clinical tools"
        className={`fixed right-0 top-32 z-30 flex flex-col items-center gap-2 rounded-l-md border border-r-0 border-outline-variant bg-surface px-2 py-4 font-label text-label-md text-on-surface shadow-md transition-colors duration-state-change hover:bg-surface-container-low ${
          open ? "hidden" : ""
        }`}
      >
        <Icon name="calculate" className="text-title-md text-primary" />
        <span className="[writing-mode:vertical-rl]">Tools</span>
      </button>

      <aside
        id="doctor-tools-panel"
        aria-label="Clinical tools"
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[380px] flex-col border-l border-outline-variant bg-surface shadow-xl transition-[transform,visibility] duration-300 ease-out ${
          open ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant p-gutter-lg">
          <div className="flex min-w-0 items-start gap-gutter-sm">
            {current && (
              <button
                type="button"
                onClick={() => setTool(null)}
                aria-label="Back to the tools"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-outline-variant text-on-surface hover:bg-surface-container-low"
              >
                <Icon name="arrow_back" className="text-title-md" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-on-surface">{current ? current.title : "Clinical tools"}</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {current ? current.blurb : "Quick calculators and reference values. They support judgement; they do not replace it."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close clinical tools"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container"
          >
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-gutter-lg">
          {current ? (
            <ToolView id={current.id} />
          ) : (
            <div className="flex flex-col gap-gutter-lg">
              <label className="flex h-10 items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
                <Icon name="search" className="text-title-md text-on-surface-variant" />
                <span className="sr-only">Search the tools</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tools"
                  className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
                />
              </label>

              {matches.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No tool matches that search.</p>}

              {groups.map((group) => {
                const items = matches.filter((t) => t.group === group);
                if (items.length === 0) return null;
                return (
                  <section key={group} className="flex flex-col gap-2">
                    <h3 className="font-label text-label-md uppercase tracking-wide text-on-surface-variant">{group}</h3>
                    <ul className="flex flex-col gap-2">
                      {items.map((t) => (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => setTool(t.id)}
                            className="flex w-full items-center gap-gutter-md rounded-md border border-outline-variant bg-surface px-gutter-md py-3 text-left hover:bg-surface-container-low"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                              <Icon name={t.icon} className="text-title-md" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-label text-label-lg text-on-surface">{t.title}</span>
                              <span className="block font-body text-body-sm text-on-surface-variant">{t.blurb}</span>
                            </span>
                            <Icon name="chevron_right" className="text-title-md text-on-surface-variant" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        <p className="border-t border-outline-variant px-gutter-lg py-gutter-sm font-body text-body-sm text-on-surface-variant">
          Check doses and results against the patient&apos;s records and current guidance before acting on them.
        </p>
      </aside>
    </>
  );
}
