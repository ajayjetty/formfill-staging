import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import PizZip from "pizzip";
import { AlreadySent, approve, destination, sendByEmail } from "../src/handoff.js";
import { startServer } from "../src/server.js";
import { StaleForm, Store } from "../src/store.js";
import { checkFile, confirmMap, fillForm, newForm, notADocx, setLinks, zipTooBig } from "../src/form.js";
import { newPdfForm } from "../src/pdfform.js";
import { consentForm } from "../src/pdfexamples.js";
import { readWebPage } from "../src/web.js";
import { docx, loanAgreement, membershipApplication, p, run, welcomeLetter } from "../examples/make-forms.js";

/** A small repeatable random source, so a failure can be run again exactly. */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; }; }

test("a file built to swell on unpacking is refused before it is opened", () => {
  const zip = new PizZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", Buffer.alloc(70 * 1024 * 1024)); // seventy megabytes of nothing, a few kilobytes zipped
  const bomb = zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
  assert.ok(bomb.length < 200_000, `the file itself is small (${bomb.length} bytes)`);
  assert.match(zipTooBig(bomb)!, /unpacks to far more than a form would/);
  assert.match(notADocx(bomb)!, /was not opened/);
  assert.throws(() => newForm(bomb, "x"), /was not opened/);
  assert.equal(zipTooBig(welcomeLetter()), null);
  const many = new PizZip();
  for (let i = 0; i < 3100; i++) many.file(`word/x${i}.xml`, "x");
  assert.match(zipTooBig(many.generate({ type: "nodebuffer" }) as Buffer)!, /was not opened/);
});

test("fuzz: three hundred damaged Word files are each read or refused in words, never a crash", () => {
  const random = rng(20261121);
  const sources = [welcomeLetter(), loanAgreement(), membershipApplication()];
  let read = 0, refused = 0;
  for (let i = 0; i < 300; i++) {
    const bytes = Buffer.from(sources[i % 3]);
    const hits = 1 + Math.floor(random() * 8);
    for (let h = 0; h < hits; h++) {
      const at = Math.floor(random() * bytes.length);
      const kind = random();
      if (kind < 0.5) bytes[at] = Math.floor(random() * 256);
      else if (kind < 0.8) bytes.fill(0, at, Math.min(bytes.length, at + Math.floor(random() * 64)));
      else bytes.copyWithin(at, Math.floor(random() * bytes.length), Math.min(bytes.length, at + 32));
    }
    const cut = random() < 0.15 ? bytes.subarray(0, Math.floor(random() * bytes.length)) : bytes;
    const result = checkFile(Buffer.from(cut)); // must never throw
    assert.ok(Array.isArray(result.problems));
    if (result.problems.length) { refused++; assert.ok(result.problems.every((x) => typeof x === "string" && x.length > 5)); } else read++;
  }
  assert.equal(read + refused, 300);
  assert.ok(refused > 20, `some were refused (${refused})`);
});

test("fuzz: damaged Word XML inside a sound zip is read or refused, never a crash or a hang", () => {
  const random = rng(7);
  const junk = ["<w:p>", "</w:p>", "<w:r>", "</w:t>", "<w:t>", "[[clause:x]]", "[[/clause]]", "[[each:items]]", "{a}", "____", "<w:sdt>", "<w:fldChar w:fldCharType=\"begin\"/>", "&amp;", "&#99999999;", "&#xFFFFFFFF;", "<", ">", "\u0000", "<w:tbl><w:tr><w:tc>", "</w:tc></w:tr></w:tbl>"];
  const started = Date.now();
  for (let i = 0; i < 200; i++) {
    let body = "";
    for (let n = 0; n < 40; n++) body += random() < 0.5 ? junk[Math.floor(random() * junk.length)] : p(run(`Name: ____ and {field${n}}`));
    const result = checkFile(docx(body));
    assert.ok(Array.isArray(result.blanks) && Array.isArray(result.problems));
  }
  assert.ok(Date.now() - started < 20_000, "two hundred odd files in well under twenty seconds");
});

