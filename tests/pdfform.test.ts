import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import { fill, readForm } from "../src/any.js";
import { confirmMap, mapProblems, newForm, setLinks } from "../src/form.js";
import { emptyFields, fillPdfForm, newPdfForm, pdfFieldValues, readPdfBlanks } from "../src/pdfform.js";
import { consentForm, EXAMPLE_PDF_CSV, EXAMPLE_PDF_FORMS, insuranceStyleApplication, taxStyleReturn } from "../src/pdfexamples.js";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { fromCsvText } from "../src/records.js";

const records = fromCsvText(EXAMPLE_PDF_CSV, "people.csv");
const TODAY = new Date("2026-11-20T12:00:00Z");
const rec = (i: number) => ({ record: records.records[i], recordFrom: `people.csv, ${records.where(i)}`, today: TODAY });

const TAX_MAP = {
  b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "reference" },
  b3: { fill: "record", field: "year_end", format: { kind: "date", style: "long" } },
  b4: { fill: "record", field: "total_income", format: { kind: "money", currency: "USD" } },
  b5: { fill: "record", field: "filing_status" }, b6: { fill: "record", field: "statement_attached" },
  b7: { fill: "today" }, b8: { fill: "signing" },
};

test("the three example PDFs are the same bytes every time, and are read: fields in order, kind, page, options, limits", async () => {
  for (const f of EXAMPLE_PDF_FORMS) assert.ok((await f.make()).equals(await f.make()), f.file);
  const { blanks, signed } = await readPdfBlanks(await taxStyleReturn());
  assert.equal(signed, false);
  assert.deepEqual(blanks.map((b) => [b.token, b.kind, b.page]), [
    ["taxpayer.full_name", "text", 1], ["taxpayer.reference", "text", 1], ["return.year_end", "text", 1], ["income.total", "text", 1],
    ["filing.status", "radio", 1], ["attachments.statement", "checkbox", 1], ["declaration.date", "text", 2], ["declaration.signature_line", "text", 2],
  ]);
  assert.equal(blanks[0].label, "taxpayer full name");
  assert.equal(blanks[1].maxLength, 8);
  assert.deepEqual(blanks[4].options, ["Single", "Joint", "Other"]);
  assert.equal(blanks[4].line, 'page 1, choose-one group "filing.status": Single / Joint / Other');
  assert.deepEqual((await readPdfBlanks(await insuranceStyleApplication())).blanks[2].options, ["Contents", "Buildings", "Contents and buildings"]);
});

test("a PDF form goes through the same steps as a Word form: propose, correct, confirm, fill, report", async () => {
  const file = await taxStyleReturn();
  let form = await readForm(file, "Tax-style return", "tax-style-return.pdf");
  assert.equal(form.kind, "pdf");
  const proposal = proposeStandIn(form, records.fields);
  assert.deepEqual(proposal.links.b1, { fill: "record", field: "full_name" });
  form = setLinks(form, proposal.links, records.fields).form;
  await assert.rejects(fill({ form, file, ...rec(0) }), /not confirmed/);
  form = setLinks(form, TAX_MAP, records.fields).form;
  assert.deepEqual(mapProblems(form, records.fields), []);
  form = confirmMap(form, records.fields);
  const out = await fill({ form, file, ...rec(0) });
  assert.equal(out.ext, "pdf");
  assert.deepEqual(await pdfFieldValues(out.file), {
    "taxpayer.full_name": "Ada Example", "taxpayer.reference": "AB123456", "return.year_end": "December 31, 2026", "income.total": "$41,250.50",
    "filing.status": "Single", "attachments.statement": true, "declaration.date": "November 20, 2026", "declaration.signature_line": "",
  });
  assert.equal(out.report.problems, 0);
  assert.equal(out.report.stillBlankOnPage, 1, "the signature line, left on purpose");
  assert.equal(out.report.rows.find((r) => r.blank === "b4")!.source, 'people.csv, row 2, field "total_income"');
  assert.match(out.report.rows.find((r) => r.blank === "b4")!.note!, /written as money in USD; the record has "41250.5"/);
  await assert.rejects(fill({ form, file: await consentForm(), ...rec(0) }), /not the file/);
});

