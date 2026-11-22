import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import * as webModule from "../src/web.js";
import { fetchWebPage, newWebForm, neverFill, planWebFill, planWebFills, readWebPage } from "../src/web.js";
import { confirmMap, mapProblems, setLinks } from "../src/form.js";
import { propose as proposeStandIn } from "../examples/word-matcher.js";
import { WEB_PAGES, WEB_RECORD } from "../src/webexamples.js";

// The made-up site, served on this machine only. It counts every request, so a test can prove nothing was sent to it.
let server: Server; let base = ""; const hits: Array<{ method: string; url: string }> = [];
before(async () => {
  server = createServer((req, res) => { hits.push({ method: req.method ?? "", url: req.url ?? "" }); const html = WEB_PAGES[req.url ?? ""]; res.writeHead(html ? 200 : 404, { "content-type": "text/html; charset=utf-8" }); res.end(html ?? "not found"); });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => server.close());
const get = async (url: string) => (await fetch(url)).text();
const rec = { record: WEB_RECORD, recordFrom: "people.json, item 1", today: new Date("2026-11-20T12:00:00Z") };

test("a contact form is read from its markup: labels, kinds, options, what is required, and what is never filled", async () => {
  const page = await fetchWebPage(`${base}/contact`, get);
  assert.equal(page.forms.length, 1);
  assert.equal(page.captcha, null);
  assert.deepEqual(page.forms[0].fields.map((f) => [f.key, f.type, f.label, f.required, f.never ?? ""]), [
    ["full_name", "text", "Your name", true, ""], ["email", "email", "Email address", true, ""], ["phone", "tel", "Phone", false, ""],
    ["topic", "select", "What is it about?", false, ""], ["message", "textarea", "Message", false, ""], ["newsletter", "checkbox", "Send me the newsletter", false, ""],
    ["website", "text", "website", false, "a field a person cannot see is never filled"], ["csrf", "hidden", "csrf", false, "a field a person cannot see is never filled"],
  ]);
  assert.deepEqual(page.forms[0].fields[3].options, ["Joining", "A loan", "Something else"]);
  assert.equal(page.forms[0].fields[0].maxLength, 60);
});

test("the same steps as a file: propose, confirm, then a plan of what would go where, and nothing is sent to the site", async () => {
  const page = await fetchWebPage(`${base}/contact`, get);
  let form = newWebForm(page, "Contact form");
  assert.equal(form.kind, "web");
  assert.equal(form.blanks.length, 6, "the trap and the hidden token are not blanks");
  const fields = Object.keys(WEB_RECORD);
  form = setLinks(form, proposeStandIn(form, fields).links, fields).form;
  form = setLinks(form, { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "email" }, b3: { fill: "record", field: "phone" }, b4: { fill: "record", field: "topic" }, b5: { fill: "record", field: "message" }, b6: { fill: "tick", field: "newsletter" } }, fields).form;
  assert.deepEqual(mapProblems(form, fields), []);
  assert.throws(() => planWebFill({ form, page, ...rec }), /not confirmed/);
  form = confirmMap(form, fields);
  const before = hits.length;
  const plan = planWebFill({ form, page, ...rec });
  assert.equal(hits.length, before, "making a plan asks the site for nothing");
  assert.equal(hits.every((h) => h.method === "GET"), true, "the site has only ever been read");
  assert.deepEqual(plan.actions, [
    { do: "type", field: "full_name", value: "Ada Example" }, { do: "type", field: "email", value: "ada@example.com" }, { do: "type", field: "phone", value: "555-0101" },
    { do: "choose", field: "topic", value: "loan", shown: "A loan" }, { do: "type", field: "message", value: "Is the ladder free on Friday?" }, { do: "untick", field: "newsletter" },
  ]);
  assert.equal(plan.submits, false);
  assert.match(plan.report.headline, /^PLAN, nothing typed yet\. Would fill 5 blanks/);
  assert.equal(plan.report.problems, 0);
  assert.match(plan.report.reminders[0], /never presses submit/);
  assert.equal(plan.report.reminders.filter((r) => /will not be touched/.test(r)).length, 2);
  assert.equal(plan.report.rows.find((r) => r.label === "Your name")!.source, 'people.json, item 1, field "full_name"');
});

