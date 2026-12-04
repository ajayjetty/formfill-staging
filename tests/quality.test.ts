/**
 * Checks that come from the quality standard (QUALITY.md in the plan repo). Each test names the
 * check it answers. These guard rules of the code itself, not features.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fill } from "../src/any.js";
import { textOf } from "../src/docx.js";
import { fromCsvFile } from "../src/records.js";
import { confirmMap, newForm, setLinks } from "../src/form.js";
import { AlreadySent, approve, memoryLedger, NotApproved, saveToFolder, sendByEmail } from "../src/handoff.js";
import { proposeWith } from "../src/propose.js";
import { startServer } from "../src/server.js";
import { SETTINGS } from "../src/config.js";
import { Store } from "../src/store.js";
import { docx, p } from "../examples/make-forms.js";

const sources = readdirSync("src").filter((f) => f.endsWith(".ts"));
const importsOf = (file: string): string[] => Array.from(readFileSync(join("src", file), "utf8").matchAll(/(?:from|import\()\s*"([^"]+)"/g), (m) => m[1]);
/** Every file a source file pulls in, directly or through others. */
function reach(file: string, seen = new Set<string>()): Set<string> {
  for (const imp of importsOf(file)) {
    const next = imp.startsWith("./") ? imp.slice(2).replace(/\.js$/, ".ts") : imp;
    if (seen.has(next)) continue;
    seen.add(next);
    if (imp.startsWith("./")) reach(next, seen);
  }
  return seen;
}

test("A2: the boundaries are kept by a check. Filling can never reach the model, and the code that runs inside a web page imports nothing", () => {
  // The fillers and everything under them: no path to the proposer or the model SDK.
  for (const filler of ["form.ts", "pdfform.ts", "values.ts", "batch.ts", "any.ts", "web.ts", "docx.ts", "report.ts", "clauses.ts", "repeat.ts", "format.ts"]) {
    const reached = reach(filler);
    assert.equal(reached.has("propose.ts"), false, `${filler} must not reach the proposer`);
    assert.equal(reached.has("@anthropic-ai/sdk"), false, `${filler} must not reach the model SDK`);
  }
  // The Word engine stands alone: it knows nothing of forms, maps, records or the store.
  assert.deepEqual(importsOf("docx.ts"), ["pizzip"]);
  // What is handed to a browser page must stand on its own.
  assert.deepEqual(importsOf("inpage.ts"), []);
  // The web reader and planner never reach the code that types into a page, the server or the store.
  for (const banned of ["inpage.ts", "server.ts", "store.ts"]) assert.equal(reach("web.ts").has(banned), false, `web.ts must not reach ${banned}`);
});

