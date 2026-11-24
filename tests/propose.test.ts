import { test } from "node:test";
import assert from "node:assert/strict";
import { newForm } from "../src/form.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { proposalRequest, proposeWith, proposeWithAnthropic, readProposal } from "../src/propose.js";
import { config } from "../src/config.js";
import { membershipApplication, welcomeLetter } from "../examples/make-forms.js";

const FIELDS = ["full_name", "email", "phone", "date_of_birth", "plan", "annual_fee", "fee_due_date", "membership_number"];

test("the stand-in is deterministic and never invents a field", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const a = proposeStandIn(form, FIELDS), b = proposeStandIn(form, FIELDS);
  assert.deepEqual(a, b);
  assert.equal(a.by, "stand-in");
  for (const link of Object.values(a.links)) if (link.fill === "record") assert.ok(FIELDS.includes(link.field));
  assert.deepEqual(a.links.b1, { fill: "today" });
  assert.deepEqual(a.links.b7, { fill: "signing" });
  assert.deepEqual(proposeStandIn(form, []).links.b2, undefined, "no fields, no record links");
});

test("the stand-in leaves a tie unlinked and says so", () => {
  const form = newForm(membershipApplication(), "Application");
  const p = proposeStandIn(form, ["home_phone", "work_phone"]);
  const phone = form.blanks.find((b) => b.label === "Phone")!;
  assert.equal(p.links[phone.id], undefined);
  assert.match(p.notes.join(" "), /could be home_phone or work_phone/);
});

test("what would be sent to a model holds field names and form lines, and no record values", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const sent = proposalRequest(form, FIELDS);
  assert.match(sent, /"full_name"/);
  assert.match(sent, /membership number/);
  assert.deepEqual(Object.keys(JSON.parse(sent)).sort(), ["blanks", "fields", "form"]);
});

test("a model's answer is checked: unknown blanks and fields are dropped and said", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const p = readProposal({ links: [
    { blank: "b2", fill: "record", field: "full_name" },
    { blank: "b3", fill: "record", field: "made_up" },
    { blank: "b99", fill: "today", field: "" },
    { blank: "b7", fill: "signing", field: "" },
    { blank: "b4", fill: "nonsense", field: "" },
  ], notes: ["check the date"] }, form, FIELDS, "some-model");
  assert.deepEqual(p.links, { b2: { fill: "record", field: "full_name" }, b7: { fill: "signing" } });
  assert.equal(p.notes.length, 4);
  assert.deepEqual(readProposal("garbage", form, FIELDS, "m").links, {});
});

test("with no key the stand-in is used; asking for the model with no key is an error", () => {
  const saved = { ...process.env };
  try {
    delete process.env.ANTHROPIC_API_KEY; delete process.env.FORMFILL_PROPOSER;
    assert.equal(config().proposer, "standin");
    process.env.FORMFILL_PROPOSER = "anthropic";
    assert.throws(() => config(), /ANTHROPIC_API_KEY is empty/);
    process.env.ANTHROPIC_API_KEY = "placeholder-for-test"; process.env.FORMFILL_PROPOSER = "standin";
    assert.equal(config().proposer, "standin", "the stand-in can be forced even with a key");
  } finally { process.env = saved; }
});

