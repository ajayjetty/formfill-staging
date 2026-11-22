/**
 * For startups: "upload your own form" as a feature, without a template designer.
 * One customer uploads their Word file; your app keeps the form and its map; every later fill is
 * plain code. Here the store is a folder; swap in your own database.   npx tsx examples/for-startups.ts
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { propose as proposeStandIn } from "./word-matcher.js";
import { Store, confirmMap, fillForm, fromCsvText, mapProblems, setLinks } from "../src/index.js";
import { EXAMPLE_CSV, membershipApplication } from "../src/examples.js";

const store = new Store(mkdtempSync(join(tmpdir(), "formfill-startup-")));

// 1. Your customer uploads a form. You store it and show them what was found.
let form = await store.add(membershipApplication(), "Membership application", "application.docx");
console.log(`found ${form.blanks.length} blanks: ${form.blanks.map((b) => b.label).join(", ")}`);

// 2. You propose a map from their columns. The model (or the stand-in) is asked once per form, never per document.
const records = fromCsvText(EXAMPLE_CSV, "members.csv");
form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields, "stand-in").form;
console.log(`still to settle before a yes: ${mapProblems(form, records.fields).length}`);

// 3. Your customer says yes once. You save it.
form = confirmMap(form, records.fields);
await store.save(form);

// 4. From now on, any row fills with no model call and comes back with its report.
const again = await store.get(form.id);
const { report } = fillForm({ form: again, file: await store.file(again.id), record: records.records[0], recordFrom: `${records.source}, ${records.where(0)}` });
console.log(report.headline);
