import { propose as proposeByWords } from "../examples/word-matcher.js";
import { fromCsvFile } from "../src/records.js";
import { newForm } from "../src/form.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";
import { docxToPdf, docxPdfEngine } from "../src/pdf.js";
import { textOf } from "../src/docx.js";
import { loanAgreement } from "../examples/make-forms.js";
import { createServer, request } from "node:http";

const PORT = 41873;
const base = `http://127.0.0.1:${PORT}`;
const records = { kind: "csv", name: "members.csv", text: readFileSync("examples/records/members.csv", "utf8") };
let server: Server;
const savedEnv = { ...process.env };
before(async () => {
  delete process.env.ANTHROPIC_API_KEY; process.env.FORMFILL_PROPOSER = "standin";
  server = await startServer({ port: PORT, store: new Store(mkdtempSync(join(tmpdir(), "formfill-web-"))) });
});
after(() => { server.close(); process.env = savedEnv; });
const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(base + path, { method, headers: { ...(body && !Buffer.isBuffer(body) ? { "content-type": "application/json" } : {}), ...headers }, body: Buffer.isBuffer(body) ? new Uint8Array(body) : body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: res.headers.get("content-type")?.includes("json") ? await res.json() : Buffer.from(await res.arrayBuffer()) };
};

const recordFields = (await fromCsvFile("examples/records/members.csv")).fields;

test("the web screen's whole path: upload, propose, correct, confirm, fill, download", async () => {
  assert.equal((await call("GET", "/")).status, 200);
  const up = await call("POST", "/api/forms?fileName=loan-agreement.docx", loanAgreement());
  assert.equal(up.status, 200);
  const id = up.data.id as string;
  const shown = await call("GET", `/api/forms/${id}`);
  assert.match(shown.data.clauseTexts.late_fee, /^Late return\. If the item comes back after the term ends, the Borrower pays \[ +\] for each day it is late\.$/);
  assert.match(shown.data.clauseTexts.power_tool_safety, /^Powered equipment\./);
  const proposed = await call("POST", `/api/forms/${id}/propose`, { records });
  assert.equal(proposed.data.problems.length, 8, "with no model only the blank named exactly like a column is linked");
  assert.equal((await call("POST", `/api/forms/${id}/fill`, { records, index: 0 })).status, 409, "no fill before the yes");
  assert.equal((await call("POST", `/api/forms/${id}/confirm`, { records })).status, 409, "no yes while a blank is unlinked");
  const fixed = await call("PUT", `/api/forms/${id}/map`, { records, links: { ...proposeByWords(newForm(loanAgreement(), "x"), recordFields).links, b7: { fill: "record", field: "late_fee_per_day" } }, rules: [{ clauseId: "late_fee", describedAs: "a late fee is set", when: [{ field: "late_fee_per_day", op: "exists" }] }] });
  assert.deepEqual(fixed.data.problems, []);
  assert.ok((await call("POST", `/api/forms/${id}/confirm`, { records })).data.form.confirmedAt);
  const filled = await call("POST", `/api/forms/${id}/fill`, { records, index: 1 });
  assert.equal(filled.status, 200);
  assert.equal(filled.data.report.clauses[0].included, false);
  const file = await call("GET", `/api/forms/${id}/out/${filled.data.files.docx}`);
  assert.match(textOf(file.data as Buffer), /Carlos Sample & Sons of 9 Demo Street/);
});

test("the server only answers this machine's own page", async () => {
  // fetch will not send a false Host header, so this one goes through node:http.
  const status = await new Promise<number>((resolve, reject) => request({ host: "127.0.0.1", port: PORT, path: "/api/forms", headers: { host: "evil.example" } }, (res) => { res.resume(); resolve(res.statusCode ?? 0); }).on("error", reject).end());
  assert.equal(status, 403);
  assert.equal((await call("GET", "/api/forms", undefined, { origin: "http://evil.example" })).status, 403);
});