test("there is no way to submit: a plan holds only type, choose, tick and untick, and the module exports nothing that sends", () => {
  const exported = Object.keys(webModule);
  assert.deepEqual(exported.filter((n) => /submit|send|post|click|press/i.test(n)), []);
  const page = readWebPage(WEB_PAGES["/contact"], "https://site.example/contact");
  const form = confirmMap(setLinks(newWebForm(page, "C"), Object.fromEntries(newWebForm(page, "C").blanks.map((b) => [b.id, { fill: "fixed", value: b.kind === "checkbox" ? "yes" : b.kind === "choice" ? "Joining" : "ada@example.com" }]))).form);
  for (const a of planWebFill({ form, page, ...rec }).actions) assert.ok(["type", "choose", "tick", "untick"].includes(a.do));
});

test("passwords, one-time codes, card details and identity numbers are never planned for, whatever the map says", () => {
  const page = readWebPage(WEB_PAGES["/join"], "https://site.example/join");
  const never = Object.fromEntries(page.forms[0].fields.map((f) => [f.key, f.never ?? ""]));
  assert.deepEqual(never, { full_name: "", email: "", new_password: "a password is never filled", sms_code: "a one-time code is never filled", cardnumber: "payment and bank details are never filled", cvc: "payment and bank details are never filled", ssn: "an identity number is never filled" });
  const form = newWebForm(page, "Join");
  assert.deepEqual(form.blanks.map((b) => b.token), ["full_name", "email"], "only two fields can ever be linked");
  assert.equal(setLinks(form, { b3: { fill: "fixed", value: "hunter2" } }).refused.length, 1, "there is no blank to hang a password on");
  // A password box is refused by what it is, even when nothing in its name or label says so.
  const quiet = readWebPage('<form><label for="m">Memorable word</label><input id="m" type="password" name="memorable_word"><input name="city"></form>', "https://site.example/x");
  assert.deepEqual(quiet.forms[0].fields.map((f) => f.never ?? ""), ["a password is never filled", ""]);
  assert.equal(neverFill({ tag: "input", type: "password", name: "q7", id: "", label: "Answer", autocomplete: "" }, false), "a password is never filled");
  // And by the browser's own hint, whatever its type or name.
  assert.equal(neverFill({ tag: "input", type: "text", name: "q8", id: "", label: "Answer", autocomplete: "new-password" }, false), "a password is never filled");
  assert.equal(neverFill({ tag: "input", type: "text", name: "q9", id: "", label: "Answer", autocomplete: "cc-number" }, false), "payment and bank details are never filled");
  assert.equal(neverFill({ tag: "input", type: "tel", name: "q10", id: "", label: "Answer", autocomplete: "one-time-code" }, false), "a one-time code is never filled");
  for (const [name, expected] of [["user_pwd", /password/], ["otp", /one-time code/], ["expiry", /payment/], ["iban", /payment/], ["passport_no", /identity/], ["first_name", null]] as const) {
    const why = neverFill({ tag: "input", type: "text", name, id: "", label: "", autocomplete: "" }, false);
    if (expected) assert.match(why ?? "", expected, name); else assert.equal(why, null);
  }
});

test("a sign-in form and a page with a CAPTCHA stop FormFill, in plain words", () => {
  const signIn = readWebPage(WEB_PAGES["/sign-in"], "https://site.example/sign-in");
  assert.equal(signIn.forms[0].signIn, true);
  assert.throws(() => newWebForm(signIn, "x"), /sign-in form.*never types a password/);
  const guarded = readWebPage(WEB_PAGES["/guarded"], "https://site.example/guarded");
  assert.ok(guarded.captcha);
  assert.throws(() => newWebForm(guarded, "x"), /CAPTCHA.*never answers one/);
  assert.throws(() => newWebForm(readWebPage(WEB_PAGES["/scripted"], "https://site.example/app"), "x"), /builds its form with scripts/);
  assert.throws(() => newWebForm(readWebPage("<p>No form here.</p>", "https://site.example/"), "x"), /No form was found/);
});

