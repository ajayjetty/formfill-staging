/**
 * Every route of the web server, given input that is wrong. Each must refuse with a 4xx status and a
 * sentence a person can read: never a 500, never a stack trace, a file path or the name of an error
 * class. The list of routes is the published one (docs/openapi.json), so a new route cannot be added
 * without facing this.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";
import { flatCertificate } from "../src/pdfexamples.js";
import { docx, loanAgreement, p } from "../examples/make-forms.js";

const PORT = 41899, base = `http://127.0.0.1:${PORT}`;
const routes: Array<[string, string]> = Object.entries(JSON.parse(readFileSync("docs/openapi.json", "utf8")).paths as Record<string, Record<string, unknown>>).flatMap(([path, methods]) => Object.keys(methods).map((m): [string, string] => [m.toUpperCase(), path]));
const BODY = new Set(["POST", "PUT"]);
// Bodies that are not what any route expects.
const wrongBodies: Array<[string, string]> = [
  ["cut-off JSON", "{\"records\": "], ["a list", "[1, 2, 3]"], ["a bare word", "\"hello\""], ["null", "null"], ["a number", "7"],
  ["every field of the wrong kind", JSON.stringify({ records: 5, links: "x", rules: "y", index: "abc", typed: 7, by: {}, name: [], password: {}, page: "one", x: "left", y: null, width: {}, label: 9, blank: [], kind: 3, text: 4, pdf: "yes" })],
  ["records that are not records", JSON.stringify({ records: { kind: "csv", text: "\u0000\u0001,,\n\"" }, links: { b1: { fill: "guess" } }, index: -4 })],
  ["a link to nothing", JSON.stringify({ records: { kind: "csv", name: "r.csv", text: "id,name\n1,Ada\n" }, links: { nope: { fill: "record", field: "missing" } }, rules: [{ clauseId: 3 }], index: 99, typed: { name: 5 } })],
];
const internals = /\bat [\w.<>]+ \(|node:internal|\.ts:\d+|\.js:\d+|TypeError|ReferenceError|SyntaxError|RangeError|Cannot read prop|is not a function|undefined|\[object |\/Users\/|\\Users\\|node_modules|ENOENT|EISDIR|Unexpected token/;

async function refused(method: string, path: string, init: RequestInit, what: string): Promise<void> {
  const res = await fetch(base + path, { method, ...init });
  const text = await res.text();
  const where = `${method} ${path} with ${what}`;
  assert.ok(res.status >= 400 && res.status < 500, `${where}: answered ${res.status}, wanted a refusal (4xx). Body: ${text.slice(0, 300)}`);
  let said: unknown;
  assert.doesNotThrow(() => { said = (JSON.parse(text) as { error?: unknown }).error; }, `${where}: the refusal is not JSON`);
  assert.ok(typeof said === "string" && said.length > 5, `${where}: no sentence saying what is wrong`);
  assert.doesNotMatch(said as string, internals, `${where}: the refusal shows internals: ${said}`);
}

test("B4 and B6: every route refuses wrong input with a 4xx and plain words; none answers 500 or shows internals", { timeout: 120_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-routes-")));
  const server = await startServer({ port: PORT, store });
  try {
    const up = async (name: string, bytes: Buffer) => ((await (await fetch(`${base}/api/forms?fileName=${name}`, { method: "POST", body: new Uint8Array(bytes) })).json()) as { id: string }).id;
    const word = await up("loan.docx", loanAgreement()), flat = await up("certificate.pdf", await flatCertificate());
    let asked = 0;
    for (const [method, template] of routes) {
      if (template === "/api/logout") continue; // takes no input at all: there is nothing to get wrong
      const hasId = template.includes("{id}");
      // On forms that exist: a Word form and a PDF with no fields.
      for (const id of hasId ? [word, flat] : [""]) {
        const path = template.replace("{id}", id).replace("{blank}", "b999").replace("{file}", "no-such-file.docx");
        if (BODY.has(method)) {
          for (const [what, body] of wrongBodies) {
            // That body carries sound records, which is all these two routes read: for them it is not wrong.
            if (what === "a link to nothing" && (template === "/api/records" || template.endsWith("/propose"))) continue;
            await refused(method, path, { headers: { "content-type": "application/json" }, body }, what); asked++;
          }
          if (template !== "/api/forms" && template !== "/api/logout") { await refused(method, path, { headers: { "content-type": "text/plain" }, body: "hello" }, "a body that is not JSON by its type"); asked++; }
        } else if (template.includes("{blank}") || template.includes("{file}")) { await refused(method, path, {}, "a blank or a file that is not there"); asked++; }
      }
      // On a form that does not exist, and on ids built to climb out of the data folder.
      if (hasId) for (const id of ["no-such-form", "..%2F..%2Fetc", "%00", "a".repeat(300)]) {
        const path = template.replace("{id}", id).replace("{blank}", "b1").replace("{file}", "x.docx");
        await refused(method, path, BODY.has(method) ? { headers: { "content-type": "application/json" }, body: "{}" } : {}, `the form id "${id.slice(0, 20)}"`);
        asked++;
      }
    }
    // An upload that is not a form at all, and a file name built to climb out.
    for (const [what, bytes] of [["an empty upload", Buffer.alloc(0)], ["a text file", Buffer.from("hello")], ["a zip that is not Word", Buffer.from("PK\u0003\u0004 not really")]] as Array<[string, Buffer]>) { await refused("POST", "/api/forms?fileName=x.docx", { body: new Uint8Array(bytes) }, what); asked++; }
    await refused("GET", `/api/forms/${word}/out/..%2F..%2Fform.json`, {}, "a file name that climbs out");
    await refused("GET", "/api/nothing-here", {}, "a route that does not exist");
    // A form that IS confirmed, so a wrong fill is refused for what is wrong with it and not for the missing yes.
    const note = await up("note.docx", docx(p("Note: ____")));
    const records = { kind: "csv", name: "r.csv", text: "id,note\n1,hello\n" };
    const put = (path: string, method: string, body: unknown) => fetch(base + path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    assert.equal((await put(`/api/forms/${note}/map`, "PUT", { records, links: { b1: { fill: "record", field: "note" } } })).status, 200);
    assert.equal((await put(`/api/forms/${note}/confirm`, "POST", { records })).status, 200);
    for (const [what, body] of [
      ["no records", {}], ["a row that is a word", { records, index: "abc" }], ["a row past the end", { records, index: 99 }], ["a row before the start", { records, index: -1 }], ["a row that is a fraction", { records, index: 0.5 }],
      ["typed values that are a number", { records, index: 0, typed: 7 }], ["a typed value that is a list", { records, index: 0, typed: { note: ["a"] } }], ["a typer who is not a name", { records, index: 0, typed: { note: "x" }, typedBy: { a: 1 } }], ["a row given as text", { records, index: "0" }], ["a row that is empty", { records, index: null }],
      ["a PDF wish that is a word", { records, index: 0, pdf: "yes" }], ["a date style that is not one", { records, index: 0, dateLocale: "the British way" }],
    ] as Array<[string, unknown]>) { await refused("POST", `/api/forms/${note}/fill`, { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, what); asked++; }
    for (const [what, rules] of [["a rule for a clause the form does not have", [{ clauseId: "nope", describedAs: "x" }]], ["a rule with an op that does not exist", [{ clauseId: "late_fee", describedAs: "x", when: [{ field: "a", op: "resembles" }] }]], ["rules that are a word", "all"]] as Array<[string, unknown]>) {
      await refused("PUT", `/api/forms/${word}/map`, { headers: { "content-type": "application/json" }, body: JSON.stringify({ rules }) }, what); asked++;
    }
    assert.equal((await store.get(word)).rules.length, 0, "no part of a refused request was saved");
    // And the right request still goes through: the refusals above are not a server that refuses everything.
    const good = await put(`/api/forms/${note}/fill`, "POST", { records, index: 0 });
    assert.equal(good.status, 200);
    assert.equal(((await good.json()) as { report: { rows: Array<{ value: string }> } }).report.rows[0].value, "hello");
    assert.ok(asked > 150, `only ${asked} wrong requests were sent`);
    // After all of that the two forms are as they were, and the log is whole.
    assert.deepEqual((await store.list()).map((f) => f.id).sort(), [flat, note, word].sort());
    assert.equal((await store.get(word)).confirmedAt, null);
    assert.equal((await store.log.verify()).ok, true);
  } finally { server.close(); }
});