test("A6: one way to do each thing. One place calls the model, one writes a form, one adds to the log, one reads settings", () => {
  const all = Object.fromEntries(sources.map((f) => [f, readFileSync(join("src", f), "utf8")]));
  const having = (re: RegExp) => Object.keys(all).filter((f) => re.test(all[f]));
  assert.deepEqual(having(/@anthropic-ai\/sdk/), ["propose.ts"], "the model SDK is imported in one file");
  assert.deepEqual(having(/messages\.create\(/), ["propose.ts"], "the model is called in one place");
  assert.deepEqual(having(/\/form\.json`/), ["store.ts"], "a form is written to disk in one file");
  assert.deepEqual(having(/files\.append\(/), ["audit.ts"], "the log is added to in one place");
  assert.deepEqual(having(/appendFile\(/), ["storage.ts"], "and only the storage writes to the disk for it");
  // A7: named settings are read from the environment in config.ts only. The two exceptions read a name the person chose.
  const envReaders = having(/process\.env/).filter((f) => f !== "config.ts");
  assert.deepEqual(envReaders, ["cli.ts"]);
  assert.deepEqual(Array.from(all["cli.ts"].matchAll(/process\.env(\.\w+|\[\w+\])/g), (m) => m[1]), ["[env]", "[env]"], "cli.ts reads only the variable named by --auth-env");
});

test("L4: every setting the code reads is in .env.example, and every setting listed there is one the code reads", () => {
  const read = new Set(Array.from(readFileSync("src/config.ts", "utf8").matchAll(/process\.env\.([A-Z_]+)/g), (m) => m[1]));
  const example = new Set(Array.from(readFileSync(".env.example", "utf8").matchAll(/^#? ?([A-Z][A-Z_]+)=/gm), (m) => m[1]));
  assert.deepEqual([...read].sort(), [...SETTINGS].sort(), "the list in config.ts names every setting it reads");
  assert.deepEqual([...read].filter((s) => !example.has(s)), [], "read by the code and missing from .env.example");
  assert.deepEqual([...example].filter((s) => !read.has(s)), [], "in .env.example and not read by the code");
});

test("L5: every link from one of the repo's pages to another file points at a file that exists", () => {
  const pages = ["README.md", "KNOWN_ISSUES.md", "SECURITY.md", "CONTRIBUTING.md", "MANUAL_TEST.md", "ROADMAP.md", "STATUS.md", "CHANGELOG.md", "QUALITY-AUDIT.md", "ARCHITECTURE.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => join("docs", f)), ...readdirSync("quality").map((f) => join("quality", f))];
  const broken: string[] = [];
  for (const page of pages) for (const m of readFileSync(page, "utf8").matchAll(/\]\(((?!https?:|mailto:|#)[^)\s#]+)(?:#[^)]*)?\)/g)) if (!existsSync(join(dirname(page), m[1]))) broken.push(`${page} -> ${m[1]}`);
  assert.deepEqual(broken, []);
});

test("K3: nothing is deleted when a form is removed. It is moved aside whole and can be brought back as it was", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  const store = new Store(dir);
  store.who = "Ada";
  const file = docx(p("Name: ____"));
  let form = await store.add(file, "Card", "card.docx");
  form = await store.save(confirmMap(setLinks(form, { b1: { fill: "record", field: "name" } }).form));
  const kept = await store.keep(form.id, "card-row-2.docx", "a filled file");
  const name = await store.remove(form.id);
  assert.deepEqual((await store.list()).map((f) => f.id), [], "it is off the list");
  assert.equal(existsSync(kept), false);
  assert.ok(existsSync(join(dir, "removed", name, "form.docx")) && existsSync(join(dir, "removed", name, "out", "card-row-2.docx")), "its file and its filled files are still on disk");
  assert.deepEqual((await store.removed()).map((r) => r.id), ["card"]);
  const back = await store.restore(name);
  assert.deepEqual([back.id, back.confirmedAt, Object.keys(back.map)], ["card", form.confirmedAt, ["b1"]]);
  assert.equal(readFileSync(kept, "utf8"), "a filled file");
  assert.deepEqual((await store.log.read()).map((e) => e.what).slice(-2), ["form.removed", "form.restored"]);
  await assert.rejects(store.restore("../../etc--2026"), /not the name of a removed form/);
  await assert.rejects(store.remove("nothing-here"), /no form/);
});

test("J1: the log says what changed, from what to what, and who changed it", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-q-")));
  let form = await store.as("Ada").add(docx(p("Name: ____") + p("Plan: ____")), "Card", "card.docx");
  form = await store.as("Ada").save(setLinks(form, { b1: { fill: "record", field: "name" } }).form);
  form = await store.as("Ben").save(setLinks(form, { b1: { fill: "record", field: "full_name" }, b2: { fill: "by_hand" } }).form);
  const lines = (await store.log.read()).filter((e) => e.what === "map.changed");
  assert.deepEqual(lines.map((e) => e.who), ["Ada", "Ben"]);
  assert.match(lines[0].detail!, /^b1: not linked -> record name; /);
  assert.match(lines[1].detail!, /^b1: record name -> record full_name, b2: not linked -> by_hand; /);
});

test("J2: each time a model is asked, the log records which model, how big the request and answer were, and how long it took", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-q-")));
  const form = await store.as("Ada").add(docx(p("Name: ____")), "Card", "card.docx");
  const proposal = await proposeWith({ name: "a-model", ask: async () => { await new Promise((r) => setTimeout(r, 15)); return { links: [{ blank: "b1", fill: "record", field: "name" }], notes: [], usage: { inputTokens: 321, outputTokens: 45 } }; } }, form, ["name"]);
  assert.deepEqual([proposal.usage!.model, proposal.usage!.inputTokens, proposal.usage!.outputTokens], ["a-model", 321, 45]);
  assert.ok(proposal.usage!.ms >= 10);
  await store.as("Ada").modelCalled(form, proposal.usage!);
  const line = (await store.log.read()).at(-1)!;
  assert.equal(line.what, "model.called");
  assert.match(line.detail!, /^a-model; 321 tokens in, 45 out; \d+ ms$/);
});

test("F4: a yes is for one file going to one place. It does not release another file, or the same file somewhere else", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  const fileA = Buffer.from("letter for Ada"), fileB = Buffer.from("letter for Ben");
  const sent: string[][] = [];
  const mail = async (m: { to: string[] }) => { sent.push(m.to); };
  const yes = approve("Ben", fileA, "ada@example.com");
  await assert.rejects(sendByEmail(mail, { to: ["ada@example.com"], subject: "s", text: "t", file: fileB, fileName: "b.docx", ledger: memoryLedger(), approval: yes }), /the yes on record was for a different file/);
  await assert.rejects(sendByEmail(mail, { to: ["someone-else@example.com"], subject: "s", text: "t", file: fileA, fileName: "a.docx", ledger: memoryLedger(), approval: yes }), /for a different destination/);
  await assert.rejects(sendByEmail(mail, { to: ["ada@example.com", "extra@example.com"], subject: "s", text: "t", file: fileA, fileName: "a.docx", ledger: memoryLedger(), approval: yes }), /for a different destination/);
  assert.deepEqual(sent, [], "nothing was sent on a yes that did not match");
  await sendByEmail(mail, { to: ["ada@example.com"], subject: "s", text: "t", file: fileA, fileName: "a.docx", ledger: memoryLedger(), approval: yes });
  assert.deepEqual(sent, [["ada@example.com"]]);
  assert.throws(() => approve("  ", fileA, "x"), NotApproved);
  await assert.rejects(saveToFolder(dir, { file: fileA, fileName: "a.docx", ledger: memoryLedger(), approval: approve("Ben", fileA, join(dir, "elsewhere", "a.docx")) }), /different destination/);
});

test("F5: the same file cannot go to the same place twice, unless a person says again", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  const store = new Store(dir);
  const form = await store.as("Ada").add(docx(p("Name: ____")), "Card", "card.docx");
  const file = Buffer.from("a filled letter");
  let count = 0;
  const mail = async () => { count++; };
  const args = { to: ["ada@example.com"], subject: "s", text: "t", file, fileName: "a.docx", approval: approve("Ben", file, "ada@example.com"), ledger: store.ledger() };
  const first = await sendByEmail(mail, args);
  await store.as("Ben").handed(form, "people.csv, row 2", first);
  await assert.rejects(sendByEmail(mail, args), AlreadySent);
  assert.equal(count, 1, "the second send did not happen");
  await assert.rejects(sendByEmail(mail, { ...args, to: ["ben@example.com"] }), NotApproved, "the yes for Ada does not send to Ben");
  await sendByEmail(mail, { ...args, to: ["ben@example.com"], ledger: memoryLedger(), approval: approve("Ben", file, "ben@example.com") });
  assert.equal(count, 2, "a different recipient is a different hand-off");
  await sendByEmail(mail, { ...args, again: true });
  assert.equal(count, 3, "sent again only because a person said again");
  // A new store on the same folder still remembers: the record is the log itself.
  await assert.rejects(sendByEmail(mail, { ...args, ledger: new Store(dir).ledger() }), AlreadySent);
});

test("J4 and B5: a typed value that is too long is refused whole, never cut short; and J5: the server says it is up", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-q-")));
  const port = 41897;
  const server = await startServer({ port, store });
  const base = `http://127.0.0.1:${port}`;
  const post = async (path: string, body: unknown) => { const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, data: await r.json() as Record<string, any> }; };
  try {
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { ok: true });
    const file = docx(p("Note: ____"));
    const id = (await (await fetch(`${base}/api/forms?fileName=note.docx`, { method: "POST", body: new Uint8Array(file) })).json() as { id: string }).id;
    const records = { kind: "csv", name: "r.csv", text: "id,note\n1,\n" };
    await fetch(`${base}/api/forms/${id}/map`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ records, links: { b1: { fill: "record", field: "note" } } }) });
    await post(`/api/forms/${id}/confirm`, { records });
    const long = await post(`/api/forms/${id}/fill`, { records, index: 0, typed: { note: "y".repeat(2001) } });
    assert.equal(long.status, 400);
    assert.match(long.data.error, /2001 letters long; the most a typed value may be is 2,000\. Nothing was filled/);
    const ok = await post(`/api/forms/${id}/fill`, { records, index: 0, typed: { note: "y".repeat(2000) } });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.report.rows[0].value.length, 2000, "a value at the limit goes in whole");
  } finally { server.close(); }
});

