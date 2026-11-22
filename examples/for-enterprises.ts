/**
 * For enterprises: a batch from a database table, with a summary a reviewer can sign off.
 * Records are read where they are (here a SQLite file opened read-only), nothing leaves the machine,
 * and every value in every document is traceable to a row and a column.   npx tsx examples/for-enterprises.ts
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { propose as proposeStandIn } from "./word-matcher.js";
import { confirmMap, fillForm, fromCsvText, fromSqliteTable, newForm, setLinks, setRules } from "../src/index.js";
import { EXAMPLE_CSV, loanAgreement } from "../src/examples.js";

// A made-up database table, built here only so the example runs on its own.
const dbFile = join(mkdtempSync(join(tmpdir(), "formfill-ent-")), "members.db");
const { DatabaseSync } = await import("node:sqlite");
const seed = fromCsvText(EXAMPLE_CSV);
const db = new DatabaseSync(dbFile);
db.exec(`create table members (${seed.fields.map((f) => `"${f}" text`).join(", ")})`);
const insert = db.prepare(`insert into members values (${seed.fields.map(() => "?").join(", ")})`);
for (const r of seed.records) insert.run(...seed.fields.map((f) => String(r[f] ?? "") || null));
db.close();

const records = await fromSqliteTable(dbFile, "members", { key: "membership_number" });
const file = loanAgreement();
let form = newForm(file, "Loan agreement");
form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields).form;
form = setLinks(form, { b7: { fill: "record", field: "late_fee_per_day" } }, records.fields).form;
form = setRules(form, [
  { clauseId: "late_fee", describedAs: "a late fee is set for this loan", when: [{ field: "late_fee_per_day", op: "exists" }] },
  { clauseId: "power_tool_safety", describedAs: "the item is powered", when: [{ field: "item_powered", op: "equals", value: "yes" }] },
]);
form = confirmMap(form, records.fields); // in production: a named person's yes, recorded

// The batch, and the one page a reviewer reads.
console.log("record | ready | clauses in | needs a look");
let ready = 0;
records.records.forEach((record, i) => {
  const { report } = fillForm({ form, file, record, recordFrom: `${records.source}, ${records.where(i)}` });
  if (!report.problems) ready++;
  const look = [...report.rows.filter((r) => r.problem).map((r) => r.label), ...report.clauses.filter((c) => c.problem).map((c) => `clause ${c.clause}`)];
  console.log(`${records.where(i)} | ${report.problems ? "no" : "yes"} | ${report.clauses.filter((c) => c.included).map((c) => c.clause).join(", ") || "none"} | ${look.join("; ") || "nothing"}`);
});
console.log(`${ready} of ${records.records.length} ready to send; the rest are held with the reason shown.`);
