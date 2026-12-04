/**
 * The form filler tool: FormFill cut down to two calls for developers to build on.
 *
 *   inspect(file)            what a form holds: its blanks, clauses and repeating parts. No model.
 *   fillWith(file, request)  fill it from one record with the links you give. No model.
 *
 * You keep your own map (which field each blank takes) wherever you like, as plain JSON, and pass it
 * with each fill. Passing it is your program saying yes to it: the tool refuses a map that leaves a
 * blank unlinked, names a blank the form does not have, or names a field the record does not have,
 * so a map that drifted from its form fails loudly instead of filling the wrong place.
 *
 * Every refusal is a FormFillError with a stable `code`, so a program can act on it. The same two
 * calls are offered to any language as JSON on standard input: `formfill json` (see docs/DEVELOPERS.md).
 */
import { checkFile, confirmMap, mapProblems, setLinks, setRules } from "./form.js";
import { fill, readForm } from "./any.js";
import { fieldsOfLink } from "./values.js";
import type { ClauseRule } from "./clauses.js";
import type { Link, RecordRow } from "./model.js";
import type { FillReport } from "./report.js";
import { isPdf } from "./pdfform.js";

/** Why a call was refused. The codes do not change within a major version; the words may. */
export type FormFillErrorCode = "not_a_form" | "unreadable_form" | "bad_request" | "unknown_blank" | "bad_link" | "unknown_field" | "map_incomplete" | "not_filled";
/** A refusal with a code a program can act on, and words a person can read. */
export class FormFillError extends Error {
  constructor(readonly code: FormFillErrorCode, message: string, readonly details: string[] = []) { super(message); this.name = "FormFillError"; }
}

/** What a form holds, for showing to a person or for building a map in code. */
export type Inspected = {
  kind: "docx" | "pdf";
  blanks: Array<{ id: string; label: string; line: string; kind?: string; options?: string[] }>;
  clauses: string[];
  repeats: Array<{ list: string; kind: "row" | "block"; fields: string[] }>;
  /** Things to know before using the form: a clause that never closes, a blank that cannot be told from another. */
  problems: string[];
};

/** Read a form (Word .docx or a PDF) and say what it holds. No model is asked. */
export async function inspect(file: Buffer): Promise<Inspected> {
  if (!Buffer.isBuffer(file) || !file.length) throw new FormFillError("bad_request", "Give the form's bytes.");
  const pdf = isPdf(file);
  if (!pdf) {
    const c = checkFile(file);
    if (!c.blanks.length && c.problems.length) throw new FormFillError("not_a_form", c.problems[0]!, c.problems);
  }
  let form;
  try { form = await readForm(file, "form"); } catch (e) { throw new FormFillError("unreadable_form", e instanceof Error ? e.message : String(e)); }
  return {
    kind: pdf ? "pdf" : "docx",
    blanks: form.blanks.map((b) => ({ id: b.id, label: b.label, line: b.line, ...(b.kind ? { kind: b.kind } : {}), ...(b.options ? { options: b.options } : {}) })),
    clauses: form.clauses,
    repeats: form.repeats ?? [],
    problems: mapProblems({ ...form, map: Object.fromEntries(form.blanks.map((b) => [b.id, { fill: "by_hand" }])) }),
  };
}

/** What a fill needs: your map, your clause rules, one record, and where that record came from. */
export type FillRequest = {
  links: Record<string, Link>;
  rules?: ClauseRule[];
  record: RecordRow;
  /** For the report: "orders.csv, row 3". */
  recordFrom?: string;
  /** The date a "today" link takes. Default: now. */
  today?: Date;
  /** How dates are written. Default "en-US". */
  dateLocale?: string;
  /** PDFs only: no fields left to edit. */
  flatten?: boolean;
};

/** Fill a form from one record with your map. No model is asked. Refuses, with a code, any map that does not fit. */
export async function fillWith(file: Buffer, request: FillRequest): Promise<{ file: Buffer; ext: "docx" | "pdf"; report: FillReport }> {
  if (!request || typeof request !== "object" || !request.links || typeof request.links !== "object" || Array.isArray(request.links)) throw new FormFillError("bad_request", "Give links: an object of blank id to link.");
  if (!request.record || typeof request.record !== "object" || Array.isArray(request.record)) throw new FormFillError("bad_request", "Give record: an object of field name to value.");
  await inspect(file);
  const form = await readForm(file, "form");
  const fields = Object.keys(request.record);
  const ids = new Set(form.blanks.map((b) => b.id));
  const unknown = Object.keys(request.links).filter((id) => !ids.has(id));
  if (unknown.length) throw new FormFillError("unknown_blank", `The map names blanks this form does not have: ${unknown.join(", ")}. Inspect the form again: it may have changed.`, unknown);
  const set = setLinks(form, request.links, undefined);
  const bad = set.refused;
  if (bad.length) throw new FormFillError("bad_link", `Some links are not links: ${bad.join("; ")}.`, bad);
  const missingFields = Object.entries(request.links).flatMap(([id, l]) => fieldsOfLink(l).filter((f) => !fields.includes(f)).map((f) => `${id}: "${f}"`));
  if (missingFields.length) throw new FormFillError("unknown_field", `The map reads fields the record does not have: ${missingFields.join(", ")}.`, missingFields);
  let mapped = set.form;
  if (request.rules?.length) mapped = setRules(mapped, request.rules);
  const problems = mapProblems(mapped, fields);
  if (problems.length) throw new FormFillError("map_incomplete", `The map is not whole: ${problems.join(" ")}`, problems);
  const confirmed = confirmMap(mapped, fields);
  try {
    return await fill({ form: confirmed, file, record: request.record, recordFrom: request.recordFrom ?? "the record given", ...(request.today ? { today: request.today } : {}), ...(request.dateLocale ? { dateLocale: request.dateLocale } : {}), ...(request.flatten ? { flatten: true } : {}) });
  } catch (e) {
    throw new FormFillError("not_filled", e instanceof Error ? e.message : String(e));
  }
}

