"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Icon } from "./ui";
import { useToast } from "@/components/toast";
import { buildRows, exampleValues, guessMapping, IMPORT_COLUMNS, parseTable, type ColumnMapping, type ImportKey, type ImportRow } from "@/lib/patient-import";
import { readXlsxTable } from "@/lib/xlsx-read";
import type { ImportSummary } from "@/lib/patient-import-run";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

const STATUS_TEXT: Record<ImportSummary["results"][number]["status"], string> = {
  ready: "Ready",
  imported: "Imported",
  duplicate: "Skipped",
  error: "Fix this row",
};

/**
 * Brings many patients in at once: paste rows from Excel, or upload an Excel (.xlsx) or CSV file.
 * The columns are matched to patient details automatically, and the person can change any match.
 * Every row is checked before anything is saved. Duplicates and bad rows are listed, not saved.
 */
export default function PatientImportDialog({ onClose, onImported }: { onClose: () => void; onImported: (count: number) => void }) {
  const [source, setSource] = useState<"paste" | "file">("paste");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>([]);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const columnCount = table ? Math.max(...table.map((r) => r.length)) : 0;
  const header = (index: number) => (table?.[0]?.[index] ?? "").trim();

  const clearResults = () => {
    setRows(null);
    setSummary(null);
    setError(null);
  };

  /** Takes a read table and suggests the column matches. The person can change them next. */
  const loadTable = (t: string[][]) => {
    const cols = Math.max(...t.map((r) => r.length));
    const headerRow = Array.from({ length: cols }, (_, i) => t[0]?.[i] ?? "");
    setTable(t);
    setMapping(guessMapping(headerRow));
    clearResults();
  };

  const readPaste = () => {
    const t = parseTable(text);
    if (t.length < 2) {
      toast.error("Copy the header row and at least one patient row, then try again.");
      return;
    }
    loadTable(t);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    if (!/\.(xlsx|csv|tsv|txt)$/i.test(file.name)) {
      setTable(null);
      setError("Upload an Excel (.xlsx) or CSV file. For an older .xls file, save it as .xlsx first.");
      return;
    }
    setBusy(true);
    try {
      const t = /\.xlsx$/i.test(file.name) ? await readXlsxTable(await file.arrayBuffer()) : parseTable(await file.text());
      if (t.length < 2) {
        setTable(null);
        setError("The file needs a header row and at least one patient row.");
        return;
      }
      loadTable(t);
    } catch (err) {
      setTable(null);
      setError(err instanceof Error ? err.message : "Could not read this file.");
    } finally {
      setBusy(false);
    }
  };

  /** Puts a detail into the chosen column. If another column held it, that column is cleared. */
  const setColumn = (index: number, key: ImportKey | "") => {
    setMapping((list) => list.map((k, i) => (i === index ? key : key && k === key ? "" : k)));
    clearResults();
  };

  const send = async (batch: ImportRow[], commit: boolean): Promise<ImportSummary> => {
    const res = await fetch("/api/patients/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: batch, commit }),
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.error ?? "Could not check the rows. Try again.");
    return body as ImportSummary;
  };

  const check = async () => {
    if (!table) return;
    const built = buildRows(table, mapping);
    if (!built.ok) {
      toast.error(built.error);
      return;
    }
    setBusy(true);
    try {
      setSummary(await send(built.rows, false));
      setRows(built.rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not check the rows. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const importReady = async () => {
    if (!rows) return;
    setBusy(true);
    try {
      const result = await send(rows, true);
      setSummary(result);
      if (result.imported > 0) onImported(result.imported);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not import the patients. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const hasName = mapping.includes("fullName");
  const done = summary !== null && summary.imported > 0 && summary.ready === 0;
  const step: "input" | "map" | "results" = !table ? "input" : summary ? "results" : "map";
  const dataRows = table ? table.length - 1 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-gutter-md" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="import-title" className="card-shadow flex max-h-[92vh] w-full max-w-3xl flex-col gap-gutter-md overflow-y-auto rounded-lg bg-surface p-gutter-lg">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="import-title" className="font-title text-title-lg text-on-surface">
              Import patients
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {step === "input" && "Add many patients at once from an Excel sheet."}
              {step === "map" && `${dataRows} ${dataRows === 1 ? "row" : "rows"} found. Check that each column is matched to the right detail.`}
              {step === "results" && "Review the rows, then import."}
            </p>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-sm p-1 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50">
            <Icon name="close" className="text-title-lg" />
          </button>
        </div>

        {step === "input" && (
          <>
            <ol className="flex list-decimal flex-col gap-1 pl-gutter-lg font-body text-body-md text-on-surface">
              <li>
                Download the <a href="/samples/swwasth-patients-sample.xlsx" download className="text-primary underline underline-offset-4">sample Excel sheet</a> (or{" "}
                <a href="/samples/swwasth-patients-sample.csv" download className="text-primary underline underline-offset-4">sample CSV</a>). Keep the header row and add one patient per row.
              </li>
              <li>Upload the Excel file, or copy the rows from Excel and paste them below.</li>
              <li>Check that each column is matched to the right detail, then check the rows and import.</li>
            </ol>

            <div role="tablist" aria-label="How to add the rows" className="flex gap-1 border-b border-outline-variant">
              {(
                [
                  ["paste", "Paste from Excel"],
                  ["file", "Upload Excel or CSV"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={source === id}
                  disabled={busy}
                  onClick={() => {
                    setSource(id);
                    setError(null);
                  }}
                  className={`border-b-2 px-gutter-md py-2 font-label text-label-lg ${source === id ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {source === "paste" ? (
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Paste the rows here (with the header row)
                <textarea
                  rows={8}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={"Full name\tDate of birth\tSex\tPhone\tEmail\t...\nAsha Rao\t1990-05-12\tFemale\t+91 98765 43210\tasha@example.com\t..."}
                  className={`${input} font-mono text-mono-md`}
                />
              </label>
            ) : (
              <label className="flex flex-col gap-2 font-label text-label-lg text-on-surface">
                Excel (.xlsx) or CSV file
                <input type="file" accept=".xlsx,.csv,.tsv,.txt" disabled={busy} onChange={onFile} className="font-body text-body-md" />
                {fileName && <span className="font-body text-body-sm text-on-surface-variant">Chosen: {fileName}</span>}
              </label>
            )}

            <p className="font-body text-body-sm text-on-surface-variant">
              Phone numbers without a country code are read as India (+91). Use +, then the country code, for any other country.
            </p>

            <div className="flex justify-end gap-gutter-sm">
              {source === "paste" && (
                <button type="button" disabled={!text.trim()} onClick={readPaste} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                  Next: match columns
                  <Icon name="arrow_forward" className="text-title-md" />
                </button>
              )}
            </div>
          </>
        )}

        {step === "map" && table && (
          <>
            <p className="font-body text-body-md text-on-surface-variant">
              We guessed which detail each column holds. If a match is wrong, change it. Columns set to Ignore are not imported.
            </p>
            <div className="max-h-[50vh] overflow-auto rounded-md border border-outline-variant">
              <table className="w-full min-w-[520px] border-collapse text-left font-body text-body-sm">
                <thead className="sticky top-0 bg-surface-container-low">
                  <tr>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Column in your file</th>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Example values</th>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Goes into</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: columnCount }, (_, i) => (
                    <tr key={i} className="border-t border-outline-variant align-middle">
                      <td className="px-gutter-sm py-2 font-label text-label-lg text-on-surface">{header(i) || `Column ${i + 1}`}</td>
                      <td className="px-gutter-sm py-2 text-on-surface-variant">{exampleValues(table, i).join(", ") || "–"}</td>
                      <td className="px-gutter-sm py-2">
                        <select
                          aria-label={`Detail for column ${header(i) || i + 1}`}
                          value={mapping[i] ?? ""}
                          disabled={busy}
                          onChange={(e) => setColumn(i, e.target.value as ImportKey | "")}
                          className={`${input} py-2`}
                        >
                          <option value="">Ignore this column</option>
                          {IMPORT_COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                              {c.key === "fullName" ? " (required)" : ""}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!hasName && (
              <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                Match one column to Full name. It is required.
              </p>
            )}

            <div className="flex flex-wrap justify-between gap-gutter-sm">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTable(null);
                  clearResults();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
              >
                <Icon name="arrow_back" className="text-title-md" />
                Back
              </button>
              <button type="button" disabled={busy || !hasName} onClick={check} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                <Icon name="check" className="text-title-md" />
                {busy ? "Checking…" : "Check rows"}
              </button>
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
            {error}
          </p>
        )}

        {step === "results" && summary && (
          <section aria-label="Import results" className="flex flex-col gap-gutter-sm">
            <p className="font-title text-title-md text-on-surface">
              {done
                ? `Imported ${summary.imported} ${summary.imported === 1 ? "patient" : "patients"}.`
                : `${summary.ready} ready · ${summary.duplicate} skipped as duplicates · ${summary.error} need fixing`}
              {summary.imported > 0 && !done ? ` · ${summary.imported} imported` : ""}
            </p>
            <div className="max-h-72 overflow-auto rounded-md border border-outline-variant">
              <table className="w-full min-w-[480px] border-collapse text-left font-body text-body-sm">
                <thead className="sticky top-0 bg-surface-container-low">
                  <tr>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Row</th>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Name</th>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Status</th>
                    <th className="px-gutter-sm py-2 font-label text-label-md text-on-surface-variant">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.results.map((r) => (
                    <tr key={r.line} className="border-t border-outline-variant align-top">
                      <td className="px-gutter-sm py-2 tabular-nums">{r.line}</td>
                      <td className="px-gutter-sm py-2 text-on-surface">{r.name || "–"}</td>
                      <td className={`px-gutter-sm py-2 font-label ${r.status === "error" ? "text-error" : r.status === "duplicate" ? "text-warning" : "text-success"}`}>{STATUS_TEXT[r.status]}</td>
                      <td className="px-gutter-sm py-2 text-on-surface-variant">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="flex flex-wrap justify-end gap-gutter-sm">
          {step === "results" && !done && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setSummary(null);
                setRows(null);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
            >
              <Icon name="arrow_back" className="text-title-md" />
              Change columns
            </button>
          )}
          <button type="button" disabled={busy} onClick={onClose} className="rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
            {done ? "Close" : "Cancel"}
          </button>
          {step === "results" && !done && rows && summary && summary.ready > 0 && (
            <button type="button" disabled={busy} onClick={importReady} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              <Icon name="person_add" className="text-title-md" />
              {busy ? "Importing…" : `Import ${summary.ready} ${summary.ready === 1 ? "patient" : "patients"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