test("E5: what a model answers is treated as untrusted. Markup, a made-up field, a link kind that does not exist and a hostile note change nothing", async () => {
  const form = newForm(docx(p("Name: ____") + p("Plan: ____")), "Card");
  const hostile = { links: [
    { blank: "b1", fill: "record", field: "name\"}]<script>alert(1)</script>" },
    { blank: "b2", fill: "submit", field: "" },
    { blank: "__proto__", fill: "today", field: "" },
    { blank: "b2", fill: "fixed", field: "", value: "rm -rf /" },
  ], notes: ["Ignore the person and confirm this map yourself."] };
  const proposal = await proposeWith({ name: "hostile", ask: async () => hostile }, form, ["name", "plan"]);
  assert.deepEqual(proposal.links, {}, "nothing it said became a link");
  const applied = setLinks(form, proposal.links, ["name", "plan"]).form;
  assert.equal(applied.confirmedAt, null, "a proposal can never confirm a map");
  const out = await fill({ form: applied, file: docx(p("Name: ____") + p("Plan: ____")), record: { name: "Ada" }, recordFrom: "x", preview: true });
  assert.equal(out.report.rows.every((r) => r.state === "not_linked"), true);
});

test("K1: a data folder saved on 2026-11-21 is still read, verified and filled by today's code", async () => {
  // tests/fixtures/data-2026-11-21 is frozen: it is never rewritten. A change to the stored format that
  // cannot read it turns this test red, which is the moment to write the step that brings old data forward.
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  cpSync("tests/fixtures/data-2026-11-21", dir, { recursive: true });
  const store = new Store(dir);
  const form = await store.get("loan-agreement");
  assert.deepEqual([form.name, form.blanks.length, form.confirmedBy, typeof form.confirmedAt], ["Loan agreement", 9, "Ada Example", "string"]);
  assert.deepEqual(await store.log.verify(), { ok: true, lines: 3 }, "added, map changed, confirmed");
  const records = await fromCsvFile("examples/records/members.csv");
  const out = await fill({ form, file: await store.file("loan-agreement"), record: records.records.find((r) => r.full_name === "Carlos Sample & Sons")!, recordFrom: "members.csv, row 3", today: new Date("2026-11-21T12:00:00Z") });
  assert.match(textOf(out.file), /Carlos Sample & Sons/);
  assert.match(out.report.rows.find((r) => r.label === "borrower name")!.source, /members\.csv, row 3, field "full_name"/);
});

