/**
 * The record of what was done: who put a form on file, who confirmed which map, who filled what,
 * and when. It is only ever added to. Each line carries a fingerprint of the line before it, so a
 * line that is changed or taken out later is found by `verifyLog`.
 *
 * It is a plain file beside the forms (<dataDir>/log.jsonl). Nothing in FormFill rewrites it, and
 * the web server has no route that changes it. It records names and what happened, never a record's
 * values.
 */
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import type { Form } from "./model.js";
import type { FillReport } from "./report.js";

/** One line of the log: when, who, what, which form, and the fingerprints at that moment. Never a record's values. */
export type LogEntry = {
  at: string;
  who: string;
  what: "form.added" | "form.replaced" | "form.removed" | "form.restored" | "model.called" | "map.changed" | "map.confirmed" | "form.filled" | "plan.made" | "files.swept" | "form.handed";
  form: string;
  /** The form file's fingerprint and the map's, at that moment. */
  formHash?: string;
  mapHash?: string;
  detail?: string;
  /** The id of the request that asked for this, when it came through the web server. The answer to that request carries the same id. */
  request?: string;
  /** For a model call: which model, tokens each way, and how long it took, as typed values. */
  usage?: { model: string; inputTokens: number | null; outputTokens: number | null; ms: number };
  /** The fingerprint of the line before this one ("start" for the first). */
  prev: string;
};

const lineHash = (line: string): string => createHash("sha256").update(line).digest("hex").slice(0, 32);

/** A fingerprint of a form's map and clause rules: two fills made with the same map have the same one. */
export function mapHashOf(form: Pick<Form, "map" | "rules">): string {
  const sorted = Object.fromEntries(Object.entries(form.map).sort(([a], [b]) => a.localeCompare(b)));
  return createHash("sha256").update(JSON.stringify([sorted, form.rules])).digest("hex").slice(0, 16);
}

/** The record of what was done, kept in a file that is only ever added to, each line tied to the one before. */
export class AuditLog {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private readonly path: string) {}

  /** Add one line. Lines are written one at a time, each tied to the one before. */
  add(entry: Omit<LogEntry, "at" | "prev"> & { at?: Date }): Promise<void> {
    const next = this.queue.then(async () => {
      await mkdir(dirname(this.path), { recursive: true });
      const lines = existsSync(this.path) ? (await readFile(this.path, "utf8")).split("\n").filter(Boolean) : [];
      const { at, ...rest } = entry;
      const line = JSON.stringify({ at: (at ?? new Date()).toISOString(), ...rest, prev: lines.length ? lineHash(lines[lines.length - 1]) : "start" } satisfies LogEntry);
      await appendFile(this.path, `${line}\n`);
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  async read(): Promise<LogEntry[]> {
    if (!existsSync(this.path)) return [];
    return (await readFile(this.path, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as LogEntry);
  }

  /** Whether the log is whole: every line still follows from the one before it. Says where it breaks. */
  async verify(): Promise<{ ok: boolean; lines: number; brokenAt?: number; why?: string }> {
    if (!existsSync(this.path)) return { ok: true, lines: 0 };
    const lines = (await readFile(this.path, "utf8")).split("\n").filter(Boolean);
    let prev = "start";
    for (let i = 0; i < lines.length; i++) {
      let entry: LogEntry;
      try { entry = JSON.parse(lines[i]) as LogEntry; } catch { return { ok: false, lines: lines.length, brokenAt: i + 1, why: "this line is not readable" }; }
      if (entry.prev !== prev) return { ok: false, lines: lines.length, brokenAt: i + 1, why: "this line does not follow from the one before it: a line was changed, added or taken out" };
      prev = lineHash(lines[i]);
    }
    return { ok: true, lines: lines.length };
  }
}

/**
 * Does a filled file still match its report, and were both made with the form and the map now on
 * file? For checking a document that comes back, or one found in a folder months later.
 */
export function verifyFilled(file: Buffer, report: FillReport, form?: Form): { ok: boolean; said: string[] } {
  const said: string[] = [];
  let ok = true;
  const hash = createHash("sha256").update(file).digest("hex");
  if (!report.outputHash) { ok = false; said.push("This report has no fingerprint of its file, so the two cannot be matched."); }
  else if (report.outputHash !== hash) { ok = false; said.push("The file is NOT the one this report was made for: it has been changed, or it is another file."); }
  else said.push("The file is the one this report was made for, unchanged.");
  if (form) {
    if (report.formHash !== form.fileHash) { ok = false; said.push(`It was filled from a different version of the form than the one now on file as "${form.name}".`); }
    else said.push(`It was filled from the form now on file as "${form.name}".`);
    if (report.mapHash !== mapHashOf(form)) { ok = false; said.push("The map has changed since it was filled."); }
    else said.push("It was filled with the map as it stands now.");
  }
  if (report.preview) { ok = false; said.push("It was a preview: the map was not confirmed when it was made."); }
  return { ok, said };
}
