import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFile, choicesIn, notADocx, confirmMap, fillForm, fitValue, mapProblems, newForm, readBlanks, setLinks, setRules } from "../src/form.js";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { formatValue, parseFormat } from "../src/format.js";
import { readPicture } from "../src/image.js";
import PizZip from "pizzip";
import { fromCsvFile } from "../src/records.js";
import { reportMarkdown } from "../src/report.js";
import { letterheadParts, textOf, xmlToText } from "../src/docx.js";
import { docx, loanAgreement, membershipApplication, p, run, welcomeLetter } from "../examples/make-forms.js";

const records = await fromCsvFile("examples/records/members.csv");
const TODAY = new Date("2026-11-20T12:00:00Z");
const byLabel = (form: ReturnType<typeof newForm>, start: string) => form.blanks.find((b) => b.label.startsWith(start))!;

function ready(file: Buffer, name: string, fix: (f: ReturnType<typeof newForm>) => ReturnType<typeof newForm> = (f) => f) {
  let form = newForm(file, name);
  form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields, "stand-in").form;
  return confirmMap(fix(form), records.fields);
}
const fill = (form: ReturnType<typeof newForm>, file: Buffer, i: number) => fillForm({ form, file, record: records.records[i], recordFrom: `members.csv, ${records.where(i)}`, today: TODAY });

test("the three example forms are read: blank counts, labels, clauses", () => {
  const letter = readBlanks(welcomeLetter());
  assert.equal(letter.blanks.length, 7);
  assert.deepEqual(letter.blanks.map((b) => b.label).slice(0, 2), ["Date", "member name"]);
  const loan = readBlanks(loanAgreement());
  assert.equal(loan.blanks.length, 9);
  assert.deepEqual(loan.clauses, ["late_fee", "power_tool_safety"]);
  assert.equal(loan.blanks.find((b) => b.clause)?.clause, "late_fee");
  assert.equal(loan.blanks.find((b) => b.label.includes("Deposit"))?.leadingMark, "$");
  const app = readBlanks(membershipApplication());
  assert.equal(app.blanks.length, 12);
  assert.deepEqual(app.blanks.slice(8, 10).map((b) => b.label), ["Emergency contact (name)", "Emergency contact (phone)"]);
});

test("a file that is not a .docx is refused in plain words", () => {
  assert.throws(() => newForm(Buffer.from("%PDF-1.7"), "x"), /is a PDF, not a Word file/);
  assert.throws(() => newForm(Buffer.from("hello"), "x"), /Word forms only/);
});

test("a map cannot be confirmed while a blank is unlinked, and a fill is refused until it is confirmed", () => {
  const file = loanAgreement();
  let form = newForm(file, "Loan agreement");
  form = setLinks(form, proposeStandIn(form, records.fields).links, records.fields).form;
  assert.equal(mapProblems(form, records.fields).length, 1);
  assert.throws(() => confirmMap(form, records.fields), /cannot be confirmed/);
  assert.throws(() => fillForm({ form, file, record: records.records[0], recordFrom: "x" }), /not confirmed/);
  const preview = fillForm({ form, file, record: records.records[0], recordFrom: "x", preview: true });
  assert.match(preview.report.headline, /^PREVIEW/);
  assert.equal(preview.report.rows[0].state, "not_linked");
});

test("changing the map or the rules clears the earlier yes", () => {
  const file = welcomeLetter();
  const form = ready(file, "Welcome letter");
  assert.ok(form.confirmedAt);
  assert.equal(setLinks(form, { b1: { fill: "by_hand" } }).form.confirmedAt, null);
  assert.equal(setLinks(form, { b1: form.map.b1 }).form.confirmedAt, form.confirmedAt, "the same link again changes nothing");
  assert.equal(setRules(form, []).confirmedAt, null);
});

test("links are checked: unknown blank, unknown field, not a link", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const { refused, form: next } = setLinks(form, { b99: { fill: "today" }, b1: { fill: "record", field: "nope" }, b2: { fill: "magic" } }, records.fields);
  assert.equal(refused.length, 3);
  assert.deepEqual(next.map, {});
});

test("a fill refuses a file that is not the one the map was confirmed on", () => {
  const form = ready(welcomeLetter(), "Welcome letter");
  assert.throws(() => fillForm({ form, file: loanAgreement(), record: records.records[0], recordFrom: "x" }), /not the file/);
});

test("letter: every value lands, the signature stays, the report names each source", () => {
  const file = welcomeLetter();
  const { docx: out, report } = fill(ready(file, "Welcome letter"), file, 1);
  const text = textOf(out);
  assert.match(text, /Date:\tNovember 20, 2026/);
  assert.match(text, /Dear Carlos Sample & Sons,/);
  assert.match(text, /membership number is M-1002 and you have joined on the Family plan\./);
  assert.match(text, /annual fee of \$65\.00 is due on 15 January 2027\./);
  assert.match(text, /_{10,} \(signature\)/);
  assert.equal(report.problems, 0);
  assert.equal(report.stillBlankOnPage, 1);
  const fee = report.rows.find((r) => r.value === "65.00")!;
  assert.equal(fee.source, 'members.csv, row 3, field "annual_fee"');
  assert.match(fee.note!, /the form prints "\$" itself/);
  assert.equal(report.rows[0].state, "left", "what needs a look comes before what is filled");
});