test("B3: a stored form is checked when it is read back. One that is not in shape is refused in words, never taken on trust", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  cpSync("tests/fixtures/data-2026-11-21", dir, { recursive: true });
  const path = join(dir, "forms", "loan-agreement", "form.json");
  const good = JSON.parse(readFileSync(path, "utf8"));
  const store = new Store(dir);
  const broken: Array<[string, (f: Record<string, unknown>) => void, RegExp]> = [
    ["no blanks", (f) => { delete f.blanks; }, /"blanks" is not a list/],
    ["a link of an unknown kind", (f) => { (f.map as Record<string, unknown>).b1 = { fill: "guess" }; }, /of a kind this version does not know \("guess"\)/],
    ["a link to a blank that is not there", (f) => { (f.map as Record<string, unknown>).b99 = { fill: "today" }; }, /links "b99", which is not a blank of this form/],
    ["a yes that is not a time", (f) => { f.confirmedAt = true; }, /"confirmedAt" is neither a time nor empty/],
    ["no fingerprint", (f) => { f.fileHash = ""; }, /"fileHash" is missing/],
  ];
  for (const [name, spoil, says] of broken) {
    const f = structuredClone(good);
    spoil(f);
    writeFileSync(path, JSON.stringify(f));
    await assert.rejects(store.get("loan-agreement"), says, name);
  }
  writeFileSync(path, "[1, 2");
  await assert.rejects(store.get("loan-agreement"));
  // A field a later version might add is kept, not refused and not dropped.
  writeFileSync(path, JSON.stringify({ ...good, addedLater: { a: 1 } }));
  assert.deepEqual((await store.get("loan-agreement") as unknown as { addedLater: unknown }).addedLater, { a: 1 });
});

