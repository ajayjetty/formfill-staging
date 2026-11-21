/**
 * The report that comes with every filled form: each blank, what went in, and where the value came from.
 *
 * Filling a form is not the hard part. Being able to hand it over is. A person who cannot see where
 * each value came from has to read the whole form against the records every time. So the form arrives
 * with its working shown, problems first: a list that opens with twelve correct rows trains the eye to
 * skim, and the thirteenth is the one that matters.
 *
 * It only ever says what is known. FormFill knows the blanks it found when the form was read and no
 * others; a blank written some other way was never found, so no report says a form has none.
 */

export type RowState =
  /** A value went in. */
  | "filled"
  /** Linked to a field, and the record has nothing in it. The blank still stands. */
  | "missing"
  /** No link in the map. Only possible in a preview; a map cannot be confirmed with one of these. */
  | "not_linked"
  /** A value was there and could not be written. The blank still stands. */
  | "not_placed"
  /** Left on purpose: for a person to write in, or for signing. */
  | "left"
  /** Inside an optional clause that was taken out. */
  | "left_out";

/** One blank's line in a report: what went in, where it came from, and whether it needs a look. */
export type ReportRow = {
  blank: string;
  label: string;
  line: string;
  state: RowState;
  value: string | null;
  /** Where the value came from, or why there is none. */
  source: string;
  note?: string;
  problem: boolean;
};

/** One optional clause's line in a report: in or out, and why. */
export type ClauseRow = { clause: string; included: boolean; why: string; problem: boolean };

/** A part of the form that repeats for each item of a list: how many were written, and from where. */
export type RepeatRow = { list: string; kind: "row" | "block"; rows: number | null; problem: boolean; said: string; source: string };

/** The report that comes with every filled form: each blank, its value and its source, problems first. */
export type FillReport = {
  form: string;
  record: string;
  madeAt: string;
  /** True when the map was not confirmed and this fill is only a look. */
  preview: boolean;
  /** The fingerprint of the form file this was filled from, and of the map and rules used. */
  formHash?: string;
  mapHash?: string;
  /** The fingerprint of the filled file itself, set once the file exists. */
  outputHash?: string;
  rows: ReportRow[];
  clauses: ClauseRow[];
  repeats: RepeatRow[];
  notes: string[];
  /** Things left for a person on purpose, such as a choice to strike out. Not problems. */
  reminders: string[];
  problems: number;
  /** Printed blanks counted on the filled page itself, not from the map. */
  stillBlankOnPage: number;
  headline: string;
};

export const READ_BEFORE_IT_GOES = "A blank written another way would not have been found, so read the form before it goes.";

const RANK: Record<RowState, number> = { not_placed: 0, missing: 1, not_linked: 2, left: 3, filled: 4, left_out: 5 };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Put the rows in reading order (problems first), count what needs a person, and write the one line at the top. */
export function buildReport(input: Omit<FillReport, "problems" | "headline" | "rows"> & { rows: ReportRow[] }): FillReport {
  const rows = input.rows.map((r, i) => ({ r, i })).sort((a, b) => Number(b.r.problem) - Number(a.r.problem) || RANK[a.r.state] - RANK[b.r.state] || a.i - b.i).map((x) => x.r);
  const problems = rows.filter((r) => r.problem).length + input.clauses.filter((c) => c.problem).length + input.repeats.filter((r) => r.problem).length + input.notes.length;
  const filled = rows.filter((r) => r.state === "filled").length;
  const left = rows.filter((r) => r.state === "left").length;
  const parts: string[] = [];
  const count = (s: RowState) => rows.filter((r) => r.state === s).length;
  if (count("not_placed")) parts.push(`${plural(count("not_placed"), "value")} could not be written`);
  if (count("missing")) parts.push(`${plural(count("missing"), "blank")} had nothing in the record`);
  if (count("not_linked")) parts.push(`${plural(count("not_linked"), "blank")} not linked`);
  const odd = rows.filter((r) => r.state === "filled" && r.problem).length;
  if (odd) parts.push(`${plural(odd, "value")} went in unformatted`);
  const undecided = input.clauses.filter((c) => c.problem).length;
  if (undecided) parts.push(`${plural(undecided, "clause")} could not be decided`);
  const badRepeats = input.repeats.filter((r) => r.problem).length;
  if (badRepeats) parts.push(`${plural(badRepeats, "repeating part")} to check`);
  if (input.notes.length) parts.push(plural(input.notes.length, "note"));
  const leftSaid = left ? ` ${plural(left, "blank")} left for hand or signature.` : "";
  const head = !rows.length ? "No blanks were found on this form."
    : problems ? `Filled ${filled} of ${plural(rows.length, "blank")}. ${parts.join("; ")}. Not ready to send.`
    : `Filled ${plural(filled, "blank")}, each with its source.${leftSaid} ${READ_BEFORE_IT_GOES}`;
  return { ...input, rows, problems, headline: `${input.preview ? "PREVIEW, map not confirmed. " : ""}${head}` };
}

const STATE_WORDS: Record<RowState, string> = {
  filled: "Filled", missing: "Still blank", not_linked: "Not linked", not_placed: "Not written", left: "Left on purpose", left_out: "Clause left out",
};

const cell = (s: string | null | undefined) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

/** The report as Markdown, for reading or filing beside the form. */
export function reportMarkdown(r: FillReport): string {
  const out = [
    `# Fill report: ${r.form}`, "",
    `- Record: ${r.record}`, `- Made: ${r.madeAt}`, ...(r.formHash ? [`- Form version: ${r.formHash.slice(0, 12)}; map version: ${r.mapHash ?? "unknown"}`] : []), ...(r.outputHash ? [`- This file's fingerprint: ${r.outputHash.slice(0, 16)}`] : []), `- Blanks still printed on the page: ${r.stillBlankOnPage}`, "",
    `**${r.headline}**`, "",
    "| Blank | Status | What went in | Where it came from |", "|---|---|---|---|",
    ...r.rows.map((x) => `| ${cell(x.label)} | ${STATE_WORDS[x.state]}${x.problem ? " (check)" : ""} | ${cell(x.value)} | ${cell(x.source)}${x.note ? ` (${cell(x.note)})` : ""} |`),
  ];
  if (r.clauses.length) out.push("", "## Optional clauses", "", "| Clause | In the form? | Why |", "|---|---|---|", ...r.clauses.map((c) => `| ${cell(c.clause)} | ${c.included ? "In" : "Out"}${c.problem ? " (check)" : ""} | ${cell(c.why)} |`));
  if (r.repeats.length) out.push("", "## Repeated parts", "", "| List | What happened | Where it came from |", "|---|---|---|", ...r.repeats.map((x) => `| ${cell(x.list)} | ${cell(x.said)}${x.problem ? " (check)" : ""} | ${cell(x.source)} |`));
  if (r.reminders.length) out.push("", "## Still to do by hand", "", ...r.reminders.map((n) => `- ${n}`));
  if (r.notes.length) out.push("", "## Notes", "", ...r.notes.map((n) => `- ${n}`));
  return `${out.join("\n")}\n`;
}
