/**
 * Record sources. Anything that yields rows of named values can fill a form:
 * a CSV file, a JSON file, an API call, a database query.
 *
 * Every source says where each record sits ("row 3"), so the report can point back at it.
 */
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import type { RecordRow, RecordSet } from "./model.js";

/**
 * RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. Each row carries
 * its row number as a spreadsheet shows them.
 *
 * Reports used to say "row i + 2", which is only true when every row is one line and no line is blank.
 * A blank line (dropped) or a quoted cell spanning two lines shifted every later number, so a report
 * named the wrong row. Counting "\n" in the text afterwards would be wrong too (a break inside quotes
 * is not a new row, and "\r\n" is one break), so the row is counted here, as the text is read.
 *
 * It then counted the file's lines, breaks inside quotes included. Excel and Numbers do not: a cell
 * holding "Suite 200\nFloor 3" is one row on screen, so every later record came out one row too high
 * and a report sent the person to a different record. Only a break outside quotes counts as a row;
 * a blank line still counts, because a spreadsheet shows it as an empty row.
 */
export function parseCsvRows(text: string): CsvRow[] {
  const rows: CsvRow[] = [];
  const reader = csvReader((row) => rows.push(row));
  reader.push(text);
  reader.end();
  return rows;
}

type CsvRow = { cells: string[]; line: number };

/** Reads CSV handed over in pieces of any size, and gives each row as soon as it is whole. Every CSV is read by this, in one piece or many. */
function csvReader(give: (row: CsvRow) => void): { push(text: string): void; end(): void } {
  let row: string[] = [], cell = "", quoted = false, line = 1, first = true;
  // What the last letter was, when the next one decides what it meant: a quote inside quotes, or a carriage return.
  let afterQuote = false, afterReturn = false;
  const endRow = () => {
    row.push(cell); cell = "";
    if (row.some((c) => c.trim() !== "")) give({ cells: row, line });
    row = []; line++;
  };
  return {
    push(text) {
      const src = first ? text.replace(/^\uFEFF/, "") : text;
      if (text) first = false;
      // Text that was saved in another encoding arrives with lost letters in it. Filled on, they would be printed on a form.
      if (/[\uFFFD\u0000]/.test(src)) throw new Error("This CSV is not saved as UTF-8, so some of its letters are lost. In Excel, save it as \"CSV UTF-8\".");
      for (let i = 0; i < src.length; i++) {
        const ch = src[i]!;
        if (afterReturn) { afterReturn = false; if (ch === "\n") continue; }
        if (afterQuote) { afterQuote = false; if (ch === '"') { cell += '"'; continue; } quoted = false; }
        if (quoted && ch === '"') afterQuote = true;
        else if (!quoted && ch === '"' && cell === "") quoted = true;
        else if (!quoted && ch === ",") { row.push(cell); cell = ""; }
        else if (!quoted && (ch === "\n" || ch === "\r")) { afterReturn = ch === "\r"; endRow(); }
        else {
          // Ordinary letters are taken as one run, up to the next letter that could mean something.
          const next = quoted ? /"/g : /[",\r\n]/g;
          next.lastIndex = i + 1;
          const stop = next.exec(src)?.index ?? src.length;
          cell += src.slice(i, stop);
          i = stop - 1;
        }
      }
    },
    end() {
      // A quote that never closes swallows every row after it into one cell.
      if (quoted && !afterQuote) throw new Error(`Row ${line} of this CSV opens a quote (") that never closes, so the rows after it cannot be told apart.`);
      if (cell !== "" || row.length) endRow();
    },
  };
}

/** RFC 4180 CSV as plain rows of cells. Blank rows are dropped. */
export function parseCsv(text: string): string[][] {
  return parseCsvRows(text).map((r) => r.cells);
}

const fieldsOf = (records: RecordRow[]): string[] => Array.from(new Set(records.flatMap((r) => Object.keys(r))));