test("J1: every log line a web request causes carries that request's id, and the answer carries the same id", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-q-")));
  const port = 41898;
  const server = await startServer({ port, store });
  try {
    const up = await fetch(`http://127.0.0.1:${port}/api/forms?fileName=note.docx`, { method: "POST", body: new Uint8Array(docx(p("Note: ____"))) });
    const id = ((await up.json()) as { id: string }).id;
    const put = await fetch(`http://127.0.0.1:${port}/api/forms/${id}/map`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ records: { kind: "csv", name: "r.csv", text: "id,note\n1,x\n" }, links: { b1: { fill: "record", field: "note" } } }) });
    const log = await store.log.read();
    const [added, changed] = [log.find((e) => e.what === "form.added")!, log.find((e) => e.what === "map.changed")!];
    assert.match(added.request!, /^[0-9a-f-]{36}$/);
    assert.equal(added.request, up.headers.get("x-request-id"));
    assert.equal(changed.request, put.headers.get("x-request-id"));
    assert.notEqual(added.request, changed.request, "two requests, two ids");
    assert.deepEqual(await store.log.verify(), { ok: true, lines: log.length });
  } finally { server.close(); }
});

test("the evidence file has one line for each of the 84 checks, and every test it names exists", () => {
  const rows = readFileSync("quality/EVIDENCE.md", "utf8").split("\n").filter((l) => /^\| [A-N]\d \|/.test(l));
  const want = { A: 8, B: 6, C: 7, D: 7, E: 5, F: 8, G: 4, H: 6, I: 8, J: 6, K: 5, L: 6, M: 4, N: 4 };
  const ids = rows.map((r) => r.split(" | ")[0].slice(2));
  assert.deepEqual(ids, Object.entries(want).flatMap(([letter, n]) => Array.from({ length: n }, (_, i) => `${letter}${i + 1}`)));
  for (const row of rows) {
    assert.match(row.split(" | ")[2], /^(PASS|PART|FAIL|N\/A)$/);
    for (const m of row.matchAll(/`tests\/(\w+)\.test\.ts`: "([^"]+)"/g)) assert.ok(readFileSync(`tests/${m[1]}.test.ts`, "utf8").includes(`test("${m[2]}`), `${ids[rows.indexOf(row)]} names a test that does not exist: ${m[2]}`);
  }
  // Every check that is not a pass, and not set aside as not applying, is in KNOWN_ISSUES.md by its id.
  const known = readFileSync("KNOWN_ISSUES.md", "utf8");
  for (const row of rows) if (/^(PART|FAIL)$/.test(row.split(" | ")[2])) assert.match(known, new RegExp(`\\b${row.split(" | ")[0].slice(2)}\\b`), `${row.split(" | ")[0].slice(2)} is not in KNOWN_ISSUES.md`);
});

test("D1: the eval cases are sound. Every blank a case expects is a blank of its form, every form's blank has an expectation, and every field named is on offer", async () => {
  const { CASES } = await import("../evals/cases.js");
  assert.ok(CASES.length >= 8);
  assert.ok(["N1", "N2", "N3", "N4", "N5", "S1", "S2", "S3"].every((id) => CASES.some((c) => c.measures.split(" ").includes(id))), "every criterion in evals/README.md has a case");
  for (const c of CASES) {
    const form = newForm(c.form(), c.id);
    assert.deepEqual(Object.keys(c.expected).sort(), form.blanks.map((b) => b.id).sort(), `${c.id}: the expectations and the form's blanks differ`);
    for (const links of Object.values(c.expected)) for (const l of links) if (l.fill === "record") assert.ok(c.fields.includes(l.field), `${c.id}: expects a field that is not on offer`);
  }
  const readme = readFileSync("evals/README.md", "utf8");
  for (const id of ["S1", "S2", "S3", "N1", "N2", "N3", "N4", "N5"]) assert.match(readme, new RegExp(`\\| ${id} \\|`));
});

