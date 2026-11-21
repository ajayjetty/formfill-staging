/** Measures FormFill on a long form and a large CSV, on your machine.   npm run measure */
import { performance } from "node:perf_hooks";
import { confirmMap, fillForm, newForm, setLinks, fromCsvText, fillBatch } from "../src/index.js";
import { docx, p, run } from "../src/examples.js";
const t = (label: string, f: () => unknown) => { const a = performance.now(); const r = f(); console.log(`${label}: ${(performance.now() - a).toFixed(0)} ms`); return r; };
// A long form: about 200 pages at 45 lines a page, a blank on every tenth line.
const paras: string[] = [];
for (let i = 0; i < 9000; i++) paras.push(i % 10 === 0 ? p(run(`Clause ${i}. The value for item ${i} is `), run(`{field_${i}}`), run(".")) : p(`Clause ${i}. This is a line of ordinary text that says nothing in particular and goes on for a while.`));
const file = t("build a 9,000-paragraph form (test set-up, not FormFill)", () => docx(paras.join(""))) as Buffer;
console.log(`form file: ${(file.length / 1024).toFixed(0)} KB, 900 blanks`);
let form = t("read the form and find 900 blanks", () => newForm(file, "Long")) as ReturnType<typeof newForm>;
form = confirmMap(setLinks(form, Object.fromEntries(form.blanks.map((b) => [b.id, { fill: "fixed", value: "Example value" }]))).form);
t("fill all 900 blanks", () => fillForm({ form, file, record: {}, recordFrom: "x" }));
// A large CSV.
const header = "id,name,phone,joined,plan";
const csv = t("build a 10,000-row CSV (test set-up)", () => [header, ...Array.from({ length: 10000 }, (_, i) => `P-${i},"Person ${i}, Esq.",555-01${i % 100},2027-01-15,${i % 2 ? "Family" : "Standard"}`)].join("\n")) as string;
const set = t("parse the 10,000-row CSV", () => fromCsvText(csv, "big.csv")) as ReturnType<typeof fromCsvText>;
const small = docx(p("Member {id}: {name}") + p("Phone: ____") + p("Joined: ____"));
let card = newForm(small, "Card");
card = confirmMap(setLinks(card, { b1: { fill: "record", field: "id" }, b2: { fill: "record", field: "name" }, b3: { fill: "record", field: "phone" }, b4: { fill: "record", field: "joined", format: { kind: "date", style: "long" } } }).form);
const a = performance.now();
const batch = await fillBatch({ form: card, file: small, set: { ...set, records: set.records.slice(0, 1000) } });
console.log(`fill a 4-blank form for 1,000 records (in memory, no files written): ${(performance.now() - a).toFixed(0)} ms, ${batch.summary.ready} ready`);
console.log(`memory at the end: ${(process.memoryUsage().rss / 1024 / 1024).toFixed(0)} MB`);
