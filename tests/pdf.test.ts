import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { docxPdfEngine, docxToPdf } from "../src/pdf.js";
import { proposeStandIn } from "../src/propose.js";
import { fromCsvFile } from "../src/records.js";
import { EXAMPLE_FORMS } from "../examples/make-forms.js";

/**
 * A real conversion of the three example forms, with whatever engine this machine has
 * (LibreOffice, or a Gotenberg service at GOTENBERG_URL). With no engine the test is skipped
 * and says so: it never passes by pretending.
 */
const engine = docxPdfEngine();
test(`PDF: the three filled example forms convert with a real engine (${engine ?? "none installed"})`, { skip: engine ? false : "no PDF engine on this machine: install LibreOffice or set GOTENBERG_URL", timeout: 240_000 }, async () => {
  const records = await fromCsvFile("examples/records/members.csv");
  mkdirSync("examples/out", { recursive: true });
  for (const example of EXAMPLE_FORMS) {
    const file = example.make();
    let form = newForm(file, example.name);
    form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields).form;
    // Whatever the stand-in left unlinked is left for hand, so the map can be confirmed.
    form = setLinks(form, Object.fromEntries(form.blanks.filter((b) => !form.map[b.id]).map((b) => [b.id, { fill: "by_hand" }]))).form;
    const { docx } = fillForm({ form: confirmMap(form), file, record: records.records[0], recordFrom: "members.csv, row 2" });
    const pdf = await docxToPdf(docx, example.file);
    assert.ok(pdf, `${example.name}: the engine returned a PDF`);
    assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");
    assert.ok(pdf.length > 1000, `${example.name}: the PDF has content (${pdf.length} bytes)`);
    assert.ok(pdf.includes("%%EOF"), `${example.name}: the PDF is complete`);
    writeFileSync(`examples/out/${example.file.replace(/\.docx$/, "")}-row-2.pdf`, pdf);
  }
});