/** The columns the first row names, checked. */
function columnsOf(header: CsvRow, source: string): string[] {
  const names = header.cells.map((h) => h.trim());
  if (names.length === 1 && /[;\t]/.test(names[0]!)) throw new Error(`${source}: the columns are separated by ${names[0]!.includes("\t") ? "tabs" : "semicolons"}. Save the file with commas between columns.`);
  const empty = names.findIndex((n) => !n);
  if (empty >= 0) throw new Error(`${source}: column ${empty + 1} has no name in the first row.`);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) throw new Error(`${source}: the column name "${dup}" is used twice.`);
  return names;
}

/** One row as a record. A row with more cells than columns has nowhere to put them: the file is refused and the row is named. */
function recordOf(names: string[], row: CsvRow, source: string): RecordRow {
  if (row.cells.length > names.length && row.cells.slice(names.length).some((c) => c.trim() !== "")) throw new Error(`${source}: row ${row.line} has ${row.cells.length} cells but the first row names only ${names.length} columns.`);
  return Object.fromEntries(names.map((n, i) => [n, (row.cells[i] ?? "").trim()]));
}

/** Records from CSV text. The first row is the field names. Row numbers count rows as a spreadsheet shows them (the header is row 1): a blank row counts, and a cell spanning lines is still one row. A row with more cells than columns is refused. */
export function fromCsvText(text: string, source = "CSV"): RecordSet {
  const [first, ...body] = parseCsvRows(text);
  if (!first) throw new Error(`${source} has no rows.`);
  const names = columnsOf(first, source);
  return { source, fields: names, records: body.map((r) => recordOf(names, r, source)), where: (i) => `row ${body[i]?.line ?? i + 2}` };
}

/** The rows of a CSV file, read a piece at a time. */
async function* csvRows(path: string): AsyncGenerator<CsvRow> {
  const ready: CsvRow[] = [];
  const reader = csvReader((row) => ready.push(row));
  let decoder: TextDecoder | undefined;
  for await (const chunk of createReadStream(path, { highWaterMark: 1 << 20 }) as AsyncIterable<Buffer>) {
    // Excel's "Unicode text" is UTF-16 and says so in its first two bytes.
    decoder ??= new TextDecoder(chunk[0] === 0xff && chunk[1] === 0xfe ? "utf-16le" : chunk[0] === 0xfe && chunk[1] === 0xff ? "utf-16be" : "utf-8");
    reader.push(decoder.decode(chunk, { stream: true }));
    yield* ready.splice(0);
  }
  reader.push(decoder?.decode() ?? "");
  reader.end();
  yield* ready;
}

/** The records of a CSV file one at a time, each with its row number, for a file too large to hold. Nothing but the piece being read is kept. */
export async function* eachCsvRecord(path: string): AsyncGenerator<{ record: RecordRow; where: string }> {
  const source = basename(path);
  let names: string[] | undefined;
  for await (const row of csvRows(path)) {
    if (names) yield { record: recordOf(names, row, source), where: `row ${row.line}` };
    else names = columnsOf(row, source);
  }
  if (!names) throw new Error(`${source} has no rows.`);
}

/** Records from a CSV file. The first row is the field names. The file is read a piece at a time; its records are all held. */
export async function fromCsvFile(path: string): Promise<RecordSet> {
  const source = basename(path), records: RecordRow[] = [], lines: number[] = [];
  let names: string[] | undefined;
  for await (const row of csvRows(path)) {
    if (names) { records.push(recordOf(names, row, source)); lines.push(row.line); }
    else names = columnsOf(row, source);
  }
  if (!names) throw new Error(`${source} has no rows.`);
  return { source, fields: names, records, where: (i) => `row ${lines[i] ?? i + 2}` };
}

/** Follow "data.items" into a value. An empty path is the value itself. */
function dig(value: unknown, path?: string): unknown {
  let at = value;
  for (const key of (path ?? "").split(".").filter(Boolean)) {
    if (!at || typeof at !== "object") return undefined;
    at = (at as Record<string, unknown>)[key];
  }
  return at;
}

/** Nested objects are flattened with dots ("address.city"); lists are joined with ", ". */
function flatten(obj: unknown, prefix = "", out: RecordRow = {}): RecordRow {
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) out[key] = v.every((x) => x === null || typeof x !== "object") ? v.join(", ") : JSON.stringify(v);
    else if (v && typeof v === "object") flatten(v, key, out);
    else out[key] = v as RecordRow[string];
  }
  return out;
}