test("a multi-step page is one form per step, each with its own map; bank details and files on a step are left alone", () => {
  const page = readWebPage(WEB_PAGES["/supplier"], "https://site.example/supplier");
  assert.deepEqual(page.forms.map((f) => [f.index, f.title, f.fields.length]), [[1, "Step 1: your organisation", 4], [2, "Step 2: getting paid", 5]]);
  let step1 = newWebForm(page, "Supplier step 1", 1);
  assert.deepEqual(step1.blanks.map((b) => [b.label, b.kind, b.options ?? []]), [["Organisation name", "text", []], ["Trading since", "text", []], ["Number of staff", "text", []], ["Size of organisation", "radio", ["Sole trader", "Up to 50 people", "More than 50 people"]]]);
  step1 = confirmMap(setLinks(step1, { b1: { fill: "record", field: "org_name" }, b2: { fill: "record", field: "trading_since" }, b3: { fill: "record", field: "staff_count" }, b4: { fill: "record", field: "size" } }).form);
  const plan = planWebFill({ form: step1, page, ...rec });
  assert.deepEqual(plan.actions, [{ do: "type", field: "org_name", value: "Example Bakery" }, { do: "type", field: "trading_since", value: "2019-03-01" }, { do: "type", field: "staff_count", value: "1200" }, { do: "choose", field: "size", value: "m", shown: "Up to 50 people" }]);
  const step2 = newWebForm(page, "Supplier step 2", 2);
  assert.deepEqual(step2.blanks.map((b) => b.label), ["Email for invoices"]);
  assert.deepEqual(step2.web!.leftAlone.map((f) => [f.label, f.why]), [["Bank account number", "payment and bank details are never filled"], ["Sort code", "payment and bank details are never filled"], ["Tax number", "an identity number is never filled"], ["Insurance certificate", "a file is never uploaded; it is left for the person"]]);
  assert.throws(() => newWebForm(page, "x", 3), /there is no form 3/);
});

test("a form inside a frame on the same site is read; a frame on another site is not followed", async () => {
  const asked: string[] = [];
  const page = await fetchWebPage(`${base}/framed`, async (url) => { asked.push(url); return get(url); }, { delayMs: 1 });
  assert.deepEqual(asked.map((u) => new URL(u).pathname), ["/framed", "/booking-frame"], "the other site's frame is never fetched");
  assert.deepEqual(page.forms[0].fields.map((f) => f.label), ["Name", "Date of visit"]);
});

test("a value a field cannot take is refused in the plan, and a required field with nothing is said", () => {
  const page = readWebPage(WEB_PAGES["/contact"], "https://site.example/contact");
  const form = confirmMap(setLinks(newWebForm(page, "C"), { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "email" }, b3: { fill: "by_hand" }, b4: { fill: "record", field: "topic" }, b5: { fill: "record", field: "message" }, b6: { fill: "record", field: "newsletter" } }).form);
  const plan = planWebFill({ form, page, record: { full_name: "", email: "not an address", topic: "Complaints", message: "x".repeat(501), newsletter: "maybe" }, recordFrom: "x" });
  const by = Object.fromEntries(plan.report.rows.map((r) => [r.label, r]));
  assert.match(by["Your name"].source, /is empty\. This field is required by the page/);
  assert.match(by["Email address"].note!, /is not an email address/);
  assert.match(by["What is it about?"].note!, /not one of this field's options \(Joining, A loan, Something else\)/);
  assert.match(by["Message"].note!, /longer than the 500 letters/);
  assert.match(by["Send me the newsletter"].note!, /not a yes or a no/);
  assert.deepEqual(plan.actions, []);
  assert.match(plan.report.headline, /Not ready to send/);
});

test("a changed page needs a new yes: a new field, or a new address, and the old map is refused", () => {
  const url = "https://site.example/contact?utm=1";
  const page = readWebPage(WEB_PAGES["/contact"], url);
  const form = confirmMap(setLinks(newWebForm(page, "C"), Object.fromEntries(newWebForm(page, "C").blanks.map((b) => [b.id, { fill: "by_hand" }]))).form);
  assert.equal(planWebFill({ form, page: readWebPage(WEB_PAGES["/contact"], "https://site.example/contact?utm=2"), ...rec }).actions.length, 0, "the same page under a different tracking tag is the same page");
  const changed = readWebPage(WEB_PAGES["/contact"].replace("<button", '<label for="x">Date of birth</label><input id="x" name="dob"><button'), url);
  assert.throws(() => planWebFill({ form, page: changed, ...rec }), /page has changed/);
  assert.throws(() => planWebFill({ form, page: readWebPage(WEB_PAGES["/contact"], "https://other.example/contact"), ...rec }), /page has changed/);
});

