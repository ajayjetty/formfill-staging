import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { fill } from "../src/any.js";
import { confirmMap, newForm, setLinks } from "../src/form.js";
import { approve, destination, memoryLedger, mergePdfs, NotApproved, saveToFolder, saveWith, sendByEmail, sendForSignature, signersOf, type SignatureRequest, type SigningService } from "../src/handoff.js";
import { consentForm, taxStyleReturn } from "../src/pdfexamples.js";
import { newPdfForm, fillPdfForm } from "../src/pdfform.js";
import { proposeMap, type Proposer } from "../src/propose.js";
import { Store } from "../src/store.js";
import { docx, p } from "../examples/make-forms.js";

const file = docx(p("Name: {name}") + p("Signed for the Library: ____________") + p("Signed by the Borrower: ____________") + p("Witness: ____________"));
const ready = () => confirmMap(setLinks(newForm(file, "Agreement"), { b1: { fill: "record", field: "name" }, b2: { fill: "signing", signer: "The Library" }, b3: { fill: "signing", signer: "Ada Example" }, b4: { fill: "signing", signer: "the library" } }).form);

test("signing places name who signs; the report says so, and places with one signer are one person's", async () => {
  const form = ready();
  const out = await fill({ form, file, record: { name: "Ada Example" }, recordFrom: "x" });
  assert.equal(out.report.rows.find((r) => r.label === "Signed by the Borrower")!.source, "Left empty for signing by Ada Example.");
  assert.deepEqual(signersOf(form, { "Ada Example": "ada@example.com" }), { signers: [{ name: "The Library", places: ["Signed for the Library", "Witness"] }, { name: "Ada Example", places: ["Signed by the Borrower"], email: "ada@example.com" }], unnamed: [] });
});

test("sending for signature needs a person's yes, and a signer named on every signing place; the service is the builder's own", async () => {
  const sent: SignatureRequest[] = [];
  // A stand-in for a signing service: the two calls a builder writes against their own service's API.
  const service: SigningService = { name: "stand-in signer", send: async (req) => { sent.push(req); return { id: "req-1", status: "sent", url: "https://signing.example/req-1" }; } };
  const form = ready();
  const out = await fill({ form, file, record: { name: "Ada Example" }, recordFrom: "x" });
  await assert.rejects(sendForSignature(service, { form, file: out.file, fileName: "agreement.docx" }), NotApproved);
  await assert.rejects(sendForSignature(service, { form, file: out.file, fileName: "agreement.docx", ledger: memoryLedger(), approval: approve("Ben", Buffer.from("some other file"), destination.signature(service, form)) }), NotApproved);
  assert.equal(sent.length, 0, "nothing reaches the service without a yes");
  const result = await sendForSignature(service, { form, file: out.file, fileName: "agreement.docx", emails: { "Ada Example": "ada@example.com" }, ledger: memoryLedger(), approval: approve("Ben", out.file, destination.signature(service, form, { "Ada Example": "ada@example.com" })) });
  assert.deepEqual([result.how, result.where, result.by], ["sent for signature with stand-in signer", "https://signing.example/req-1", "Ben"]);
  assert.deepEqual(sent[0].signers.map((s) => s.name), ["The Library", "Ada Example"]);
  assert.ok(sent[0].file.equals(out.file));
  const half = confirmMap(setLinks(newForm(file, "A"), { b1: { fill: "by_hand" }, b2: { fill: "signing" }, b3: { fill: "signing", signer: "Ada" }, b4: { fill: "by_hand" } }).form);
  await assert.rejects(sendForSignature(service, { form: half, file: out.file, fileName: "a.docx", ledger: memoryLedger(), approval: approve("Ben", out.file, destination.signature(service, half)) }), /do not say who signs: Signed for the Library/);
});