/** Records from a parsed JSON value: a list of objects, one object, or a list found at `path` inside it. */
export function fromJsonValue(value: unknown, source = "JSON", path?: string): RecordSet {
  const at = dig(value, path);
  const list = Array.isArray(at) ? at : at && typeof at === "object" ? [at] : null;
  if (!list) throw new Error(`${source}: expected a list of records${path ? ` at "${path}"` : ""}.`);
  const records = list.map((r) => flatten(r));
  return { source, fields: fieldsOf(records), records, where: (i) => `item ${i + 1}` };
}

/** Records from a JSON file: a list of objects, or a list found at a path inside it. */
export async function fromJsonFile(path: string, at?: string): Promise<RecordSet> {
  return fromJsonValue(JSON.parse(await readFile(path, "utf8")), basename(path), at);
}

/** An API call that answers with JSON: the address, your own headers, and where the list of records sits in the answer. */
export type ApiSource = {
  url: string;
  method?: "GET" | "POST";
  /** Request headers. Take secrets from your environment; nothing here is stored by FormFill. */
  headers?: Record<string, string>;
  body?: unknown;
  /** Where the list of records sits in the response ("data.items"). */
  path?: string;
  timeoutMs?: number;
};

/** Records from an API call that answers with JSON. */
export async function fromApi(api: ApiSource): Promise<RecordSet> {
  const method = api.method ?? "GET";
  const res = await fetch(api.url, {
    method,
    headers: { accept: "application/json", ...(api.body !== undefined ? { "content-type": "application/json" } : {}), ...api.headers },
    ...(api.body !== undefined ? { body: JSON.stringify(api.body) } : {}),
    signal: AbortSignal.timeout(api.timeoutMs ?? 30_000),
  });
  // The query string can carry a key, so it is never repeated in a source line or an error.
  const shown = `${method} ${api.url.split("?")[0]}`;
  if (!res.ok) throw new Error(`${shown} answered ${res.status}.`);
  return fromJsonValue(await res.json(), shown, api.path);
}

/**
 * Records from a database, through whatever driver you already use: pass a function that runs your
 * query and returns its rows. `key` names the column that identifies a row, for the report.
 *
 *   fromQuery(() => pool.query("select * from clients").then((r) => r.rows), { source: "clients table", key: "id" })
 */
export async function fromQuery(run: () => Promise<RecordRow[]> | RecordRow[], opts: { source: string; key?: string }): Promise<RecordSet> {
  const records = (await run()).map((r) => ({ ...r }));
  const key = opts.key;
  return {
    source: opts.source, fields: fieldsOf(records), records,
    where: (i) => (key && records[i]?.[key] != null ? `${key} ${records[i][key]}` : `row ${i + 1}`),
  };
}

/** Records from a SQLite file, read-only, with Node's built-in driver (no extra package). */
export async function fromSqlite(file: string, sql: string, opts: { key?: string } = {}): Promise<RecordSet> {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db.prepare(sql).all() as RecordRow[];
    return fromQuery(() => rows, { source: `${basename(file)}: ${sql}`, key: opts.key });
  } finally {
    db.close();
  }
}

/** Every row of one SQLite table. The table name must be a plain name, so it can never carry SQL of its own. */
export async function fromSqliteTable(file: string, table: string, opts: { key?: string } = {}): Promise<RecordSet> {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) throw new Error(`"${table}" is not a plain table name.`);
  const set = await fromSqlite(file, `select * from "${table}"`, opts);
  return { ...set, source: `${basename(file)}, table ${table}` };
}

