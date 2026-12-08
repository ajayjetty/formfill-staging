import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { printedBlanks } from "../src/docx.js";
import { readBlanks } from "../src/form.js";
import { docx, p } from "../examples/make-forms.js";

/** Every table row of docs/HOW-BLANKS-ARE-FOUND.md is a test case: the doc cannot say what the code does not do. */
const rows = readFileSync("docs/HOW-BLANKS-ARE-FOUND.md", "utf8").split("\n")
  .map((l) => /^\| `(.+?)` \| (.+?) \|$/.exec(l))
  .filter((m): m is RegExpExecArray => !!m)
  .map((m) => ({ line: m[1], expected: m[2] === "none" ? [] : Array.from(m[2].matchAll(/`([^`]+)`/g), (x) => x[1]) }));

test("the blank styles page has examples", () => assert.ok(rows.length >= 20));

for (const row of rows) {
  test(`docs: "${row.line}" gives ${row.expected.length ? row.expected.join(" and ") : "no blank"}`, () => {
    assert.deepEqual(printedBlanks(row.line).map((b) => b.part), row.expected);
    // And the same through a real Word file.
    assert.deepEqual(readBlanks(docx(p(row.line))).blanks.map((b) => b.part), row.expected);
  });
}

test("docs: the names the page promises", () => {
  const names = (line: string) => readBlanks(docx(p(line))).blanks.map((b) => b.label);
  assert.deepEqual(names("Dear {first_name},"), ["first name"]);
  assert.deepEqual(names("Contact: ______ (phone)"), ["Contact (phone)"]);
  assert.deepEqual(names("From ____ to ____ inclusive"), ["From", "to"]);
});

/**
 * The corpus: twelve made-up forms saved as .docx by another writer (macOS textutil), not by this
 * project's own builder. Each must read with the blank count a person counted, fill, and leave nothing unexplained.
 */
const corpus = JSON.parse(readFileSync("examples/corpus/manifest.json", "utf8")) as { forms: Array<{ file: string; blanks: number; clauses: string[] }> };
test("the corpus has twelve forms", () => assert.equal(corpus.forms.length, 12));
for (const f of corpus.forms) {
  test(`corpus: ${f.file} reads ${f.blanks} blanks and fills every one`, async () => {
    const { checkFile, newForm, setLinks, confirmMap, fillForm } = await import("../src/form.js");
    const file = readFileSync(`examples/corpus/${f.file}`);
    const check = checkFile(file);
    assert.deepEqual(check.problems, []);
    assert.equal(check.blanks.length, f.blanks);
    assert.deepEqual(check.clauses, f.clauses);
    let form = newForm(file, f.file);
    form = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b, i) => [b.id, { fill: "fixed", value: `VALUE${i + 1}` }]))).form);
    const { report } = fillForm({ form, file, record: {}, recordFrom: "none" });
    assert.equal(report.problems, 0, JSON.stringify(report.rows.filter((r) => r.problem)));
    assert.equal(report.stillBlankOnPage, 0);
    assert.equal(report.rows.filter((r) => r.state === "filled").length, f.blanks);
  });
}

test("the library reference lists every exported name, each with a sentence, and matches the code", async () => {
  const lib = await import("../src/index.js");
  const page = readFileSync("docs/LIBRARY.md", "utf8");
  assert.doesNotMatch(page, /\(no comment yet\)/, "every exported name has a comment");
  for (const name of Object.keys(lib)) if (name !== "docx") assert.ok(page.includes(`\`${name}\``), `${name} is exported and must be on the page (run npm run docs:library)`);
  const listed = Array.from(page.matchAll(/^\| `([^`]+)` \| (function|class|value) \|/gm), (m) => m[1]);
  for (const name of listed) assert.ok(name in lib, `${name} is on the page and must be exported`);
  assert.ok(listed.length > 60);
});

test("the docs build as a website, and every link inside them leads somewhere", () => {
  const said = execFileSync("node", ["scripts/site.mjs"], { encoding: "utf8" });
  assert.match(said, /every link inside them leads somewhere/);
  const page = new JSDOM(readFileSync("site/records.html", "utf8")).window.document;
  assert.ok(page.querySelector("table td code"), "tables and code are drawn");
  assert.ok([...page.querySelectorAll("a")].every((a) => /^(https?:|mailto:|#)/.test(a.getAttribute("href")!) || existsSync(`site/${a.getAttribute("href")!.split("#")[0]}`)));
});
