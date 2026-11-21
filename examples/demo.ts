/**
 * The whole path on three made-up forms and a made-up CSV, with no key and no network:
 * read each form, propose a map with the stand-in, make a person's corrections, confirm,
 * fill every record, and write the Word file and the report for each.
 *
 *   npm run demo
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { confirmMap, docxPdfEngine, docxToPdf, fillForm, fromCsvFile, newForm, proposeStandIn, reportMarkdown, setLinks, setRules, type ClauseRule, type Link } from "../src/index.js";
import { EXAMPLE_FORMS } from "./make-forms.js";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
mkdirSync(join(here, "forms"), { recursive: true });

/** What a person changes after reading the stand-in's proposal, by the blank's label. */
const CORRECTIONS: Record<string, Record<string, Link>> = {
  "Loan agreement": { "Late return. If the item comes back after the term ends, the Borrower pays": { fill: "record", field: "late_fee_per_day" } },
  "Membership application": { Date: { fill: "signing" } },
};
const RULES: Record<string, ClauseRule[]> = {
  "Loan agreement": [
    { clauseId: "late_fee", describedAs: "a late fee is set for this loan", when: [{ field: "late_fee_per_day", op: "exists" }] },
    { clauseId: "power_tool_safety", describedAs: "the item is powered", when: [{ field: "item_powered", op: "equals", value: "yes" }] },
  ],
};

const records = await fromCsvFile(join(here, "records", "members.csv"));
console.log(`Records: ${records.source}, ${records.records.length} rows, ${records.fields.length} fields.\n`);

for (const example of EXAMPLE_FORMS) {
  const file = example.make();
  writeFileSync(join(here, "forms", example.file), file);
  let form = newForm(file, example.name, example.file);
  console.log(`== ${form.name}: ${form.blanks.length} blanks found${form.clauses.length ? `, optional clauses: ${form.clauses.join(", ")}` : ""}`);

  const proposal = proposeStandIn(form, records.fields);
  form = setLinks(form, proposal.links, records.fields, proposal.by).form;
  console.log(`   stand-in proposed ${Object.keys(proposal.links).length} of ${form.blanks.length} links`);

  for (const [label, link] of Object.entries(CORRECTIONS[form.name] ?? {})) {
    const blank = form.blanks.find((b) => b.label === label);
    if (!blank) throw new Error(`The demo expected a blank labelled "${label}".`);
    form = setLinks(form, { [blank.id]: link }, records.fields).form;
    console.log(`   corrected by hand: "${label.slice(0, 40)}" -> ${link.fill === "record" ? link.field : link.fill}`);
  }
  form = setRules(form, RULES[form.name] ?? []);
  form = confirmMap(form, records.fields);
  console.log("   map confirmed; filling with no model call");

  records.records.forEach((record, i) => {
    const from = `${records.source}, ${records.where(i)}`;
    const { docx, report } = fillForm({ form, file, record, recordFrom: from });
    const base = join(out, `${form.id}-${records.where(i).replace(/\s+/g, "-")}`);
    writeFileSync(`${base}.docx`, docx);
    writeFileSync(`${base}.report.md`, reportMarkdown(report));
    console.log(`   ${records.where(i)}: ${report.headline}`);
  });
}

// One PDF, when a converter is set up, to show the path. Without one this says so and moves on.
if (docxPdfEngine()) {
  const first = join(out, "welcome-letter-row-2");
  const { readFileSync } = await import("node:fs");
  const pdf = await docxToPdf(readFileSync(`${first}.docx`), "welcome-letter-row-2.docx");
  if (pdf) { writeFileSync(`${first}.pdf`, pdf); console.log(`\nPDF made with ${docxPdfEngine()}: ${first}.pdf`); }
  else console.log("\nThe PDF converter is set up but the conversion failed.");
} else console.log("\nNo PDF made: no converter is set up on this machine (install LibreOffice or set GOTENBERG_URL; see README).");
console.log(`\nFilled forms and reports are in ${out}`);
