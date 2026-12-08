/** V4 re-check, 2026-11-29: encodings, Excel and letters Word cannot hold. Each test was red before its fix. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import PizZip from "pizzip";
import { textOf } from "../src/docx.js";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { fromCsvFile, fromCsvText, fromXlsxFile } from "../src/records.js";
import { expandRepeats } from "../src/repeat.js";
import { docx, p } from "../examples/make-forms.js";

const dir = mkdtempSync(join(tmpdir(), "formfill-v4-"));
const put = (name: string, bytes: Buffer) => { writeFileSync(join(dir, name), bytes); return join(dir, name); };

test("a CSV in another encoding is refused in words, never printed with lost letters; UTF-16 with its mark is read", async () => {
  await assert.rejects(fromCsvFile(put("w.csv", Buffer.from("id,name\n1,Jos\xe9", "latin1"))), /not saved as UTF-8/);
  await assert.rejects(fromCsvFile(put("n.csv", Buffer.from("id,name\n1,x", "utf16le"))), /not saved as UTF-8/);
  const utf16 = await fromCsvFile(put("u.csv", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("id,name\n1,José", "utf16le")])));
  assert.deepEqual(utf16.records, [{ id: "1", name: "José" }]);
});

test("a CSV split by semicolons or tabs, or with a quote that never closes, is refused in words", () => {
  assert.throws(() => fromCsvText("id;name\n1;Ada"), /separated by semicolons/);
  assert.throws(() => fromCsvText("id\tname\n1\tAda"), /separated by tabs/);
  assert.throws(() => fromCsvText('id,name\n1,"Ada\n2,Bo'), /Row 2 of this CSV opens a quote/);
  assert.equal(fromCsvText("name\nAda; Bo").records[0]!.name, "Ada; Bo", "one plain column is still a CSV");
});

const xlsx = (name: string, rows: string, shared = "", book = "") => {
  const z = new PizZip();
  z.file("xl/workbook.xml", `<workbook xmlns:r="r">${book}<sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  z.file("xl/_rels/workbook.xml.rels", `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`);
  z.file("xl/worksheets/sheet1.xml", `<worksheet><sheetData>${rows}</sheetData></worksheet>`);
  z.file("xl/styles.xml", `<styleSheet><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;day&quot;0.00"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>`);
  if (shared) z.file("xl/sharedStrings.xml", `<sst>${shared}</sst>`);
  return put(name, z.generate({ type: "nodebuffer" }) as Buffer);
};
const c = (ref: string, v: string, at = "") => `<c r="${ref}"${at}><v>${v}</v></c>`;

test("Excel: a date cell is a day, not a count; an error is empty; a number is as Excel keeps it; rows are the sheet's own", async () => {
  const head = (n: number) => `<row r="1">${["a", "b", "c", "d", "e"].slice(0, n).map((x, i) => `<c r="${"ABCDE"[i]}1" t="inlineStr"><is><t>${x}</t></is></c>`).join("")}</row>`;
  const set = await fromXlsxFile(xlsx("a.xlsx", `${head(5)}<row r="2"/><row r="3">${c("A3", "46402", ' s="1"')}${c("B3", "46402.5", ' s="2"')}${c("C3", "5", ' s="3"')}${c("D3", "0.30000000000000004")}${c("E3", "#REF!", ' t="e"')}</row><row r="4">${c("A4", "1E-3")}${c("B4", "12", ' s="0"')}</row>`));
  assert.deepEqual(set.records[0], { a: "2027-01-15", b: "2027-01-15", c: "5", d: "0.3", e: "" });
  assert.equal(set.records[1]!.a, "0.001");
  assert.deepEqual([set.where(0), set.where(1)], ["row 3", "row 4"]);
  const mac = await fromXlsxFile(xlsx("m.xlsx", `${head(1)}<row r="2">${c("A2", "44940", ' s="1"')}</row>`, "", '<workbookPr date1904="1"/>'));
  assert.equal(mac.records[0]!.a, "2027-01-15");
});

test("Excel: an empty shared text does not shift the others, and a reading guide is not part of the name", async () => {
  const t = (ref: string, n: number) => c(ref, String(n), ' t="s"');
  const set = await fromXlsxFile(xlsx("s.xlsx", `<row r="1">${t("A1", 0)}</row><row r="2">${t("A2", 2)}</row>`, `<si><t>name</t></si><si/><si><t>山田</t><rPh sb="0" eb="2"><t>ヤマダ</t></rPh></si>`));
  assert.deepEqual(set.records, [{ name: "山田" }]);
});

test("a value Word cannot hold is not written and is flagged, in a blank and in a repeated part; other languages go in as they are", () => {
  const file = docx(p("Name: ____"));
  const form = confirmMap(setLinks(newForm(file, "x"), { b1: { fill: "record", field: "n" } }).form);
  const run = (n: string) => fillForm({ form, file, record: { n }, recordFrom: "r" });
  for (const bad of ["a\u0001b", "x￾y", "a\ud800b"]) {
    const out = run(bad);
    assert.equal(out.report.problems, 1, JSON.stringify(bad));
    assert.match(out.report.rows[0]!.note!, /control character or half a letter/);
    assert.match(textOf(out.docx), /Name: _{4}/);
  }
  for (const good of ["محمد", "שלום", "山田太郎", "नमस्ते", "😀", "two\nlines", "tab\there"]) assert.equal(run(good).report.problems, 0, good);
  const rep = expandRepeats(p("[[each:n]]") + p("{a}") + p("[[/each]]"), { n: [{ a: "x\u0001" }] });
  assert.doesNotMatch(rep.xml, /\u0001/);
  assert.equal(rep.done[0]!.problem, true);
});