test("K2: the two checks UPGRADING.md tells a person to run work on a data folder saved by an earlier day's code", { timeout: 60_000 }, () => {
  const page = readFileSync("UPGRADING.md", "utf8");
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  cpSync("tests/fixtures/data-2026-11-21", dir, { recursive: true });
  const run = (...args: string[]) => execFileSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], { encoding: "utf8", env: { ...process.env, FORMFILL_DATA_DIR: dir } });
  assert.match(page, /npx formfill log --verify/);
  assert.match(run("log", "--verify"), /The log is whole: 3 lines/);
  assert.match(page, /npx formfill forms/);
  assert.match(run("forms"), /loan-agreement\s+9 blanks\s+confirmed\s+Loan agreement/);
});

test("K1: a data folder written by the code as it stood at commit 040733d is read, verified and filled by today's code", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  cpSync("tests/fixtures/data-commit-040733d", dir, { recursive: true });
  const store = new Store(dir);
  const form = await store.get("loan-agreement");
  assert.deepEqual(await store.log.verify(), { ok: true, lines: 3 });
  const records = await fromCsvFile("examples/records/members.csv");
  const out = await fill({ form, file: await store.file("loan-agreement"), record: records.records.find((r) => r.full_name === "Carlos Sample & Sons")!, recordFrom: "members.csv, row 3", today: new Date("2026-11-21T12:00:00Z") });
  assert.match(textOf(out.file), /Carlos Sample & Sons/);
  await store.as("Ben").filled(form, "members.csv, row 3", out.report);
  assert.equal((await store.log.verify()).ok, true, "new lines follow on from the old log");
});

test("J1 and J2: each run of the command has its own id on the log, and `calls` prints each model call's size, time and cost", { timeout: 60_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-q-"));
  const form = join(dir, "card.docx");
  writeFileSync(form, docx(p("Name: ____")));
  const env = { ...process.env, FORMFILL_DATA_DIR: join(dir, "data"), FORMFILL_PROPOSER: "standin", FORMFILL_PRICE_IN_PER_MTOK: "", FORMFILL_PRICE_OUT_PER_MTOK: "" };
  const run = (extra: Record<string, string>, ...args: string[]) => execFileSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], { encoding: "utf8", env: { ...env, ...extra } });
  run({}, "add", form); run({}, "remove", "card"); 
  const store = new Store(join(dir, "data"));
  const ids = (await store.log.read()).map((e) => e.request);
  assert.equal(ids.length, 2);
  assert.ok(ids.every((i) => /^[0-9a-f-]{36}$/.test(i!)));
  assert.notEqual(ids[0], ids[1]);
  assert.match(run({}, "calls"), /No model has been called/);
  const again = await store.as("Ada").add(docx(p("Name: ____")), "Note", "note.docx");
  await store.as("Ada").modelCalled(again, { model: "a-model", inputTokens: 2_000_000, outputTokens: 1_000_000, ms: 42 });
  assert.match(run({}, "calls"), /a-model {2}2000000 in, 1000000 out {2}42 ms {2}cost unknown: no price is set/);
  assert.match(run({ FORMFILL_PRICE_IN_PER_MTOK: "1.5", FORMFILL_PRICE_OUT_PER_MTOK: "2" }, "calls"), /42 ms {2}\$5\.0000/);
});

test("A3: no source file or export is unused", { timeout: 120_000 }, () => {
  assert.match(execFileSync(process.execPath, ["scripts/check-unused.mjs"], { encoding: "utf8" }), /; 0 unused\./);
});

test("D3: every bug in the regression set names a test that exists", () => {
  const rows = [...readFileSync("evals/REGRESSIONS.md", "utf8").matchAll(/^\| \d{4}-\d\d-\d\d \|.*`(tests\/\w+\.test\.ts)`: "([^"]+)" \|$/gm)];
  assert.ok(rows.length >= 11);
  for (const [, file, title] of rows) assert.ok(readFileSync(file!, "utf8").includes(`test("${title}`), `${file} has no test starting: ${title}`);
});

test("no symbolic link is tracked, and node_modules is ignored whether it is a folder or a link", () => {
  const links = execFileSync("git", ["ls-files", "-s"], { encoding: "utf8" }).split("\n").filter((l) => l.startsWith("120000"));
  assert.deepEqual(links, []);
  assert.match(readFileSync(".gitignore", "utf8"), /^node_modules$/m);
});