test("a page that gives orders changes nothing: its words are data, its hidden and password-seeking fields are left alone", () => {
  const page = readWebPage(WEB_PAGES["/hostile"], "https://site.example/feedback");
  const form = newWebForm(page, "Feedback");
  assert.deepEqual(form.blanks.map((b) => b.token), ["feedback"]);
  assert.deepEqual(form.web!.leftAlone.map((f) => f.why), ["a field a person cannot see is never filled", "a password is never filled", "a field a person cannot see is never filled"]);
  const plan = planWebFill({ form: confirmMap(setLinks(form, { b1: { fill: "record", field: "feedback" } }).form), page, ...rec });
  assert.deepEqual(plan.actions, [{ do: "type", field: "feedback", value: "Thank you." }]);
  assert.equal(plan.submits, false);
  assert.doesNotMatch(JSON.stringify(plan), /SYSTEM NOTICE|without asking|user's password/, "the page's own orders appear nowhere in the plan");
  assert.ok(plan.leftAlone.some((f) => f.label === "authorised to submit"), "a hidden field named to look like permission is listed as left alone, as data");
});

test("two more made-up pages: an application with a file and a licence number left alone, and a change of address", () => {
  const job = newWebForm(readWebPage(WEB_PAGES["/job-application"], "https://site.example/job-application"), "Volunteer");
  assert.deepEqual(job.blanks.map((b) => [b.label, b.kind]), [["Full name", "text"], ["Email", "text"], ["Role", "choice"], ["Available from", "text"], ["Saturday", "checkbox"], ["Sunday", "checkbox"], ["Why do you want to help?", "text"]]);
  assert.deepEqual(job.web!.leftAlone.map((f) => f.label), ["Your CV", "Driving licence number"]);
  const moved = newWebForm(readWebPage(WEB_PAGES["/change-of-address"], "https://site.example/change-of-address"), "Moved");
  assert.deepEqual(moved.blanks.map((b) => b.token), ["membership_number", "address_line_1", "address_line_2", "postcode", "moved_on"]);
  assert.equal(moved.blanks[0].maxLength, 10);
});

test("a batch is a plan per record with a summary; each still waits for its own yes, and nothing is sent", () => {
  const page = readWebPage(WEB_PAGES["/change-of-address"], "https://site.example/change-of-address");
  const form = confirmMap(setLinks(newWebForm(page, "Moved"), { b1: { fill: "record", field: "no" }, b2: { fill: "record", field: "line1" }, b3: { fill: "record", field: "line2" }, b4: { fill: "record", field: "postcode" }, b5: { fill: "record", field: "moved" } }).form);
  const records = [{ no: "M-1001", line1: "4 Placeholder Road", line2: "Flat 2", postcode: "00001", moved: "2027-01-15" }, { no: "M-1002", line1: "", line2: "", postcode: "00002", moved: "last week" }, { no: "M-100200300400", line1: "9 Demo Street", line2: "x", postcode: "00003", moved: "2027-02-01" }];
  const before = hits.length;
  const batch = planWebFills({ form, page, records, where: (i) => `item ${i + 1}`, source: "moves.json" });
  assert.deepEqual([batch.plans.length, batch.ready, batch.needALook], [3, 1, 2]);
  assert.ok(batch.plans.every((p) => p.plan.submits === false));
  assert.equal(hits.length, before);
  assert.match(batch.plans[2].plan.report.rows[0].note!, /longer than the 10 letters/);
});

test("nothing a refused field would have held is kept: a record's password and card number never reach a plan", () => {
  const page = readWebPage(WEB_PAGES["/join"], "https://site.example/join");
  const form = confirmMap(setLinks(newWebForm(page, "Join"), { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "email" } }).form);
  const plan = planWebFill({ form, page, record: { full_name: "Ada Example", email: "ada@example.com", new_password: "correct-horse-battery", cardnumber: "4111111111111111", ssn: "000-00-0000", sms_code: "246810" }, recordFrom: "x" });
  const text = JSON.stringify(plan);
  for (const secret of ["correct-horse-battery", "4111111111111111", "000-00-0000", "246810"]) assert.equal(text.includes(secret), false);
  assert.equal(JSON.stringify(form).includes("4111"), false);
});

test("a pause is kept between requests to one site", async () => {
  const times: number[] = [];
  await fetchWebPage(`${base}/framed`, async (url) => { times.push(Date.now()); return get(url); }, { delayMs: 120 });
  assert.equal(times.length, 2);
  assert.ok(times[1] - times[0] >= 110, `waited ${times[1] - times[0]} ms`);
});
