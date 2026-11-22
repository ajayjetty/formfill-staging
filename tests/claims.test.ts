/**
 * The claims a reader of the README would want checked before adopting this. Each test here is one
 * sentence of the README turned into something that can fail.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fill } from "../src/any.js";
import { textOf } from "../src/docx.js";
import { confirmMap, fillForm, newForm, setLinks, setRules } from "../src/form.js";
import { fillPdfForm, newPdfForm } from "../src/pdfform.js";
import { consentForm } from "../src/pdfexamples.js";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { fromCsvFile } from "../src/records.js";
import { loanAgreement } from "../examples/make-forms.js";

const readme = readFileSync("README.md", "utf8");
const records = await fromCsvFile("examples/records/members.csv");
const TODAY = new Date("2026-11-20T12:00:00Z");

function loan() {
  const file = loanAgreement();
  let form = newForm(file, "Loan agreement");
  form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields).form;
  form = setLinks(form, { b7: { fill: "record", field: "late_fee_per_day" } }, records.fields).form;
  form = setRules(form, [{ clauseId: "late_fee", describedAs: "a late fee is set for this loan", when: [{ field: "late_fee_per_day", op: "exists" }] }, { clauseId: "power_tool_safety", describedAs: "the item is powered", when: [{ field: "item_powered", op: "equals", value: "yes" }] }]);
  return { file, form: confirmMap(form, records.fields) };
}

test('README: "the same form, map, record and date give the same document, byte for byte"', async () => {
  const { file, form } = loan();
  const once = fillForm({ form, file, record: records.records[1], recordFrom: "members.csv, row 3", today: TODAY });
  const again = fillForm({ form, file, record: records.records[1], recordFrom: "members.csv, row 3", today: TODAY });
  assert.ok(once.docx.equals(again.docx), "two fills of a Word form are the same bytes");
  assert.deepEqual(once.report, again.report);
  const other = fillForm({ form, file, record: records.records[0], recordFrom: "members.csv, row 2", today: TODAY });
  assert.equal(once.docx.equals(other.docx), false, "a different record gives a different document");
  const pdfFile = await consentForm();
  const pdfForm = confirmMap(setLinks(await newPdfForm(pdfFile, "C"), { b1: { fill: "fixed", value: "Ada Example" }, b2: { fill: "by_hand" }, b3: { fill: "by_hand" }, b4: { fill: "today" }, b5: { fill: "signing" } }).form);
  const p1 = await fillPdfForm({ form: pdfForm, file: pdfFile, record: {}, recordFrom: "x", today: TODAY });
  const p2 = await fillPdfForm({ form: pdfForm, file: pdfFile, record: {}, recordFrom: "x", today: TODAY });
  assert.ok(p1.pdf.equals(p2.pdf), "two fills of a PDF form are the same bytes");
});

test('README: "filling never calls a model" and records "are not sent anywhere by a fill": no connection of any kind is opened', async () => {
  // Every way Node has of reaching out is made to throw for the length of the fills, with a key present to tempt it.
  const opened: string[] = [];
  const real = { fetch: globalThis.fetch, httpRequest: http.request, httpsRequest: https.request, connect: net.Socket.prototype.connect, key: process.env.ANTHROPIC_API_KEY };
  const refuse = (how: string) => (...args: unknown[]): never => { opened.push(`${how} ${String(args[0]).slice(0, 60)}`); throw new Error(`a fill tried to reach the network through ${how}`); };
  globalThis.fetch = refuse("fetch") as typeof fetch;
  http.request = refuse("http") as typeof http.request;
  https.request = refuse("https") as typeof https.request;
  net.Socket.prototype.connect = refuse("a socket") as typeof net.Socket.prototype.connect;
  process.env.ANTHROPIC_API_KEY = "placeholder-key-that-must-never-be-used";
  try {
    const { file, form } = loan();
    for (let i = 0; i < records.records.length; i++) fillForm({ form, file, record: records.records[i], recordFrom: `members.csv, ${records.where(i)}`, today: TODAY });
    const pdfFile = await consentForm();
    const pdfForm = confirmMap(setLinks(await newPdfForm(pdfFile, "C"), { b1: { fill: "record", field: "full_name" }, b2: { fill: "by_hand" }, b3: { fill: "by_hand" }, b4: { fill: "today" }, b5: { fill: "signing" } }).form);
    await fill({ form: pdfForm, file: pdfFile, record: records.records[0], recordFrom: "x", today: TODAY });
    // Reading a form and the stand-in proposal reach nowhere either.
    proposeStandIn(newForm(loanAgreement(), "again"), records.fields);
  } finally {
    globalThis.fetch = real.fetch; http.request = real.httpRequest; https.request = real.httpsRequest; net.Socket.prototype.connect = real.connect;
    if (real.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = real.key;
  }
  assert.deepEqual(opened, []);
});

test("README: the walk-through's commands run, and what it says they print is what they print", { timeout: 120_000 }, () => {
  const dataDir = mkdtempSync(join(tmpdir(), "formfill-readme-"));
  const commands = Array.from(readme.matchAll(/```bash\nnpm run cli -- (.+)\n```/g), (m) => m[1]);
  assert.ok(commands.length >= 7, "the README's commands were found");
  const outputs: Record<string, string> = {};
  for (const c of commands) {
    try { outputs[c.split(" ")[0]] = execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${c}`], { env: { ...process.env, FORMFILL_DATA_DIR: dataDir, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" }); }
    catch (e) { const err = e as { status?: number; stdout?: string; stderr?: string }; assert.equal(err.status, 2, `"${c}" failed: ${err.stderr}`); outputs[c.split(" ")[0]] = err.stdout ?? ""; }
  }
  // "Nine blanks are found, and two optional clauses."
  assert.match(outputs.add, /b9 /); assert.doesNotMatch(outputs.add, /b10 /);
  assert.match(outputs.add, /late_fee: no rule[\s\S]*power_tool_safety: no rule/);
  // "the stand-in links eight of nine and leaves the late fee unlinked"
  assert.equal((outputs.propose.match(/filled from: NOT LINKED/g) ?? []).length, 1);
  assert.match(outputs.propose, /Late return[\s\S]{0,200}filled from: NOT LINKED/);
  // The second record's filled agreement, line for line as the README prints it (its date line and its "..." lines aside).
  const filled = textOf(readFileSync(join(dataDir, "forms", "loan-agreement", "out", "loan-agreement-row-3.docx")));
  const shown = /For the second record the filled agreement reads:\n\n```text\n([\s\S]*?)```/.exec(readme)![1].split("\n").filter(Boolean);
  for (const line of shown) {
    if (line.includes("made on") || line.includes("...")) continue;
    const want = line.replace(/\s{2,}/g, " ").trim();
    assert.ok(filled.replace(/\t/g, " ").replace(/ {2,}/g, " ").includes(want), `the README shows a line the filled file does not have: ${want}`);
  }
  assert.doesNotMatch(filled, /Late return/, '"The late fee clause is gone"');
  // The report rows the README quotes.
  const report = readFileSync(join(dataDir, "forms", "loan-agreement", "out", "loan-agreement-row-3.report.md"), "utf8");
  assert.match(report, /\| borrower name \| Filled \| Carlos Sample & Sons \| members\.csv, row 3, field "full_name" \|/);
  assert.match(report, /\| 50\.00 \| members\.csv, row 3, field "deposit" \(shortened: the form prints "\$" itself\) \|/);
  assert.match(report, /\| late_fee \| Out \| Rule not met: a late fee is set for this loan \|/);
  assert.match(report, /\| power_tool_safety \| In \| Rule met: the item is powered \|/);
  // "For the third record ... the report says Not ready to send."
  assert.match(readFileSync(join(dataDir, "forms", "loan-agreement", "out", "loan-agreement-row-4.report.md"), "utf8"), /Not ready to send/);
});

test("README: the library example runs as written", { timeout: 60_000 }, async () => {
  const { welcomeLetter } = await import("../examples/make-forms.js");
  const code = /## As a library\n\n```ts\n([\s\S]*?)```/.exec(readme)![1];
  const dir = mkdtempSync(join(tmpdir(), "formfill-snippet-"));
  writeFileSync(join(dir, "welcome-letter.docx"), welcomeLetter());
  writeFileSync(join(dir, "members.csv"), readFileSync("examples/records/members.csv"));
  // The only changes made to the README's code: the package name becomes this checkout, the four file names
  // point into a temp folder, and one line is added at the end to say what happened.
  const at = (name: string) => JSON.stringify(join(dir, name));
  const script = join(process.cwd(), "tests", `.readme-snippet-${process.pid}.ts`);
  const changed = code.replace('from "formfill"', 'from "../src/index.js"').replace('"welcome-letter.docx"', at("welcome-letter.docx")).replace('"members.csv"', at("members.csv")).replace('"filled.docx"', at("filled.docx")).replace('"filled.report.md"', at("filled.report.md"));
  assert.notEqual(changed, code);
  writeFileSync(script, `${changed}\nconsole.log("blanks", form.blanks.length, "confirmed", !!form.confirmedAt, "problems", report.problems);\n`);
  try {
    const said = execFileSync("node", ["--import", "tsx", script], { env: { ...process.env, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
    assert.match(said, /blanks 7 confirmed true problems 0/);
    assert.match(textOf(readFileSync(join(dir, "filled.docx"))), /Dear Ada Example,/);
    assert.match(readFileSync(join(dir, "filled.report.md"), "utf8"), /field "full_name"/);
  } finally { (await import("node:fs")).rmSync(script, { force: true }); }
});

test("README: every file it links to exists", () => {
  for (const m of readme.matchAll(/\]\(((?!https?:)[^)#]+)\)/g)) assert.doesNotThrow(() => readFileSync(m[1]), `README links to ${m[1]}`);
});

test("README: four runtime dependencies, and only the proposer loads the model SDK", () => {
  const deps = Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies);
  assert.deepEqual(deps.sort(), ["@anthropic-ai/sdk", "pdf-lib", "pdfjs-dist", "pizzip"]);
  const users = readdirSync("src").filter((f) => readFileSync(`src/${f}`, "utf8").includes("@anthropic-ai/sdk"));
  assert.deepEqual(users, ["propose.ts"]);
  assert.match(readFileSync("src/propose.ts", "utf8"), /await import\("@anthropic-ai\/sdk"\)/, "loaded only when asked");
});

test("L1: every bullet of the README has a row in quality/CLAIMS.md, and every proof named there exists", () => {
  const claims = readFileSync("quality/CLAIMS.md", "utf8");
  const rows = claims.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| The README") && !l.startsWith("|---"));
  const key = (l: string) => l.replace(/^- /, "").replace(/[*`|]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").slice(0, 48).trim();
  let fenced = false;
  for (const line of readme.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (fenced || !line.startsWith("- ")) continue;
    assert.ok(rows.some((r) => r.startsWith(`| ${key(line)} |`)), `no proof listed for the README bullet: ${line.slice(0, 80)}`);
  }
  const ci = readFileSync(".github/workflows/ci.yml", "utf8");
  let checked = 0;
  for (const row of rows) for (const proof of row.split(" | ")[1]!.replace(/ \|$/, "").split("<br>")) {
    const t = /^tests\/(\w+)\.test\.ts: "(.*)"$/.exec(proof);
    if (t) assert.ok(readFileSync(`tests/${t[1]}.test.ts`, "utf8").includes(`test(${JSON.stringify(t[2]).slice(0, -1)}`) || readFileSync(`tests/${t[1]}.test.ts`, "utf8").includes(`test('${t[2]}`), `no test starting "${t[2]}" in tests/${t[1]}.test.ts`);
    else if (proof.startsWith("CI job ")) assert.ok(ci.includes(`\n  ${proof.split(" ")[2]}:\n`), `no CI job for: ${proof}`);
    else if (proof.startsWith("file ")) assert.ok(existsSync(proof.slice(5)), `no file for: ${proof}`);
    else assert.ok(proof.startsWith("NOT PROVEN: "), `a proof must be a test, a CI job, a file, or say NOT PROVEN: ${proof}`);
    checked++;
  }
  assert.ok(checked >= rows.length);
});
