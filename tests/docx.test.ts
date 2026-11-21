import { test } from "node:test";
import assert from "node:assert/strict";
import PizZip from "pizzip";
import { applyClauseBlocks, fillDocx, findClauseBlocks, formBytes, printedBlanks, putInRange, textOf, xmlToText } from "../src/docx.js";
import { docx, labelTable, p, run } from "../examples/make-forms.js";

const xmlOf = (b: Buffer) => new PizZip(b).file("word/document.xml")!.asText();

test("finds every printed style of blank, each as its own place", () => {
  const text = "Name: ________\nBox [   ] here\nOn <date> we met {{client}} and {other}\n<<city>> is where";
  const parts = printedBlanks(text).map((b) => b.part);
  assert.deepEqual(parts, ["________", "[   ]", "<date>", "{{client}}", "{other}", "<<city>>"]);
  for (const b of printedBlanks(text)) assert.equal(text.split(b.token).length - 1, 1, `${b.token} stands once`);
});

test("ordinary brackets and short dashes are not blanks", () => {
  assert.deepEqual(printedBlanks('The Library ("the Lender") pays 5 < 6 and a_b [see note 2].'), []);
});

test("a blank split across three runs is filled, and the value is XML-safe", () => {
  const file = docx(p(run("Dear "), run("{{na"), run("m"), run("e}}"), run(",")));
  const out = fillDocx(file, { "Dear {{name}}": "Fish & Chips <Ltd>" }, [], undefined, undefined, { "Dear {{name}}": { part: "{{name}}" } });
  assert.deepEqual(out.filled, ["Dear {{name}}"]);
  assert.equal(textOf(out.buffer).trim(), "Dear Fish & Chips <Ltd>,");
  assert.match(xmlOf(out.buffer), /Fish &amp; Chips &lt;Ltd&gt;/);
});

test("only the blank's letters change: other runs keep their text and formatting", () => {
  const para = p(run("Rent: ", { bold: true }), run("____"), run(" per month", { bold: true }));
  const out = putInRange(para, 6, 10, "100");
  assert.equal(xmlToText(out).trim(), "Rent: 100 per month");
  assert.equal((out.match(/<w:b\/>/g) ?? []).length, 2);
  assert.equal((out.match(/<w:r>/g) ?? []).length, 3);
});

test("a paragraph with no blank is left byte for byte", () => {
  const untouched = p(run("Signed:\t", { bold: true }), run("______________"));
  const file = docx(p("Name: ____") + untouched);
  const out = fillDocx(file, { "Name: ____": "Ada" }, [], undefined, undefined, { "Name: ____": { part: "____" } });
  assert.ok(xmlOf(out.buffer).includes(untouched));
});

test("a blank with no value is left standing and reported", () => {
  const file = docx(p("Name: ____") + p("City: ______"));
  const out = fillDocx(file, { "Name: ____": "Ada" }, [], ["Name: ____", "City: ______"], undefined, { "Name: ____": { part: "____" } });
  assert.deepEqual(out.unfilled, ["City: ______"]);
  assert.match(textOf(out.buffer), /City: ______/);
});

test("a token standing in two places is refused, never filled twice", () => {
  const file = docx(p("Days: ____") + p("Days: ____"));
  const out = fillDocx(file, { "Days: ____": "5" }, [], undefined, undefined, { "Days: ____": { part: "____" } });
  assert.deepEqual(out.filled, []);
  assert.equal(out.notTaken?.[0].why, "places");
});

test("an empty table cell beside a label becomes a blank that can be filled", () => {
  const file = docx(labelTable(["Full name", "City"]));
  const blanks = printedBlanks(textOf(formBytes(file)));
  assert.deepEqual(blanks.map((b) => b.rowLabel), ["Full name", "City"]);
  const out = fillDocx(formBytes(file), { [blanks[0].token]: "Ada" }, [], undefined, undefined, { [blanks[0].token]: { part: blanks[0].part } });
  assert.match(textOf(out.buffer), /Full name\nAda\nCity\n_+/);
});

test("optional clauses: kept, removed whole, on one line or several", () => {
  const body = p("Start") + p("[[clause:a]]") + p("Clause A text") + p("[[/clause]]") + p("[[clause:b]]Clause B text[[/clause]]") + p("End");
  assert.deepEqual(findClauseBlocks(docx(body)), ["a", "b"]);
  const onlyA = applyClauseBlocks(body, ["a"]);
  assert.equal(xmlToText(onlyA.xml).trim(), "Start\nClause A text\nEnd");
  assert.deepEqual(onlyA.removed, ["b"]);
  assert.equal(xmlToText(applyClauseBlocks(body, []).xml).trim(), "Start\nEnd");
  assert.equal(xmlToText(applyClauseBlocks(body, ["a", "b"]).xml).trim(), "Start\nClause A text\nClause B text\nEnd");
});

test("an unclosed clause is an error, never a silent cut", () => {
  assert.throws(() => applyClauseBlocks(p("[[clause:a]]") + p("text"), []), /never closes/);
  assert.throws(() => applyClauseBlocks(p("text[[/clause]]"), []), /never opened/);
});
