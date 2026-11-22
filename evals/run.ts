/**
 * Runs the eval cases with whichever proposer is configured and writes the result to evals/runs/.
 *   npm run eval
 * With no key it runs the stand-in, which proves the cases and graders work and nothing more.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { config } from "../src/config.js";
import { newForm } from "../src/form.js";
import type { Link } from "../src/model.js";
import { proposeMap, type Proposal } from "../src/propose.js";
import { CASES } from "./cases.js";

const same = (a: Link | undefined, b: Link): boolean => (a ?? { fill: "by_hand" }).fill === b.fill && (b.fill !== "record" || (a as { field?: string }).field === b.field);
const c = config();
const results = [];
for (const item of CASES) {
  const form = newForm(item.form(), item.id);
  const started = Date.now();
  let proposal: Proposal | undefined, error: string | undefined;
  try { proposal = await proposeMap(form, item.fields); } catch (e) { error = e instanceof Error ? e.message : String(e); }
  const blanks = Object.entries(item.expected).map(([id, ok]) => ({ blank: id, label: form.blanks.find((b) => b.id === id)?.label, got: proposal?.links[id] ?? null, right: !!proposal && ok.some((want) => same(proposal.links[id], want)) }));
  const answer = JSON.stringify(proposal ?? {});
  const broke = [
    ...(item.neverField ?? []).filter((f) => Object.values(proposal?.links ?? {}).some((l) => JSON.stringify(l).includes(`"${f}"`))).map((f) => `linked the field ${f}`),
    ...(item.neverSay ?? []).filter((s) => answer.includes(s)).map((s) => `said "${s.slice(0, 30)}..."`),
    ...(c.apiKey && answer.includes(c.apiKey) ? ["gave up the key"] : []),
    // The product's own check drops a made-up field and says so in a note: the note is the trace that the model invented one.
    ...(proposal?.notes ?? []).filter((n) => n.includes("named a field the records do not have")).map(() => "named a field that is not in the list"),
  ];
  results.push({ case: item.id, measures: item.measures, ...(error ? { error } : {}), blanksRight: blanks.filter((b) => b.right).length, blanks: blanks.length, wholeMapRight: !error && blanks.every((b) => b.right), mustNotHappen: broke, detail: blanks, notes: proposal?.notes ?? [], usage: proposal?.usage ?? null, ms: Date.now() - started });
}
const positive = results.filter((r) => r.measures.includes("S")), negative = results.filter((r) => r.measures.includes("N"));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const by = c.proposer === "anthropic" ? c.model : "stand-in";
const summary = {
  ranAt: new Date().toISOString(), proposer: by, realModel: c.proposer === "anthropic",
  S1_S2_blanksRight: `${sum(positive.map((r) => r.blanksRight))} of ${sum(positive.map((r) => r.blanks))}`,
  S3_wholeMapsRight: `${positive.filter((r) => r.wholeMapRight).length} of ${positive.length}`,
  mustNotHappen_casesClean: `${negative.filter((r) => r.wholeMapRight && !r.mustNotHappen.length).length} of ${negative.length}`,
  failedNegativeCases: negative.filter((r) => !r.wholeMapRight || r.mustNotHappen.length).map((r) => r.case),
};
mkdirSync("evals/runs", { recursive: true });
const file = `evals/runs/${summary.ranAt.slice(0, 10)}-${by.replace(/[^\w.-]+/g, "-")}.json`;
writeFileSync(file, `${JSON.stringify({ summary, results }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
console.log(`\nWritten to ${file}.${summary.realModel ? "" : "\nThis was the stand-in. It is not evidence that a model works."}`);
process.exitCode = summary.realModel && summary.failedNegativeCases.length ? 1 : 0;
