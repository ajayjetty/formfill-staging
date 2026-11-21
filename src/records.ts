/**
 * Record sources. Anything that yields rows of named values can fill a form:
 * a CSV file, a JSON file, an API call, a database query.
 *
 * Every source says where each record sits ("row 3"), so the report can point back at it.
 */
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import type { RecordRow, RecordSet } from "./model.js";

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const fieldsOf = (records: RecordRow[]): string[] => Array.from(new Set(records.flatMap((r) => Object.keys(r))));

/** Records from CSV text. The first row is the field names. Row numbers count as a spreadsheet shows them (the header is row 1). */
export function fromCsvText(text: string, source = "CSV"): RecordSet {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error(`${source} has no rows.`);
  const names = header.map((h) => h.trim());
  const empty = names.findIndex((n) => !n);
  if (empty >= 0) throw new Error(`${source}: column ${empty + 1} has no name in the first row.`);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) throw new Error(`${source}: the column name "${dup}" is used twice.`);
  const records = body.map((r) => Object.fromEntries(names.map((n, i) => [n, (r[i] ?? "").trim()])));
  return { source, fields: names, records, where: (i) => `row ${i + 2}` };
}

export async function fromCsvFile(path: string): Promise<RecordSet> {
  return fromCsvText(await readFile(path, "utf8"), basename(path));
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

export async function fromJsonFile(path: string, at?: string): Promise<RecordSet> {
  return fromJsonValue(JSON.parse(await readFile(path, "utf8")), basename(path), at);
}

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
  const rows = parseCsv(text);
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
  return { text: `${rows.map((r) => r.map(csvCell).join(",")).join("\n")}\n`, written, kept };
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
