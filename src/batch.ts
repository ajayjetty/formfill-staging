/**
 * Filling one form for many records, and giving a reviewer one page to read: how many are ready,
 * how many need a look, and why. Every record still gets its own filled file and its own report.
 */
import PizZip from "pizzip";
import { fill } from "./any.js";
import { evaluateCondition, type ClauseCondition } from "./clauses.js";
import type { FillInput } from "./form.js";
import type { Form, RecordSet } from "./model.js";
import { reportMarkdown, type FillReport } from "./report.js";

/** One record's filled file and report within a batch. */
export type BatchItem = { index: number; where: string; name: string; ext: "docx" | "pdf"; file: Buffer; report: FillReport };
/** The one page a reviewer reads about a batch: how many are ready, how many need a look, and why. */
export type BatchSummary = {
  form: string; source: string;
  /** Records in the source. */
  total: number;
  /** Left out by the filter. */
  filteredOut: number;
  /** Not filled this time because they were already done (a resumed batch). */
  alreadyDone: number;
  filled: number; ready: number; needALook: number;
  /** What needs a look, most common first: "Phone: still blank" and how many records. */
  reasons: Array<{ why: string; records: number }>;
  /** Each record that needs a look, with its reasons. */
  held: Array<{ where: string; why: string[] }>;
};

const STATE: Record<string, string> = { missing: "still blank", not_linked: "not linked", not_placed: "could not be written", filled: "went in unformatted" };

/** Fill a form for every record of a set (or those that pass `only`), skipping any `alreadyDone` says are finished. */
export async function fillBatch(input: Omit<FillInput, "record" | "recordFrom"> & { form: Form; set: RecordSet; only?: ClauseCondition[]; alreadyDone?: (name: string, index: number) => boolean; flatten?: boolean }): Promise<{ items: BatchItem[]; summary: BatchSummary }> {
  const { set, form } = input;
  const items: BatchItem[] = [];
  const reasons = new Map<string, number>();
  const held: BatchSummary["held"] = [];
  let filteredOut = 0, alreadyDone = 0;
  for (let i = 0; i < set.records.length; i++) {
    const record = set.records[i];
    // A record is in only when every condition plainly holds. One that cannot be decided is left out and counted, never guessed in.
    if (input.only?.length && !input.only.every((c) => evaluateCondition(c, record).verdict === true)) { filteredOut++; continue; }
    const name = `${form.id}-${set.where(i).replace(/[^\w]+/g, "-")}`;
    if (input.alreadyDone?.(name, i)) { alreadyDone++; continue; }
    const out = await fill({ ...input, record, recordFrom: `${set.source}, ${set.where(i)}` });
    items.push({ index: i, where: set.where(i), name, ext: out.ext, file: out.file, report: out.report });
    if (out.report.problems) {
      const why = [
        ...out.report.rows.filter((r) => r.problem).map((r) => `${r.label}: ${STATE[r.state] ?? r.state}`),
        ...out.report.clauses.filter((c) => c.problem).map((c) => `clause ${c.clause}: could not be decided`),
        ...out.report.repeats.filter((r) => r.problem).map((r) => `list ${r.list}: needs a look`),
        ...out.report.notes,
      ];
      held.push({ where: set.where(i), why });
      for (const w of new Set(why)) reasons.set(w, (reasons.get(w) ?? 0) + 1);
    }
  }
  return {
    items,
    summary: { form: form.name, source: set.source, total: set.records.length, filteredOut, alreadyDone, filled: items.length, ready: items.length - held.length, needALook: held.length,
      reasons: Array.from(reasons, ([why, records]) => ({ why, records })).sort((a, b) => b.records - a.records || a.why.localeCompare(b.why)), held },
  };
}

/** The one page a reviewer reads. */
export function summaryMarkdown(s: BatchSummary): string {
  const out = [`# Batch summary: ${s.form}`, "", `- Records: ${s.source}, ${s.total} in all`,
    ...(s.filteredOut ? [`- Left out by the filter: ${s.filteredOut}`] : []), ...(s.alreadyDone ? [`- Already done before this run: ${s.alreadyDone}`] : []),
    `- Filled this run: ${s.filled}`, `- **Ready: ${s.ready}**`, `- **Need a look: ${s.needALook}**`];
  if (s.reasons.length) out.push("", "## Why", "", "| What needs a look | Records |", "|---|---|", ...s.reasons.map((r) => `| ${r.why.replace(/\|/g, "\\|")} | ${r.records} |`));
  if (s.held.length) out.push("", "## Held records", "", ...s.held.map((h) => `- ${h.where}: ${h.why.join("; ")}`));
  return `${out.join("\n")}\n`;
}

/** One zip of a batch: every filled file, every report, and the summary. */
export function batchZip(items: BatchItem[], summary: BatchSummary): Buffer {
  const zip = new PizZip();
  const date = new Date();
  zip.file("SUMMARY.md", summaryMarkdown(summary), { date });
  for (const it of items) { zip.file(`${it.name}.${it.ext}`, it.file, { date }); zip.file(`${it.name}.report.md`, reportMarkdown(it.report), { date }); }
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}