test("fuzz: two hundred damaged PDFs are each read or refused in words, never a crash", { timeout: 120_000 }, async () => {
  const random = rng(99);
  const source = await consentForm();
  let read = 0, refused = 0;
  for (let i = 0; i < 200; i++) {
    const bytes = Buffer.from(source);
    for (let h = 0; h < 1 + Math.floor(random() * 6); h++) bytes[Math.floor(random() * bytes.length)] = Math.floor(random() * 256);
    const cut = random() < 0.15 ? bytes.subarray(0, Math.floor(random() * bytes.length)) : bytes;
    try { await newPdfForm(Buffer.from(cut), "x"); read++; }
    catch (e) { refused++; assert.ok(e instanceof Error && e.message.length > 5, "refused with words"); }
  }
  assert.equal(read + refused, 200);
});

test("fuzz: odd web pages are read without a crash, and nothing in them is ever planned for unless it is a field", () => {
  const random = rng(3);
  const bits = ["<form>", "</form>", "<input name=a>", "<input type=password name=p>", "<select name=s><option>x", "</select>", "<label for=a>A", "<textarea name=t>", "<iframe src=//x.example/>", "<script>alert(1)</script>", "<!--", "-->", "<input name='", "\"", "<form action=", "<fieldset><legend>L", "&#99999999;", "<input type=hidden name=h value=1>"];
  for (let i = 0; i < 300; i++) {
    let html = "";
    for (let n = 0; n < 30; n++) html += bits[Math.floor(random() * bits.length)];
    const page = readWebPage(html, "https://site.example/x");
    for (const f of page.forms) for (const field of f.fields) if (field.type === "password" || field.type === "hidden") assert.ok(field.never, "a password or hidden field is always marked never");
  }
});

test("property: whatever is filled, every paragraph that holds no blank comes back byte for byte", () => {
  const random = rng(42);
  const words = ["Signed", "for", "the", "Library", "Terms", "apply", "see", "over", "Fish & Chips", "(see note 2)", "50%", "a_b"];
  const xmlOf = (b: Buffer) => new PizZip(b).file("word/document.xml")!.asText();
  for (let round = 0; round < 60; round++) {
    const paras: Array<{ xml: string; blank: boolean }> = [];
    for (let n = 0; n < 12; n++) {
      const text = Array.from({ length: 2 + Math.floor(random() * 5) }, () => words[Math.floor(random() * words.length)]).join(" ");
      const blank = random() < 0.4;
      // Paragraphs with no blank are written in two or three runs with mixed formatting, the way Word leaves them.
      const xml = blank ? p(run(`${text} ${n}: `), run(random() < 0.5 ? "______" : `{field_${n}}`)) : p(run(`${text} `, { bold: random() < 0.5 }), run(`${n}\tend`), run(".", { size: 9 }));
      paras.push({ xml, blank });
    }
    const file = docx(paras.map((x) => x.xml).join(""));
    let form = newForm(file, "P");
    form = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b, i) => [b.id, i % 3 === 0 ? { fill: "by_hand" } : { fill: "fixed", value: `Value & <${i}>` }]))).form);
    const out = xmlOf(fillForm({ form, file, record: {}, recordFrom: "x" }).docx);
    for (const para of paras.filter((x) => !x.blank)) assert.ok(out.includes(para.xml), `round ${round}: an untouched paragraph changed`);
    assert.equal(form.blanks.length, paras.filter((x) => x.blank).length);
  }
});

test("two people saving one form at the same moment: one change is kept and the other is refused, never lost; two forms of one name both stay", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-race-")));
  const form = await store.add(docx(p("A: ____") + p("B: ____")), "Card");
  const saves = await Promise.allSettled([store.as("Ada").save(setLinks(form, { b1: { fill: "by_hand" } }).form), store.as("Ben").save(setLinks(form, { b2: { fill: "by_hand" } }).form)]);
  assert.deepEqual(saves.map((s) => s.status), ["fulfilled", "rejected"]);
  assert.ok((saves[1] as PromiseRejectedResult).reason instanceof StaleForm);
  assert.deepEqual(Object.keys((await store.get(form.id)).map), ["b1"]);
  const two = await Promise.all([store.add(docx(p("One: ____")), "Same"), store.add(docx(p("Two: ____")), "Same")]);
  assert.deepEqual(two.map((f) => f.id), ["same", "same-2"]);
  assert.notDeepEqual(await store.file("same"), await store.file("same-2"), "neither wrote over the other");
});

