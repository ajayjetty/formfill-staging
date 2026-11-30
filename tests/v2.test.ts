/** V2 re-verification, 2026-11-29: defects found by reading the early code again. Each test was red before its fix. */
import PizZip from "pizzip";
import { PDFDocument, degrees } from "pdf-lib";
import { newPdfForm } from "../src/pdfform.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideClauses } from "../src/clauses.js";
import { textOf, xmlToText } from "../src/docx.js";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { formatValue, readNumber } from "../src/format.js";
import { csvWithValues, fromCsvText } from "../src/records.js";
import { expandRepeats } from "../src/repeat.js";
import { withChangesAccepted } from "../src/tracked.js";
import { docx, p } from "../examples/make-forms.js";

test("a number is read only when the whole value is one number; anything else goes in as it is and is flagged", () => {
  const usd = (v: string) => formatValue(v, { kind: "money", currency: "USD" });
  for (const v of ["1.234,56", "Apt 4 $30", "1,2", "12 to 15", "1 234", "20%", "12k", "EUR 20", "€20", "1.234", "--5", "(-5)", "5 5"]) {
    const got = usd(v);
    assert.equal(got.value, v, v);
    assert.match(got.failed ?? "", /could not be read as a number/, v);
  }
  for (const [v, want] of [["1234.5", "$1,234.50"], ["1,234.50", "$1,234.50"], ["$1,234", "$1,234.00"], ["(50)", "-$50.00"], ["-5", "-$5.00"], ["-$5", "-$5.00"], ["USD 20", "$20.00"], ["20 USD", "$20.00"], ["0.125", "$0.13"]]) assert.deepEqual(usd(v!), { value: want }, v);
  assert.equal(readNumber("1.234"), 1.234, "with no currency a plain decimal is a decimal");
});

test("a sum and a clause rule read numbers the same strict way", () => {
  const form = confirmMap(setLinks(newForm(docx(p("Total: ____")), "x"), { b1: { fill: "sum", fields: ["a", "b"], currency: "USD" } }).form);
  const row = fillForm({ form, file: docx(p("Total: ____")), record: { a: "$5", b: "€5" }, recordFrom: "r" }).report.rows[0]!;
  assert.equal(row.value, null);
  assert.match(row.source, /"b" holds "€5", which is not a number/);
  const rule = [{ clauseId: "c", describedAs: "over 100", when: [{ field: "fee", op: "greaterThan" as const, value: 100 }] }];
  assert.equal(JSON.stringify(decideClauses(rule, { fee: "Flat 2, 15 to 20" })).includes("undecided"), true);
  assert.notDeepEqual(decideClauses(rule, { fee: "Flat 2, 15 to 20" }), decideClauses(rule, { fee: "150" }));
});

test("a date is read only when it is a whole, real date; a day that does not exist is not rolled on", () => {
  const long = (v: string) => formatValue(v, { kind: "date", style: "long" });
  for (const v of ["February 31, 2027", "31 June 2027", "Room March 2027", "March 2027", "due 5 May 2027", "29 February 2027", "03/04/2027"]) { assert.equal(long(v).value, v); assert.ok(long(v).failed, v); }
  for (const [v, want] of [["1 March 1990", "March 1, 1990"], ["March 1st, 1990", "March 1, 1990"], ["5 Sept 2027", "September 5, 2027"], ["29 February 2028", "February 29, 2028"], ["2027-01-15T08:00", "January 15, 2027"]]) assert.deepEqual(long(v!), { value: want });
});

test("a repeated item's value is never read as a placeholder", () => {
  const out = expandRepeats(p("[[each:n]]") + p("{a} costs {b}") + p("[[/each]]"), { n: [{ a: "{b}", b: "5 & 6" }] });
  assert.match(xmlToText(out.xml), /\{b\} costs 5 & 6/);
});

test("a table row struck in tracked changes goes whole, and the other rows stay", () => {
  const cell = (t: string) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const file = docx(`<w:tbl><w:tr>${cell("Keep one")}${cell("")}</w:tr><w:tr><w:trPr><w:del w:id="1" w:author="Example"/></w:trPr>${cell("Struck row")}${cell("")}</w:tr><w:tr>${cell("Keep two")}${cell("")}</w:tr></w:tbl>`);
  const text = textOf(withChangesAccepted(file).file);
  assert.doesNotMatch(text, /Struck row/);
  assert.match(text, /Keep one[\s\S]*Keep two/);
});

const box = (inner: string, before = "", after = "") => `<w:p>${before}<w:r><mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" Requires="wps"><w:drawing><wps:wsp><wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx></wps:wsp></w:drawing></mc:Choice><mc:Fallback><w:pict><v:textbox xmlns:v="urn:schemas-microsoft-com:vml"><w:txbxContent>${inner}</w:txbxContent></v:textbox></w:pict></mc:Fallback></mc:AlternateContent></w:r>${after}</w:p>`;

