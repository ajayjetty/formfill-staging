/**
 * The two functions that run INSIDE a web page, in a real browser: one reads the page as it stands,
 * the other types a confirmed plan into it. Each is written to stand entirely on its own (no imports,
 * no helpers outside its own body), so a browser extension or a driven browser can hand it to the page
 * as it is.
 *
 * What applyPlanInPage can do: set the value of a text box, choose an option, tick or untick a box.
 * What it cannot do, because the code is not there: submit a form, click a button, press a key,
 * follow a link, or read anything back but whether each field accepted its value.
 * The person reads the filled page and presses the button themself.
 */

export type InPagePlan = {
  /** Which form on the page, counting from 1 among forms that have fields. */
  formIndex: number;
  /** The field keys the plan was made against. If the page's form no longer has exactly these, nothing is typed. */
  fieldKeys: string[];
  actions: Array<{ do: "type"; field: string; value: string } | { do: "choose"; field: string; value: string; shown: string } | { do: "tick"; field: string } | { do: "untick"; field: string }>;
};

/** What typing a plan into a page did: what was typed, what was left alone and why, and what the page says is not valid. */
export type InPageResult = {
  done: Array<{ field: string; did: string }>;
  skipped: Array<{ field: string; why: string }>;
  /** Fields the page itself says are not valid as they now stand, with the page's own message. */
  invalid: Array<{ field: string; message: string }>;
  /** Always false: nothing here can submit. */
  submitted: false;
};

/**
 * The page as it stands now, as HTML, for the reader (readWebPage). Unlike the HTML a server sends,
 * this includes forms the page built with scripts, and marks every control the browser says a person
 * cannot see. The page itself is not changed: a copy is marked and returned.
 */
export function collectInPage(): { url: string; html: string } {
  const copy = document.documentElement.cloneNode(true) as HTMLElement;
  const live = Array.from(document.querySelectorAll("input, select, textarea"));
  const copied = Array.from(copy.querySelectorAll("input, select, textarea"));
  const unseen = (el: Element): boolean => {
    for (let at: Element | null = el; at; at = at.parentElement) {
      const style = window.getComputedStyle(at);
      const offstage = (style.position === "absolute" || style.position === "fixed") && parseFloat(style.left) < -500;
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.opacity === "0" || offstage || at.hasAttribute("hidden") || at.getAttribute("aria-hidden") === "true") return true;
    }
    const box = (el as HTMLElement).getBoundingClientRect?.();
    // Where the browser lays the page out, a control pushed off the page or shrunk to nothing is not seen either.
    return !!box && (box.width > 0 || box.height > 0) && (box.right < 0 || box.bottom < 0);
  };
  live.forEach((el, i) => { if (copied[i] && (el as HTMLInputElement).type !== "hidden" && unseen(el)) copied[i].setAttribute("hidden", ""); });
  return { url: location.href, html: `<!doctype html>${copy.outerHTML}` };
}

