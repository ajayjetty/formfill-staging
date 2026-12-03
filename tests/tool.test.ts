/** The form filler tool for developers: two calls, coded refusals, and the same calls as JSON for any language. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { textOf } from "../src/docx.js";
import { consentForm } from "../src/pdfexamples.js";
import { FormFillError, fillWith, inspect } from "../src/tool.js";
import { docx, loanAgreement, p, welcomeLetter } from "../examples/make-forms.js";

const LETTER = { b1: { fill: "today" }, b2: { fill: "record", field: "full_name" }, b3: { fill: "record", field: "membership_number" }, b4: { fill: "record", field: "plan" }, b5: { fill: "record", field: "annual_fee" }, b6: { fill: "record", field: "fee_due_date" }, b7: { fill: "signing" } } as const;
const RECORD = { full_name: "Ada Example", membership_number: "M-1000", plan: "Family", annual_fee: "45.00", fee_due_date: "January 31, 2027" };

test("inspect says what a Word form and a PDF form hold", async () => {
  const loan = await inspect(loanAgreement());
  assert.equal(loan.kind, "docx");
  assert.equal(loan.blanks.length, 9);
  assert.deepEqual(loan.clauses, ["late_fee", "power_tool_safety"]);
  const pdf = await inspect(await consentForm());
  assert.equal(pdf.kind, "pdf");
  assert.ok(pdf.blanks.length > 0);
});

test("fillWith fills from your map with no model, and the same request gives the same bytes", async () => {
  const req = { links: LETTER, record: RECORD, recordFrom: "test", today: new Date("2027-01-04T12:00:00Z") };
  const a = await fillWith(welcomeLetter(), req), b = await fillWith(welcomeLetter(), req);
  assert.match(textOf(a.file), /Dear Ada Example,/);
  assert.equal(a.report.problems, 0);
  assert.ok(a.file.equals(b.file));
});

test("every refusal has a code a program can act on", async () => {
  const code = async (p: Promise<unknown>) => { try { await p; return "filled"; } catch (e) { assert.ok(e instanceof FormFillError, String(e)); return (e as FormFillError).code; } };
  const letter = welcomeLetter();
  assert.equal(await code(fillWith(Buffer.from("not a form"), { links: LETTER, record: RECORD })), "not_a_form");
  assert.equal(await code(fillWith(letter, { links: { ...LETTER, b99: { fill: "today" } }, record: RECORD })), "unknown_blank");
  assert.equal(await code(fillWith(letter, { links: { ...LETTER, b1: { fill: "guess" } as never }, record: RECORD })), "bad_link");
  assert.equal(await code(fillWith(letter, { links: { ...LETTER, b2: { fill: "record", field: "nickname" } }, record: RECORD })), "unknown_field");
  const { b7: _sign, ...short } = LETTER;
  assert.equal(await code(fillWith(letter, { links: short, record: RECORD })), "map_incomplete");
  assert.equal(await code(fillWith(letter, { links: null as never, record: RECORD })), "bad_request");
  // A map made for last year's form names blanks the new one no longer has.
  assert.equal(await code(fillWith(docx(p("Name: ____")), { links: LETTER, record: RECORD })), "unknown_blank");
});

const cli = ["--import", "tsx", "src/cli.ts", "json"];
test("formfill json: one JSON request in, one JSON answer out, and nothing else printed", () => {
  const file = welcomeLetter().toString("base64");
  const run = (input: string) => spawnSync(process.execPath, cli, { input, encoding: "utf8", env: { ...process.env, FORMFILL_PROPOSER: "standin" } });
  const seen = run(JSON.stringify({ action: "inspect", file }));
  assert.equal(seen.status, 0);
  assert.equal(JSON.parse(seen.stdout).blanks.length, 7);
  assert.equal(seen.stdout.trim().split("\n").length, 1);
  const filled = JSON.parse(run(JSON.stringify({ action: "fill", file, links: LETTER, record: RECORD, today: "2027-01-04T12:00:00Z" })).stdout);
  assert.equal(filled.ok, true);
  assert.match(textOf(Buffer.from(filled.file, "base64")), /Dear Ada Example,/);
  const refused = run(JSON.stringify({ action: "fill", file, links: { b1: { fill: "today" } }, record: RECORD }));
  assert.equal(refused.status, 2);
  assert.deepEqual([JSON.parse(refused.stdout).ok, JSON.parse(refused.stdout).code], [false, "map_incomplete"]);
  assert.equal(JSON.parse(run("not json").stdout).code, "bad_request");
});

test("the Python example in docs/DEVELOPERS.md fills a form through the JSON command", { timeout: 60_000 }, () => {
  const out = join(mkdtempSync(join(tmpdir(), "formfill-py-")), "filled.docx");
  const said = execFileSync("python3", ["-I", "examples/dev/fill.py", "examples/forms/welcome-letter.docx", out], { encoding: "utf8", env: { ...process.env, FORMFILL_CMD: `${process.execPath} ${cli.join(" ")}`, FORMFILL_PROPOSER: "standin" } });
  assert.match(said, /^b1 Date$/m);
  assert.match(said, /Filled 6 blanks, each with its source/);
  assert.match(textOf(readFileSync(out)), /Dear Ada Example,[\s\S]*membership number is M-1000/);
});

test("examples/dev/fill.ts runs as written and prints the blanks and the headline", { timeout: 60_000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-ts-"));
  const said = execFileSync(process.execPath, ["--import", "tsx", join(process.cwd(), "examples/dev/fill.ts")], { encoding: "utf8", cwd: process.cwd(), env: { ...process.env, FORMFILL_PROPOSER: "standin", OUT: join(dir, "filled.docx") } });
  assert.match(said, /^b7 \(signature\)$/m);
  assert.match(said, /Filled 6 blanks, each with its source/);
  assert.match(textOf(readFileSync(join(dir, "filled.docx"))), /Dear Ada Example,/);
});
