/**
 * Patient import: reads rows copied from Excel, saved as CSV, or uploaded as .xlsx, and matches each
 * column to a patient detail. Plain functions, shared by the browser and the server.
 */

/** Most rows one import can take. Bigger lists are split into several files. */
export const IMPORT_MAX_ROWS = 500;

export const IMPORT_COLUMNS = [
  { key: "fullName", label: "Full name", aliases: ["fullname", "name", "patientname", "patient"] },
  { key: "dateOfBirth", label: "Date of birth", aliases: ["dateofbirth", "dob", "birthdate", "birthday"] },
  { key: "sex", label: "Sex", aliases: ["sex", "gender"] },
  { key: "phone", label: "Phone", aliases: ["phone", "mobile", "phonenumber", "mobilenumber", "contact"] },
  { key: "email", label: "Email", aliases: ["email", "emailaddress", "mail"] },
  { key: "bloodGroup", label: "Blood group", aliases: ["bloodgroup", "bloodtype", "blood"] },
  { key: "emergencyName", label: "Emergency contact name", aliases: ["emergencyname", "emergencycontact", "emergencycontactname"] },
  { key: "emergencyRelation", label: "Emergency contact relation", aliases: ["emergencyrelation", "emergencycontactrelation", "relation", "relationship"] },
  { key: "emergencyPhone", label: "Emergency contact phone", aliases: ["emergencyphone", "emergencycontactphone"] },
  { key: "allergies", label: "Allergies", aliases: ["allergies", "allergy"] },
  { key: "conditions", label: "Existing conditions", aliases: ["conditions", "condition", "existingconditions", "problems", "medicalconditions", "diseases"] },
] as const;

export type ImportKey = (typeof IMPORT_COLUMNS)[number]["key"];

/** Which patient detail each column of the file holds. "" means the column is ignored. */
export type ColumnMapping = (ImportKey | "")[];

/** One patient row as text, plus the sheet line it came from (line 1 is the header). */
export type ImportRow = Record<ImportKey, string> & { line: number };

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Splits pasted or CSV text into rows of cells. Cells in quotes may hold commas, tabs or line breaks,
 * which is how Excel copies a cell with a line break inside. Tabs (from Excel) and commas (from CSV) both work.
 */
export function parseTable(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.split(/\r?\n/)[0] ?? "";
  const delimiter = firstLine.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

/**
 * A first guess at which detail each column holds, from its header name ("Full name", "DOB", "Mobile"...).
 * Each detail is guessed for at most one column. Columns that match nothing are ignored.
 */
export function guessMapping(header: string[]): ColumnMapping {
  const taken = new Set<ImportKey>();
  return header.map((cell) => {
    const name = normalise(cell);
    if (!name) return "";
    const col = IMPORT_COLUMNS.find((c) => !taken.has(c.key) && ([normalise(c.label), normalise(c.key), ...c.aliases] as string[]).includes(name));
    if (!col) return "";
    taken.add(col.key);
    return col.key;
  });
}

/** Up to two example values from a column, to help the person choose its match. */
export function exampleValues(table: string[][], column: number): string[] {
  return table
    .slice(1)
    .map((row) => (row[column] ?? "").trim())
    .filter(Boolean)
    .slice(0, 2);
}

/**
 * Builds patient rows from a table and the mapping the person chose. The first row is the header.
 * Refuses a mapping with no Full name, or with one detail matched to two columns.
 */
export function buildRows(table: string[][], mapping: ColumnMapping): { ok: true; rows: ImportRow[] } | { ok: false; error: string } {
  if (table.length < 2) return { ok: false, error: "There are no patient rows under the header." };
  if (!mapping.includes("fullName")) return { ok: false, error: "Match one column to Full name. It is required." };
  const counts = new Map<ImportKey, number>();
  for (const key of mapping) if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  const twice = [...counts.entries()].find(([, n]) => n > 1);
  if (twice) {
    const label = IMPORT_COLUMNS.find((c) => c.key === twice[0])?.label ?? twice[0];
    return { ok: false, error: `Two columns are matched to ${label}. Keep only one.` };
  }

  const data = table
    .slice(1)
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (data.length === 0) return { ok: false, error: "There are no patient rows under the header." };
  if (data.length > IMPORT_MAX_ROWS) {
    return { ok: false, error: `Import up to ${IMPORT_MAX_ROWS} patients at a time. Split the list into smaller parts.` };
  }

  const rows = data.map(({ cells, line }) => {
    const row = { line } as ImportRow;
    for (const col of IMPORT_COLUMNS) row[col.key] = "";
    mapping.forEach((key, index) => {
      if (key) row[key] = (cells[index] ?? "").trim();
    });
    return row;
  });
  return { ok: true, rows };
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A date of birth as YYYY-MM-DD. Accepts 1990-05-12, 12/05/1990 (day first), 12-05-1990, 12-May-1990,
 * and the date number Excel stores for a date cell. Empty is allowed. Returns an error when the text
 * is not a real date.
 */
export function parseImportDate(text: string): { value: string } | { error: string } {
  const v = text.trim();
  if (!v) return { value: "" };
  // Excel stores dates as day numbers counted from 30 Dec 1899. Numbers this large are dates, not years.
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const serial = Number(v);
    if (serial >= 10000 && serial <= 73000) {
      return { value: new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000).toISOString().slice(0, 10) };
    }
  }
  let y: number;
  let m: number;
  let d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (match) {
    y = Number(match[1]);
    m = Number(match[2]);
    d = Number(match[3]);
  } else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v))) {
    d = Number(match[1]);
    m = Number(match[2]);
    y = Number(match[3]);
  } else if ((match = /^(\d{1,2})[\s-]([A-Za-z]{3,})[\s-](\d{4})$/.exec(v)) && MONTHS[match[2].slice(0, 3).toLowerCase()]) {
    d = Number(match[1]);
    m = MONTHS[match[2].slice(0, 3).toLowerCase()];
    y = Number(match[3]);
  } else {
    return { error: "Date of birth should look like 1990-05-12 or 12/05/1990." };
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return { error: "That date of birth does not exist." };
  }
  return { value: `${y}-${pad(m)}-${pad(d)}` };
}

/** Male, Female, Other or Unknown, from what people type. Empty means not recorded. Null means not understood. */
export function parseImportSex(text: string): string | null {
  const v = text.trim().toLowerCase();
  if (!v || ["unknown", "not sure", "prefer not to say", "not recorded"].includes(v)) return "UNKNOWN";
  if (v === "m" || v === "male") return "MALE";
  if (v === "f" || v === "female") return "FEMALE";
  if (v === "o" || v === "other") return "OTHER";
  return null;
}