test("a file sent twice at the same moment goes once, and a send that failed can be tried again", async () => {
  const file = Buffer.from("a filled form"), to = ["ada@example.com"], store = new Store(mkdtempSync(join(tmpdir(), "formfill-race-")));
  let sent = 0, broken = true;
  const go = () => sendByEmail(async () => { await new Promise((r) => setTimeout(r, 20)); if (broken) throw new Error("mail is down"); sent++; }, { to, subject: "s", text: "t", file, fileName: "a.docx", approval: approve("Ben", file, destination.email(to)), ledger: store.ledger() });
  await assert.rejects(go(), /mail is down/);
  broken = false;
  const both = await Promise.allSettled([go(), go()]);
  assert.deepEqual(both.map((b) => b.status), ["fulfilled", "rejected"]);
  // The log line is written by the program after the send; a second send before that is refused too.
  await assert.rejects(go(), AlreadySent);
  assert.equal(sent, 1);
});

test("files and pages built to hold the reader are refused or read in moments, whatever is left unclosed", () => {
  const quick = (what: string, read: () => unknown) => { const at = performance.now(); try { read(); } catch (e) { assert.match(String(e), /damaged|No blanks|clause/i, what); } const ms = performance.now() - at; assert.ok(ms < 3000, `${what} took ${ms.toFixed(0)} ms`); };
  const many = 150_000;
  for (const tag of ["w:tr", "w:p", "w:del", "w:sdt", "w:r"]) {
    quick(`unclosed ${tag}`, () => newForm(docx(`<${tag}>`.repeat(many)), "x"));
    quick(`closing before opening ${tag}`, () => newForm(docx(`</${tag}>`.repeat(many) + `<${tag}>`.repeat(many)), "x"));
    quick(`empty ${tag}`, () => newForm(docx(`<${tag}/>`.repeat(many) + p("Name: ____")), "x"));
  }
  for (const piece of ["<form>", "<select>", "<label>", "<!--", "<script>", "<input>", "<input ", "<textarea>", "<iframe ", "<img ", "<h1>", "<legend>"]) {
    quick(piece, () => readWebPage(piece.repeat(many), "http://example.com/"));
    quick(`${piece} in a form`, () => readWebPage(`<form>${piece.repeat(many)}</form>`, "http://example.com/"));
  }
  assert.equal(notADocx(docx("<w:p><w:r><w:t>Name: ____</w:t></w:r>"))?.slice(0, 25), "That Word file is damaged");
  assert.equal(notADocx(docx(p("5 &gt; 4: ____") + '<w:p w:rsid="a>b"/><!-- <w:p> --><?x <w:p> ?>')), null, "whole XML of every kind is read");
});

test("a server other machines can reach answers nobody once its last account is gone, and an unreadable address is refused in words", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-open-"))), port = 41903;
  await store.accounts.add("Ada", "a made-up pass phrase", ["admin"]);
  // This machine's own address written another way: not one of the names that mean "this machine only".
  const server = await startServer({ port, store, host: "::ffff:127.0.0.1" });
  const ask = (path: string) => fetch(`http://127.0.0.1:${port}${path}`);
  try {
    assert.equal((await ask("/api/forms")).status, 401, "with an account: sign in first");
    const bad = await ask("/api/forms/%E0%A4%A");
    assert.deepEqual([bad.status, (await bad.json() as { error: string }).error], [400, "That address cannot be read."]);
    await store.accounts.remove("Ada");
    assert.equal((await ask("/api/forms")).status, 403);
    assert.equal((await ask("/")).status, 403);
  } finally { server.close(); server.closeAllConnections(); }
});
