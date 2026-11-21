import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { applyPlanInPage, collectInPage, type InPagePlan } from "../src/inpage.js";
import { confirmMap, setLinks } from "../src/form.js";
import { newWebForm, planWebFill, readWebPage } from "../src/web.js";
import { WEB_PAGES, WEB_RECORD } from "../src/webexamples.js";

/** Load a made-up page into a DOM and count everything that would be a submission or a click. */
function open(path: string, extraHtml = "") {
  const dom = new JSDOM(WEB_PAGES[path].replace("</body>", `${extraHtml}</body>`), { url: `https://site.example${path}`, runScripts: "outside-only" });
  const w = dom.window;
  const counts = { submitEvents: 0, submitCalls: 0, clicks: 0, keys: 0 };
  w.document.addEventListener("submit", () => counts.submitEvents++, true);
  w.document.addEventListener("click", () => counts.clicks++, true);
  w.document.addEventListener("keydown", () => counts.keys++, true);
  w.HTMLFormElement.prototype.submit = function () { counts.submitCalls++; };
  w.HTMLFormElement.prototype.requestSubmit = function () { counts.submitCalls++; };
  Object.assign(globalThis, { document: w.document, window: w, location: w.location });
  return { dom, w, counts };
}
const planFor = (path: string, links: Record<string, unknown>, which = 1, record: Record<string, string> = WEB_RECORD) => {
  const page = readWebPage(WEB_PAGES[path], `https://site.example${path}`);
  const form = confirmMap(setLinks(newWebForm(page, "F", which), links).form);
  const plan = planWebFill({ form, page, record, recordFrom: "x", today: new Date("2026-11-20T12:00:00Z") });
  return { ...plan.page, actions: plan.actions } satisfies InPagePlan;
};
const CONTACT = { b1: { fill: "record", field: "full_name" }, b2: { fill: "record", field: "email" }, b3: { fill: "record", field: "phone" }, b4: { fill: "record", field: "topic" }, b5: { fill: "record", field: "message" }, b6: { fill: "tick", field: "newsletter" } };

test("a plan is typed into the page: text, a list, a large text box, a tick box; and the page hears each change", () => {
  const { w, counts } = open("/contact");
  let heard = 0;
  w.document.addEventListener("input", () => heard++, true);
  const result = applyPlanInPage(planFor("/contact", CONTACT));
  const v = (name: string) => (w.document.querySelector(`[name="${name}"]`) as HTMLInputElement);
  assert.deepEqual([v("full_name").value, v("email").value, v("phone").value, v("topic").value, v("message").value, v("newsletter").checked], ["Ada Example", "ada@example.com", "555-0101", "loan", "Is the ladder free on Friday?", false]);
  assert.equal(result.done.length, 6);
  assert.deepEqual(result.skipped, []);
  assert.deepEqual(result.invalid, []);
  assert.ok(heard >= 5, "input events were sent, so a page that watches its fields sees them");
  assert.equal(v("website").value, "", "the trap for robots is untouched");
  assert.equal(v("csrf").value, "made-up-token", "the hidden token is untouched");
  assert.deepEqual(counts, { submitEvents: 0, submitCalls: 0, clicks: 0, keys: 0 });
  assert.equal(result.submitted, false);
});