const csvCell = (v: string): string => (/[",\n\r]/.test(v) || v !== v.trim() ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * CSV text with some cells of one record changed: for saving back a value a person typed in.
 * Only cells that are empty are written; a value already there is never replaced. A field the file
 * has no column for is refused. `index` counts records from 0 (the header is not a record).
 */
export function csvWithValues(text: string, index: number, values: Record<string, string>): { text: string; written: string[]; kept: string[] } {
  const read = parseCsvRows(text);
  const rows = read.map((r) => r.cells);
  const header = rows[0]?.map((h) => h.trim()) ?? [];
  const row = rows[index + 1];
  if (!row) throw new Error(`There is no record ${index + 1} in this CSV.`);
  const written: string[] = [], kept: string[] = [];
  for (const [field, value] of Object.entries(values)) {
    const col = header.indexOf(field);
    if (col < 0) throw new Error(`This CSV has no column "${field}".`);
    if ((row[col] ?? "").trim()) { kept.push(field); continue; }
    while (row.length <= col) row.push("");
    row[col] = value;
    written.push(field);
  }
  // Blank rows are written back where they were, so every record keeps the row number its earlier reports name.
  const lines: string[] = [];
  for (const r of read) { while (lines.length < r.line - 1) lines.push(""); lines.push(r.cells.map(csvCell).join(",")); }
  return { text: `${lines.join("\n")}\n`, written, kept };
}

/** The same for a JSON list of records (at `path` when the list sits inside an object). Only empty or absent fields are written. */
export function jsonWithValues(value: unknown, index: number, values: Record<string, string>, path?: string): { value: unknown; written: string[]; kept: string[] } {
  const copy = structuredClone(value);
  const at = dig(copy, path);
  const list = Array.isArray(at) ? at : at && typeof at === "object" ? [at] : null;
  const record = list?.[index] as Record<string, unknown> | undefined;
  if (!record || typeof record !== "object") throw new Error(`There is no record ${index + 1} in this JSON.`);
  const written: string[] = [], kept: string[] = [];
  for (const [field, v] of Object.entries(values)) {
    if (field.includes(".")) throw new Error(`"${field}" is inside another object; save it by hand.`);
    if (String(record[field] ?? "").trim()) { kept.push(field); continue; }
    record[field] = v;
    written.push(field);
  }
  return { value: copy, written, kept };
}

/**
 * Records from two sources joined on a shared key: a people list and an orders list, say. Each record
 * of the first takes the fields of the one record of the second that has the same key. The first
 * source's own fields always win. A record with no match, or with several, takes nothing from the
 * second and is named in `unmatched`, so a wrong join is seen and never guessed.
 */
export function joinRecordSets(a: RecordSet, b: RecordSet, key: string): RecordSet & { unmatched: string[] } {
  if (!a.fields.includes(key) || !b.fields.includes(key)) throw new Error(`Both sources need the field "${key}" to be joined on it.`);
  const byKey = new Map<string, RecordRow[]>();
  for (const r of b.records) { const k = String(r[key] ?? "").trim(); if (k) byKey.set(k, [...(byKey.get(k) ?? []), r]); }
  const unmatched: string[] = [];
  const records = a.records.map((r, i) => {
    const hits = byKey.get(String(r[key] ?? "").trim()) ?? [];
    if (hits.length !== 1) { unmatched.push(`${a.where(i)}: ${hits.length ? `${hits.length} records` : "no record"} in ${b.source} with ${key} "${String(r[key] ?? "")}"`); return { ...r }; }
    return { ...hits[0], ...r };
  });
  return { source: `${a.source} with ${b.source} (joined on ${key})`, fields: Array.from(new Set([...a.fields, ...b.fields])), records, where: a.where, unmatched };
}

/**
 * Records from an Excel workbook (.xlsx): the first sheet, or the one named. The first row is the
 * field names. Text is read as text, numbers as numbers (to the fifteen digits Excel keeps). A cell
 * Excel shows as a date is read as a day, 2027-01-15. A time of day, and how a number is shown (its
 * currency, its leading zeros), are not read. A cell holding an error is read as empty.
 */
export async function fromXlsxFile(path: string, opts: { sheet?: string } = {}): Promise<RecordSet> {
  const { default: PizZip } = await import("pizzip");
  const zip = new PizZip(await readFile(path));
  const text = (name: string): string => zip.file(name)?.asText() ?? "";
  const un = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (m, h: string, d: string) => { const n = h ? parseInt(h, 16) : Number(d); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m; }).replace(/&amp;/g, "&");
  const book = text("xl/workbook.xml");
  if (!book) throw new Error(`${basename(path)} is not an Excel .xlsx workbook.`);
  const sheets = Array.from(book.matchAll(/<sheet\b[^>]*\bname="([^"]*)"[^>]*\br:id="([^"]*)"/g), (m) => ({ name: un(m[1]), rid: m[2] }));
  const want = opts.sheet ? sheets.find((s) => s.name === opts.sheet) : sheets[0];
  if (!want) throw new Error(opts.sheet ? `${basename(path)} has no sheet "${opts.sheet}". It has: ${sheets.map((s) => s.name).join(", ")}.` : `${basename(path)} has no sheets.`);
  const target = new RegExp(`<Relationship\\b[^>]*\\bId="${want.rid}"[^>]*\\bTarget="([^"]*)"|<Relationship\\b[^>]*\\bTarget="([^"]*)"[^>]*\\bId="${want.rid}"`).exec(text("xl/_rels/workbook.xml.rels"));
  const sheetXml = text(`xl/${(target?.[1] ?? target?.[2] ?? "worksheets/sheet1.xml").replace(/^\/?xl\//, "").replace(/^\//, "")}`);
  const shared = Array.from(text("xl/sharedStrings.xml").matchAll(/<si\s*\/>|<si\b[^>]*>([\s\S]*?)<\/si>/g), (m) => un(Array.from((m[1] ?? "").replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g), (t) => t[1]).join("")));
  const col = (ref: string): number => ref.replace(/\d+/g, "").split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  // Which cell styles show a date: Excel's own date formats, and custom ones that name a day or a year.
  const styles = text("xl/styles.xml");
  const custom = new Map(Array.from(styles.matchAll(/<numFmt\b[^>]*\bnumFmtId="(\d+)"[^>]*\bformatCode="([^"]*)"/g), (m) => [Number(m[1]), un(m[2]!)]));
  const isDate = (id: number): boolean => (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) || /[dy]/i.test((custom.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""));
  const dateStyle = Array.from((/<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? "").matchAll(/<xf\b[^>]*?\bnumFmtId="(\d+)"/g), (m) => isDate(Number(m[1])));
  const from1904 = /<workbookPr\b[^>]*\bdate1904="(?:1|true)"/.test(book);
  const number = (v: string, style: number): string => {
    const n = Number(v);
    if (!v.trim() || !Number.isFinite(n)) return v;
    // Excel counts a 29 February 1900 that never was, so days before March 1900 are one off and are left as numbers.
    if (dateStyle[style] && n >= (from1904 ? 1 : 61) && n < 2958466) return new Date(Date.UTC(from1904 ? 1904 : 1899, from1904 ? 0 : 11, from1904 ? 1 : 30) + Math.floor(n) * 86_400_000).toISOString().slice(0, 10);
    const plain = Number(n.toPrecision(15));
    return Math.abs(plain) >= 1e21 || (plain !== 0 && Math.abs(plain) < 1e-6) ? plain.toFixed(Math.abs(plain) < 1 ? 15 : 0).replace(/(\.\d*?)0+$/, "$1") : String(plain);
  };
  const rows: Array<{ cells: string[]; line: number }> = [];
  for (const r of sheetXml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    for (const c of (r[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
      const type = /\bt="([^"]*)"/.exec(c[1])?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? "")?.[1] ?? "";
      const value = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? un(Array.from((c[2] ?? "").matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g), (t) => t[1]).join("")) : type === "b" ? (v === "1" ? "yes" : "no") : type === "e" ? "" : type === "str" || type === "d" ? un(v) : number(un(v), Number(/\bs="(\d+)"/.exec(c[1]!)?.[1] ?? -1));
      row[ref ? col(ref) : row.length] = value;
    }
    rows.push({ cells: Array.from(row, (x) => x ?? ""), line: Number(/\br="(\d+)"/.exec(r[1]!)?.[1]) || (rows.at(-1)?.line ?? 0) + 1 });
  }
  const filled = rows.filter((r) => r.cells.some((x) => x.trim()));
  if (!filled.length) throw new Error(`The sheet "${want.name}" of ${basename(path)} is empty.`);
  const names = filled[0]!.cells.map((h) => h.trim());
  const dup = names.find((n, i) => n && names.indexOf(n) !== i);
  if (dup) throw new Error(`${basename(path)}: the column name "${dup}" is used twice.`);
  const records = filled.slice(1).map((r) => Object.fromEntries(names.map((n, i) => [n, (r.cells[i] ?? "").trim()]).filter(([n]) => n)));
  return { source: `${basename(path)}, sheet ${want.name}`, fields: names.filter(Boolean), records, where: (i) => `row ${filled[i + 1]?.line ?? i + 2}` };
}

