// Proves the tests can fail (check C4 of the quality standard). Each entry breaks one line of the
// code on purpose, runs the test file that should catch it, and expects that file to go red. The
// source file is put back exactly as it was, whatever happens.
//   node scripts/break-check.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const BREAKS = [
  { what: "a value is written into the Word file without being made safe for XML", file: "src/docx.ts", find: "const valueXml = (value: string): string => escapeXml(value)", put: "const valueXml = (value: string): string => String(value)", test: "tests/docx.test.ts" },
  { what: "a form is filled although its map was never confirmed", file: "src/form.ts", find: "if (!form.confirmedAt && !input.preview) throw", put: "if (false) throw", test: "tests/form.test.ts" },
  { what: "a fill accepts a file that is not the one the map was confirmed on", file: "src/form.ts", find: "if (fileHashOf(file) !== form.fileHash) throw", put: "if (false) throw", test: "tests/form.test.ts" },
  { what: "a clause whose rule cannot be decided is quietly left out, as if the answer were no", file: "src/clauses.ts", find: "if (missing.length) {\n      undecided.push(", put: "if (false) {\n      undecided.push(", test: "tests/form.test.ts" },
  { what: "a password box on a web page is treated as an ordinary field", file: "src/web.ts", find: 'if (f.type === "password" ||', put: 'if (false && f.type === "password" ||', test: "tests/web.test.ts" },
  { what: "the code that types into a page treats a password box as an ordinary field", file: "src/inpage.ts", find: 'if (type === "password" ||', put: 'if (false && type === "password" ||', test: "tests/inpage.test.ts" },
  { what: "the code that types into a page stops re-checking the never-fill rules", file: "src/inpage.ts", find: "  const never = (el: Element): string | null => {\n", put: "  const never = (el: Element): string | null => {\n    if (el) return null;\n", test: "tests/inpage.test.ts" },
  { what: "a save from a stale copy overwrites someone else's change", file: "src/store.ts", find: "if (before && (before.rev ?? 0) !== (form.rev ?? 0)) throw new StaleForm(form.name);", put: "", test: "tests/audit.test.ts" },
  { what: "a hand-off goes ahead on a yes that was given for a different file", file: "src/handoff.ts", find: "if (input.approval.fileHash !== fileHash) throw", put: "if (false) throw", test: "tests/quality.test.ts" },
  { what: "an editor is allowed to confirm a map", file: "src/server.ts", find: '      need("confirmer");\n', put: "", test: "tests/auth.test.ts" },
  { what: "money is written without reading the whole value as one number", file: "src/format.ts", find: "if (!m) return null;\n  const [, sign1", put: "if (!m) return Number(t.replace(/[^0-9.]/g, \"\"));\n  const [, sign1", test: "tests/v2.test.ts" },
  { what: "a date that does not exist is rolled on to the next month", file: "src/format.ts", find: "return d.getUTCMonth() === m - 1 && d.getUTCDate() === day ? d : null;", put: "return d;", test: "tests/v2.test.ts" },
  { what: "words deleted in tracked changes are printed", file: "src/tracked.ts", find: ".replace(/<w:(del|moveFrom)\\b[^>]*>[\\s\\S]*?<\\/w:\\1>/g, \"\")", put: "", test: "tests/form.test.ts" },
  { what: "an empty list leaves its row on the form", file: "src/repeat.ts", find: "const copies = items.map((item) => copyFor(p.xml, p.kind, item, missing)).join(\"\");", put: "const copies = items.map((item) => copyFor(p.xml, p.kind, item, missing)).join(\"\") || p.xml;", test: "tests/form.test.ts" },
  { what: "a repeated part that never closes is accepted", file: "src/repeat.ts", find: "  if (open) throw new Error", put: "  if (false && open) throw new Error", test: "tests/form.test.ts" },
  { what: "a new version of a form takes a link although two blanks share the name", file: "src/versions.ts", find: "oldCount.get(k) === 1 && newCount.get(k) === 1 ?", put: "true ?", test: "tests/pdfform.test.ts" },
  { what: "a new version of a form keeps the old yes", file: "src/versions.ts", find: "confirmedAt: null, createdAt", put: "confirmedAt: old.confirmedAt, createdAt", test: "tests/pdfform.test.ts" },
  { what: "a text box is read twice", file: "src/textbox.ts", find: "const out = xml.replace(FALLBACK, \"$1\");", put: "const out = xml;", test: "tests/v2.test.ts" },
  { what: "a PDF list takes a value that is not one of its options", file: "src/pdfform.ts", find: "if (!option) { refuse(", put: "if (false) { refuse(", test: "tests/pdfform.test.ts" },
  { what: "a PDF field takes a value longer than it allows", file: "src/pdfform.ts", find: "if (b.maxLength && shaped.value.length > b.maxLength) {", put: "if (false) {", test: "tests/pdfform.test.ts" },
  { what: "flattening leaves the fields editable", file: "src/pdfform.ts", find: "if (input.flatten) pdf.flatten();", put: "", test: "tests/pdfform.test.ts" },
  { what: "an XFA form is opened and its data silently lost", file: "src/pdfform.ts", find: "if (acro instanceof PDFDict && acro.has(PDFName.of(\"XFA\"))) throw", put: "if (false) throw", test: "tests/pdfform.test.ts" },
  { what: "a value too long for a flat line runs off the line", file: "src/pdfform.ts", find: "if (flatFont.widthOfTextAtSize(shapedF.value, size) > b.pos.width - 2) { refuse(", put: "if (false) { refuse(", test: "tests/pdfform.test.ts" },
  { what: "a filled PDF does not draw its values", file: "src/pdfform.ts", find: "await doc.save({ updateFieldAppearances: true })", put: "await doc.save({ updateFieldAppearances: false })", test: "tests/pdfform.test.ts" },
  { what: "one damaged form hides every form", file: "src/store.ts", find: "return null; })));", put: "throw e; })));", test: "tests/v3.test.ts" },
  { what: "a new version of a form resets the count of saves", file: "src/store.ts", find: "result.form = { ...result.form, rev: (old.rev ?? 0) + 1 };", put: "", test: "tests/v3.test.ts" },
  { what: "one record a PDF cannot print stops the whole batch", file: "src/batch.ts", find: "      failed++;\n", put: "      throw e;\n", test: "tests/v3.test.ts" },
  { what: "two records share one file name in a batch", file: "src/batch.ts", find: "for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base}-${n}`;", put: "", test: "tests/v3.test.ts" },
  { what: "a web reader misses a password written as userPassword", file: "src/web.ts", find: ".replace(/([a-z])([A-Z])/g, \"$1 $2\")", put: "", test: "tests/v3.test.ts" },
  { what: "the code that types misses a password written as userPassword", file: "src/inpage.ts", find: ".replace(/([a-z])([A-Z])/g, \"$1 $2\")", put: "", test: "tests/v3.test.ts" },
  { what: "a Word tick box linked to a plain field prints no in the box", file: "src/form.ts", find: "const yes = tickBox ? ticked(link, raw) : null;", put: "const yes: boolean | null = null;", test: "tests/broad.test.ts" },
  { what: "a quote line is priced although its code has no rate", file: "src/quote.ts", find: "if (!hits.length) { problems.push(", put: "if (false) { problems.push(", test: "tests/quote.test.ts" },
  { what: "tax is charged before the discount", file: "src/quote.ts", find: "const taxableAfter = taxableSubtotal - mulDiv(taxableSubtotal, discount!, 10000);", put: "const taxableAfter = taxableSubtotal;", test: "tests/quote.test.ts" },
  { what: "the tool fills from a map that names a blank the form does not have", file: "src/tool.ts", find: "if (unknown.length) throw", put: "if (false) throw", test: "tests/tool.test.ts" },
  { what: "one record that cannot be filled stops a whole fillMany", file: "src/tool.ts", find: "out.push({ ok: false, code: e.code, error: e.message, details: e.details });", put: "throw e;", test: "tests/tool.test.ts" },
  { what: "a quote takes the customer's name from the job even when the records say otherwise", file: "src/quote.ts", find: "String(said).trim() !== String(v ?? \"\").trim()) throw", put: "false) throw", test: "tests/quote.test.ts" },
  { what: "a CSV with lost letters is filled on", file: "src/records.ts", find: "if (/[\\uFFFD\\u0000]/.test(src)) throw", put: "if (false) throw", test: "tests/v4.test.ts" },
  { what: "an Excel date is written as a day count", file: "src/records.ts", find: "if (dateStyle[style] &&", put: "if (false &&", test: "tests/v4.test.ts" },
  { what: "an Excel report names the wrong row", file: "src/records.ts", find: "`row ${filled[i + 1]?.line ?? i + 2}`", put: "`row ${i + 2}`", test: "tests/v4.test.ts" },
  { what: "a value that makes a file Word cannot open is written", file: "src/form.ts", find: "if (UNPRINTABLE.test(shaped.value)) return", put: "if (false) return", test: "tests/v4.test.ts" },
  { what: "a one-word name is used as a first and a last name", file: "src/values.ts", find: "link.count + (link.of === \"words\" ? 1 : 0)", put: "0", test: "tests/v3.test.ts" },
  { what: "removing a form from a SQLite store takes a form with a longer name too", file: "src/storage.ts", find: "[`${folder}/`, `${folder}0`]", put: "[folder, `${folder}~`]", test: "tests/storage.test.ts" },
  { what: "a piece of the screen's wording is not translated", file: "web/index.html", find: 'tr("Not confirmed yet")', put: '"Not confirmed yet"', test: "tests/page.test.ts" },
  { what: "wide underscores on a Japanese form are not seen as blanks", file: "src/docx.ts", find: "|[_＿]{3,}/g", put: "|_{3,}/g", test: "tests/languages.test.ts" },
  { what: "two people saving at the same moment lose one change", file: "src/store.ts", find: "const done = this.turns.last.then(change);", put: "const done = change();", test: "tests/hardening.test.ts" },
  { what: "a file asked for twice at the same moment is sent twice", file: "src/handoff.ts", find: "  if (underWay.has(key)) throw new AlreadySent(what, to);", put: "", test: "tests/hardening.test.ts" },
  { what: "a server others can reach answers with no account left", file: "src/server.ts", find: "if (!authOn && !isLocal(host))", put: "if (false)", test: "tests/hardening.test.ts" },
];

let failures = 0;
for (const b of BREAKS) {
  const original = readFileSync(b.file, "utf8");
  if (!original.includes(b.find)) { console.log(`STALE   ${b.file}: the line to break was not found (${b.what})`); failures++; continue; }
  try {
    writeFileSync(b.file, original.replace(b.find, b.put));
    const run = spawnSync("node", ["--import", "tsx", "--test", b.test], { encoding: "utf8" });
    const red = /^# fail [1-9]/m.test(run.stdout);
    const named = /^not ok \d+ - (.*)$/m.exec(run.stdout)?.[1] ?? "";
    console.log(`${red ? "CAUGHT " : "MISSED "} ${b.what}\n         broke ${b.file}; ran ${b.test}; ${red ? `went red at: "${named.slice(0, 110)}"` : "STAYED GREEN"}`);
    if (!red) failures++;
  } finally {
    writeFileSync(b.file, original);
  }
}
console.log(`\n${BREAKS.length - failures} of ${BREAKS.length} deliberate breaks were caught by a test.`);
process.exit(failures ? 1 : 0);