test("bad input is refused in plain words, and nothing reaches outside the data folder", async () => {
  assert.equal((await call("POST", "/api/forms?fileName=x.txt", Buffer.from("hello"))).status, 400);
  const notWord = await call("POST", "/api/forms?fileName=x.docx", Buffer.from("not a zip"));
  assert.equal(notWord.status, 400);
  assert.match(notWord.data.error, /Word/);
  assert.equal((await call("GET", "/api/forms/..%2F..%2Fetc")).status, 404);
  assert.equal((await call("GET", "/api/forms/loan-agreement/out/..%2Fform.json")).status, 400);
  assert.equal((await call("POST", "/api/records", { kind: "csv", text: "a,a\n1,2" })).status, 400);
});

test("PDF: a converter's answer is passed through, a converter that fails says so, and only no converter means null", async () => {
  const fake = createServer((req, res) => { req.resume(); req.on("end", () => { res.writeHead(200); res.end(req.url === "/forms/libreoffice/convert" ? "%PDF-1.7 fake" : ""); }); });
  await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
  const saved = { g: process.env.GOTENBERG_URL, s: process.env.SOFFICE_PATH };
  try {
    process.env.GOTENBERG_URL = `http://127.0.0.1:${(fake.address() as { port: number }).port}/`;
    assert.equal(docxPdfEngine(), "gotenberg");
    assert.equal((await docxToPdf(loanAgreement()))?.toString(), "%PDF-1.7 fake");
    // A converter that is set up and fails is an error that says so, never "no PDF" as if none were set up.
    process.env.GOTENBERG_URL = `http://127.0.0.1:${(fake.address() as { port: number }).port}/broken`;
    await assert.rejects(docxToPdf(loanAgreement()), /The PDF was not made: the Gotenberg service sent back an empty file\. The filled Word file is as it should be\./);
    process.env.GOTENBERG_URL = "http://127.0.0.1:9/";
    await assert.rejects(docxToPdf(loanAgreement()), /The PDF was not made: the Gotenberg service could not be reached/);
    delete process.env.GOTENBERG_URL; process.env.SOFFICE_PATH = "/nonexistent/soffice";
    assert.equal(docxPdfEngine(), null);
    assert.equal(await docxToPdf(loanAgreement()), null);
  } finally {
    fake.close();
    if (saved.g) process.env.GOTENBERG_URL = saved.g; else delete process.env.GOTENBERG_URL;
    if (saved.s) process.env.SOFFICE_PATH = saved.s; else delete process.env.SOFFICE_PATH;
  }
});

test("the web screen takes a fillable PDF through the same path", async () => {
  const { consentForm, EXAMPLE_PDF_CSV } = await import("../src/pdfexamples.js");
  const { pdfFieldValues } = await import("../src/pdfform.js");
  const people = { kind: "csv", name: "people.csv", text: EXAMPLE_PDF_CSV };
  const up = await call("POST", "/api/forms?fileName=consent-form.pdf", await consentForm());
  assert.equal(up.status, 200);
  assert.equal(up.data.kind, "pdf");
  const id = up.data.id as string;
  const fixed = await call("PUT", `/api/forms/${id}/map`, { records: people, links: { b1: { fill: "record", field: "full_name" }, b2: { fill: "tick", field: "agrees" }, b3: { fill: "tick", field: "contact_again" }, b4: { fill: "today" }, b5: { fill: "signing" } } });
  assert.deepEqual(fixed.data.problems, []);
  await call("POST", `/api/forms/${id}/confirm`, { records: people });
  const filled = await call("POST", `/api/forms/${id}/fill`, { records: people, index: 0 });
  assert.equal(filled.data.files.kind, "pdf");
  const file = await call("GET", `/api/forms/${id}/out/${filled.data.files.docx}`);
  const values = await pdfFieldValues(file.data as Buffer);
  assert.equal(values.participant, "Ada Example");
  assert.equal(values.agree_take_part, true);
  assert.equal(values.agree_contact, false);
  assert.equal((await call("POST", "/api/forms?fileName=x.pdf", Buffer.from("%PDF-1.7 nonsense"))).status, 400);
});

