import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import PizZip from "pizzip";
import { batchZip, fillBatch, summaryMarkdown } from "../src/batch.js";
import { confirmMap, newForm, setLinks } from "../src/form.js";
import { fromCsvText, fromFhirBundle, fromJsonValue, fromXlsxFile, joinRecordSets } from "../src/records.js";
import { textOf } from "../src/docx.js";
import { docx, p } from "../examples/make-forms.js";

// Fifty made-up people: every seventh has no phone, every tenth an unreadable date, the rest are whole.
const rows = Array.from({ length: 50 }, (_, i) => ({ id: `P-${String(i + 1).padStart(3, "0")}`, name: `Person ${i + 1}`, phone: (i + 1) % 7 === 0 ? "" : `555-01${String(i).padStart(2, "0")}`, joined: (i + 1) % 10 === 0 ? "03/04/2027" : "2027-01-15", plan: i % 2 ? "Family" : "Standard" }));
const set = fromCsvText(["id,name,phone,joined,plan", ...rows.map((r) => `${r.id},${r.name},${r.phone},${r.joined},${r.plan}`)].join("\n"), "people.csv");
const file = docx(p("Member {id}: {name}") + p("Phone: ____") + p("Joined: ____"));
const form = confirmMap(setLinks(newForm(file, "Card"), { b1: { fill: "record", field: "id" }, b2: { fill: "record", field: "name" }, b3: { fill: "record", field: "phone" }, b4: { fill: "record", field: "joined", format: { kind: "date", style: "long" } } }).form);

test("a batch of fifty: every record filled, and one summary of how many are ready and why the rest are not", async () => {
  const { items, summary } = await fillBatch({ form, file, set });
  assert.equal(items.length, 50);
  assert.deepEqual([summary.total, summary.filled, summary.ready, summary.needALook], [50, 50, 38, 12]);
  assert.deepEqual(summary.reasons, [{ why: "Phone: still blank", records: 7 }, { why: "Joined: went in unformatted", records: 5 }], "seven lack a phone and five have a date that cannot be read");
  assert.deepEqual(summary.held.find((h) => h.where === "row 8")!.why, ["Phone: still blank"]);
  assert.match(textOf(items[0].file), /Member P-001: Person 1\nPhone: 555-0100\nJoined: January 15, 2027/);
  const md = summaryMarkdown(summary);
  assert.match(md, /\*\*Ready: 38\*\*/);
  assert.match(md, /\| Phone: still blank \| 7 \|/);
});

test("one zip holds every filled file, every report and the summary", async () => {
  const { items, summary } = await fillBatch({ form, file, set });
  const zip = new PizZip(batchZip(items, summary));
  const names = Object.keys(zip.files);
  assert.equal(names.length, 101);
  assert.ok(names.includes("SUMMARY.md") && names.includes("card-row-2.docx") && names.includes("card-row-51.report.md"));
  assert.match(textOf(zip.file("card-row-2.docx")!.asNodeBuffer()), /Person 1/);
});

test("a batch can be resumed, and narrowed to the records that match a rule", async () => {
  const first = await fillBatch({ form, file, set, alreadyDone: (_name, i) => i < 20 });
  assert.deepEqual([first.summary.alreadyDone, first.summary.filled], [20, 30]);
  assert.equal(first.items[0].where, "row 22");
  const family = await fillBatch({ form, file, set, only: [{ field: "plan", op: "equals", value: "family" }] });
  assert.deepEqual([family.summary.filteredOut, family.summary.filled], [25, 25]);
  const withPhone = await fillBatch({ form, file, set, only: [{ field: "phone", op: "exists" }, { field: "plan", op: "equals", value: "Standard" }] });
  assert.equal(withPhone.summary.filled, 21);
  assert.ok(withPhone.items.every((it) => !it.report.rows.some((r) => r.state === "missing")));
});

test("records from two sources are joined on a key; no match and several matches are named, never guessed", () => {
  const people = fromCsvText("id,name,city\n1,Ada,Anytown\n2,Ben,\n3,Cy,Otherville\n4,Di,Anytown\n", "people.csv");
  const orders = fromJsonValue([{ id: "1", item: "Ladder", city: "IGNORED" }, { id: "2", item: "Drill" }, { id: "2", item: "Saw" }, { id: "9", item: "Hammer" }], "orders.json");
  const joined = joinRecordSets(people, orders, "id");
  assert.equal(joined.source, "people.csv with orders.json (joined on id)");
  assert.deepEqual(joined.records[0], { id: "1", name: "Ada", city: "Anytown", item: "Ladder" }, "the first source's own fields win");
  assert.equal(joined.records[1].item, undefined);
  assert.deepEqual(joined.unmatched, ['row 3: 2 records in orders.json with id "2"', 'row 4: no record in orders.json with id "3"', 'row 5: no record in orders.json with id "4"']);
  assert.ok(joined.fields.includes("item"));
  assert.throws(() => joinRecordSets(people, orders, "name"), /Both sources need the field "name"/);
});