test("values show in any viewer: the filled page's own content holds them", async () => {
  const file = await taxStyleReturn();
  const form = confirmMap(setLinks(await newPdfForm(file, "T"), TAX_MAP).form);
  const { pdf } = await fillPdfForm({ form, file, ...rec(0) });
  const doc = await PDFDocument.load(pdf);
  const field = doc.getForm().getTextField("taxpayer.full_name");
  const appearance = field.acroField.getWidgets()[0].getNormalAppearance();
  const stream = doc.context.lookup(appearance) as unknown as { getContents(): Uint8Array };
  const { inflateSync } = await import("node:zlib");
  let content = Buffer.from(stream.getContents());
  try { content = inflateSync(content); } catch { /* stored plain */ }
  const hexName = Buffer.from("Ada Example", "latin1").toString("hex").toUpperCase();
  assert.ok(content.toString("latin1").includes("Ada Example") || content.toString("latin1").toUpperCase().includes(hexName), "the field's drawn appearance holds the value");
});

test("a field takes only what it can take: a list's own options, its length limit; nothing is guessed", async () => {
  const tax = await taxStyleReturn();
  const form = confirmMap(setLinks(await newPdfForm(tax, "T"), TAX_MAP).form);
  const carlos = await fillPdfForm({ form, file: tax, ...rec(1) });
  const v = await pdfFieldValues(carlos.pdf);
  assert.equal(v["filing.status"], "Joint", "the record says joint; the form's own spelling is used");
  assert.equal(v["income.total"], "");
  assert.equal(v["attachments.statement"], false);
  assert.equal(carlos.report.rows[0].state, "missing");
  assert.match(carlos.report.rows.find((r) => r.blank === "b6")!.source, /is "no"\. Left unticked/);

  const efua = await fillPdfForm({ form, file: tax, ...rec(2) });
  const byBlank = Object.fromEntries(efua.report.rows.map((r) => [r.blank, r]));
  assert.match(byBlank.b2.note!, /longer than the 8 letters this field allows/);
  assert.match(byBlank.b5.note!, /"Married" is not one of this field's options \(Single, Joint, Other\)/);
  assert.equal(byBlank.b6.state, "missing", "an empty field never unticks a box quietly");
  assert.equal((await pdfFieldValues(efua.pdf))["taxpayer.reference"], "");
  assert.equal(efua.report.notes.length, 0, "the empty fields in the file are the ones the report explains");
  assert.match(efua.report.headline, /Not ready to send/);

  const cover = await insuranceStyleApplication();
  const coverForm = confirmMap(setLinks(await newPdfForm(cover, "C"), { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "address" }, b3: { fill: "record", field: "cover_type" }, b4: { fill: "record", field: "sum_insured", format: { kind: "number", decimals: 0 } }, b5: { fill: "tick", field: "previous_claims", equals: "yes" }, b6: { fill: "record", field: "start_date", format: { kind: "date", style: "iso" } } }).form);
  const flood = await fillPdfForm({ form: coverForm, file: cover, ...rec(1) });
  assert.match(flood.report.rows.find((r) => r.blank === "b3")!.note!, /"Flood" is not one of this field's options/);
  assert.equal((await pdfFieldValues(flood.pdf)).previous_claims, true);
  assert.equal((await pdfFieldValues((await fillPdfForm({ form: coverForm, file: cover, ...rec(0) })).pdf)).cover_type, "Contents");
});

test("flatten: the values stay on the page and no field is left to edit", async () => {
  const file = await consentForm();
  const form = confirmMap(setLinks(await newPdfForm(file, "Consent"), { b1: { fill: "record", field: "full_name" }, b2: { fill: "tick", field: "agrees" }, b3: { fill: "tick", field: "contact_again" }, b4: { fill: "today" }, b5: { fill: "signing" } }).form);
  const kept = await fillPdfForm({ form, file, ...rec(0) });
  assert.deepEqual(await emptyFields(kept.pdf), ["signature"]);
  const flat = await fillPdfForm({ form, file, ...rec(0), flatten: true });
  assert.equal((await PDFDocument.load(flat.pdf)).getForm().getFields().length, 0);
  assert.match(flat.report.reminders.join(" "), /flattened/);
});

test("what cannot be read is refused in plain words: XFA, a locked file, a PDF with no fields, a damaged one", async () => {
  const xfa = await PDFDocument.load(await consentForm());
  (xfa.catalog.lookup(PDFName.of("AcroForm")) as PDFDict).set(PDFName.of("XFA"), xfa.context.obj([]));
  await assert.rejects(newPdfForm(Buffer.from(await xfa.save({ updateFieldAppearances: false })), "x"), /XFA form/);
  const locked = await PDFDocument.load(await consentForm());
  locked.context.trailerInfo.Encrypt = locked.context.register(locked.context.obj({ Filter: "Standard" }));
  await assert.rejects(newPdfForm(Buffer.from(await locked.save()), "x"), /locked/);
  const plain = await PDFDocument.create(); plain.addPage();
  await assert.rejects(newPdfForm(Buffer.from(await plain.save()), "x"), /no fields and no printed blanks/);
  await assert.rejects(newPdfForm(Buffer.from("%PDF-1.7 nonsense"), "x"), /could not be read/);
  assert.throws(() => newForm(Buffer.from("%PDF-1.7"), "x"), /is a PDF, not a Word file/);
});

test("a PDF that was already signed says the signature no longer covers the filled file", async () => {
  const doc = await PDFDocument.load(await consentForm());
  // A signature field that already holds a signature, added to the form's own list of fields.
  const sig = doc.context.obj({ FT: "Sig" });
  sig.set(PDFName.of("T"), PDFString.of("approval"));
  sig.set(PDFName.of("V"), doc.context.obj({ Type: "Sig" }));
  const acro = doc.catalog.lookup(PDFName.of("AcroForm")) as PDFDict;
  (acro.lookup(PDFName.of("Fields")) as PDFArray).push(doc.context.register(sig));
  const file = Buffer.from(await doc.save({ updateFieldAppearances: false }));
  const form = await newPdfForm(file, "Signed");
  assert.equal(form.signedPdf, true);
  const linked = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b) => [b.id, { fill: "by_hand" }]))).form);
  assert.match((await fillPdfForm({ form: linked, file, ...rec(0) })).report.reminders.join(" "), /signature no longer covers it/);
});

