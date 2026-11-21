import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
