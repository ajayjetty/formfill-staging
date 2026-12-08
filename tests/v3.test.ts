/** V3 re-check, 2026-11-29: defects found by reading the early code again. Each test was red before its fix. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { fillBatch } from "../src/batch.js";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { textOf } from "../src/docx.js";
import { applyPlanInPage } from "../src/inpage.js";
import { consentForm } from "../src/pdfexamples.js";
import { newPdfForm } from "../src/pdfform.js";
import { StaleForm, Store } from "../src/store.js";
import { neverFill, newWebForm, planWebFill, readWebPage } from "../src/web.js";
import { docx, p } from "../examples/make-forms.js";

test("one damaged form does not hide the others: the list still works, and the damaged one is named", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-v3-"));
  const store = new Store(dir);
  await store.add(docx(p("Name: ____")), "Good", "good.docx");
  await store.add(docx(p("Name: ____")), "Bad", "bad.docx");
  writeFileSync(join(dir, "forms", "bad", "form.json"), "{");
  assert.deepEqual((await store.list()).map((f) => f.id), ["good"]);
  assert.deepEqual((await store.unreadable()).map((u) => u.id), ["bad"]);
  await assert.rejects(store.get("bad"));
});

test("a new version of a form keeps the old file and map, and a save from a copy read before the swap is refused", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-v3-"));
  const store = new Store(dir).as("Ada");
  const one = docx(p("Name: ____")), two = docx(p("Name: ____") + p("City: ____"));
  let form = await store.add(one, "Card", "card.docx");
  form = await store.save(setLinks(form, { b1: { fill: "record", field: "name" } }).form);
  const before = await store.get("card");
  await store.replace("card", two);
  const versions = readdirSync(join(dir, "forms", "card", "versions"));
  assert.equal(versions.length, 1);
  const kept = join(dir, "forms", "card", "versions", versions[0]!);
  assert.ok(readFileSync(join(kept, "form.docx")).equals(one));
  assert.deepEqual(JSON.parse(readFileSync(join(kept, "form.json"), "utf8")).map.b1, { fill: "record", field: "name" });
  await assert.rejects(store.save(before), StaleForm);
  assert.ok((await store.get("card")).rev! > before.rev!);
});

const set = (records: Array<Record<string, string>>, where: (i: number) => string) => ({ source: "r", fields: ["name"], records, where });

test("one record a PDF cannot print does not stop the batch: it is held with the reason and the rest are filled", async () => {
  const file = await consentForm();
  let form = await newPdfForm(file, "Consent");
  const text = form.blanks.find((b) => b.kind === "text")!;
  form = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b) => [b.id, b.id === text.id ? { fill: "record", field: "name" } : { fill: "by_hand" }]))).form);
  const out = await fillBatch({ form, file, set: set([{ name: "Ada" }, { name: "\u{1F600}\u6F22" }, { name: "Cy" }], (i) => `row ${i + 2}`) });
  assert.deepEqual(out.items.map((i) => i.where), ["row 2", "row 4"]);
  assert.match(out.summary.held.find((h) => h.where === "row 3")!.why.join(), /not filled: .*could not be written/);
  assert.deepEqual([out.summary.ready + out.summary.needALook, out.summary.filled], [3, 2]);
});

test("records whose names collide get files of their own, the same on every run", async () => {
  const file = docx(p("Name: {name}"));
  const form = confirmMap(setLinks(newForm(file, "Card"), { b1: { fill: "record", field: "name" } }).form);
  const s = set([{ name: "A" }, { name: "B" }], (i) => ["id A/1", "id A-1"][i]!);
  const names = (await fillBatch({ form, file, set: s })).items.map((i) => i.name);
  assert.equal(new Set(names).size, 2);
  assert.deepEqual((await fillBatch({ form, file, set: s, only: [{ field: "name", op: "equals", value: "B" }] })).items.map((i) => i.name), [names[1]]);
  await assert.rejects(fillBatch({ form, file: docx(p("Other: {name}")), set: s }), /not the file/);
});

const SECRET_NAMES = ["userPassword", "newPasswordAgain", "cardNumber", "nino", "tin", "taxFileNumber", "authenticator code", "passportNo", "accountNumber", "smsOtpCode"];

test("never-fill: the reader and the code that types agree on every one of these names, written any way", () => {
  for (const name of SECRET_NAMES) {
    const field = { tag: "input", type: "text", name, id: "", label: "", autocomplete: "" };
    assert.ok(neverFill(field, false), `the reader lets "${name}" be filled`);
    const dom = new JSDOM(`<form><input name="ok"><input name="${name}"></form>`, { url: "https://site.example/" });
    const g = globalThis as unknown as Record<string, unknown>;
    const was = { document: g.document, window: g.window };
    Object.assign(g, { document: dom.window.document, window: dom.window });
    try {
      // A plan edited by hand to name the field, with its key added to the expected ones.
      applyPlanInPage({ formIndex: 1, url: "https://site.example/", fieldKeys: ["ok", name], actions: [{ do: "type", field: name, value: "SECRET" }] } as never);
      applyPlanInPage({ formIndex: 1, url: "https://site.example/", fieldKeys: ["ok"], actions: [{ do: "type", field: name, value: "SECRET" }] } as never);
    } finally { Object.assign(g, was); }
    assert.equal((dom.window.document.querySelector(`[name="${name}"]`) as HTMLInputElement).value, "", `typed into "${name}"`);
  }
});

test("a date box linked to today gets the day it is here, not the day it is in London", () => {
  const page = readWebPage('<form><label>Date <input type="date" name="d"></label></form>', "https://site.example/f");
  const form = confirmMap(setLinks(newWebForm(page, "F"), { b1: { fill: "today" } }).form);
  const lateEvening = new Date(2027, 0, 15, 23, 30), earlyMorning = new Date(2027, 0, 15, 0, 30);
  for (const today of [lateEvening, earlyMorning]) assert.deepEqual(planWebFill({ form, page, record: {}, recordFrom: "r", today }).actions, [{ do: "type", field: "d", value: "2027-01-15" }]);

});

test("part of a field: the first word of a name, the last letters of a reference, and nothing guessed when the value is too short", () => {
  const file = docx(p("First name: ____") + p("Surname: ____") + p("Card ends: ____"));
  const set = setLinks(newForm(file, "Parts"), {
    b1: { fill: "part", field: "name", take: "first", of: "words" },
    b2: { fill: "part", field: "name", take: "last", count: 1, of: "words" },
    b3: { fill: "part", field: "ref", take: "last", count: 4, of: "letters" },
  }, ["name", "ref"]);
  assert.deepEqual(set.refused, []);
  const form = confirmMap(set.form);
  const good = fillForm({ form, file, record: { name: "Ada  Example", ref: "REF-00ü9" }, recordFrom: "x" });
  assert.equal(textOf(good.docx).trim(), "First name: Ada\nSurname: Example\nCard ends: 00ü9");
  assert.equal(good.report.problems, 0);
  assert.match(good.report.rows[2]!.source, /field "ref", the last 4 letters/);
  const short = fillForm({ form, file, record: { name: "Ada", ref: "12" }, recordFrom: "x" });
  assert.deepEqual(short.report.rows.map((r) => r.state), ["missing", "missing", "missing"], "a one-word name is neither a first name nor a surname for certain");
  assert.match(short.report.rows[0]!.source, /holds "Ada", which is too short to take the first word from/);
  for (const bad of [{ take: "middle", of: "words" }, { take: "first", of: "lines" }, { take: "first", of: "words", count: 0 }]) assert.equal(setLinks(form, { b1: { fill: "part", field: "name", ...bad } }).refused.length, 1);
});