test("a PDF with no fields: printed lines, dots and boxes are found with their places, named by the words beside them", async () => {
  const { flatCertificate } = await import("../src/pdfexamples.js");
  const form = await newPdfForm(await flatCertificate(), "Certificate");
  assert.equal(form.flatPdf, true);
  assert.deepEqual(form.blanks.map((b) => [b.label, b.kind]), [["Holder", "flat"], ["Date", "flat"], ["Address of the holder", "flat"], ["Reference", "flat"], ["Cover in force", "flatbox"], ["yes Claims made", "flatbox"], ["Signed", "flat"]]);
  const holder = form.blanks[0].pos!;
  assert.ok(holder.x > 85 && holder.x < 100 && holder.y === 700 && holder.width > 150, JSON.stringify(holder));
  assert.equal(form.blanks[0].line, "page 1: Holder: ______________________________ Date: ______________");
});

test("a flat PDF is filled by writing on its lines: the value sits where the blank is, a long one is made smaller, a too-long one is refused", async () => {
  const { flatCertificate } = await import("../src/pdfexamples.js");
  const { pageText } = await import("../src/flatpdf.js");
  const file = await flatCertificate();
  let form = await newPdfForm(file, "Certificate");
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "start_date", format: { kind: "date", style: "short" } }, b3: { fill: "record", field: "address" }, b4: { fill: "record", field: "reference" }, b5: { fill: "tick", field: "agrees" }, b6: { fill: "tick", field: "previous_claims", equals: "yes" }, b7: { fill: "signing" } }).form);
  const out = await fillPdfForm({ form, file, ...rec(0) });
  assert.equal(out.report.problems, 0);
  assert.equal(out.report.stillBlankOnPage, 2, "the unticked box and the signature line");
  const items = (await pageText(out.pdf))[0].items;
  const at = (text: string) => items.find((i) => i.str === text);
  const name = at("Ada Example")!;
  assert.ok(name, "the value is on the page as text");
  assert.ok(Math.abs(name.x - (form.blanks[0].pos!.x + 1)) < 0.5 && Math.abs(name.y - 701.5) < 0.5, `written on its line: ${JSON.stringify(name)}`);
  assert.ok(at("1/15/27") && at("AB123456") && at("x"));
  assert.equal(items.filter((i) => i.str === "x").length, 1, "one box ticked, the other left");
  assert.equal(at("4 Placeholder Road, Anytown")!.size, 11);

  const long = await fillPdfForm({ form, file, record: { ...records.records[0], full_name: "Dr Ada Example of the Example Tool Library", start_date: "2027-01-15" }, recordFrom: "x", today: TODAY });
  assert.match(long.report.rows.find((r) => r.blank === "b1")!.note!, /made smaller to fit its line/);
  const tooLong = await fillPdfForm({ form, file, record: { ...records.records[0], reference: "R".repeat(80) }, recordFrom: "x", today: TODAY });
  assert.match(tooLong.report.rows[0].note!, /too long for its line/);
  assert.equal((await pageText(tooLong.pdf))[0].items.some((i) => i.str.startsWith("RRRR")), false);
});