/**
 * One record from a FHIR R4 Bundle that holds a Patient and, optionally, a Coverage: the handful of
 * plain facts a referral or an authorization form asks for. For synthetic or your own data; FormFill is
 * not certified for healthcare and reads nothing but these two resource kinds.
 *
 * Fields: patient_name, given_name, family_name, date_of_birth, sex, patient_id, phone, email,
 * address, city, postcode, insurer, policy_number, plan.
 */
export function fromFhirBundle(bundle: unknown, source = "FHIR bundle"): RecordSet {
  const b = (bundle ?? {}) as { resourceType?: string; entry?: Array<{ resource?: Record<string, any> }> };
  const resources = b.resourceType === "Bundle" ? (b.entry ?? []).map((e) => e.resource ?? {}) : [b as Record<string, any>];
  const patients = resources.filter((r) => r.resourceType === "Patient");
  if (!patients.length) throw new Error(`${source} holds no Patient.`);
  const text = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
  const records = patients.map((p) => {
    const name = (p.name ?? []).find((n: any) => n.use === "official") ?? (p.name ?? [])[0] ?? {};
    const given = (name.given ?? []).map(text).filter(Boolean).join(" ");
    const family = text(name.family);
    const tel = (system: string) => text((p.telecom ?? []).find((t: any) => t.system === system)?.value);
    const addr = (p.address ?? [])[0] ?? {};
    // The Coverage that names this patient as its beneficiary, when the bundle has one.
    const cov = resources.find((r) => r.resourceType === "Coverage" && [`Patient/${p.id}`, p.id].includes(text(r.beneficiary?.reference))) ?? {};
    const row: RecordRow = {
      patient_name: text(name.text) || [given, family].filter(Boolean).join(" "), given_name: given, family_name: family,
      date_of_birth: text(p.birthDate), sex: text(p.gender), patient_id: text((p.identifier ?? [])[0]?.value) || text(p.id),
      phone: tel("phone"), email: tel("email"),
      address: (addr.line ?? []).map(text).filter(Boolean).join(", "), city: text(addr.city), postcode: text(addr.postalCode),
      insurer: text((cov.payor ?? [])[0]?.display), policy_number: text(cov.subscriberId), plan: text((cov.class ?? []).find((c: any) => c.type?.coding?.some((x: any) => x.code === "plan"))?.name),
    };
    return row;
  });
  const ids = patients.map((p) => text(p.id));
  return { source, fields: Object.keys(records[0]), records, where: (i) => (ids[i] ? `Patient ${ids[i]}` : `patient ${i + 1}`) };
}

/** The one record a fill is for: by position (0 is the first), or by a field's value. */
export function pickRecord(set: RecordSet, pick: number | { field: string; equals: string }): { record: RecordRow; index: number } {
  if (typeof pick === "number") {
    const record = set.records[pick];
    if (!record) throw new Error(`${set.source} has ${set.records.length} record${set.records.length === 1 ? "" : "s"}; there is no record ${pick + 1}.`);
    return { record, index: pick };
  }
  const hits = set.records.map((r, i) => ({ r, i })).filter((x) => String(x.r[pick.field] ?? "").trim() === pick.equals.trim());
  if (!hits.length) throw new Error(`No record in ${set.source} has ${pick.field} = "${pick.equals}".`);
  if (hits.length > 1) throw new Error(`${hits.length} records in ${set.source} have ${pick.field} = "${pick.equals}". Pick one by its position.`);
  return { record: hits[0].r, index: hits[0].i };
}
