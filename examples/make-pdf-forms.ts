/**
 * Writes the three made-up fillable PDF forms into examples/pdf/, with their made-up records.
 *
 *   npm run examples:pdf
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLE_PDF_CSV, EXAMPLE_PDF_FORMS, flatCertificate } from "../src/pdfexamples.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "pdf");
mkdirSync(dir, { recursive: true });
for (const f of EXAMPLE_PDF_FORMS) { writeFileSync(join(dir, f.file), await f.make()); console.log(`wrote examples/pdf/${f.file}`); }
for (const year of [2026, 2027]) { writeFileSync(join(dir, `certificate-${year}.pdf`), await flatCertificate(year)); console.log(`wrote examples/pdf/certificate-${year}.pdf`); }
writeFileSync(join(dir, "people.csv"), EXAMPLE_PDF_CSV);
console.log("wrote examples/pdf/people.csv");