test("the demo runs anywhere: it writes its own forms and records, fills nine forms, and flags the two that need a look", async () => {
  const { mkdtempSync, readFileSync, existsSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { runDemo } = await import("../src/demo.js");
  const { EXAMPLE_CSV } = await import("../src/examples.js");
  const dir = mkdtempSync(join(tmpdir(), "formfill-demo-"));
  const said: string[] = [];
  const saved = { g: process.env.GOTENBERG_URL, s: process.env.SOFFICE_PATH };
  delete process.env.GOTENBERG_URL; process.env.SOFFICE_PATH = "/nonexistent/soffice";
  try {
    const r = await runDemo(dir, (l) => said.push(l));
    assert.deepEqual({ filled: r.filled, needALook: r.needALook }, { filled: 9, needALook: 2 });
    assert.ok(existsSync(join(dir, "out", "loan-agreement-row-3.docx")));
    assert.ok(existsSync(join(dir, "out", "loan-agreement-row-3.report.md")));
    assert.match(said.join("\n"), /No PDF made/);
    assert.equal(readFileSync("examples/records/members.csv", "utf8"), EXAMPLE_CSV, "the packaged records match the file in examples/");
  } finally {
    if (saved.g) process.env.GOTENBERG_URL = saved.g;
    if (saved.s) process.env.SOFFICE_PATH = saved.s; else delete process.env.SOFFICE_PATH;
  }
});

test("the stand-in can try a form in Spanish, French, German, Portuguese or Hindi: common labels meet English field names", async () => {
  const { docx, p } = await import("../examples/make-forms.js");
  const fields = ["full_name", "date_of_birth", "address", "city", "phone", "email"];
  const forms: Record<string, string[]> = {
    Spanish: ["Nombre completo: ____", "Fecha de nacimiento: ____", "Dirección: ____", "Ciudad: ____", "Teléfono: ____", "Correo: ____", "Firma: ____"],
    French: ["Nom complet: ____", "Date de naissance: ____", "Adresse: ____", "Ville: ____", "Téléphone: ____", "Courriel: ____", "Signature: ____"],
    German: ["Name: ____", "Geburtsdatum: ____", "Anschrift: ____", "Stadt: ____", "Telefon: ____", "E-Mail: ____", "Unterschrift: ____"],
    Portuguese: ["Nome completo: ____", "Data de nascimento: ____", "Endereço: ____", "Cidade: ____", "Telefone: ____", "Email: ____", "Assinatura: ____"],
    Hindi: ["नाम: ____", "जन्म तारीख: ____", "पता: ____", "शहर: ____", "फ़ोन: ____", "ईमेल: ____", "हस्ताक्षर: ____"],
  };
  for (const [language, lines] of Object.entries(forms)) {
    const form = newForm(docx(lines.map((l) => p(l)).join("")), language);
    assert.equal(form.blanks.length, 7, `${language}: seven blanks are found whatever the language`);
    const got = form.blanks.map((b) => { const l = proposeStandIn(form, fields).links[b.id]; return !l ? "-" : l.fill === "record" ? l.field : l.fill; });
    assert.deepEqual(got, ["full_name", "date_of_birth", "address", "city", "phone", "email", "signing"], language);
  }
});

test("J5: a model call that hangs is stopped with a clear message, tried once, and changes nothing", { timeout: 30_000 }, async () => {
  // A stand-in for the model's address on this machine: it takes the request and never answers.
  let requests = 0;
  const open = new Set<import("node:net").Socket>();
  const hung = createServer(() => { requests++; });
  hung.on("connection", (s) => { open.add(s); s.on("close", () => open.delete(s)); });
  await new Promise<void>((r) => hung.listen(0, "127.0.0.1", r));
  const baseURL = `http://127.0.0.1:${(hung.address() as { port: number }).port}`;
  const form = newForm(welcomeLetter(), "Welcome letter");
  try {
    const started = Date.now();
    await assert.rejects(proposeWithAnthropic(form, ["full_name"], { apiKey: "test-key-not-real", model: "test-model", timeoutMs: 1000, baseURL }), /The model did not answer within 1 second, so the request was stopped\. Nothing was changed\./);
    assert.ok(Date.now() - started < 5000, "it stopped at the limit, not later");
    assert.equal(requests, 1, "asked once: no quiet second try");
    assert.deepEqual(form.map, {}, "the form is as it was");
    // And an address nothing listens on is said as that, not as a timeout.
    await assert.rejects(proposeWithAnthropic(form, ["full_name"], { apiKey: "test-key-not-real", model: "test-model", timeoutMs: 2000, baseURL: "http://127.0.0.1:9" }), /The model could not be reached\. Nothing was changed\./);
  } finally { for (const s of open) s.destroy(); hung.close(); }
});

test("A4: with no model, a blank is linked only when its name is exactly a column's name; no word is read for meaning", async () => {
  const { docx, p } = await import("../examples/make-forms.js");
  const form = newForm(docx(p("{Full name}") + p("{borrower name}") + p("Signature: ____") + p("Date: ____")), "x");
  const { proposeStandIn: exact } = await import("../src/propose.js");
  const out = exact(form, ["full_name", "date_of_birth", "signature_text"]);
  assert.deepEqual(out.links, { b1: { fill: "record", field: "full_name" } });
  assert.match(exact(form, ["full_name", "Full Name"]).notes.join(" "), /could be full_name or Full Name/);
});

test("the recorded answer of a real model replays with no key: it passes the product's check and gives the map it gave on the day", async () => {
  const { loanAgreement } = await import("../examples/make-forms.js");
  const recorded = JSON.parse(readFileSync("docs/proof/live-proposal.json", "utf8")) as { model: string; fields: string[]; links: Array<{ blank: string; label: string; fill: string; field?: string }> };
  const form = newForm(loanAgreement(), "Loan agreement");
  assert.deepEqual(recorded.links.map((l) => l.label), form.blanks.map((b) => b.label), "the recording is of this form");
  const answer = { links: recorded.links.map(({ blank, fill, field }) => ({ blank, fill, ...(field ? { field } : {}) })), notes: [] };
  const out = await proposeWith({ name: recorded.model, ask: async () => answer }, form, recorded.fields);
  assert.equal(out.by, "claude-opus-5-5");
  for (const l of recorded.links) assert.equal(out.links[l.blank]?.fill, l.fill, l.label);
  assert.deepEqual(out.links.b2, { fill: "record", field: "full_name" });
  assert.equal(out.links.b3?.fill, "by_hand", "the one blank it left for a person on the day");
  assert.deepEqual(out.notes, [], "nothing in the answer had to be dropped");
});

test("a blank answered twice keeps the first answer and says so", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const p = readProposal({ links: [
    { blank: "b2", fill: "record", field: "full_name" },
    { blank: "b2", fill: "by_hand", field: "" },
  ] }, form, FIELDS, "some-model");
  assert.deepEqual(p.links.b2, { fill: "record", field: "full_name" });
  assert.equal(p.notes.length, 1);
  assert.match(p.notes[0]!, /answered this blank twice; the first answer was kept/);
});

test("a garbled model answer is a plain error, not a raw parse error, and changes nothing", { timeout: 30_000 }, async () => {
  // A stand-in for the model's address on this machine: it answers with text that is not JSON.
  const server = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "test-model", stop_reason: "end_turn", stop_sequence: null,
        content: [{ type: "text", text: '{"links": [ {"blank": "b2"' }], usage: { input_tokens: 1, output_tokens: 1 } }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const baseURL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const form = newForm(welcomeLetter(), "Welcome letter");
  try {
    await assert.rejects(proposeWithAnthropic(form, ["full_name"], { apiKey: "test-key-not-real", model: "test-model", timeoutMs: 5000, baseURL }),
      (e: Error) => !(e instanceof SyntaxError) && /The model's answer could not be read\. Nothing was changed\./.test(e.message));
    assert.deepEqual(form.map, {});
  } finally { server.close(); }
});