test("an Excel sheet is read: shared and inline text, numbers, a named sheet, and the row each record sits on", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-xlsx-"));
  const zip = new PizZip();
  zip.file("xl/workbook.xml", `<workbook xmlns:r="x"><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="Members &amp; fees" sheetId="2" r:id="rId2"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<Relationships><Relationship Id="rId1" Type="t" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="t" Target="worksheets/sheet2.xml"/></Relationships>`);
  zip.file("xl/sharedStrings.xml", `<sst><si><t>name</t></si><si><t>fee</t></si><si><r><t>Ada </t></r><r><t>Example</t></r></si><si><t>Fish &amp; Chips</t></si></sst>`);
  zip.file("xl/worksheets/sheet1.xml", `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>only a note</t></is></c></row></sheetData></worksheet>`);
  zip.file("xl/worksheets/sheet2.xml", `<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>paid</t></is></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>40.5</v></c><c r="C2" t="b"><v>1</v></c></row><row r="3"/><row r="4"><c r="A4" t="s"><v>3</v></c><c r="C4" t="b"><v>0</v></c></row></sheetData></worksheet>`);
  const path = join(dir, "members.xlsx");
  writeFileSync(path, zip.generate({ type: "nodebuffer" }));
  const sheet = await fromXlsxFile(path, { sheet: "Members & fees" });
  assert.equal(sheet.source, "members.xlsx, sheet Members & fees");
  assert.deepEqual(sheet.fields, ["name", "fee", "paid"]);
  assert.deepEqual(sheet.records, [{ name: "Ada Example", fee: "40.5", paid: "yes" }, { name: "Fish & Chips", fee: "", paid: "no" }]);
  assert.equal((await fromXlsxFile(path)).fields[0], "only a note", "with no sheet named, the first one");
  await assert.rejects(fromXlsxFile(path, { sheet: "Nope" }), /has no sheet "Nope". It has: Notes, Members & fees/);
});

test("a FHIR bundle of synthetic data gives one record per patient, with their own coverage, and fills a pack form", async () => {
  const { PACKS, packDocx } = await import("../examples/packs.js");
  const bundle = { resourceType: "Bundle", type: "collection", entry: [
    { resource: { resourceType: "Patient", id: "ex-1", identifier: [{ value: "EX-0001" }], name: [{ use: "nickname", given: ["Addie"] }, { use: "official", family: "Example", given: ["Ada", "Marie"] }], birthDate: "1990-03-01", gender: "female", telecom: [{ system: "phone", value: "555-0101" }, { system: "email", value: "ada@example.com" }], address: [{ line: ["4 Placeholder Road", "Flat 2"], city: "Anytown", postalCode: "00001" }] } },
    { resource: { resourceType: "Coverage", id: "cov-1", beneficiary: { reference: "Patient/ex-1" }, subscriberId: "EXM-445566", payor: [{ display: "Example Mutual" }], class: [{ type: { coding: [{ code: "plan" }] }, name: "Standard" }] } },
    { resource: { resourceType: "Patient", id: "ex-2", name: [{ family: "Sample", given: ["Ben"] }], birthDate: "1985-07-12" } },
    { resource: { resourceType: "Observation", id: "ignored" } },
  ] };
  const set = fromFhirBundle(bundle, "synthetic.json");
  assert.equal(set.records.length, 2);
  assert.deepEqual(set.records[0], { patient_name: "Ada Marie Example", given_name: "Ada Marie", family_name: "Example", date_of_birth: "1990-03-01", sex: "female", patient_id: "EX-0001", phone: "555-0101", email: "ada@example.com", address: "4 Placeholder Road, Flat 2", city: "Anytown", postcode: "00001", insurer: "Example Mutual", policy_number: "EXM-445566", plan: "Standard" });
  assert.deepEqual([set.records[1].patient_name, set.records[1].insurer, set.where(1)], ["Ben Sample", "", "Patient ex-2"]);
  assert.throws(() => fromFhirBundle({ resourceType: "Bundle", entry: [] }), /holds no Patient/);
  // The consent form of the healthcare pack, filled from the bundle's first patient.
  const consent = PACKS.find((p) => p.id === "healthcare")!.forms.find((f) => f.name === "Consent to share records")!;
  const consentFile = packDocx(consent);
  let cform = newForm(consentFile, "Consent");
  cform = confirmMap(setLinks(cform, Object.fromEntries(cform.blanks.map((b) => [b.id, b.label === "patient name" ? { fill: "record", field: "patient_name" } : b.label === "date of birth" ? { fill: "record", field: "date_of_birth", format: { kind: "date", style: "long" } } : b.label === "referred to" ? { fill: "fixed", value: "Example Physiotherapy Centre" } : { fill: "signing", signer: "the patient" }]))).form);
  const { fillForm } = await import("../src/form.js");
  const out = fillForm({ form: cform, file: consentFile, record: set.records[0], recordFrom: `${set.source}, ${set.where(0)}` });
  assert.match(textOf(out.docx), /I, Ada Marie Example, born March 1, 1990, agree/);
  assert.equal(out.report.rows.find((r) => r.label === "patient name")!.source, 'synthetic.json, Patient ex-1, field "patient_name"');
});