test("a PDF that is only a picture is called a scan; a page of plain words has nothing to fill", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const scan = await PDFDocument.create();
  const page = scan.addPage([612, 792]);
  page.drawImage(await scan.embedPng(png), { x: 0, y: 0, width: 612, height: 792 });
  await assert.rejects(newPdfForm(Buffer.from(await scan.save()), "x"), /is a scan/);
  const words = await PDFDocument.create();
  words.addPage().drawText("Nothing to fill in here.", { x: 50, y: 700, size: 11 });
  await assert.rejects(newPdfForm(Buffer.from(await words.save()), "x"), /no fields and no printed blanks/);
});

test("next year's form: links carry over to the blanks that are the same, the new one waits for a person, and the yes is asked again", async () => {
  const { flatCertificate } = await import("../src/pdfexamples.js");
  const { carryOver } = await import("../src/versions.js");
  const y1 = await flatCertificate(2026), y2 = await flatCertificate(2027);
  let old = await newPdfForm(y1, "Certificate");
  old = confirmMap(setLinks(old, { b1: { fill: "record", field: "full_name" }, b2: { fill: "today" }, b3: { fill: "record", field: "address" }, b4: { fill: "record", field: "reference" }, b5: { fill: "tick", field: "agrees" }, b6: { fill: "tick", field: "previous_claims", equals: "yes" }, b7: { fill: "signing" } }).form);
  await assert.rejects(fillPdfForm({ form: old, file: y2, ...rec(0) }), /not the file/, "the old yes does not cover the new file");
  const r = carryOver(old, await newPdfForm(y2, "ignored"));
  assert.equal(r.carried.length, 7);
  assert.deepEqual(r.toLink, ["Agent code"]);
  assert.deepEqual(r.gone, []);
  assert.equal(r.form.confirmedAt, null);
  assert.equal(r.form.name, "Certificate");
  assert.match(mapProblems(r.form).join(" "), /"Agent code".*is not linked/);
  const ready = confirmMap(setLinks(r.form, { [r.form.blanks.find((b) => b.label === "Agent code")!.id]: { fill: "by_hand" } }).form);
  assert.equal((await fillPdfForm({ form: ready, file: y2, ...rec(0) })).report.problems, 0);
  // Two blanks with the same name are never matched by guess.
  const twins = carryOver({ ...old, blanks: old.blanks.map((b) => ({ ...b, label: "Line" })) }, { ...r.form, blanks: r.form.blanks.map((b) => ({ ...b, label: "Line" })) });
  assert.equal(twins.carried.length, 0);
});

