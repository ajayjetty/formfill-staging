/**
 * The web screen itself, run for real: the page's own script is loaded into a DOM and talks to a real
 * FormFill server. These tests drive the page the way a person does (choose a file, press a button,
 * type in a box) and read what it shows. Nothing here reads the page's source as text.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { JSDOM } from "jsdom";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";
import { flatCertificate } from "../src/pdfexamples.js";
import { membershipApplication } from "../examples/make-forms.js";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function openPage(port: number) {
  const base = `http://127.0.0.1:${port}`;
  const jar = { cookie: "" };
  const said: string[] = [];
  // Done when the page has had no request under way for a while: never a fixed time, which a busy machine outlasts.
  let busy = 0, last = Date.now();
  const settle = async () => { const until = Date.now() + 20_000; last = Date.now(); while (Date.now() < until && (busy > 0 || Date.now() - last < 250)) await wait(25); };
  const dom = new JSDOM(await (await fetch(`${base}/`)).text(), {
    url: `${base}/`, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(window) {
      // The page's requests go to the real server, with the session cookie a browser would keep.
      window.fetch = (async (path: string, init: RequestInit = {}) => {
        busy++;
        try {
          const res = await fetch(new URL(path, base), { ...init, headers: { ...(init.headers as Record<string, string>), ...(jar.cookie ? { cookie: jar.cookie } : {}) } });
        const set = res.headers.get("set-cookie");
        if (set) jar.cookie = set.split(";")[0];
        const text = await res.clone().arrayBuffer(); void text;
        return res;
        } finally { busy--; last = Date.now(); }
      }) as typeof window.fetch;
      window.alert = (m?: unknown) => { said.push(String(m)); };
      window.confirm = () => true;
    },
  });
  const doc = dom.window.document;
  const $ = (id: string) => doc.getElementById(id)!;
  // Put a file into one of the page's file inputs and tell the page, as choosing a file does.
  const choose = async (inputId: string, name: string, bytes: Buffer | string) => {
    const input = $(inputId) as HTMLInputElement;
    Object.defineProperty(input, "files", { configurable: true, value: [new dom.window.File([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], name)] });
    input.dispatchEvent(new dom.window.Event("change"));
    await settle();
  };
  const press = async (el: Element | null | undefined) => { assert.ok(el, "the button is on the page"); (el as HTMLElement).click(); await settle(); };
  const visible = (el: Element): boolean => { for (let at: Element | null = el; at; at = at.parentElement) if ((at as HTMLElement).hidden || at.classList.contains("off")) return false; return true; };
  /** Every select and text box a person can reach, with the name a screen reader would read for it. */
  const controls = () => Array.from(doc.querySelectorAll("select, input")).filter((el) => visible(el) && !["file", "checkbox", "hidden"].includes((el as HTMLInputElement).type))
    .map((el) => ({ el, name: el.getAttribute("aria-label") || el.getAttribute("placeholder") || (el as HTMLInputElement).labels?.[0]?.textContent?.trim() || "" }));
  await settle();
  return { dom, doc, $, choose, press, controls, visible, said, settle };
}

test("the page, used as a person uses it: upload, records, propose, confirm, fill, type in what is missing, fill again", { timeout: 90_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-page-")));
  const port = 41891;
  const server = await startServer({ port, store });
  try {
    const page = await openPage(port);
    assert.equal(page.visible(page.$("signIn")), false, "with no accounts there is no sign-in form");
    assert.equal(page.$("s2").classList.contains("off"), true, "records wait until a form is chosen");
    await page.choose("formFile", "membership-application.docx", membershipApplication());
    assert.match(page.$("formPick").textContent!, /membership-application \(12 blanks\)/);
    await page.choose("recFile", "members.csv", readFileSync("examples/records/members.csv", "utf8"));
    assert.match(page.$("recSaid").textContent!, /members\.csv: 3 records, 18 fields/);
    assert.equal(page.doc.querySelectorAll("#mapTable tbody tr").length, 12, "one row for each blank");
    assert.equal((page.$("confirmBtn") as HTMLButtonElement).disabled, true, "no yes while blanks are unlinked");
    await page.press(page.$("proposeBtn"));
    assert.match(page.$("mapNotes").textContent!, /Proposed with no model: only blanks named exactly like a column are linked/);
    assert.equal((page.$("confirmBtn") as HTMLButtonElement).disabled, true, "what no column is named after waits for a person");
    // The person links the rest from the lists, one at a time.
    for (const [label, value] of [["Plan applied for", "field:plan"], ["Emergency contact (name)", "field:emergency_contact_name"], ["Emergency contact (phone)", "field:emergency_contact_phone"], ["Applicant signature", "signing"], ["Date", "today"]]) {
      const sel = page.doc.querySelector(`select[aria-label='Where "${label}" is filled from']`) as HTMLSelectElement;
      sel.value = value!;
      sel.dispatchEvent(new page.dom.window.Event("change"));
      await page.settle();
    }
    assert.equal((page.$("confirmBtn") as HTMLButtonElement).disabled, false);
    assert.equal((page.$("fillBtn") as HTMLButtonElement).disabled, true, "no fill before the yes");

    // Every control on the page at this point has a name, and every button has words.
    const unnamed = page.controls().filter((c) => !c.name).map((c) => c.el.outerHTML.slice(0, 80));
    assert.deepEqual(unnamed, []);
    assert.ok(page.controls().some((c) => c.name === 'Where "Phone" is filled from'));
    for (const b of Array.from(page.doc.querySelectorAll("button")).filter(page.visible)) assert.ok(b.textContent!.trim().length > 1, "a button has words");
    for (const id of ["result", "mapProblems", "mapNotes"]) assert.equal(page.$(id).getAttribute("aria-live"), "polite", `${id} is announced when it changes`);

    await page.press(page.$("confirmBtn"));
    assert.match(page.$("mapState").textContent!, /^Confirmed/);
    (page.$("rowPick") as HTMLSelectElement).value = "2";
    await page.press(page.$("fillBtn"));
    assert.match(page.$("result").textContent!, /1 blank had nothing in the record\. Not ready to send/);
    assert.match(page.$("result").textContent!, /This record has nothing for: Phone/);
    const firstRow = page.$("result").querySelector("tbody tr")!;
    assert.match(firstRow.textContent!, /Phone.*Still blank/, "what needs a look is the first row");

    // Type the missing phone number into the box the page offers, and fill again.
    const phoneBox = page.$("result").querySelector('input[aria-label="Phone"]') as HTMLInputElement;
    phoneBox.value = "555-0199";
    (page.$("result").querySelector('input[placeholder^="Your name"]') as HTMLInputElement).value = "Ben";
    await page.press(Array.from(page.$("result").querySelectorAll("button")).find((b) => b.textContent === "Fill again with these"));
    assert.match(page.$("result").textContent!, /Filled 11 blanks, each with its source/);
    assert.match(page.$("result").textContent!, /Typed in by Ben on/);
    assert.ok(Array.from(page.$("result").querySelectorAll("a")).some((a) => a.textContent === "Download the Word file" && a.getAttribute("href")!.endsWith(".docx")));
    assert.deepEqual(page.said, [], "nothing went wrong enough to raise an alert");

    // Changing a link afterwards clears the yes, on the page too.
    const anySelect = page.doc.querySelector("#mapTable tbody select") as HTMLSelectElement;
    anySelect.value = "by_hand";
    anySelect.dispatchEvent(new page.dom.window.Event("change"));
    await page.settle();
    assert.match(page.$("mapState").textContent!, /Not confirmed yet/);
    assert.equal((page.$("fillBtn") as HTMLButtonElement).disabled, true);
  } finally { server.close(); }
});