test("contract: clauses are switched by rule, and a clause that cannot be decided is kept in and flagged", () => {
  const file = loanAgreement();
  const form = ready(file, "Loan agreement", (f) => setRules(setLinks(f, { [byLabel(f, "Late return").id]: { fill: "record", field: "late_fee_per_day" } }, records.fields).form, [
    { clauseId: "late_fee", describedAs: "a late fee is set", when: [{ field: "late_fee_per_day", op: "exists" }] },
    { clauseId: "power_tool_safety", describedAs: "the item is powered", when: [{ field: "item_powered", op: "equals", value: "yes" }] },
  ]));
  const a = fill(form, file, 0);
  assert.match(textOf(a.docx), /pays \$2\.00 for each day/);
  assert.doesNotMatch(textOf(a.docx), /Powered equipment|\[\[/);
  assert.match(textOf(a.docx), /runs for 14 days from/, "the record says '14 days' and the form prints 'days'");
  assert.equal(a.report.problems, 0);

  const b = fill(form, file, 1);
  assert.doesNotMatch(textOf(b.docx), /Late return/);
  assert.match(textOf(b.docx), /Powered equipment/);
  assert.equal(b.report.rows.find((r) => r.state === "left_out")?.source, 'The clause "late_fee" was left out.');
  assert.equal(b.report.problems, 0);

  const c = fill(form, file, 2);
  assert.match(textOf(c.docx), /Powered equipment/);
  const undecided = c.report.clauses.find((x) => x.clause === "power_tool_safety")!;
  assert.equal(undecided.problem, true);
  assert.match(undecided.why, /"item_powered" is empty/);
  assert.match(c.report.headline, /Not ready to send/);
});

test("application: table cells fill, and an empty field leaves its blank standing as a problem listed first", () => {
  const file = membershipApplication();
  const form = ready(file, "Membership application");
  const { docx: out, report } = fill(form, file, 2);
  assert.match(textOf(out), /Full name\nEfua Testcase\n/);
  assert.match(textOf(out), /Phone\n_{5,}\n/);
  assert.match(textOf(out), /Emergency contact: Femi Testcase \(name\)\s+555-0106 \(phone\)/);
  assert.equal(report.rows[0].state, "missing");
  assert.equal(report.rows[0].label, "Phone");
  assert.match(report.rows[0].source, /field "phone" is empty/);
  assert.equal(report.problems, 1);
  assert.match(reportMarkdown(report), /\| Phone \| Still blank \(check\) \|/);
});

test("the page is counted after filling, and a mismatch with the report is said", () => {
  const file = docx(p("Name: ____") + p("Ref: ____"));
  let form = newForm(file, "Two");
  form = confirmMap(setLinks(form, { b1: { fill: "fixed", value: "Ada" }, b2: { fill: "fixed", value: "see ____ below" } }).form);
  const { report } = fillForm({ form, file, record: {}, recordFrom: "none" });
  assert.equal(report.stillBlankOnPage, 1);
  assert.match(report.notes[0], /shows 1 printed blank; this report accounts for 0/);
});

test("two blanks that read the same cannot be confirmed", () => {
  const form = newForm(docx(p("Days: ____") + p("Days: ____")), "Twins");
  const linked = setLinks(form, { b1: { fill: "by_hand" }, b2: { fill: "by_hand" } }).form;
  assert.match(mapProblems(linked).join(" "), /cannot be told apart/);
});

test("fitValue drops only what the form itself prints", () => {
  assert.deepEqual(fitValue("$50.00", { leadingMark: "$" }).value, "50.00");
  assert.deepEqual(fitValue("14 Days", { trailingWords: "days from the date" }).value, "14");
  assert.deepEqual(fitValue("14", { trailingWords: "days" }), { value: "14" });
  assert.deepEqual(fitValue("Monday", { trailingWords: "day" }).value, "Monday");
  assert.deepEqual(fitValue("$", { leadingMark: "$" }).value, "$");
});

test("the example forms are the same bytes every time they are made", () => {
  for (const make of [welcomeLetter, loanAgreement, membershipApplication]) assert.ok(make().equals(make()));
});

test("the date of the fill is written in the style asked for, and an unknown style is refused", () => {
  const file = docx(p("Date: ____"));
  const form = confirmMap(setLinks(newForm(file, "D"), { b1: { fill: "today" } }).form);
  const on = (dateLocale?: string) => textOf(fillForm({ form, file, record: {}, recordFrom: "none", today: TODAY, dateLocale }).docx).trim();
  assert.equal(on(), "Date: November 20, 2026");
  assert.equal(on("en-GB"), "Date: 20 November 2026");
  assert.equal(on("de-DE"), "Date: 20. November 2026");
  assert.throws(() => on("not a locale"), /not a date style|Incorrect locale/);
});

test("a value with line breaks prints on separate lines in Word", () => {
  const file = docx(p("Address: ____") + p("City: ____"));
  const form = confirmMap(setLinks(newForm(file, "A"), { b1: { fill: "record", field: "address" }, b2: { fill: "record", field: "city" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { address: "4 Placeholder Road\nFlat 2 & 3", city: "Anytown" }, recordFrom: "x" });
  assert.equal(textOf(out).trim(), "Address: 4 Placeholder Road\nFlat 2 & 3\nCity: Anytown");
  assert.equal(report.problems, 0);
  assert.equal(report.stillBlankOnPage, 0);
});

test("blanks in a header and a footer are found, filled and reported; the letterhead's own words stay", () => {
  const file = docx(p("Dear {{name}},") + p("Ref: ____"), { header: p("Example Tool Library") + p("Ref: ____"), footer: p("Page for {{name}} | Reg. no. 000000") });
  let form = newForm(file, "Letterhead");
  assert.deepEqual(form.blanks.map((b) => [b.label, b.where ?? "body"]), [["name", "body"], ["Ref", "body"], ["Ref", ["word/header1.xml"]], ["name", ["word/footer1.xml"]]]);
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "name" }, b2: { fill: "record", field: "ref" }, b3: { fill: "record", field: "ref" }, b4: { fill: "record", field: "name" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { name: "Ada Example", ref: "R-7" }, recordFrom: "x" });
  assert.equal(textOf(out).trim(), "Dear Ada Example,\nRef: R-7");
  const parts = Object.fromEntries(letterheadParts(out).map((x) => [x.name, xmlToText(x.xml).trim()]));
  assert.equal(parts["word/header1.xml"], "Example Tool Library\nRef: R-7");
  assert.equal(parts["word/footer1.xml"], "Page for Ada Example | Reg. no. 000000");
  assert.equal(report.problems, 0);
  assert.equal(report.stillBlankOnPage, 0);

  const partly = fillForm({ form, file, record: { name: "Ada Example" }, recordFrom: "x" });
  assert.equal(partly.report.stillBlankOnPage, 2, "the body's and the header's Ref still stand, and both are counted");
  assert.equal(partly.report.rows.filter((r) => r.state === "missing").length, 2);
  assert.equal(partly.report.notes.length, 0);
});

test("a table: only the cell straight after a label is a blank, and a cell marked as no blank goes back to empty", () => {
  const cellXml = (inner: string) => `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>${inner}</w:tc>`;
  const row = (...cells: string[]) => `<w:tr>${cells.map((c) => cellXml(c ? `<w:p>${run(c)}</w:p>` : "<w:p/>")).join("")}</w:tr>`;
  const file = docx(`<w:tbl>${row("Name", "", "", "Phone", "")}${row("Notes", "", "", "", "")}${row("", "", "", "", "")}</w:tbl>` + p("End"));
  let form = newForm(file, "Table");
  assert.deepEqual(form.blanks.map((b) => b.label), ["Name", "Phone", "Notes"], "spacer cells and an all-empty row are not blanks");
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "name" }, b2: { fill: "by_hand" }, b3: { fill: "ignore" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { name: "Ada" }, recordFrom: "x" });
  assert.equal(textOf(out), "Name\nAda\n\nPhone\n____________\nNotes\n\n\n\n\n\n\n\n\n\nEnd\n");
  assert.equal(report.stillBlankOnPage, 1);
  assert.equal(report.problems, 0);
  assert.equal(report.rows.find((r) => r.label === "Notes")?.source, "Marked as not a blank; left as the form has it.");
});

