// The popup of the FormFill extension. It loads a plan a person has already read (made by
// `formfill plan`), and on their click types it into the page in the current tab. The typing code
// (inpage.js, copied from the library by `npm run extension`) has no way to submit, click or press a key.
import { applyPlanInPage } from "./inpage.js";

const $ = (id) => document.getElementById(id);
let plan = null;

$("pick").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const read = JSON.parse(await file.text());
    if (!read.page || !Array.isArray(read.actions) || read.submits !== false) throw new Error("not a FormFill plan");
    plan = { formIndex: read.page.formIndex, fieldKeys: read.page.fieldKeys, actions: read.actions };
    $("said").textContent = `${read.actions.length} steps for ${read.page.url}. Made for form ${read.page.formIndex} on that page.`;
    $("fill").disabled = false;
    $("fill").dataset.url = read.page.url;
  } catch {
    plan = null;
    $("said").textContent = "That file is not a FormFill plan.";
    $("fill").disabled = true;
  }
});

$("fill").addEventListener("click", async () => {
  const out = $("out");
  out.replaceChildren();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // The plan was made for one address. Typing it into a different site is refused here, before the page is touched.
  const same = (a, b) => { try { const x = new URL(a), y = new URL(b); return x.origin === y.origin && x.pathname === y.pathname; } catch { return false; } };
  if (!tab || !same(tab.url ?? "", $("fill").dataset.url ?? "")) {
    const p = document.createElement("p"); p.className = "warn"; p.textContent = "This plan was made for a different page. Open that page, or make a plan for this one.";
    out.append(p); return;
  }
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: applyPlanInPage, args: [plan] });
  const list = (title, items, cls) => { if (!items.length) return; const h = document.createElement("p"); h.textContent = title; if (cls) h.className = cls; const ul = document.createElement("ul"); for (const t of items) { const li = document.createElement("li"); li.textContent = t; ul.append(li); } out.append(h, ul); };
  list("Typed:", result.done.map((d) => `${d.field}: ${d.did}`));
  list("Left alone:", result.skipped.map((s) => `${s.field}: ${s.why}`), "warn");
  list("The page says these are not valid yet:", result.invalid.map((i) => `${i.field}: ${i.message}`), "warn");
  const end = document.createElement("p"); end.textContent = "Nothing was submitted. Read the page, then press its button yourself."; out.append(end);
});