test("email and storage hand-offs go through the builder's own functions, only with a yes, and are written to the log", async () => {
  const mails: Array<{ to: string[]; attachments: Array<{ name: string }> }> = [];
  const args = { file: Buffer.from("filled"), fileName: "letter.docx", subject: "Your letter", text: "Attached." };
  await assert.rejects(sendByEmail(async (m) => { mails.push(m); }, { ...args, to: ["ada@example.com"] }), NotApproved);
  await assert.rejects(sendByEmail(async (m) => { mails.push(m); }, { ...args, to: ["not-an-address"], ledger: memoryLedger(), approval: approve("Ben", args.file, "not-an-address") }), /not an email address/);
  await assert.rejects(sendByEmail(async (m) => { mails.push(m); }, { ...args, to: [], ledger: memoryLedger(), approval: approve("Ben", args.file, "") }), /nobody to send it to/);
  const mailed = await sendByEmail(async (m) => { mails.push(m); }, { ...args, to: ["ada@example.com"], report: "# Report", ledger: memoryLedger(), approval: approve("Ben", args.file, "ada@example.com") });
  assert.equal(mails.length, 1);
  assert.deepEqual(mails[0].attachments.map((a) => a.name), ["letter.docx", "letter.docx.report.md"]);

  const dir = mkdtempSync(join(tmpdir(), "formfill-hand-"));
  await assert.rejects(saveToFolder(join(dir, "shared"), { file: args.file, fileName: "x.docx" }), NotApproved);
  const saved = await saveToFolder(join(dir, "shared"), { file: args.file, fileName: "../../escape attempt.docx", ledger: memoryLedger(), approval: approve("Ben", args.file, destination.folder(join(dir, "shared"), "../../escape attempt.docx")) });
  assert.equal(saved.where, join(dir, "shared", "escape-attempt.docx"), "the name cannot climb out of the folder");
  assert.equal(readFileSync(saved.where, "utf8"), "filled");
  assert.equal(existsSync(join(dir, "escape attempt.docx")), false);
  const put: string[] = [];
  const stored = await saveWith(async (name) => { put.push(name); return `bucket/forms/${name}`; }, { file: args.file, fileName: "letter.docx", ledger: memoryLedger(), approval: approve("Ben", args.file, destination.storage("letter.docx")) });
  assert.deepEqual([put, stored.where], [["letter.docx"], "bucket/forms/letter.docx"]);

  const store = new Store(dir);
  const form = await store.add(file, "Agreement", "agreement.docx");
  await store.as("Ben").handed(form, "people.csv, row 2", mailed);
  const last = (await store.log.read()).at(-1)!;
  assert.deepEqual([last.who, last.what], ["Ben", "form.handed"]);
  assert.match(last.detail!, /^people\.csv, row 2; emailed; approved by Ben; hand-off [0-9a-f]{24}$/);
  assert.equal(JSON.stringify(last).includes("ada@example.com"), false, "the log does not keep who it was sent to");
});

test("several filled PDFs become one pack, in order, with their values kept", async () => {
  const consent = await consentForm(), tax = await taxStyleReturn();
  const a = await fillPdfForm({ form: confirmMap(setLinks(await newPdfForm(consent, "C"), { b1: { fill: "fixed", value: "Ada Example" }, b2: { fill: "by_hand" }, b3: { fill: "by_hand" }, b4: { fill: "by_hand" }, b5: { fill: "signing" } }).form), file: consent, record: {}, recordFrom: "x" });
  const taxForm = await newPdfForm(tax, "T");
  const b = await fillPdfForm({ form: confirmMap(setLinks(taxForm, Object.fromEntries(taxForm.blanks.map((x) => [x.id, { fill: "by_hand" }]))).form), file: tax, record: {}, recordFrom: "x" });
  const pack = await mergePdfs([a.pdf, b.pdf]);
  const doc = await PDFDocument.load(pack);
  assert.equal(doc.getPageCount(), 3, "one page and two pages");
  assert.equal(doc.getForm().getFields().length, 0, "fields are flattened so same-named fields cannot collide");
  const { pageText } = await import("../src/flatpdf.js");
  assert.ok((await pageText(pack))[0].items.some((i) => i.str === "Ada Example"), "the value is still on the first page");
  await assert.rejects(mergePdfs([a.pdf, Buffer.from("PK a word file")]), /File 2 is not a PDF/);
  await assert.rejects(mergePdfs([]), /nothing to put in the pack/);
});

test("a proposer of your own: any model can be plugged in, it is sent no record values, and its answer is checked", async () => {
  const form = newForm(docx(p("Name: ____") + p("Plan: ____")), "Card");
  const asked: Array<{ system: string; request: string }> = [];
  // A stand-in for a model running anywhere, including on your own machine.
  const local: Proposer = { name: "my-local-model", ask: async (input) => { asked.push(input); return { links: [{ blank: "b1", fill: "record", field: "full_name" }, { blank: "b2", fill: "record", field: "made_up_field" }], notes: [] }; } };
  const proposal = await proposeMap(form, ["full_name", "plan"], { proposer: local });
  assert.equal(proposal.by, "my-local-model");
  assert.deepEqual(proposal.links, { b1: { fill: "record", field: "full_name" } });
  assert.match(proposal.notes.join(" "), /named a field the records do not have \("made_up_field"\)/);
  assert.deepEqual(Object.keys(JSON.parse(asked[0].request)).sort(), ["blanks", "fields", "form"]);
  assert.match(asked[0].system, /Never invent a field name/);
});