test("checkFile: the three examples are clean, and each kind of trouble is said in plain words", () => {
  for (const make of [welcomeLetter, loanAgreement, membershipApplication]) assert.deepEqual(checkFile(make()).problems, []);
  assert.match(checkFile(docx(p("No blanks here."))).problems[0], /No blanks were found/);
  assert.match(checkFile(docx(p("Days: ____") + p("Days: ____"))).problems.join(" "), /reads the same as another place/);
  assert.match(checkFile(docx(p("[[clause:a]]") + p("Fee: ____"))).problems.join(" "), /never closes/);
  assert.match(checkFile(Buffer.from("plain text")).problems[0], /not a Word/);
});

test("formats: dates, money, numbers and case are written as asked, and the report shows what the record had", () => {
  const f = (raw: string, format: Parameters<typeof formatValue>[1], locale?: string) => formatValue(raw, format, locale);
  assert.equal(f("2027-01-15", { kind: "date", style: "long" }).value, "January 15, 2027");
  assert.equal(f("2027-01-15T23:30:00Z", { kind: "date", style: "long" }, "en-GB").value, "15 January 2027", "the day never shifts with the time zone");
  assert.equal(f("1 March 1990", { kind: "date", style: "iso" }).value, "1990-03-01");
  assert.equal(f("March 1, 1990", { kind: "date", style: "short" }).value, "3/1/90");
  assert.equal(f("1234.5", { kind: "money", currency: "USD" }).value, "$1,234.50");
  assert.equal(f("1,234.5", { kind: "money", currency: "EUR" }, "de-DE").value.replace(/\s/g, " "), "1.234,50 €");
  assert.ok(f("$1,234.5", { kind: "money", currency: "EUR" }).failed, "a value marked as dollars is never printed as euros");
  assert.equal(f("(250)", { kind: "number", decimals: 0 }).value, "-250");
  assert.equal(f("1234567.891", { kind: "number", decimals: 2 }).value, "1,234,567.89");
  assert.equal(f("ada example", { kind: "upper" }).value, "ADA EXAMPLE");
  assert.equal(f("ADA", { kind: "lower" }).value, "ada");
});