test("a blank in a text box is found once and filled, and its surroundings stay (made-up markup; no Word-saved file yet)", () => {
  const run = (t: string) => `<w:r><w:t>${t}</w:t></w:r>`;
  const file = docx(p("Outside: ____") + box(p("Ref: ____") + p("Second: ____"), run("Before box. "), run("After box: ____")) + p("Last: ____"));
  let form = newForm(file, "x");
  assert.deepEqual(form.blanks.map((b) => b.label), ["Outside", "Before box. After box", "Last", "Ref", "Second"]);
  form = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b, i) => [b.id, { fill: "fixed", value: `V${i}` }]))).form);
  const out = fillForm({ form, file, record: {}, recordFrom: "r" });
  assert.equal(out.report.problems, 0);
  const xml = new PizZip(out.docx).file("word/document.xml")!.asText();
  assert.doesNotMatch(xml, /ffbox/, "nothing of the working marks is left");
  assert.match(xml, /<w:txbxContent>(?:(?!<\/w:txbxContent>)[\s\S])*V3(?:(?!<\/w:txbxContent>)[\s\S])*V4/, "the box's values are inside the box");
  const text = textOf(out.docx);
  for (const want of ["Outside: V0", "After box: V1", "Last: V2", "Ref: V3", "Second: V4", "Before box."]) assert.ok(text.includes(want), `${want} in ${text}`);
});

test("saving a typed value back to a CSV keeps its blank rows, so every record keeps its row number", () => {
  const csv = 'id,name\n1,"A\nB"\n\n2,\n\n\n3,Cy\n';
  const saved = csvWithValues(csv, 1, { name: "Bo" }).text;
  const rows = (text: string) => { const s = fromCsvText(text, "x"); return s.records.map((_, i) => s.where(i)); };
  assert.deepEqual(rows(saved), rows(csv));
  assert.equal(fromCsvText(saved, "x").records[1]!.name, "Bo");
});

test("a named content control around several paragraphs or a table keeps its words; one around a single line is a blank", () => {
  const sdt = (inner: string) => `<w:sdt><w:sdtPr><w:alias w:val="Section A"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`;
  const form = newForm(docx(sdt(p("Terms that must stay.") + p("Name: ____")) + sdt(`<w:tbl><w:tr><w:tc>${p("Cell words")}</w:tc></w:tr></w:tbl>`)), "x");
  assert.deepEqual(form.blanks.map((b) => b.label), ["Name"]);
  const done = fillForm({ form: confirmMap(setLinks(form, { b1: { fill: "fixed", value: "Ada" } }).form), file: docx(sdt(p("Terms that must stay.") + p("Name: ____")) + sdt(`<w:tbl><w:tr><w:tc>${p("Cell words")}</w:tc></w:tr></w:tbl>`)), record: {}, recordFrom: "r" });
  assert.match(textOf(done.docx), /Terms that must stay\.[\s\S]*Name: Ada[\s\S]*Cell words/);
  assert.deepEqual(newForm(docx(p("Hello") + sdt(p("Click here"))), "x").blanks.map((b) => b.label), ["Section A"]);
});

test("a box is ticked or left only on a yes or a no; any other value is flagged, the same on Word, and a typed yes counts", () => {
  const file = docx(p("[ ] Photographs allowed"));
  const form = confirmMap(setLinks(newForm(file, "x"), { b1: { fill: "tick", field: "ok" } }).form);
  const row = (record: Record<string, string>, typed?: Record<string, string>) => fillForm({ form, file, record, recordFrom: "r", ...(typed ? { typed, typedBy: "Ben" } : {}) }).report.rows[0]!;
  assert.equal(row({ ok: "on" }).value, "[x]");
  assert.deepEqual([row({ ok: "no" }).state, row({ ok: "no" }).problem], ["left", false]);
  assert.equal(row({ ok: "ask mother" }).problem, true);
  assert.match(row({ ok: "ask mother" }).note!, /not a yes or a no/);
  assert.equal(row({ ok: "" }, { ok: "yes" }).value, "[x]");
});

test("a flat PDF with blanks printed sideways is refused in words, never filled in the wrong place", async () => {
  const make = async (angle: number) => { const d = await PDFDocument.create(); d.addPage([400, 400]).drawText("Name: ________", { x: 100, y: 100, size: 12, rotate: degrees(angle) }); return Buffer.from(await d.save()); };
  await assert.rejects(async () => newPdfForm(await make(90), "x"), /Page 1 of this PDF has blanks printed sideways/);
  assert.equal((await newPdfForm(await make(0), "x")).blanks.length, 1);
});
