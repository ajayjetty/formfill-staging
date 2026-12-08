/** Builds the made-up quote form, examples/quote/quote-form.docx. Same bytes every time.  npx tsx examples/quote/make-form.ts */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { docx, p, run } from "../../src/examples.js";

const cell = (t: string, w = 1800) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr><w:p>${t}</w:p></w:tc>`;
const row = (cells: string[]) => `<w:tr>${cells.join("")}</w:tr>`;
const head = (t: string) => run(t, { bold: true });

/** A one-page quote: who it is for, a row that repeats for each priced line, and the sums. */
export function quoteForm(): Buffer {
  const table = `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr>${row([cell(head("Item"), 3600), cell(head("Qty")), cell(head("Unit")), cell(head("Price")), cell(head("Amount"))])}${row([cell(run("[[each:lines]]{description}"), 3600), cell(run("{quantity}")), cell(run("{unit}")), cell(run("{price}")), cell(run("{amount}"))])}</w:tbl>`;
  return docx([
    p(run("QUOTE {quote_number}", { bold: true, size: 14 })),
    p("Example Plumbing Co, 1 Demo Street, Anytown"),
    p("Date: {quote_date}"),
    p("For: {customer}"),
    p("Site: {site_address}"),
    p("Work: {job}"),
    table,
    p("Subtotal: {subtotal}"),
    p("Discount ({discount_percent}%): {discount}"),
    p("Tax ({tax_percent}%): {tax}"),
    p(run("Total: {total}", { bold: true })),
    p("Prices are from our rate card and hold until {valid_until}."),
    p("Accepted by: ______________"),
  ].join(""));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "quote-form.docx"), quoteForm());
  console.log("wrote examples/quote/quote-form.docx");
}