test("a flat PDF takes a signature picture on its line, and a row of boxes takes one letter each", async () => {
  const { flatCertificate } = await import("../src/pdfexamples.js");
  const { pageText } = await import("../src/flatpdf.js");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const file = await flatCertificate(2028);
  let form = await newPdfForm(file, "Certificate");
  const comb = form.blanks.find((b) => b.kind === "flatcomb")!;
  assert.deepEqual([comb.label, comb.maxLength], ["Postcode", 6]);
  const signed = form.blanks.find((b) => b.label === "Signed")!;
  const links = Object.fromEntries(form.blanks.map((b) => [b.id, { fill: "by_hand" } as unknown]));
  links[comb.id] = { fill: "record", field: "postcode" };
  links[signed.id] = { fill: "image", field: "signature", widthMm: 30 };
  form = confirmMap(setLinks(form, links).form);
  const out = await fillPdfForm({ form, file, record: { postcode: "AB1 2C", signature: "sig.png" }, recordFrom: "x", pictures: { "sig.png": png } });
  assert.equal(out.report.problems, 0);
  // The reader joins neighbouring letters into pieces ("A B 1", "2 C"); together they are the value, inside the row of boxes.
  const written = (await pageText(out.pdf))[0].items.filter((i) => i.y === 572 && i.x > 340 && !i.str.includes("[")).sort((x, y) => x.x - y.x);
  assert.equal(written.map((i) => i.str).join(" ").replace(/\s+/g, ""), "AB12C", "five letters, the space's box left empty");
  const last = written[written.length - 1];
  assert.ok(written[0].x >= comb.pos!.x && last.x + last.width <= comb.pos!.x + comb.pos!.width + 1, "inside the row of boxes");
  assert.ok(last.x + last.width - written[0].x > comb.pos!.width * 0.7, "spread across the boxes, not bunched at the start");
  assert.equal(out.report.rows.find((r) => r.blank === signed.id)!.value, "[picture, 30 mm wide]");
  assert.ok((await PDFDocument.load(out.pdf)).context.enumerateIndirectObjects().some(([, o]) => String(o).includes("/Subtype /Image")), "the picture is in the file");
  const long = await fillPdfForm({ form, file, record: { postcode: "AB12 3CD", signature: "none.png" }, recordFrom: "x", pictures: {} });
  assert.match(long.report.rows.map((r) => r.note ?? "").join(" "), /has 8 letters and there are 6 boxes/);
  assert.match(long.report.rows.map((r) => r.note ?? "").join(" "), /not a PNG or JPEG picture that was supplied/);
});

test("a scan can be read when the builder supplies an OCR function; FormFill itself sends the page nowhere", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const scan = await PDFDocument.create();
  const page = scan.addPage([612, 792]);
  page.drawImage(await scan.embedPng(png), { x: 0, y: 0, width: 612, height: 792 });
  const file = Buffer.from(await scan.save());
  const asked: number[] = [];
  // A stand-in for a real OCR engine: it "sees" two lines on the page.
  const ocr = ({ page: n, width }: { page: number; width: number }) => { asked.push(n); assert.equal(width, 612); return [{ str: "Name: ______________", x: 60, y: 700, width: 140, size: 11 }, { str: "Date: ________", x: 60, y: 670, width: 95, size: 11 }]; };
  let form = await newPdfForm(file, "Scan", "scan.pdf", { ocr });
  assert.deepEqual(asked, [1]);
  assert.deepEqual([form.blanks.map((b) => b.label), form.ocrPages], [["Name", "Date"], [1]]);
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "full_name" }, b2: { fill: "today" } }).form);
  const out = await fillPdfForm({ form, file, ...rec(0) });
  assert.equal(out.report.problems, 0);
  assert.match(out.report.reminders.join(" "), /is a scan, read by the OCR that was supplied/);
  const { pageText } = await import("../src/flatpdf.js");
  assert.ok((await pageText(out.pdf))[0].items.some((i) => i.str === "Ada Example"), "the value is written over the scan");
  await assert.rejects(newPdfForm(file, "Scan", "scan.pdf", { ocr: () => [] }), /is a scan/, "an OCR that sees nothing leaves it a scan");
});
