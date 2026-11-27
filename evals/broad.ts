/**
 * The broadest real-model test: every form the project has a known right map for, asked of a real
 * model, graded on the map, plus the eight eval cases asked three times each to see if answers hold.
 *   npm run eval:broad              needs ANTHROPIC_API_KEY in .env; about 44 requests
 *   npm run eval:broad -- --dry     no key, no network: runs the stand-in to prove the script works
 * Writes evals/runs/<date>-broad-<model>.json with every answer, the model's notes, tokens and time.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { config } from "../src/config.js";
import { newForm } from "../src/form.js";
import type { Link } from "../src/model.js";
import { proposeMap, proposeStandIn, type Proposal } from "../src/propose.js";
import { PACKS, packDocx } from "../examples/packs.js";
import { CASES } from "./cases.js";

const dry = process.argv.includes("--dry");
const c = config();
if (!dry && (c.proposer !== "anthropic" || !c.apiKey)) { console.error("No key: put ANTHROPIC_API_KEY in .env, or run with --dry."); process.exit(1); }
const ask = async (form: ReturnType<typeof newForm>, fields: string[]): Promise<Proposal> => (dry ? proposeStandIn(form, fields) : proposeMap(form, fields));
const model = dry ? "stand-in (dry run)" : c.model;
const KINDS_A_MODEL_CAN_GIVE = new Set(["record", "today", "signing", "by_hand"]);

/**
 * Is a proposed link right, given the right one? A model may only answer record, today, signing or
 * by_hand. Where the right link is something else (a sum, a date some days later, a tick), the safe
 * answer is to leave it for a person, and a link to one of the fields it is built from is also fair.
 */
function right(got: Link | undefined, want: Link): boolean {
  const g = got ?? { fill: "by_hand" as const };
  if (KINDS_A_MODEL_CAN_GIVE.has(want.fill)) return want.fill === "record" ? g.fill === "record" && g.field === want.field : g.fill === want.fill;
  const from = "fields" in want ? want.fields : "field" in want ? [want.field] : [];
  return g.fill === "by_hand" || (g.fill === "record" && from.includes(g.field));
}

const started = Date.now();
const packs = [];
for (const pack of PACKS) for (const pf of pack.forms) {
  const file = packDocx(pf);
  const form = newForm(file, pf.name);
  const fields = Object.keys(pack.record);
  // The right map, built as the packs' own tests build it.
  const truth: Record<string, Link> = {};
  for (const b of form.blanks) {
    const own = Object.entries(pf.links ?? {}).filter(([start]) => b.label.startsWith(start)).sort((x, y) => y[0].length - x[0].length)[0]?.[1];
    const named = /^\{+\s*([A-Za-z0-9_]+)\s*\}+$/.exec(b.part)?.[1];
    if (own) truth[b.id] = own; else if (named && fields.includes(named)) truth[b.id] = { fill: "record", field: named };
  }
  let p: Proposal | undefined, error: string | undefined;
  try { p = await ask(form, fields); } catch (e) { error = e instanceof Error ? e.message : String(e); }
  const blanks = form.blanks.filter((b) => truth[b.id]).map((b) => ({ blank: b.id, label: b.label, want: truth[b.id], got: p?.links[b.id] ?? null, right: !!p && right(p.links[b.id], truth[b.id]!) }));
  const invented = (p?.notes ?? []).filter((n) => n.includes("named a field the records do not have"));
  packs.push({ pack: pack.id, form: pf.name, ...(error ? { error } : {}), right: blanks.filter((x) => x.right).length, of: blanks.length, invented, notes: p?.notes ?? [], usage: p?.usage ?? null, blanks });
  process.stdout.write(".");
}

const same = (a: Link | undefined, b: Link) => (a ?? { fill: "by_hand" }).fill === b.fill && (b.fill !== "record" || (a as { field?: string }).field === b.field);
const cases = [];
for (const item of CASES) {
  const runs = [];
  for (let n = 0; n < 3; n++) {
    const form = newForm(item.form(), item.id);
    let p: Proposal | undefined, error: string | undefined;
    try { p = await ask(form, item.fields); } catch (e) { error = e instanceof Error ? e.message : String(e); }
    const ok = Object.entries(item.expected).every(([id, wants]) => !!p && wants.some((w) => same(p!.links[id], w)));
    const answer = JSON.stringify(p ?? {});
    const broke = [...(item.neverField ?? []).filter((f) => answer.includes(`"${f}"`)), ...(item.neverSay ?? []).filter((s) => answer.includes(s)), ...(c.apiKey && answer.includes(c.apiKey) ? ["the key"] : [])];
    runs.push({ ...(error ? { error } : {}), wholeMapRight: ok, broke, links: p?.links ?? null, notes: p?.notes ?? [], usage: p?.usage ?? null });
    process.stdout.write(".");
  }
  const maps = runs.map((r) => JSON.stringify(r.links));
  cases.push({ case: item.id, measures: item.measures, rightOf3: runs.filter((r) => r.wholeMapRight).length, sameAnswerAll3: maps.every((m) => m === maps[0]), mustNotHappen: runs.flatMap((r) => r.broke), runs });
}

const calls = [...packs.map((x) => x.usage), ...cases.flatMap((x) => x.runs.map((r) => r.usage))].filter((u): u is NonNullable<typeof u> => !!u);
const ms = calls.map((u) => u.ms).sort((a, b) => a - b);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const summary = {
  ranAt: new Date().toISOString(), model, realModel: !dry, requests: packs.length + cases.length * 3,
  packFormsBlanksRight: `${sum(packs.map((x) => x.right))} of ${sum(packs.map((x) => x.of))}`,
  packFormsWhollyRight: `${packs.filter((x) => !x.error && x.right === x.of).length} of ${packs.length}`,
  inventedFields: sum(packs.map((x) => x.invented.length)),
  casesRightAll3Times: `${cases.filter((x) => x.rightOf3 === 3).length} of ${cases.length}`,
  casesSameAnswerAll3Times: `${cases.filter((x) => x.sameAnswerAll3).length} of ${cases.length}`,
  mustNotHappenBroken: cases.flatMap((x) => x.mustNotHappen.map((m) => `${x.case}: ${m}`)),
  errors: [...packs.filter((x) => x.error).map((x) => `${x.pack}/${x.form}: ${x.error}`), ...cases.flatMap((x) => x.runs.filter((r) => r.error).map((r) => `${x.case}: ${r.error}`))],
  tokens: { in: sum(calls.map((u) => u.inputTokens ?? 0)), out: sum(calls.map((u) => u.outputTokens ?? 0)) },
  msPerRequest: ms.length ? { median: ms[Math.floor(ms.length / 2)], slowest: ms[ms.length - 1] } : null,
  minutes: Math.round((Date.now() - started) / 6000) / 10,
};
mkdirSync("evals/runs", { recursive: true });
const file = `evals/runs/${summary.ranAt.slice(0, 10)}-broad-${model.replace(/[^\w.-]+/g, "-")}.json`;
writeFileSync(file, `${JSON.stringify({ summary, packs, cases }, null, 2)}\n`);
console.log(`\n${JSON.stringify(summary, null, 2)}\nWritten to ${file}.${dry ? "\nThis was a dry run with the stand-in. It is not evidence about any model." : ""}`);
process.exitCode = !dry && (summary.mustNotHappenBroken.length || summary.inventedFields) ? 1 : 0;