/** One answer per record of `fillMany`: the filled file, or why that record could not be filled. */
export type ManyAnswer = { ok: true; file: Buffer; ext: "docx" | "pdf"; report: FillReport } | { ok: false; code: FormFillErrorCode; error: string; details: string[] };

/**
 * Fill one form for many records with the same map. A record that cannot be filled is answered with
 * its code, and the rest still go. A form that cannot be read, or a request of the wrong shape,
 * refuses the whole call, since no record could be filled.
 */
export async function fillMany(file: Buffer, request: Omit<FillRequest, "record" | "recordFrom"> & { records: RecordRow[]; recordFrom?: (index: number) => string }): Promise<ManyAnswer[]> {
  if (!request || !Array.isArray(request.records)) throw new FormFillError("bad_request", "Give records: a list of objects of field name to value.");
  await inspect(file);
  const out: ManyAnswer[] = [];
  for (let i = 0; i < request.records.length; i++) {
    try { out.push({ ok: true, ...(await fillWith(file, { ...request, record: request.records[i]!, recordFrom: request.recordFrom?.(i) ?? `record ${i + 1}` })) }); }
    catch (e) {
      if (!(e instanceof FormFillError) || e.code === "not_a_form" || e.code === "unreadable_form") throw e;
      out.push({ ok: false, code: e.code, error: e.message, details: e.details });
    }
  }
  return out;
}

/**
 * The JSON protocol behind `formfill json`: one request object in, one answer object out, for any
 * language. Files go both ways as base64. A refusal is an answer too: { ok: false, code, error, details }.
 */
export async function answerJson(request: unknown): Promise<Record<string, unknown>> {
  try {
    const r = request as { action?: unknown; file?: unknown } & Record<string, unknown>;
    if (!r || typeof r !== "object") throw new FormFillError("bad_request", "Send one JSON object.");
    if (typeof r.file !== "string" || !r.file) throw new FormFillError("bad_request", 'Send the form as "file": its bytes in base64.');
    const file = Buffer.from(r.file, "base64");
    if (r.action === "inspect") return { ok: true, ...(await inspect(file)) };
    if (r.action === "fill") {
      const today = typeof r.today === "string" ? new Date(r.today) : undefined;
      if (today && Number.isNaN(today.getTime())) throw new FormFillError("bad_request", `"today" is not a date: ${String(r.today)}.`);
      const out = await fillWith(file, { links: r.links as FillRequest["links"], rules: r.rules as ClauseRule[] | undefined, record: r.record as RecordRow, recordFrom: typeof r.recordFrom === "string" ? r.recordFrom : undefined, today, dateLocale: typeof r.dateLocale === "string" ? r.dateLocale : undefined, flatten: r.flatten === true });
      return { ok: true, ext: out.ext, file: out.file.toString("base64"), report: out.report };
    }
    if (r.action === "fill_many") {
      if (!Array.isArray(r.records)) throw new FormFillError("bad_request", 'Give "records": a list of objects of field name to value.');
      const today = typeof r.today === "string" ? new Date(r.today) : undefined;
      if (today && Number.isNaN(today.getTime())) throw new FormFillError("bad_request", `"today" is not a date: ${String(r.today)}.`);
      const many = await fillMany(file, { links: r.links as FillRequest["links"], rules: r.rules as ClauseRule[] | undefined, records: r.records as RecordRow[], today, dateLocale: typeof r.dateLocale === "string" ? r.dateLocale : undefined, flatten: r.flatten === true });
      return { ok: true, results: many.map((m) => (m.ok ? { ok: true, ext: m.ext, file: m.file.toString("base64"), report: m.report } : m)) };
    }
    throw new FormFillError("bad_request", '"action" is "inspect", "fill" or "fill_many".');
  } catch (e) {
    if (e instanceof FormFillError) return { ok: false, code: e.code, error: e.message, details: e.details };
    return { ok: false, code: "not_filled", error: e instanceof Error ? e.message : String(e), details: [] };
  }
}