test("formats never guess: an ambiguous date or a non-number goes in as written and is flagged first", () => {
  for (const bad of ["03/04/2027", "next Tuesday", "2027-02-31", "soon"]) assert.match(formatValue(bad, { kind: "date", style: "long" }).failed ?? "", /could not be read as a date/, bad);
  assert.match(formatValue("about ten", { kind: "money", currency: "USD" }).failed ?? "", /could not be read as a number/);
  assert.equal(parseFormat("money:usd")?.kind, "money");
  assert.equal(parseFormat("date:sideways"), null);
  assert.equal(parseFormat("number:9"), null);

  const file = docx(p("Start: ____") + p("Fee: $____ per month") + p("Name: ____"));
  let form = newForm(file, "F");
  const set = setLinks(form, { b1: { fill: "record", field: "start", format: { kind: "date", style: "long" } }, b2: { fill: "record", field: "fee", format: { kind: "money", currency: "USD" } }, b3: { fill: "record", field: "name", format: { kind: "sideways" } } });
  assert.equal(set.refused.length, 1, "a format that is not one is refused");
  form = confirmMap(setLinks(set.form, { b3: { fill: "record", field: "name", format: { kind: "upper" } } }).form);
  const good = fillForm({ form, file, record: { start: "2027-01-15", fee: "1200", name: "Ada" }, recordFrom: "x" });
  assert.equal(textOf(good.docx).trim(), "Start: January 15, 2027\nFee: $1,200.00 per month\nName: ADA");
  assert.equal(good.report.problems, 0);
  assert.match(good.report.rows.find((r) => r.label === "Start")!.note!, /written as a long date; the record has "2027-01-15"/);
  const odd = fillForm({ form, file, record: { start: "03/04/2027", fee: "1200", name: "Ada" }, recordFrom: "x" });
  assert.match(textOf(odd.docx), /Start: 03\/04\/2027/);
  assert.equal(odd.report.rows[0].label, "Start");
  assert.equal(odd.report.problems, 1);
  assert.match(odd.report.headline, /1 value went in unformatted.*Not ready to send/);
});