test("the page view: each blank with its box, and on a PDF with no fields a person can add, move and remove one", async () => {
  const { flatCertificate, consentForm } = await import("../src/pdfexamples.js");
  const up = await call("POST", "/api/forms?fileName=certificate.pdf", await flatCertificate());
  const id = up.data.id as string;
  const view = await call("GET", `/api/forms/${id}/pages`);
  assert.equal(view.data.canEdit, true);
  assert.deepEqual([view.data.pages[0].width, view.data.pages[0].height, view.data.pages[0].blanks.length], [612, 792, 7]);
  assert.ok(view.data.pages[0].words.some((w: { str: string }) => w.str.startsWith("EXAMPLE CERTIFICATE")));
  const added = await call("POST", `/api/forms/${id}/blanks`, { page: 1, x: 300, y: 500, width: 150, label: "Witness" });
  assert.equal(added.data.form.blanks.length, 8);
  const witness = added.data.form.blanks[7];
  assert.deepEqual([witness.label, witness.byHand, witness.pos.x], ["Witness", true, 300]);
  const moved = await call("PUT", `/api/forms/${id}/blanks/${witness.id}`, { x: 320 });
  assert.equal(moved.data.form.blanks[7].pos.x, 320);
  assert.equal((await call("POST", `/api/forms/${id}/blanks`, { page: 1, x: "left a bit", y: 1, width: 50, label: "Bad" })).status, 400);
  assert.equal((await call("POST", `/api/forms/${id}/blanks`, { page: 1, x: 1, y: 1, width: 50, label: " " })).status, 400);
  // A drawn blank fills like any other.
  const people = { kind: "csv", name: "p.csv", text: "who\nBen Example\n" };
  const links = Object.fromEntries(moved.data.form.blanks.map((b: { id: string }) => [b.id, { fill: "by_hand" }]));
  links[witness.id] = { fill: "record", field: "who" };
  await call("PUT", `/api/forms/${id}/map`, { records: people, links });
  await call("POST", `/api/forms/${id}/confirm`, { records: people });
  const filled = await call("POST", `/api/forms/${id}/fill`, { records: people, index: 0 });
  assert.equal(filled.data.report.rows.find((r: { label: string }) => r.label === "Witness").value, "Ben Example");
  const gone = await call("DELETE", `/api/forms/${id}/blanks/${witness.id}`);
  assert.equal(gone.data.form.blanks.length, 7);
  assert.equal(gone.data.form.confirmedAt, null, "changing the blanks clears the yes");
  // A PDF with fields shows its boxes and cannot be edited this way.
  const fielded = await call("POST", "/api/forms?fileName=consent.pdf", await consentForm());
  const fv = await call("GET", `/api/forms/${fielded.data.id}/pages`);
  assert.equal(fv.data.canEdit, false);
  assert.equal(fv.data.pages[0].blanks.length, 5);
  assert.equal((await call("POST", `/api/forms/${fielded.data.id}/blanks`, { page: 1, x: 1, y: 1, width: 50, label: "X" })).status, 400);
});

test("the screen asks for what the record lacks: the fill says which fields, and a second fill takes typed values", async () => {
  const { membershipApplication } = await import("../examples/make-forms.js");
  const up = await call("POST", "/api/forms?fileName=membership-application.docx", membershipApplication());
  const id = up.data.id as string;
  await call("PUT", `/api/forms/${id}/map`, { records, links: proposeByWords(newForm(membershipApplication(), "x"), recordFields).links });
  await call("POST", `/api/forms/${id}/confirm`, { records });
  const first = await call("POST", `/api/forms/${id}/fill`, { records, index: 2 });
  assert.deepEqual(first.data.missing.map((m: { field: string; label: string }) => [m.field, m.label]), [["phone", "Phone"]]);
  assert.equal(first.data.report.problems, 1);
  const second = await call("POST", `/api/forms/${id}/fill`, { records, index: 2, typed: { phone: "555-0199" }, typedBy: "Ben" });
  assert.equal(second.data.report.problems, 0);
  assert.deepEqual(second.data.missing, []);
  assert.match(second.data.report.rows.find((r: { label: string }) => r.label === "Phone").source, /^Typed in by Ben on /);
});
