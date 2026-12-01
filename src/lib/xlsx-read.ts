/**
 * Reads the first sheet of an Excel (.xlsx) file into rows of text. No library: an .xlsx file is a zip
 * archive of XML parts, and browsers can unzip the deflate parts natively. Only what patient rows need
 * is read: the sheet's cells, the shared text table, and the sheet order.
 */

const MAX_PART_BYTES = 10 * 1024 * 1024;
const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_FILE_HEADER = 0x02014b50;
const LOCAL_FILE_HEADER = 0x04034b50;

type ZipEntry = { method: number; compressedSize: number; size: number; offset: number };

const notWorkbook = () => new Error("This file is not a valid Excel workbook. Save it as .xlsx or CSV and try again.");

function centralDirectory(view: DataView): Map<string, ZipEntry> {
  let end = -1;
  for (let i = view.byteLength - 22; i >= Math.max(0, view.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === END_OF_CENTRAL_DIRECTORY) {
      end = i;
      break;
    }
  }
  if (end < 0) throw notWorkbook();

  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const entries = new Map<string, ZipEntry>();
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (p + 46 > view.byteLength || view.getUint32(p, true) !== CENTRAL_FILE_HEADER) throw notWorkbook();
    const nameLength = view.getUint16(p + 28, true);
    const name = decoder.decode(new Uint8Array(view.buffer, view.byteOffset + p + 46, nameLength));
    entries.set(name, {
      method: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      size: view.getUint32(p + 24, true),
      offset: view.getUint32(p + 42, true),
    });
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return entries;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readPart(view: DataView, entries: Map<string, ZipEntry>, name: string): Promise<string | null> {
  const entry = entries.get(name);
  if (!entry) return null;
  if (entry.size > MAX_PART_BYTES) throw new Error("A part of this workbook is too large. Split the sheet into smaller files.");
  const p = entry.offset;
  if (p + 30 > view.byteLength || view.getUint32(p, true) !== LOCAL_FILE_HEADER) throw notWorkbook();
  const start = p + 30 + view.getUint16(p + 26, true) + view.getUint16(p + 28, true);
  const data = new Uint8Array(view.buffer, view.byteOffset + start, entry.compressedSize);
  const bytes = entry.method === 0 ? data : entry.method === 8 ? await inflate(data) : null;
  if (!bytes) throw new Error("This Excel file uses a compression this reader does not support. Save it as CSV instead.");
  return new TextDecoder().decode(bytes);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return ENTITIES[e];
  });

/** Text of every <t> inside an element, joined. Rich text runs are joined in order. */
const textOf = (xml: string) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
}

/** Column letters to a zero-based index: A is 0, Z is 25, AA is 26. */
function columnIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function sheetRows(xml: string, strings: string[]): string[][] {
  const rows: string[][] = [];
  for (const row of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of row[1].matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1] ?? "";
      const body = c[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      if (!ref) continue;
      const type = /\bt="([a-zA-Z]+)"/.exec(attrs)?.[1] ?? "n";
      const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      let value: string;
      if (type === "s") value = strings[Number(raw)] ?? "";
      else if (type === "inlineStr") value = textOf(body);
      else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
      else if (type === "e") value = "";
      else value = decode(raw);
      cells[columnIndex(ref)] = value;
    }
    rows.push(Array.from(cells, (v) => v ?? ""));
  }
  return rows;
}

/** The sheet file for the first sheet in the workbook. Falls back to sheet1.xml. */
async function firstSheetPath(view: DataView, entries: Map<string, ZipEntry>): Promise<string> {
  const workbook = await readPart(view, entries, "xl/workbook.xml");
  const rels = await readPart(view, entries, "xl/_rels/workbook.xml.rels");
  const firstRid = workbook ? /<sheet\s[^>]*?r:id="([^"]+)"/.exec(workbook)?.[1] : undefined;
  if (rels && firstRid) {
    for (const rel of rels.matchAll(/<Relationship\s[^>]*>/g)) {
      const tag = rel[0];
      if (/\bId="([^"]+)"/.exec(tag)?.[1] !== firstRid) continue;
      const target = /\bTarget="([^"]+)"/.exec(tag)?.[1];
      if (target) return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    }
  }
  return "xl/worksheets/sheet1.xml";
}

/**
 * The first sheet as rows of text. Empty rows are dropped. Dates stored as Excel date numbers are kept
 * as numbers, and the patient rules read them.
 */
export async function readXlsxTable(buffer: ArrayBuffer): Promise<string[][]> {
  const view = new DataView(buffer);
  const entries = centralDirectory(view);
  const sheetPath = await firstSheetPath(view, entries);
  const sheet = await readPart(view, entries, sheetPath);
  if (sheet === null) throw notWorkbook();
  const strings = sharedStrings((await readPart(view, entries, "xl/sharedStrings.xml")) ?? "");
  return sheetRows(sheet, strings).filter((r) => r.some((c) => c.trim() !== ""));
}