/** Type a plan into the page. Never submits, never clicks. Fully self-contained on purpose. */
export function applyPlanInPage(plan: InPagePlan): InPageResult {
  const result: InPageResult = { done: [], skipped: [], invalid: [], submitted: false };
  const isControl = (el: Element): boolean => {
    const tag = el.tagName.toLowerCase();
    if (tag === "select" || tag === "textarea") return !(el as HTMLSelectElement).disabled;
    if (tag !== "input") return false;
    const input = el as HTMLInputElement;
    return !["submit", "button", "reset", "image"].includes((input.getAttribute("type") ?? "text").toLowerCase()) && !input.disabled && !input.readOnly;
  };
  const forms = Array.from(document.forms).filter((f) => Array.from(f.elements).some(isControl));
  const form = forms[plan.formIndex - 1];
  const all = (why: string) => { for (const a of plan.actions) result.skipped.push({ field: a.field, why }); return result; };
  if (!form) return all("the form is not on this page");

  const controls = Array.from(form.elements).filter(isControl);
  // Each field once, keyed as the reader keys it: its name, else its id, else its place. The buttons of a radio group are one field.
  const entries: Array<{ key: string; el: Element }> = [];
  for (const el of controls) {
    const key = el.getAttribute("name") || el.getAttribute("id") || `field${entries.length + 1}`;
    if (!entries.some((e) => e.key === key)) entries.push({ key, el });
  }
  // Checked again at the moment of typing: the plan was made for one exact set of fields.
  const never = (el: Element): string | null => {
    const input = el as HTMLInputElement;
    const type = (el.getAttribute("type") ?? el.tagName).toLowerCase();
    const hay = `${el.getAttribute("name") ?? ""} ${el.getAttribute("id") ?? ""} ${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("placeholder") ?? ""} ${(input.labels && Array.from(input.labels).map((l) => l.textContent).join(" ")) || ""}`.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[_-]+/g, " ");
    const ac = (el.getAttribute("autocomplete") ?? "").toLowerCase();
    if (type === "password" || /\b(?:current|new)-password\b/.test(ac) || /\bpass ?word\b|\bpasscode\b|\bpwd\b/.test(hay)) return "a password is never filled";
    if (ac.includes("one-time-code") || /\botp\b|one ?time (?:code|pass)|verification code|\b2fa\b|authenticat\w* code|security code sent/.test(hay)) return "a one-time code is never filled";
    if (/\bcc-/.test(ac) || /card ?(?:number|no\b|holder|name)|\bcvv\b|\bcvc\b|\bcsc\b|security code|expir\w*|\biban\b|routing|sort ?code|account ?(?:number|no\b)|\bswift\b|\bbic\b/.test(hay)) return "payment and bank details are never filled";
    if (/\bssn\b|social security|national insurance|\bnino\b|passport|driving licen[cs]e|driver'?s? licen[cs]e|tax ?(?:id|number|file)|\btin\b|\bsin\b|national id/.test(hay)) return "an identity number is never filled";
    if (type === "hidden") return "a field a person cannot see is never filled";
    if (type === "file") return "a file is never uploaded";
    for (let at: Element | null = el; at; at = at.parentElement) {
      const style = window.getComputedStyle(at);
      const offstage = (style.position === "absolute" || style.position === "fixed") && parseFloat(style.left) < -500;
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0" || offstage || at.hasAttribute("hidden") || at.getAttribute("aria-hidden") === "true") return "a field a person cannot see is never filled";
    }
    // The same signs the reader of raw HTML goes by, so the two never disagree about a field.
    if (/\b(?:hidden|d-none|sr-only|visually-hidden|honeypot|hp-field)\b/i.test(el.getAttribute("class") ?? "") || /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|left\s*:\s*-\d{3,}/i.test(el.getAttribute("style") ?? "")) return "a field a person cannot see is never filled";
    return null;
  };
  // Fields the plan was not made for are fine if they are ones nobody may fill; any other difference means the page changed.
  const fillable = entries.filter((e) => !never(e.el)).map((e) => e.key);
  const expected = [...plan.fieldKeys].sort().join("\n");
  if ([...fillable].sort().join("\n") !== expected) return all("the page's fields are not the ones the plan was made for; read the page again and confirm the map");

  const setValue = (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) => {
    // Through the element's own setter, so pages that watch their inputs see the change.
    const proto = el instanceof window.HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : el instanceof window.HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new window.Event("input", { bubbles: true }));
    el.dispatchEvent(new window.Event("change", { bubbles: true }));
  };
  const touched: Element[] = [];
  for (const a of plan.actions) {
    const group = controls.filter((c) => (c.getAttribute("name") || c.getAttribute("id")) === a.field);
    const el = group[0] as HTMLInputElement | undefined;
    if (!el) { result.skipped.push({ field: a.field, why: "the field is not on the page" }); continue; }
    const no = never(el);
    if (no) { result.skipped.push({ field: a.field, why: no }); continue; }
    const type = (el.getAttribute("type") ?? el.tagName).toLowerCase();
    if (a.do === "type") {
      if (["checkbox", "radio", "select"].includes(type)) { result.skipped.push({ field: a.field, why: "this field does not take typed text" }); continue; }
      setValue(el, a.value);
      result.done.push({ field: a.field, did: `typed "${a.value}"` });
    } else if (a.do === "choose") {
      if (type === "radio") {
        const button = group.find((g) => (g as HTMLInputElement).value === a.value) as HTMLInputElement | undefined;
        if (!button) { result.skipped.push({ field: a.field, why: `the page no longer offers "${a.shown}"` }); continue; }
        button.checked = true;
        button.dispatchEvent(new window.Event("input", { bubbles: true }));
        button.dispatchEvent(new window.Event("change", { bubbles: true }));
        touched.push(button);
      } else {
        const select = el as unknown as HTMLSelectElement;
        if (!Array.from(select.options ?? []).some((o) => o.value === a.value)) { result.skipped.push({ field: a.field, why: `the page no longer offers "${a.shown}"` }); continue; }
        setValue(select, a.value);
      }
      result.done.push({ field: a.field, did: `chose "${a.shown}"` });
    } else {
      if (type !== "checkbox") { result.skipped.push({ field: a.field, why: "this field is not a tick box" }); continue; }
      const want = a.do === "tick";
      if (el.checked !== want) {
        el.checked = want;
        el.dispatchEvent(new window.Event("input", { bubbles: true }));
        el.dispatchEvent(new window.Event("change", { bubbles: true }));
      }
      result.done.push({ field: a.field, did: want ? "ticked" : "left unticked" });
    }
    touched.push(el);
  }
  // What the page itself says about its fields now. Asking is not submitting: checkValidity shows no message and sends nothing.
  for (const el of controls) {
    const input = el as HTMLInputElement;
    if (typeof input.checkValidity === "function" && !never(el) && !input.checkValidity()) {
      const field = el.getAttribute("name") || el.getAttribute("id") || "";
      if (!result.invalid.some((i) => i.field === field)) result.invalid.push({ field, message: input.validationMessage || "The page says this field is not valid." });
    }
  }
  return result;
}