test("a table row repeats for each item of a list, and a block of paragraphs does too", () => {
  const cellXml = (t: string) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr><w:p>${t}</w:p></w:tc>`;
  const table = `<w:tbl><w:tr>${cellXml(run("Item", { bold: true }))}${cellXml(run("Price", { bold: true }))}</w:tr><w:tr>${cellXml(run("[[each:items]]{descr") + run("iption}"))}${cellXml(run("$") + run("{{price}}"))}</w:tr><w:tr>${cellXml(run("Total"))}${cellXml(run("$____"))}</w:tr></w:tbl>`;
  const file = docx(p("Invoice for {customer}") + table + p("[[each:notes]]") + p("Note: {item}") + p("[[/each]]") + p("Thank you."));
  let form = newForm(file, "Invoice");
  assert.deepEqual(form.repeats, [{ list: "items", kind: "row", fields: ["description", "price"] }, { list: "notes", kind: "block", fields: ["item"] }]);
  assert.deepEqual(form.blanks.map((b) => b.label), ["customer", "Total"], "placeholders inside a repeating part are not blanks of the map");
  assert.match(mapProblems(setLinks(form, { b1: { fill: "by_hand" }, b2: { fill: "by_hand" } }).form, ["customer"]).join(" "), /each item of "items", which the records do not have/);
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "customer" }, b2: { fill: "record", field: "total" } }).form);
  const record = { customer: "Ada Example", total: "30.00", items: JSON.stringify([{ description: "Hand saw & case", price: "10.00" }, { description: "Ladder", price: "20.00" }]), notes: JSON.stringify(["Pay within 14 days", "Keep this page"]) };
  const { docx: out, report } = fillForm({ form, file, record, recordFrom: "orders.json, item 1" });
  assert.equal(textOf(out).trim(), "Invoice for Ada Example\nItem\nPrice\nHand saw & case\n$10.00\nLadder\n$20.00\nTotal\n$30.00\nNote: Pay within 14 days\nNote: Keep this page\nThank you.");
  assert.equal(report.problems, 0);
  assert.deepEqual(report.repeats.map((r) => [r.list, r.rows, r.source]), [["items", 2, 'orders.json, item 1, field "items"'], ["notes", 2, 'orders.json, item 1, field "notes"']]);
  assert.match(reportMarkdown(report), /## Repeated parts/);

  const none = fillForm({ form, file, record: { ...record, items: "[]", notes: "[]" }, recordFrom: "x" });
  assert.equal(textOf(none.docx).trim(), "Invoice for Ada Example\nItem\nPrice\nTotal\n$30.00\nThank you.");
  assert.equal(none.report.problems, 0);

  const unknown = fillForm({ form, file, record: { customer: "Ada", total: "1", notes: "[]" }, recordFrom: "x" });
  assert.match(textOf(unknown.docx), /\{description\}/, "no list in the record: the row stays as the form has it");
  assert.ok(unknown.report.repeats[0].problem);
  assert.match(unknown.report.headline, /repeating part.*Not ready to send/);

  const partial = fillForm({ form, file, record: { ...record, items: JSON.stringify([{ description: "Saw" }]) }, recordFrom: "x" });
  assert.match(partial.report.repeats[0].said, /nothing in "price"/);
  assert.ok(partial.report.problems >= 1);
});

test("a repeating block that never closes is an error", () => {
  assert.match(checkFile(docx(p("[[each:items]]") + p("Line {item}"))).problems.join(" "), /never closes it/);
});

test("tick boxes: ticked by rule, left unticked when the rule is not met, flagged when the field is empty", () => {
  const file = docx(p("Plan: [ ] Monthly [ ] Yearly") + p("Newsletter (   )") + p("Name: ____"));
  let form = newForm(file, "Boxes");
  const set = setLinks(form, { b1: { fill: "tick", field: "plan", equals: "Monthly" }, b2: { fill: "tick", field: "plan", equals: "Yearly" }, b3: { fill: "tick", field: "newsletter" }, b4: { fill: "tick", field: "plan" } }, ["plan", "newsletter"]);
  assert.deepEqual(set.refused, []);
  form = confirmMap(setLinks(set.form, { b4: { fill: "by_hand" } }).form);
  const a = fillForm({ form, file, record: { plan: "yearly", newsletter: "Yes" }, recordFrom: "x" });
  assert.equal(textOf(a.docx).trim(), "Plan: [ ] Monthly [x] Yearly\nNewsletter (x)\nName: ____");
  assert.equal(a.report.problems, 0);
  assert.equal(a.report.stillBlankOnPage, 2);
  assert.match(a.report.rows.find((r) => r.blank === "b1")!.source, /is "yearly"; the box is ticked when it is "Monthly"\. Left unticked/);
  const b = fillForm({ form, file, record: { plan: "", newsletter: "no" }, recordFrom: "x" });
  assert.equal(b.report.rows.filter((r) => r.state === "missing").length, 2, "an empty field never unticks a box quietly");
  const wrong = confirmMap(setLinks(form, { b4: { fill: "tick", field: "plan" } }).form);
  assert.equal(fillForm({ form: wrong, file, record: { plan: "yes", newsletter: "no" }, recordFrom: "x" }).report.rows.find((r) => r.blank === "b4")!.state, "not_placed");
});

test("a picture is set where its blank stood: the file holds it, the report says which, and a missing one is flagged", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  assert.deepEqual([readPicture(png)?.kind, readPicture(png)?.width, readPicture(png)?.height], ["png", 1, 1]);
  assert.equal(readPicture(Buffer.from("not a picture")), null);
  const file = docx(p("Signed: ____________") + p("Stamp: [   ]") + p("Name: ____"));
  let form = newForm(file, "Signed");
  assert.equal(setLinks(form, { b1: { fill: "image", field: "signature", widthMm: 900 } }).refused.length, 1);
  form = confirmMap(setLinks(form, { b1: { fill: "image", field: "signature", widthMm: 50 }, b2: { fill: "image", field: "stamp" }, b3: { fill: "record", field: "name" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { signature: "ada-signature.png", stamp: `data:image/png;base64,${png.toString("base64")}`, name: "Ada" }, recordFrom: "x", pictures: { "ada-signature.png": png } });
  const zip = new PizZip(out);
  assert.ok(zip.file("word/media/formfill1.png") && zip.file("word/media/formfill2.png"));
  assert.ok(zip.file("word/media/formfill1.png")!.asNodeBuffer().equals(png));
  const xml = zip.file("word/document.xml")!.asText();
  assert.equal((xml.match(/<w:drawing>/g) ?? []).length, 2);
  assert.match(xml, /<wp:extent cx="1800000" cy="1800000"\/>/, "50 mm wide, height in proportion");
  assert.match(zip.file("word/_rels/document.xml.rels")!.asText(), /rIdFormFill1.*media\/formfill1\.png/);
  assert.match(zip.file("[Content_Types].xml")!.asText(), /Extension="png"/);
  assert.equal(textOf(out).trim(), "Signed: \nStamp: \nName: Ada");
  assert.doesNotMatch(xml, /FORMFILL-PICTURE/);
  assert.equal(report.problems, 0);
  assert.equal(report.stillBlankOnPage, 0);
  assert.equal(report.rows.find((r) => r.blank === "b1")!.value, "[picture, 50 mm wide]");

  const lost = fillForm({ form, file, record: { signature: "someone-else.png", stamp: "", name: "Ada" }, recordFrom: "x", pictures: { "ada-signature.png": png } });
  assert.match(textOf(lost.docx), /Signed: _{5,}/, "a picture that was not supplied leaves the blank standing");
  assert.deepEqual(lost.report.rows.slice(0, 2).map((r) => r.state).sort(), ["missing", "not_placed"]);
});

test("a line that offers a choice is left for hand, and every report says it is still to do", () => {
  assert.deepEqual(choicesIn("Title: Mr / Mrs / Ms / Dr\nI am / am not a member\nDate 01 / 02 / 2027 and/or later\nPlease answer Yes / No here"), ["Title: Mr / Mrs / Ms / Dr", "I am / am not a member", "Please answer Yes / No here"]);
  assert.deepEqual(choicesIn("Paid by cheque/cash, 3 / 4 full"), []);
  const file = docx(p("Title: Mr / Mrs / Ms") + p("Name: ____") + p("[[clause:member]]Member: Yes / No[[/clause]]"));
  let form = newForm(file, "Choice");
  assert.deepEqual(form.choices, ["Title: Mr / Mrs / Ms", "Member: Yes / No"]);
  form = confirmMap(setRules(setLinks(form, { b1: { fill: "record", field: "name" } }).form, [{ clauseId: "member", describedAs: "is a member", when: [{ field: "member", op: "equals", value: "yes" }] }]));
  const out = fillForm({ form, file, record: { name: "Ada", member: "no" }, recordFrom: "x" });
  assert.deepEqual(out.report.reminders, ['Choose one by hand and strike out the rest, on the line: "Title: Mr / Mrs / Ms".'], "a choice inside a clause that was left out is not asked for");
  assert.equal(out.report.problems, 0);
  assert.match(reportMarkdown(out.report), /## Still to do by hand/);
});

test("a blank in a footnote is found, filled and reported", () => {
  const file = docx(p("Fee: ____ (see note)"), { footnote: p("Rate valid until {valid_until}.") });
  let form = newForm(file, "Noted");
  assert.deepEqual(form.blanks.map((b) => [b.label, b.where ?? "body"]), [["Fee (see note)", "body"], ["valid until", ["word/footnotes.xml"]]]);
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "fee" }, b2: { fill: "record", field: "until" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { fee: "10", until: "1 March 2027" }, recordFrom: "x" });
  assert.match(new PizZip(out).file("word/footnotes.xml")!.asText(), /Rate valid until 1 March 2027\./);
  assert.equal(report.problems, 0);
  assert.equal(report.stillBlankOnPage, 0);
});

test("Word's own fields are blanks: content controls, legacy form fields and merge fields, by the names their author gave", () => {
  const sdt = (alias: string, shown: string, extra = "") => `<w:sdt><w:sdtPr><w:alias w:val="${alias}"/><w:tag w:val="t"/>${extra}<w:showingPlcHdr/></w:sdtPr><w:sdtContent><w:r><w:rPr><w:b/></w:rPr><w:t>${shown}</w:t></w:r></w:sdtContent></w:sdt>`;
  const fld = (kind: string) => `<w:r><w:fldChar w:fldCharType="${kind}"/></w:r>`;
  const formText = (name: string) => `<w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:name w:val="${name}"/><w:enabled/><w:textInput/></w:ffData></w:fldChar></w:r><w:r><w:instrText xml:space="preserve"> FORMTEXT </w:instrText></w:r>${fld("separate")}<w:r><w:t xml:space="preserve">\u2002\u2002\u2002</w:t></w:r>${fld("end")}`;
  const merge = (name: string) => `${fld("begin")}<w:r><w:instrText xml:space="preserve"> MERGEFIELD  ${name}  \\* MERGEFORMAT </w:instrText></w:r>${fld("separate")}<w:r><w:t>«${name}»</w:t></w:r>${fld("end")}`;
  const page = `${fld("begin")}<w:r><w:instrText> PAGE </w:instrText></w:r>${fld("separate")}<w:r><w:t>1</w:t></w:r>${fld("end")}`;
  const body = `<w:p>${run("Client: ")}${sdt("Client name", "Click here to enter text.")}</w:p>`
    + `<w:p>${run("Reference: ")}${formText("RefNo")}</w:p>`
    + `<w:p>${run("Dear ")}${merge("First_Name")}${run(" ")}<w:fldSimple w:instr=" MERGEFIELD Last_Name "><w:r><w:t>«Last_Name»</w:t></w:r></w:fldSimple>${run(",")}</w:p>`
    + `<w:p>${run("Plan: ")}${sdt("Plan", "Choose an item.", '<w:dropDownList><w:listItem w:value="A"/></w:dropDownList>')}</w:p>`
    + `<w:p>${run("Page ")}${page}</w:p>`;
  const file = docx(body);
  let form = newForm(file, "Fields");
  assert.deepEqual(form.blanks.map((b) => b.label), ["Client name", "RefNo", "First Name", "Last Name"], "a drop-down and a page number are not blanks");
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "client" }, b2: { fill: "record", field: "ref" }, b3: { fill: "record", field: "first" }, b4: { fill: "record", field: "last" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { client: "Example Bakery", ref: "R-9", first: "Ada", last: "Example" }, recordFrom: "x" });
  assert.equal(textOf(out).trim(), "Client: Example Bakery\nReference: R-9\nDear Ada Example,\nPlan: Choose an item.\nPage 1");
  assert.equal(report.problems, 0);
  const xml = new PizZip(out).file("word/document.xml")!.asText();
  assert.match(xml, /<w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">Example Bakery/, "the value keeps the control's own formatting");
  assert.match(xml, /<w:dropDownList>/, "the drop-down control is still there");
  assert.match(xml, /PAGE/, "the page field is still a field");
  assert.ok(fillForm({ form, file, record: { client: "Example Bakery", first: "Ada", last: "Example" }, recordFrom: "x" }).report.rows[0].state === "missing");
  assert.match(textOf(fillForm({ form, file, record: { client: "E", first: "A", last: "E" }, recordFrom: "x" }).docx), /Reference: \{RefNo\}/, "an unfilled form field shows its name, not five invisible spaces");
});

test("tracked changes are accepted before a form is read: struck words go, added words stay, and the report says so", () => {
  const body = `<w:p>${run("Fee: ")}<w:del w:id="1" w:author="A" w:date="2026-01-01T00:00:00Z"><w:r><w:delText>$____ per week</w:delText></w:r></w:del><w:ins w:id="2" w:author="A" w:date="2026-01-01T00:00:00Z">${run("$____ per month")}</w:ins></w:p>`
    + `<w:p><w:pPr><w:pPrChange w:id="3" w:author="A"><w:pPr><w:jc w:val="center"/></w:pPr></w:pPrChange></w:pPr>${run("Name: ____")}</w:p>`;
  const file = docx(body);
  let form = newForm(file, "Tracked");
  assert.equal(form.trackedChanges, true);
  assert.deepEqual(form.blanks.map((b) => b.line), ["Fee: $ ____ per month", "Name: ____"]);
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "fee" }, b2: { fill: "record", field: "name" } }).form);
  const { docx: out, report } = fillForm({ form, file, record: { fee: "40", name: "Ada" }, recordFrom: "x" });
  assert.equal(textOf(out).trim(), "Fee: $40 per month\nName: Ada");
  const xml = new PizZip(out).file("word/document.xml")!.asText();
  assert.doesNotMatch(xml, /w:del\b|w:ins\b|pPrChange|per week/);
  assert.match(report.reminders[0], /had tracked changes/);
  assert.equal(report.problems, 0);
  assert.equal(newForm(welcomeLetter(), "L").trackedChanges, undefined);
});

test("a file that is not a .docx is refused by what it is, with what to do", () => {
  const zipOf = (files: Record<string, string>) => { const z = new PizZip(); for (const [n, t] of Object.entries(files)) z.file(n, t); return z.generate({ type: "nodebuffer" }) as Buffer; };
  assert.match(notADocx(Buffer.from("%PDF-1.7 ..."))!, /is a PDF/);
  assert.match(notADocx(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))!, /old-style Word \.doc.*Save As/);
  assert.match(notADocx(Buffer.from("{\\rtf1\\ansi hello}"))!, /Rich Text.*Save As/);
  assert.match(notADocx(zipOf({ mimetype: "application/vnd.oasis.opendocument.text", "content.xml": "<x/>" }))!, /OpenDocument.*save a copy as Word/);
  assert.match(notADocx(zipOf({ "xl/workbook.xml": "<x/>" }))!, /spreadsheet/);
  assert.match(notADocx(Buffer.from("PK not really a zip"))!, /damaged or is not/);
  assert.equal(notADocx(welcomeLetter()), null);
  assert.throws(() => newForm(Buffer.from("{\\rtf1 x}"), "x"), /Rich Text/);
});

test("clause rules: one-is-enough rules and list fields", async () => {
  const { decideClauses, evaluateCondition } = await import("../src/clauses.js");
  assert.equal(evaluateCondition({ field: "tags", op: "includes", value: "Powered" }, { tags: "hand tool, powered , heavy" }).verdict, true);
  assert.equal(evaluateCondition({ field: "tags", op: "includes", value: "power" }, { tags: "hand tool, powered" }).verdict, false, "whole items, never words inside one");
  assert.equal(evaluateCondition({ field: "tags", op: "includes", value: "b" }, { tags: '["a","b"]' }).verdict, true);
  assert.equal(evaluateCondition({ field: "tags", op: "includes", value: "b" }, { tags: "" }).verdict, "unknown");
  const rule = { clauseId: "c", describedAs: "powered or heavy", match: "any" as const, when: [{ field: "powered", op: "equals" as const, value: "yes" }, { field: "weight", op: "greaterThan" as const, value: 20 }] };
  assert.deepEqual(decideClauses([rule], { powered: "no", weight: "25" }).include, ["c"]);
  assert.deepEqual(decideClauses([rule], { powered: "yes" }).include, ["c"], "one true condition is enough even when another is unknown");
  assert.deepEqual(decideClauses([rule], { powered: "no", weight: "5" }), { include: [], because: [], undecided: [] });
  assert.deepEqual(decideClauses([rule], { powered: "no" }).undecided[0].missing, ["weight"]);
});

test("a clause inside a clause: the inner one needs both, and its blanks follow", () => {
  const file = docx(p("Start") + p("[[clause:loan]]") + p("Loan of {item}.") + p("[[clause:fee]]Late fee: ____ a day.[[/clause]]") + p("[[/clause]]") + p("End"));
  let form = newForm(file, "Nested");
  assert.deepEqual(form.clauses, ["loan", "fee"]);
  assert.deepEqual(form.blanks.map((b) => [b.label, b.clause, b.clauses]), [["item", "loan", undefined], ["Late fee", "fee", ["loan", "fee"]]]);
  const rules = (loan: string, fee: string) => [{ clauseId: "loan", describedAs: "loan", when: [{ field: "loan", op: "equals" as const, value: loan }] }, { clauseId: "fee", describedAs: "fee", when: [{ field: "fee", op: "equals" as const, value: fee }] }];
  const linked = setLinks(form, { b1: { fill: "record", field: "item" }, b2: { fill: "record", field: "rate" } }).form;
  const fill = (loan: string, fee: string) => fillForm({ form: confirmMap(setRules(linked, rules(loan, fee))), file, record: { loan: "yes", fee: "yes", item: "Ladder", rate: "$2" }, recordFrom: "x" });
  assert.equal(textOf(fill("yes", "yes").docx).trim(), "Start\nLoan of Ladder.\nLate fee: $2 a day.\nEnd");
  assert.equal(textOf(fill("yes", "no").docx).trim(), "Start\nLoan of Ladder.\nEnd");
  const outer = fill("no", "yes");
  assert.equal(textOf(outer.docx).trim(), "Start\nEnd", "the inner clause goes with the outer one even when its own rule is met");
  assert.equal(outer.report.rows.find((r) => r.label === "Late fee")!.source, 'The clause "loan" was left out.');
  assert.equal(outer.report.problems, 0);
  assert.deepEqual(outer.report.clauses.map((c) => [c.clause, c.included, c.why]), [["loan", false, "Rule not met: loan"], ["fee", false, 'Left out with the clause "loan" around it.']]);
});

test("values worked out from the record: joined fields, a sum with its working, a date some days later", () => {
  const file = docx(p("Name: ____") + p("Total: $____") + p("Due: ____") + p("Address: ____"));
  let form = newForm(file, "Worked");
  const set = setLinks(form, { b1: { fill: "join", fields: ["first", "last"] }, b2: { fill: "sum", fields: ["fee", "deposit"] }, b3: { fill: "dateplus", field: "start", days: 14 }, b4: { fill: "join", fields: ["line1", "line2", "city"], with: ", " } }, ["first", "last", "fee", "deposit", "start", "line1", "line2", "city"]);
  assert.deepEqual(set.refused, []);
  assert.equal(setLinks(form, { b1: { fill: "join", fields: ["first", "nope"] } }, ["first"]).refused.length, 1);
  assert.equal(setLinks(form, { b1: { fill: "join", fields: ["only_one"] } }).refused.length, 1);
  form = confirmMap(set.form);
  const { docx: out, report } = fillForm({ form, file, record: { first: "Ada", last: "Example", fee: "$40.00", deposit: "25.5", start: "2027-01-25", line1: "4 Placeholder Road", line2: "", city: "Anytown" }, recordFrom: "x" });
  assert.equal(textOf(out).trim(), "Name: Ada Example\nTotal: $65.5\nDue: February 8, 2027\nAddress: 4 Placeholder Road, Anytown");
  const by = Object.fromEntries(report.rows.map((r) => [r.label.replace(/[^A-Za-z]+$/, ""), r.source]));
  assert.equal(by.Total, "x, worked out: fee $40.00 + deposit 25.5 = 65.5");
  assert.equal(by.Due, 'x, worked out: "start" (2027-01-25) plus 14 days');
  assert.match(by.Address, /fields "line1" \+ "line2" \+ "city" joined \("line2" empty, left out\)/);
  assert.equal(report.problems, 0);
  const bad = fillForm({ form, file, record: { first: "", last: "", fee: "40", deposit: "ask", start: "soon", line1: "x" }, recordFrom: "x" });
  assert.equal(bad.report.rows.filter((r) => r.state === "missing").length, 3);
  assert.match(bad.report.rows.map((r) => r.source).join(" | "), /"deposit" holds "ask", which is not a number/);
  assert.match(bad.report.rows.map((r) => r.source).join(" | "), /holds "soon", which could not be read as a date/);
});

test("a value the record lacks can be typed in by a person, and the report says who typed it and that the record was empty", async () => {
  const { missingFields } = await import("../src/values.js");
  const file = membershipApplication();
  const form = ready(file, "Membership application");
  const record = records.records[2];
  assert.deepEqual(missingFields(form, record).map((m) => [m.field, m.label]), [["phone", "Phone"]]);
  const { docx: out, report } = fillForm({ form, file, record, recordFrom: "members.csv, row 4", today: TODAY, typed: { phone: "555-0199", full_name: "Someone Else" }, typedBy: "Ben at the desk" });
  assert.match(textOf(out), /Phone\n555-0199\n/);
  assert.match(textOf(out), /Full name\nEfua Testcase\n/, "a typed value never replaces what the record does have");
  const phone = report.rows.find((r) => r.label === "Phone")!;
  assert.equal(phone.source, 'Typed in by Ben at the desk on 2026-11-20 12:00 UTC, because members.csv, row 4 has nothing in "phone"');
  assert.equal(report.problems, 0);
});
