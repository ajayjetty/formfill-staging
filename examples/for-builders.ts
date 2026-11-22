/**
 * For builders: the library in about twenty lines. Reads a form, proposes and confirms a map,
 * fills one record, and prints the report.   npx tsx examples/for-builders.ts
 */
import { propose as proposeStandIn } from "./word-matcher.js";
import { confirmMap, fillForm, fromJsonValue, newForm, reportMarkdown, setLinks } from "../src/index.js";
import { welcomeLetter } from "../src/examples.js";

const file = welcomeLetter(); // your own: await readFile("form.docx")
const records = fromJsonValue([{ full_name: "Ada Example", membership_number: "M-1001", plan: "Standard", annual_fee: "40.00", fee_due_date: "1 January 2027" }], "your app");

let form = newForm(file, "Welcome letter");
form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields).form;
// In your app a person reads form.blanks and form.map here, and says yes.
form = confirmMap(form, records.fields);

const { docx, report } = fillForm({ form, file, record: records.records[0], recordFrom: `${records.source}, ${records.where(0)}` });
console.log(reportMarkdown(report));
console.log(`filled file: ${docx.length} bytes; problems: ${report.problems}`);