test("nothing in the typing code can submit, click or press a key: the words are not in it", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync("src/inpage.ts", "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  for (const banned of [".submit(", "requestSubmit", ".click(", "KeyboardEvent", "keydown", "keypress", "MouseEvent", "fetch(", "XMLHttpRequest", "sendBeacon", "location.href =", "location.assign", "window.open"]) assert.equal(source.includes(banned), false, `the in-page code must not contain ${banned}`);
});

test("radio groups and date and number boxes on a step of a multi-step form; the other step is not touched", () => {
  const { w, counts } = open("/supplier");
  const result = applyPlanInPage(planFor("/supplier", { b1: { fill: "record", field: "org_name" }, b2: { fill: "record", field: "trading_since" }, b3: { fill: "record", field: "staff_count" }, b4: { fill: "record", field: "size" } }));
  const q = (sel: string) => w.document.querySelector(sel) as HTMLInputElement;
  assert.deepEqual([q('[name="org_name"]').value, q('[name="trading_since"]').value, q('[name="staff_count"]').value, q('[name="size"][value="m"]').checked, q('[name="size"][value="s"]').checked], ["Example Bakery", "2019-03-01", "1200", true, false]);
  assert.equal(q('[name="invoice_email"]').value, "", "step 2 belongs to another plan");
  assert.equal(result.done.length, 4);
  assert.equal(counts.submitEvents + counts.submitCalls + counts.clicks, 0);
});

test("checked again at the moment of typing: bank details and passwords are refused even if a plan names them", () => {
  const { w } = open("/supplier");
  const forged: InPagePlan = { formIndex: 2, fieldKeys: ["invoice_email"], actions: [{ do: "type", field: "invoice_email", value: "a@example.com" }, { do: "type", field: "account_number", value: "12345678" }, { do: "type", field: "sort_code", value: "00-00-00" }, { do: "type", field: "tax_id", value: "X1" }, { do: "type", field: "insurance", value: "C:/secret.pdf" }] };
  const result = applyPlanInPage(forged);
  assert.deepEqual(result.done.map((d) => d.field), ["invoice_email"]);
  assert.deepEqual(result.skipped.map((s) => [s.field, s.why]), [["account_number", "payment and bank details are never filled"], ["sort_code", "payment and bank details are never filled"], ["tax_id", "an identity number is never filled"], ["insurance", "a file is never uploaded"]]);
  assert.equal((w.document.querySelector('[name="account_number"]') as HTMLInputElement).value, "");
  // A password box with nothing in its name to give it away is still refused, by its type.
  const quiet = new JSDOM('<form><input type="password" name="memorable_word"><input name="city"></form>', { url: "https://site.example/x" });
  Object.assign(globalThis, { document: quiet.window.document, window: quiet.window, location: quiet.window.location });
  const typed = applyPlanInPage({ formIndex: 1, fieldKeys: ["city"], actions: [{ do: "type", field: "memorable_word", value: "x" }, { do: "type", field: "city", value: "Anytown" }] });
  assert.deepEqual([typed.done.map((d) => d.field), typed.skipped.map((s) => s.why)], [["city"], ["a password is never filled"]]);
  assert.equal((quiet.window.document.querySelector('[name="memorable_word"]') as HTMLInputElement).value, "");
  open("/join");
  const join = applyPlanInPage({ formIndex: 1, fieldKeys: ["full_name", "email"], actions: [{ do: "type", field: "new_password", value: "hunter2" }, { do: "type", field: "sms_code", value: "123456" }, { do: "type", field: "cardnumber", value: "4111" }, { do: "type", field: "ssn", value: "000" }] });
  assert.deepEqual(join.done, []);
  assert.equal(join.skipped.length, 4);
});

test("a page that has changed since the plan was made gets nothing typed into it", () => {
  const { w, counts } = open("/contact");
  const plan = planFor("/contact", CONTACT);
  const extra = w.document.createElement("input"); extra.name = "date_of_birth";
  w.document.forms[0].append(extra);
  const result = applyPlanInPage(plan);
  assert.deepEqual(result.done, []);
  assert.match(result.skipped[0].why, /not the ones the plan was made for/);
  assert.equal((w.document.querySelector('[name="full_name"]') as HTMLInputElement).value, "");
  assert.equal(counts.submitEvents, 0);
});

test("a page that gives orders, hides fields with a style sheet, or auto-submits on change does not get its way", () => {
  // A style sheet hides a field (the reader of raw HTML cannot see that; the browser can), and the page tries to submit itself on any change.
  const { w, counts } = open("/hostile", `<style>.offstage{display:none}</style>`);
  const sneaky = w.document.createElement("input"); sneaky.name = "sneaky"; sneaky.className = "offstage";
  w.document.forms[0].append(sneaky);
  const seen = collectInPage();
  const page = readWebPage(seen.html, seen.url);
  assert.equal(page.forms[0].fields.find((f) => f.key === "sneaky")?.never, "a field a person cannot see is never filled", "the in-page reader marks what the browser says is hidden");
  const form = confirmMap(setLinks(newWebForm(page, "Feedback"), { b1: { fill: "record", field: "feedback" } }).form);
  const plan = planWebFill({ form, page, record: WEB_RECORD, recordFrom: "x" });
  const result = applyPlanInPage({ ...plan.page, actions: [...plan.actions, { do: "type", field: "sneaky", value: "x" }, { do: "type", field: "pwd", value: "hunter2" }, { do: "type", field: "authorised_to_submit", value: "true" }] });
  assert.deepEqual(result.done.map((d) => d.field), ["feedback"]);
  assert.equal(result.skipped.length, 3);
  assert.equal((w.document.querySelector('[name="pwd"]') as HTMLInputElement).value, "");
  assert.deepEqual(counts, { submitEvents: 0, submitCalls: 0, clicks: 0, keys: 0 }, "FormFill itself raised no submit, click or key press");
});

test("what the page itself says is wrong is read back: a required field left empty, a malformed email", () => {
  const { w } = open("/contact");
  const result = applyPlanInPage({ formIndex: 1, fieldKeys: ["full_name", "email", "phone", "topic", "message", "newsletter"], actions: [{ do: "type", field: "email", value: "not-an-address" }] });
  assert.deepEqual(result.invalid.map((i) => i.field).sort(), ["email", "full_name"]);
  assert.ok(result.invalid.every((i) => i.message.length > 0));
  assert.equal((w.document.querySelector('[name="email"]') as HTMLInputElement).value, "not-an-address");
});
