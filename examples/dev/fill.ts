/** Fill a Word form from TypeScript with the two calls of the form filler tool. Everything here is made up.  npx tsx examples/dev/fill.ts */
import { readFile, writeFile } from "node:fs/promises";
import { FormFillError, fillWith, inspect } from "../../src/index.js"; // in your project: from "formfill"

const file = await readFile("examples/forms/welcome-letter.docx");
const seen = await inspect(file);
console.log(seen.blanks.map((b) => `${b.id} ${b.label}`).join("\n"));

// Your map: kept wherever you keep things, as plain JSON.
const links = {
  b1: { fill: "today" }, b2: { fill: "record", field: "full_name" }, b3: { fill: "record", field: "membership_number" },
  b4: { fill: "record", field: "plan" }, b5: { fill: "record", field: "annual_fee" }, b6: { fill: "record", field: "fee_due_date" }, b7: { fill: "signing" },
} as const;
const record = { full_name: "Ada Example", membership_number: "M-1000", plan: "Family", annual_fee: "45.00", fee_due_date: "January 31, 2027" };

try {
  const out = await fillWith(file, { links, record, recordFrom: "members, Ada" });
  await writeFile(process.env.OUT ?? `filled.${out.ext}`, out.file);
  console.log(out.report.headline);
} catch (e) {
  if (e instanceof FormFillError) console.error(`${e.code}: ${e.message}`); // act on the code
  else throw e;
}
