// Check A4 of the quality standard: no regular expression or word match may decide what something
// MEANS. Matching is allowed for formats only (the shape of a date, a file's markup, an email address).
//
// Every source file that matches text is classed here, by a person who read it, with the reason.
// The check fails when a file matches text and is not classed, when a file's count of matches grows
// past what was reviewed, or while any file is classed as deciding meaning.
//   node scripts/check-no-word-decisions.mjs
import { readdirSync, readFileSync } from "node:fs";

const FORMAT = "format only";
const MEANING = "DECIDES MEANING";
// file: [class, the most matches reviewed, why]
const REVIEWED = {
  "docx.ts": [FORMAT, 175, "Word's XML markup, and the marks a form prints as a blank (underscores, brackets, braces). The words of a form are never read."],
  "wordfields.ts": [FORMAT, 26, "Word's own field and content-control markup; a merge field's name is taken as written."],
  "tracked.ts": [FORMAT, 9, "Word's tracked-change markup."],
  "repeat.ts": [FORMAT, 14, "The [[each:...]] markers and {name} placeholders a form's author typed."],
  "form.ts": [FORMAT, 45, "Clause markers, file signatures, the shape of a blank, and the shape of a choice line (word / word). A value is compared with what the form prints beside its own blank, letter for letter."],
  "format.ts": [FORMAT, 9, "The shape of a date, a number, a currency code."],
  "values.ts": [FORMAT, 5, "The shape of a number."],
  "records.ts": [FORMAT, 29, "CSV, JSON, spreadsheet and FHIR structure; file extensions."],
  "clauses.ts": [FORMAT, 3, "A rule compares a field with a value the rule's author wrote: equal, greater, present. `includes` compares whole list items. Nothing searches the words of a value."],
  "report.ts": [FORMAT, 2, "Escaping a table cell."],
  "pdf.ts": [FORMAT, 5, "File names and a URL's trailing slash."],
  "pdfform.ts": [FORMAT, 15, "A PDF field's kind and name; yes and no in a record's cell for a tick box (a fixed list of six spellings of yes and five of no, said in the docs)."],
  "flatpdf.ts": [FORMAT, 10, "The marks a page prints as a blank; letter widths."],
  "image.ts": [FORMAT, 7, "PNG and JPEG signatures; a data URI's shape."],
  "inpage.ts": [MEANING, 12, "The never-fill rules read a field's name and label for words like password, card number, passport. They only ever REFUSE a field, never fill one."],
  "web.ts": [MEANING, 51, "HTML markup (format), and the same never-fill word rules as inpage.ts, plus CAPTCHA and sign-in detection by words in the page. They only ever refuse or stop."],
  "propose.ts": [MEANING, 9, "The stand-in proposer matches the words of a blank's label against field names to PROPOSE a link, and knows a short word list in five languages. A person confirms every proposal, and it is not used when a model is configured, but it is word matching that decides what a blank is taken to mean."],
  "store.ts": [FORMAT, 16, "Safe form ids and file names."],
  "server.ts": [FORMAT, 11, "Routes, headers, file names, a session cookie's shape."],
  "auth.ts": [FORMAT, 7, "The shape of an account name and a key."],
  "audit.ts": [FORMAT, 3, "None on a user's text."],
  "cli.ts": [FORMAT, 33, "Command arguments and file extensions."],
  "config.ts": [FORMAT, 1, "Settings."],
  "handoff.ts": [FORMAT, 4, "The shape of an email address; safe file names."],
  "versions.ts": [FORMAT, 2, "A blank's own label, compared whole and exactly between two versions of a form."],
  "batch.ts": [FORMAT, 2, "Safe file names."],
  "examples.ts": [FORMAT, 5, "Building the made-up forms."],
  "pdfexamples.ts": [FORMAT, 0, "Building the made-up forms."],
  "webexamples.ts": [FORMAT, 0, "Building the made-up pages."],
  "demo.ts": [FORMAT, 1, "File names."],
  "any.ts": [FORMAT, 0, "None on a user's text."],
  "hash.ts": [FORMAT, 0, "None."],
  "index.ts": [FORMAT, 0, "None."],
  "model.ts": [FORMAT, 0, "None."],
};

const count = (text) => (text.match(/\.(?:includes|startsWith|endsWith|match|matchAll|test|search|indexOf|replace|split)\(|new RegExp\(/g) ?? []).length;
let bad = 0;
const rows = [];
for (const file of readdirSync("src").filter((f) => f.endsWith(".ts")).sort()) {
  const n = count(readFileSync(`src/${file}`, "utf8"));
  const reviewed = REVIEWED[file];
  if (!n && !reviewed) continue;
  if (!reviewed) { console.log(`NOT CLASSED     src/${file}: ${n} matches on text, and nobody has said what they are for`); bad++; continue; }
  const [cls, most, why] = reviewed;
  if (n > most) { console.log(`GREW            src/${file}: ${n} matches, ${most} were reviewed. Read the new ones and raise the number.`); bad++; }
  if (cls === MEANING) { console.log(`DECIDES MEANING src/${file} (${n} matches): ${why}`); bad++; }
  rows.push({ file, n, cls });
}
console.log(`\n${rows.length} files match text: ${rows.filter((r) => r.cls === FORMAT).length} format only, ${rows.filter((r) => r.cls === MEANING).length} decide meaning.`);
console.log(bad ? "A4 FAILS." : "A4 passes.");
process.exit(bad ? 1 : 0);
