import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { docxPdfEngine, docxToPdf } from "../src/pdf.js";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { fromCsvFile } from "../src/records.js";
import { EXAMPLE_FORMS } from "../examples/make-forms.js";
import { execFileSync } from "node:child_process";
import { textOf } from "../src/docx.js";

let hasPdfToText = true;
try { execFileSync("pdftotext", ["-v"], { stdio: "ignore" }); } catch { hasPdfToText = false; }

/**
 * A real conversion of the three example forms, with whatever engine this machine has
 * (LibreOffice, or a Gotenberg service at GOTENBERG_URL). With no engine the test is skipped
 * and says so: it never passes by pretending.
 */
const engine = docxPdfEngine();
test(`PDF: the three filled example forms convert with a real engine (${engine ?? "none installed"})`, { skip: engine ? false : "no PDF engine on this machine: install LibreOffice or set GOTENBERG_URL", timeout: 240_000 }, async () => {
  const records = await fromCsvFile("examples/records/members.csv");
  mkdirSync("examples/out", { recursive: true });
  let compared = 0;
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
    const path = `examples/out/${example.file.replace(/\.docx$/, "")}-row-2.pdf`;
    writeFileSync(path, pdf);
    // Where pdftotext is installed, the PDF must say what the Word file says: the same words in the same order.
    if (hasPdfToText) {
      const words = (t: string) => t.split(/\s+/).filter((w) => w && !/^_+$/.test(w));
      const fromPdf = words(execFileSync("pdftotext", ["-layout", path, "-"], { encoding: "utf8" }));
      const fromWord = words(textOf(docx));
      assert.deepEqual(fromPdf, fromWord, `${example.name}: the PDF's words match the Word file's`);
      compared++;
    }
  }
  // A form with a picture set into it must still be a file the engine opens and converts.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const { docx: makeDocx, p } = await import("../examples/make-forms.js");
  const signedFile = makeDocx(p("Signed: ____________") + p("Name: ____"));
  const signedForm = confirmMap(setLinks(newForm(signedFile, "Signed"), { b1: { fill: "image", field: "sig" }, b2: { fill: "record", field: "name" } }).form);
  const signed = fillForm({ form: signedForm, file: signedFile, record: { sig: "s.png", name: "Ada Example" }, recordFrom: "x", pictures: { "s.png": png } });
  const signedPdf = await docxToPdf(signed.docx, "signed.docx");
  assert.ok(signedPdf && signedPdf.subarray(0, 5).toString("latin1") === "%PDF-", "a form with a picture converts");
  if (hasPdfToText) { writeFileSync("examples/out/signed.pdf", signedPdf); assert.match(execFileSync("pdftotext", ["examples/out/signed.pdf", "-"], { encoding: "utf8" }), /Name: Ada Example/); }
  console.log(`# PDF text compared with Word text for ${compared} of ${EXAMPLE_FORMS.length} forms${hasPdfToText ? "" : " (pdftotext is not installed here)"}`);
});
