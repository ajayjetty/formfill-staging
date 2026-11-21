/**
 * Writes docs/PACKS.md from the packs themselves, so the page always lists what really exists
 * and shows what each form really prints.   npm run docs:packs
 */
import { writeFileSync } from "node:fs";
import { docx } from "../src/index.js";
import { PACKS, fillPackForm } from "./packs.js";

const out: string[] = [
  "# Industry packs", "",
  "Small sets of made-up forms with a made-up record, one set per kind of work, to show what FormFill does there. **Everything is invented.** No form copies a real one, and nothing here is certified for anything.", "",
  "This page is written by `npm run docs:packs` from the packs in `examples/packs.ts`, and a test fills every form listed here.", "",
  "```bash", "npx tsx examples/packs.ts", "```", "",
  "That fills every pack into `examples/out/packs/`, with a report beside each file.", "",
  "| Pack | Forms |", "|---|---|",
  ...PACKS.map((p) => `| [${p.title}](#${p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}) | ${p.forms.map((f) => f.name).join(", ")} |`),
  "| Insurance | A certificate in two yearly versions, as a PDF with no fields: see [FLAT-PDFS.md](FLAT-PDFS.md) |", "",
];
for (const pack of PACKS) {
  out.push(`## ${pack.title}`, "", `**Who:** ${pack.who}`, "", `**For a company:** ${pack.enterprise}`, "", `**For one person:** ${pack.consumer}`, "");
  if (pack.caution) out.push(`**Take care:** ${pack.caution}`, "");
  for (const form of pack.forms) {
    const done = fillPackForm(pack, form);
    const clauses = done.report.clauses.map((c) => `${c.clause} ${c.included ? "in" : "out"} (${c.why.replace(/^Rule (not )?met: /, "")})`);
    out.push(`### ${form.name}`, "", "As typed in Word:", "", "```text", ...form.lines.map((l) => l.replace(/^# /, "")), "```", "", "Filled from the pack's record:", "", "```text", ...docx.textOf(done.docx).trim().split("\n"), "```", "");
    if (clauses.length) out.push(`Clauses: ${clauses.join("; ")}.`, "");
  }
}
writeFileSync("docs/PACKS.md", `${out.join("\n")}\n`);
console.log(`wrote docs/PACKS.md: ${PACKS.length} packs, ${PACKS.reduce((n, p) => n + p.forms.length, 0)} forms`);
