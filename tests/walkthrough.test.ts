import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Runs every `npm run cli -- ...` command of a docs page, in order, against a fresh data folder. */
function runPage(page: string, refused: string[] = []): { ran: number; lastOut: string; files: string[] } {
  const dataDir = mkdtempSync(join(tmpdir(), "formfill-walk-"));
  const commands = Array.from(readFileSync(page, "utf8").matchAll(/```bash\nnpm run cli -- (.+)\n```/g), (m) => m[1]);
  let lastOut = "";
  for (const c of commands) {
    try {
      lastOut = execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${c}`], { env: { ...process.env, FORMFILL_DATA_DIR: dataDir, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
    } catch (e) {
      const err = e as { status?: number; stdout?: string; stderr?: string };
      // Exit code 2 means "filled, and something needs a look". Exit code 1 is allowed only for a command the page says is refused.
      if (err.status === 1 && refused.some((r) => c.startsWith(r))) { lastOut = err.stderr ?? ""; continue; }
      assert.equal(err.status, 2, `"${c}" failed: ${err.stderr}`);
      lastOut = err.stdout ?? "";
    }
  }
  const forms = join(dataDir, "forms");
  const files = readdirSync(forms).flatMap((id) => { try { return readdirSync(join(forms, id, "out")); } catch { return []; } });
  return { ran: commands.length, lastOut, files };
}

test("docs/USE-CASES.md: every command runs, and the three walk-throughs make their files", { timeout: 120_000 }, () => {
  const r = runPage("docs/USE-CASES.md");
  assert.equal(r.ran, 16);
  assert.equal(r.files.filter((f) => f.endsWith(".docx")).length, 7, "three letters, three agreements, one application");
  assert.equal(r.files.filter((f) => f.endsWith(".report.md")).length, 7);
  assert.match(r.lastOut, /1 blank had nothing in the record/);
});

for (const [who, expects] of [["builders", /problems: 0/], ["startups", /found 12 blanks[\s\S]*still to settle before a yes: 0[\s\S]*Filled 11 blanks/], ["enterprises", /2 of 3 ready to send/]] as const) {
  test(`docs/FOR-${who.toUpperCase()}.md: its example runs and says what the page says`, { timeout: 60_000 }, () => {
    const out = execFileSync("node", ["--import", "tsx", `examples/for-${who}.ts`], { env: { ...process.env, NODE_NO_WARNINGS: "1" }, encoding: "utf8" });
    assert.match(out, expects);
    assert.match(readFileSync(`docs/FOR-${who.toUpperCase()}.md`, "utf8"), new RegExp(`examples/for-${who}\\.ts`));
  });
}

test("docs/PDF-FORMS.md: every command runs and three filled PDFs come out", { timeout: 120_000 }, async () => {
  const r = runPage("docs/PDF-FORMS.md");
  assert.equal(r.ran, 10);
  assert.equal(r.files.filter((f) => f.endsWith(".pdf")).length, 3);
  assert.equal(r.files.filter((f) => f.endsWith(".report.md")).length, 3);
  assert.match(r.lastOut, /could not be decided|had nothing in the record/);
});

test("docs/FLAT-PDFS.md: a flat form is filled, then next year's version is swapped in and filled", { timeout: 120_000 }, async () => {
  const r = runPage("docs/FLAT-PDFS.md");
  assert.equal(r.ran, 15);
  assert.ok(r.files.some((f) => f.endsWith(".pdf")));
  assert.match(r.lastOut, /Filled 5 blanks, each with its source. 3 blanks left/);
});

test("docs/WEB-FORMS.md: a page is read, mapped, confirmed and planned; asking to fill it is refused", { timeout: 120_000 }, () => {
  const r = runPage("docs/WEB-FORMS.md", ["fill contact-form"]);
  assert.equal(r.ran, 9);
  assert.ok(r.files.some((f) => f.endsWith(".plan.json")));
  assert.equal(r.files.filter((f) => /\.(docx|pdf)$/.test(f)).length, 0, "no filled file exists for a web form");
  assert.match(r.lastOut, /each plan needs its own yes/);
});

test("the command takes typed answers for what a record lacks, and saves them back only when told to", { timeout: 120_000 }, async () => {
  const { copyFileSync, writeFileSync } = await import("node:fs");
  const dataDir = mkdtempSync(join(tmpdir(), "formfill-ask-"));
  const csv = join(dataDir, "members.csv");
  copyFileSync("examples/records/members.csv", csv);
  writeFileSync(join(dataDir, "answers.json"), JSON.stringify({ phone: "555-0199" }));
  const run = (args: string) => { try { return execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${args}`], { env: { ...process.env, FORMFILL_DATA_DIR: dataDir, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" }); } catch (e) { return String((e as { stdout?: string }).stdout ?? ""); } };
  run(`add examples/forms/membership-application.docx --name "App"`);
  run(`propose app "${csv}" --proposer examples/word-matcher.ts`);
  run(`confirm app "${csv}"`);
  assert.match(run(`fill app "${csv}" --row 3`), /row 4 has nothing in: phone\. Give them with --answers/);
  const before = readFileSync(csv, "utf8");
  assert.match(run(`fill app "${csv}" --row 3 --answers "${join(dataDir, "answers.json")}" --typed-by "Ben"`), /Filled 11 blanks/);
  assert.equal(readFileSync(csv, "utf8"), before, "the records file is not touched without --save-answers");
  assert.match(run(`fill app "${csv}" --row 3 --answers "${join(dataDir, "answers.json")}" --save-answers`), /saved into members\.csv, row 4: phone/);
  assert.match(readFileSync(csv, "utf8"), /Efua Testcase,efua@example\.net,555-0199,/);
  assert.match(run(`fill app "${csv}" --row 3`), /Filled 11 blanks/, "the saved value is now the record's own");
});

for (const [file, expects] of [["records-database", /members table: 2 records[\s\S]*"id 42"/], ["records-google-sheet", /Members sheet: 2 records[\s\S]*"row 2"/]] as const) {
  test(`docs/RECORDS.md: examples/${file}.ts runs`, { timeout: 60_000 }, () => {
    assert.match(execFileSync("node", ["--import", "tsx", `examples/${file}.ts`], { encoding: "utf8" }), expects);
    assert.match(readFileSync("docs/RECORDS.md", "utf8"), new RegExp(`examples/${file}\\.ts`));
  });
}

test("docs/AUDIT.md: the log is written as the page says, the log verifies, and the filled file matches its report", { timeout: 120_000 }, () => {
  const r = runPage("docs/AUDIT.md");
  assert.equal(r.ran, 7);
  assert.match(r.lastOut, /The file is the one this report was made for, unchanged\.[\s\S]*filled from the form now on file as "Welcome letter"[\s\S]*with the map as it stands now/);
});

test("docs/AUDIT.md: what its log table shows is what the log holds", { timeout: 120_000 }, () => {
  const dataDir = mkdtempSync(join(tmpdir(), "formfill-audit-"));
  const run = (args: string) => execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${args}`], { env: { ...process.env, FORMFILL_DATA_DIR: dataDir, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
  run(`add examples/forms/welcome-letter.docx --name "Welcome letter" --by Ada`);
  run("propose welcome-letter examples/records/members.csv --by Ada --proposer examples/word-matcher.ts");
  run("confirm welcome-letter examples/records/members.csv --by Ben");
  run(`fill welcome-letter examples/records/members.csv --row 1 --out "${join(dataDir, "o")}" --by Ben`);
  const log = run("log");
  assert.match(log, /Ada +form\.added +welcome-letter +\(welcome-letter\.docx, 7 blanks\)/);
  assert.match(log, /Ada +map\.changed +welcome-letter +\(b1: not linked -> today, b2: not linked -> record full_name, .*; 7 of 7 blanks linked; proposed by stand-in\)/);
  assert.match(log, /Ben +map\.confirmed +welcome-letter/);
  assert.match(log, /Ben +form\.filled +welcome-letter +\(members\.csv, row 2; nothing to check; file [0-9a-f]{16}\)/);
  assert.match(run("log --verify"), /The log is whole: 4 lines/);
});

test("docs/RECORDS.md: its commands run, and a join names what it could not match", { timeout: 120_000 }, async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "formfill-rec-"));
  const commands = Array.from(readFileSync("docs/RECORDS.md", "utf8").matchAll(/```bash\nnpm run cli -- (.+)\n```/g), (m) => m[1]);
  assert.equal(commands.length, 4);
  const { spawnSync } = await import("node:child_process");
  let out = "", err = "";
  for (const c of commands) {
    const r = spawnSync("sh", ["-c", `node --import tsx src/cli.ts ${c}`], { env: { ...process.env, FORMFILL_DATA_DIR: dataDir, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
    assert.ok(r.status === 0 || r.status === 2, `"${c}" failed: ${r.stderr}`);
    out = r.stdout; err = r.stderr;
  }
  assert.match(err, /not joined: row 3: 2 records in visits\.csv with membership_number "M-1002"/);
  assert.match(err, /not joined: row 4: no record in visits\.csv with membership_number "M-1003"/);
  assert.match(out, /3 filled: 3 ready/);
});
