/**
 * The whole path on three made-up forms and a made-up CSV, with no key and no network:
 * read each form, propose a map with the stand-in, make a person's corrections, confirm,
 * fill every record, and write the Word file and the report for each.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ClauseRule } from "./clauses.js";
import { EXAMPLE_CSV, EXAMPLE_FORMS } from "./examples.js";
import { confirmMap, fillForm, newForm, setLinks, setRules } from "./form.js";
import type { Link } from "./model.js";
import { docxPdfEngine, docxToPdf, PdfFailed } from "./pdf.js";
import { proposeStandIn } from "./propose.js";
import { fromCsvFile } from "./records.js";
import { reportMarkdown } from "./report.js";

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

/** Run the demo into `dir`: forms/, records/ and out/ are written there. Returns how many forms were filled and how many need a look. */
export async function runDemo(dir: string, log: (line: string) => void = console.log): Promise<{ filled: number; needALook: number; out: string }> {
  const out = join(dir, "out");
  for (const d of [out, join(dir, "forms"), join(dir, "records")]) mkdirSync(d, { recursive: true });
  writeFileSync(join(dir, "records", "members.csv"), EXAMPLE_CSV);
  const records = await fromCsvFile(join(dir, "records", "members.csv"));
  log(`Records: ${records.source}, ${records.records.length} rows, ${records.fields.length} fields.\n`);
  let filled = 0, needALook = 0;

  for (const example of EXAMPLE_FORMS) {
    const file = example.make();
    writeFileSync(join(dir, "forms", example.file), file);
    let form = newForm(file, example.name, example.file);
    log(`== ${form.name}: ${form.blanks.length} blanks found${form.clauses.length ? `, optional clauses: ${form.clauses.join(", ")}` : ""}`);

    const proposal = proposeStandIn(form, records.fields);
    form = setLinks(form, proposal.links, records.fields, proposal.by).form;
    log(`   stand-in proposed ${Object.keys(proposal.links).length} of ${form.blanks.length} links`);

    for (const [label, link] of Object.entries(CORRECTIONS[form.name] ?? {})) {
      const blank = form.blanks.find((b) => b.label === label);
      if (!blank) throw new Error(`The demo expected a blank labelled "${label}".`);
      form = setLinks(form, { [blank.id]: link }, records.fields).form;
      log(`   corrected by hand: "${label.slice(0, 40)}" -> ${link.fill === "record" ? link.field : link.fill}`);
    }
    form = setRules(form, RULES[form.name] ?? []);
    form = confirmMap(form, records.fields);
    log("   map confirmed; filling with no model call");

    records.records.forEach((record, i) => {
      const { docx, report } = fillForm({ form, file, record, recordFrom: `${records.source}, ${records.where(i)}` });
      const base = join(out, `${form.id}-${records.where(i).replace(/\s+/g, "-")}`);
      writeFileSync(`${base}.docx`, docx);
      writeFileSync(`${base}.report.md`, reportMarkdown(report));
      filled++;
      if (report.problems) needALook++;
      log(`   ${records.where(i)}: ${report.headline}`);
    });
  }

  // One PDF, when a converter is set up, to show the path. Without one this says so and moves on.
  if (docxPdfEngine()) {
    const first = join(out, "welcome-letter-row-2");
    try {
      const pdf = await docxToPdf(readFileSync(`${first}.docx`), "welcome-letter-row-2.docx");
      if (pdf) { writeFileSync(`${first}.pdf`, pdf); log(`\nPDF made with ${docxPdfEngine()}: ${first}.pdf`); }
    } catch (e) { if (!(e instanceof PdfFailed)) throw e; log(`\n${e.message}`); }
  } else log("\nNo PDF made: no converter is set up on this machine (install LibreOffice or set GOTENBERG_URL; see README).");
  log(`\nFilled forms and reports are in ${out}`);
  return { filled, needALook, out };
}