test("the page with accounts: only the sign-in form shows, a wrong password is said, the right one opens the screen", { timeout: 60_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-page-")));
  const secret = randomBytes(12).toString("base64url"); // a test password, made here, for an account that lives in a temp folder
  await store.accounts.add("Fay", secret, ["filler"]);
  const port = 41893;
  const server = await startServer({ port, store });
  try {
    const page = await openPage(port);
    assert.equal(page.visible(page.$("signIn")), true);
    for (const id of ["s1", "s2", "s3", "s4"]) assert.equal(page.visible(page.$(id)), false, `${id} is hidden until sign-in`);
    assert.equal((page.$("siPass") as HTMLInputElement).type, "password");
    const signIn = async (password: string) => { (page.$("siName") as HTMLInputElement).value = "Fay"; (page.$("siPass") as HTMLInputElement).value = password; page.$("signInForm").dispatchEvent(new page.dom.window.Event("submit", { cancelable: true })); await wait(1500); };
    await signIn("not-the-password-at-all");
    assert.match(page.$("siSaid").textContent!, /do not match an account/);
    assert.equal(page.visible(page.$("s1")), false);
    await signIn(secret);
    assert.equal(page.visible(page.$("signIn")), false);
    assert.equal(page.visible(page.$("s1")), true);
    assert.match(page.$("whoBar").textContent!, /Signed in as Fay \(filler\)/);
    assert.equal((page.$("siPass") as HTMLInputElement).value, "", "the password box is emptied after sign-in");
    await page.press(page.$("whoBar").querySelector("button"));
    assert.equal(page.visible(page.$("signIn")), true, "signing out brings the sign-in form back");
  } finally { server.close(); }
});

test("the page view of a PDF: each blank is outlined, can be reached and chosen with the keyboard, and moved", { timeout: 60_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-page-")));
  const port = 41895;
  const server = await startServer({ port, store });
  try {
    const page = await openPage(port);
    await page.choose("formFile", "certificate.pdf", await flatCertificate());
    await page.choose("recFile", "p.csv", "full_name\nAda Example\n");
    const rects = () => Array.from(page.doc.querySelectorAll("#pageView rect.blank"));
    assert.equal(rects().length, 7);
    assert.ok(rects().every((r) => r.getAttribute("tabindex") === "0" && r.getAttribute("role") === "button" && r.getAttribute("aria-label")!.startsWith("Blank: ")));
    assert.match(page.$("pageView").textContent!, /EXAMPLE CERTIFICATE OF COVER 2026/, "the page's own words are drawn");
    const before = Number(rects()[0].getAttribute("x"));
    rects()[0].dispatchEvent(new page.dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await page.settle();
    assert.ok(page.doc.querySelector("#pageView rect.blank.sel"), "Enter chooses a blank");
    await page.press(Array.from(page.$("pageView").querySelectorAll("button")).find((b) => b.textContent === "Right"));
    assert.equal(Number(rects()[0].getAttribute("x")), before + 3);
    assert.equal((await store.get("certificate")).blanks[0].pos!.x, Math.round((before + 3) * 100) / 100, "the move reached the store");
  } finally { server.close(); }
});
