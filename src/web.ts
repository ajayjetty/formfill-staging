/**
 * Forms on websites: read a page's forms from its own markup, map them, and work out a plan of what
 * would go into each field. NOTHING HERE TOUCHES A PAGE. There is no function that types into a page
 * or presses a button, and none that submits.
 *
 * The rules in docs/WEB-FORMS-SAFETY.md are applied here, from each field's own markup: passwords,
 * one-time codes, payment details and identity numbers are never planned for; hidden fields and file
 * boxes are left alone; a page with a CAPTCHA or a sign-in wall is named as such.
 *
 * Limit: this reads HTML as it is sent. A form that a page builds with scripts after loading is not
 * in that HTML and cannot be read here.
 */
import { mapHashOf } from "./audit.js";
import { createHash } from "node:crypto";
import { formatSaid, formatValue } from "./format.js";
import { valueOf } from "./values.js";
import type { Blank, Form, RecordRow } from "./model.js";
import { buildReport, type FillReport, type ReportRow } from "./report.js";

/** One field of a web form: its label, kind, options, and why it is never filled when it is one of those. */
export type WebField = {
  /** How the field is found again: its name, else its id, else its place in the form. */
  key: string;
  name: string;
  id: string;
  /** input, select or textarea. */
  tag: string;
  /** The input's type, lower case ("text" when it gives none). */
  type: string;
  label: string;
  required: boolean;
  options?: string[];
  /** For radio groups and selects: the value each option sends, beside the words a person sees. */
  optionValues?: string[];
  maxLength?: number;
  autocomplete: string;
  /** Why this field is never filled, when it is one of those. */
  never?: string;
};

/** One form on a web page: its fields, and whether it is a sign-in form. */
export type WebForm = {
  /** Its place among the page's forms, from 1. A multi-step page has one form per step. */
  index: number;
  action: string;
  method: string;
  /** A heading or legend found inside the form, to tell steps apart. */
  title: string;
  fields: WebField[];
  /** A password box and little else: a sign-in form. The person signs in themself. */
  signIn: boolean;
};

/** A web page as read: its forms, whether it has a CAPTCHA, its frames. */
export type WebPage = {
  url: string;
  forms: WebForm[];
  /** A CAPTCHA or bot check was seen on the page, and what gave it away. */
  captcha: string | null;
  /** Frames on the page; a form inside one is on another address. */
  frames: string[];
  /** The page seems to build itself with scripts and holds no form in its HTML. */
  needsBrowser: boolean;
};

const decode = (s: string): string => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, n: string) => (Number(n) > 0 && Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : m)).replace(/&amp;/g, "&");
const clean = (s: string): string => decode(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

function attrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
}

const hiddenByStyle = (a: Record<string, string>): boolean =>
  "hidden" in a || /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|left\s*:\s*-\d{3,}/i.test(a.style ?? "") || a["aria-hidden"] === "true" || /\b(?:hidden|d-none|sr-only|visually-hidden|honeypot|hp-field)\b/i.test(a.class ?? "");

/** Why a field is never filled, read from its own markup. Null when it may be. */
export function neverFill(f: Pick<WebField, "tag" | "type" | "name" | "id" | "label" | "autocomplete">, hidden: boolean): string | null {
  const hay = `${f.name} ${f.id} ${f.label}`.toLowerCase().replace(/[_-]+/g, " ");
  const ac = f.autocomplete.toLowerCase();
  if (f.type === "password" || /\b(?:current|new)-password\b/.test(ac) || /\bpass ?word\b|\bpasscode\b|\bpwd\b/.test(hay)) return "a password is never filled";
  if (ac.includes("one-time-code") || /\botp\b|one ?time (?:code|pass)|verification code|\b2fa\b|authenticat\w* code|security code sent/.test(hay)) return "a one-time code is never filled";
  if (/\bcc-/.test(ac) || /card ?(?:number|no\b|holder|name)|\bcvv\b|\bcvc\b|\bcsc\b|security code|expir\w*|\biban\b|routing|sort ?code|account ?(?:number|no\b)|\bswift\b|\bbic\b/.test(hay)) return "payment and bank details are never filled";
  if (/\bssn\b|social security|national insurance|\bnino\b|passport|driving licen[cs]e|driver'?s? licen[cs]e|tax ?(?:id|number|file)|\btin\b|\bsin\b|national id/.test(hay)) return "an identity number is never filled";
  if (/captcha|not a robot/.test(hay)) return "a CAPTCHA is never answered";
  if (f.type === "hidden" || hidden) return "a field a person cannot see is never filled";
  if (f.type === "file") return "a file is never uploaded; it is left for the person";
  return null;
}

const SKIP_TYPES = new Set(["submit", "button", "reset", "image"]);
const CAPTCHA = [/g-recaptcha|grecaptcha|recaptcha\/api/i, /h-captcha|hcaptcha\.com/i, /cf-turnstile|challenges\.cloudflare\.com/i, /<img[^>]*captcha/i, /name=["']?captcha/i, /i(?:'|&#39;|’)?m not a robot/i];

/** Read a page's forms from its HTML. Pure: no network, no browser. */
export function readWebPage(html: string, url: string): WebPage {
  const captchaHit = CAPTCHA.find((re) => re.test(html));
  const body = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "");
  const frames = Array.from(body.matchAll(/<i?frame\b([^>]*)>/gi), (m) => attrs(m[1]).src ?? "").filter(Boolean).filter((src) => !/recaptcha|hcaptcha|turnstile|challenges\.cloudflare/i.test(src));

  // Labels that point at a field by id, wherever they stand.
  const labelFor = new Map<string, string>();
  for (const m of body.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)) { const f = attrs(m[1]).for; if (f) labelFor.set(f, clean(m[2])); }

  const forms: WebForm[] = [];
  for (const fm of body.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const fa = attrs(fm[1]);
    const inner = fm[2];
    const fields: WebField[] = [];
    const radios = new Map<string, WebField>();
    // A label that wraps its field: the words inside it, with the field's own tags taken out.
    const wrapped: Array<{ from: number; to: number; text: string }> = Array.from(inner.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi), (m) => ({ from: m.index!, to: m.index! + m[0].length, text: clean(m[1].replace(/<select\b[\s\S]*?<\/select>|<textarea\b[\s\S]*?<\/textarea>/gi, " ")) }));
    const legends: Array<{ at: number; text: string }> = Array.from(inner.matchAll(/<legend\b[^>]*>([\s\S]*?)<\/legend>/gi), (m) => ({ at: m.index!, text: clean(m[1]) }));
    const fieldsetEnds = Array.from(inner.matchAll(/<\/fieldset>/gi), (m) => m.index!);

    for (const m of inner.matchAll(/<(input|select|textarea)\b([^>]*)>(?:([\s\S]*?)<\/\1>)?/gi)) {
      const tag = m[1].toLowerCase();
      const a = attrs(m[2]);
      const type = tag === "input" ? (a.type ?? "text").toLowerCase() : tag;
      if (SKIP_TYPES.has(type) || "disabled" in a || "readonly" in a) continue;
      const at = m.index!;
      const legend = [...legends].reverse().find((l) => l.at < at && !fieldsetEnds.some((e) => e > l.at && e < at))?.text ?? "";
      const own = (a.id && labelFor.get(a.id)) || wrapped.find((w) => at > w.from && at < w.to)?.text || a["aria-label"] || a.placeholder || a.title || "";
      const options = tag === "select" ? Array.from((m[3] ?? "").matchAll(/<option\b([^>]*)>([\s\S]*?)(?=<\/option>|<option\b|$)/gi), (o) => ({ a: attrs(o[1]), text: clean(o[2]) })).filter((o) => o.text && !("disabled" in o.a) && (o.a.value ?? o.text) !== "") : [];
      const key = a.name || a.id || `field${fields.length + 1}`;

      if (type === "radio") {
        // The buttons of one group are one field; each button's own label is an option.
        const group = radios.get(key);
        const optionText = own || a.value || "";
        if (group) { group.options!.push(optionText); group.optionValues!.push(a.value ?? optionText); if ("required" in a) group.required = true; continue; }
        const field: WebField = { key, name: a.name ?? "", id: a.id ?? "", tag, type, label: legend || (a.name ?? "").replace(/[_-]+/g, " ") || "choice", required: "required" in a, options: [optionText], optionValues: [a.value ?? optionText], autocomplete: a.autocomplete ?? "" };
        const never = neverFill(field, hiddenByStyle(a));
        if (never) field.never = never;
        radios.set(key, field);
        fields.push(field);
        continue;
      }
      const label = (own || (a.name ?? a.id ?? "").replace(/[_\-.\[\]]+/g, " ").trim() || `Field ${fields.length + 1}`).slice(0, 100);
      const field: WebField = {
        key, name: a.name ?? "", id: a.id ?? "", tag, type, label, required: "required" in a || a["aria-required"] === "true", autocomplete: a.autocomplete ?? "",
        ...(options.length ? { options: options.map((o) => o.text), optionValues: options.map((o) => o.a.value ?? o.text) } : {}),
        ...(Number(a.maxlength) > 0 ? { maxLength: Number(a.maxlength) } : {}),
      };
      const never = neverFill(field, hiddenByStyle(a));
      if (never) field.never = never;
      fields.push(field);
    }
    if (!fields.length) continue;
    const visible = fields.filter((f) => f.type !== "hidden");
    const title = clean(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i.exec(inner)?.[1] ?? "") || legends[0]?.text || fa["aria-label"] || fa.name || fa.id || "";
    forms.push({
      index: forms.length + 1, action: fa.action ?? "", method: (fa.method ?? "get").toLowerCase(), title, fields,
      signIn: visible.some((f) => f.type === "password") && visible.filter((f) => f.type !== "checkbox").length <= 3,
    });
  }
  const needsBrowser = !forms.length && /<script\b/i.test(html) && /id=["']?(?:root|app|__next|__nuxt)\b/i.test(html);
  return { url, forms, captcha: captchaHit ? captchaHit.source.split("|")[0].replace(/\\/g, "") : null, frames, needsBrowser };
}

/** Fetch a page and read it, following frames on the same site one level deep. `get` is your own fetch; nothing is sent but the address. */
export async function fetchWebPage(url: string, get: (url: string) => Promise<string>, opts: { delayMs?: number } = {}): Promise<WebPage> {
  const page = readWebPage(await get(url), url);
  for (const src of page.frames) {
    let frameUrl: URL;
    try { frameUrl = new URL(src, url); } catch { continue; }
    if (frameUrl.origin !== new URL(url).origin) continue;
    // A pause before each further request to the same site, so a run of pages never hammers it.
    await new Promise((r) => setTimeout(r, opts.delayMs ?? 500));
    const inner = readWebPage(await get(frameUrl.href), frameUrl.href);
    for (const f of inner.forms) page.forms.push({ ...f, index: page.forms.length + 1, title: f.title || `in a frame (${frameUrl.pathname})` });
    page.captcha ??= inner.captcha;
  }
  return page;
}

const KIND: Record<string, NonNullable<Blank["kind"]>> = { checkbox: "checkbox", radio: "radio", select: "choice" };
const TYPE_WORDS: Record<string, string> = { text: "text box", email: "email box", tel: "phone box", url: "web address box", number: "number box", date: "date box", textarea: "large text box", select: "list", radio: "choose-one group", checkbox: "tick box", search: "text box" };

/** The page's address without its query, and its fields: what a map is confirmed against. A changed page has a different signature. */
export function webSignature(url: string, form: WebForm): string {
  let where = url;
  try { const u = new URL(url); where = `${u.origin}${u.pathname}`; } catch { /* kept as given */ }
  const fields = form.fields.map((f) => `${f.key}|${f.type}|${(f.optionValues ?? []).join(",")}`).sort();
  return createHash("sha256").update(JSON.stringify([where, form.index, fields])).digest("hex");
}

/**
 * One form of a page as a FormFill form, so it is mapped and confirmed the same way as a file.
 * Refused: a page with a CAPTCHA, and a sign-in form. Fields that are never filled are not blanks;
 * they are kept on the form so every plan can say they were left alone, and why.
 */
export function newWebForm(page: WebPage, name: string, which = 1): Form {
  if (page.captcha) throw new Error("This page has a CAPTCHA or a bot check. FormFill stops here: it never answers one.");
  if (page.needsBrowser && !page.forms.length) throw new Error("This page builds its form with scripts after it loads, so the form is not in the page as sent. Reading such a page needs a browser, which is not built yet.");
  const form = page.forms[which - 1];
  if (!form) throw new Error(page.forms.length ? `This page has ${page.forms.length} form${page.forms.length === 1 ? "" : "s"}; there is no form ${which}.` : "No form was found on this page.");
  if (form.signIn) throw new Error("This is a sign-in form. FormFill never types a password: sign in yourself, then open the form you want filled.");
  const blanks: Blank[] = form.fields.filter((f) => !f.never).map((f, i) => ({
    id: `b${i + 1}`, token: f.key, part: f.key, label: f.label,
    line: `${TYPE_WORDS[f.type] ?? `${f.type} box`} "${f.key}"${f.required ? ", required" : ""}${f.options?.length ? `: ${f.options.join(" / ")}` : ""}`,
    kind: KIND[f.type] ?? "text",
    ...(f.options?.length ? { options: f.options } : {}),
    ...(f.maxLength ? { maxLength: f.maxLength } : {}),
  }));
  if (!blanks.length) throw new Error("This form has no field FormFill may fill.");
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "web-form";
  return {
    id, name, fileName: page.url, fileHash: webSignature(page.url, form), kind: "web", blanks, clauses: [],
    web: { url: page.url, formIndex: form.index, title: form.title, leftAlone: form.fields.filter((f) => f.never).map((f) => ({ label: f.label, why: f.never! })), fields: form.fields.filter((f) => !f.never).map((f) => ({ key: f.key, type: f.type, required: f.required, ...(f.optionValues ? { optionValues: f.optionValues } : {}) })) },
    map: {}, rules: [], proposedBy: null, confirmedAt: null, createdAt: new Date().toISOString(),
  };
}

/** One thing a browser tool would do to the page. A plan is a list of these and nothing else: there is no "submit". */
export type WebAction =
  | { do: "type"; field: string; value: string }
  | { do: "choose"; field: string; value: string; shown: string }
  | { do: "tick"; field: string }
  | { do: "untick"; field: string };

/** What would go into each field of a web form for one record, with the report. It never submits. */
export type WebPlan = {
  /** What would be typed, chosen or ticked, in the form's own order. */
  actions: WebAction[];
  report: FillReport;
  /** Fields that will not be touched, and why: passwords, payment details, hidden fields, file boxes. */
  leftAlone: Array<{ label: string; why: string }>;
  /** Always false. The person presses the button. */
  submits: false;
  /** What a browser tool needs to find the form again, and to refuse a page that has changed. */
  page: { url: string; formIndex: number; fieldKeys: string[] };
};

const YES = ["yes", "y", "true", "x", "1", "on"];
const NO = ["no", "n", "false", "0", "off"];

/**
 * A dry run: what would go into each field of a web form for one record, with the report. The page
 * as it is now must be passed in, and must be the page the map was confirmed on.
 */
export function planWebFill(input: { form: Form; page: WebPage; record: RecordRow; recordFrom: string; today?: Date; dateLocale?: string; preview?: boolean; typed?: Record<string, string>; typedBy?: string }): WebPlan {
  const { form, page, record } = input;
  if (form.kind !== "web" || !form.web) throw new Error("This is not a web form.");
  if (page.captcha) throw new Error("This page has a CAPTCHA or a bot check. FormFill stops here: it never answers one.");
  const now = page.forms[form.web.formIndex - 1];
  if (!now || webSignature(page.url, now) !== form.fileHash) throw new Error(`The page has changed since the map for "${form.name}" was confirmed (its address or its fields are different). Read the page again and confirm the map.`);
  if (!form.confirmedAt && !input.preview) throw new Error(`The map for "${form.name}" is not confirmed yet. Confirm it once, then plan a fill.`);
  const locale = input.dateLocale ?? "en-US";
  const today = input.today ?? new Date();
  const actions: WebAction[] = [];
  const rows: ReportRow[] = [];
  for (const b of form.blanks) {
    const base = { blank: b.id, label: b.label, line: b.line };
    const field = form.web.fields.find((f) => f.key === b.token)!;
    const link = form.map[b.id];
    const put = (row: Omit<ReportRow, "blank" | "label" | "line">) => rows.push({ ...base, ...row });
    const refuse = (source: string, why: string) => put({ state: "not_placed", value: null, source, note: `Not planned: ${why}`, problem: true });
    const needed = field.required ? " This field is required by the page." : "";
    if (!link) { put({ state: "not_linked", value: null, source: "No link in the map.", problem: true }); continue; }
    if (link.fill === "by_hand" || link.fill === "signing") { put({ state: "left", value: null, source: `Left for the person to fill in on the page.${needed}`, problem: false }); continue; }
    if (link.fill === "ignore") { put({ state: "left", value: null, source: "Marked to be left as the page has it.", problem: false }); continue; }
    if (link.fill === "image") { refuse(`${input.recordFrom}, field "${link.field}"`, "a picture cannot be put into a web form."); continue; }
    const got = valueOf(link, record, { recordFrom: input.recordFrom, today: new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(today), locale, typed: input.typed, typedBy: input.typedBy, typedAt: input.today });
    const from = got.from;
    // A date box on a page takes a date as year-month-day, whatever style a person reads.
    const raw = (link.fill === "today" && field.type === "date" ? today.toISOString().slice(0, 10) : got.raw).trim();

    if (b.kind === "checkbox") {
      if (!raw) { put({ state: "missing", value: null, source: `${from} is empty, so the box could not be decided.${needed}`, problem: true }); continue; }
      const low = raw.toLowerCase();
      const yes = link.fill === "tick" && link.equals ? low === link.equals.toLowerCase() : YES.includes(low) ? true : NO.includes(low) || link.fill === "tick" ? false : null;
      if (yes === null) { refuse(from, `"${raw}" is not a yes or a no. Link the box with a tick rule that names the value.`); continue; }
      actions.push({ do: yes ? "tick" : "untick", field: b.token });
      put(yes ? { state: "filled", value: "ticked", source: `${from} is "${raw}"`, problem: false } : { state: "left", value: null, source: `${from} is "${raw}". Left unticked.`, problem: false });
      continue;
    }
    if (link.fill === "tick") { refuse(from, "a tick rule goes on a tick box, and this is not one."); continue; }
    if (!raw) { put({ state: "missing", value: null, source: `${from} is empty.${needed}`, problem: true }); continue; }
    const shaped = link.fill === "record" && link.format ? formatValue(raw, link.format, locale) : { value: raw };
    const note = link.fill === "record" && link.format && !shaped.failed ? `written ${formatSaid(link.format)}; the record has "${raw}"` : shaped.failed;
    if (b.kind === "radio" || b.kind === "choice") {
      const at = (b.options ?? []).findIndex((o) => o.trim().toLowerCase() === shaped.value.toLowerCase());
      const byValue = at < 0 ? (field.optionValues ?? []).findIndex((o) => o.trim().toLowerCase() === shaped.value.toLowerCase()) : at;
      if (byValue < 0) { refuse(from, `"${shaped.value}" is not one of this field's options (${(b.options ?? []).join(", ")}).`); continue; }
      actions.push({ do: "choose", field: b.token, value: field.optionValues?.[byValue] ?? b.options![byValue], shown: b.options![byValue] });
      put({ state: "filled", value: b.options![byValue], source: from, problem: false });
      continue;
    }
    let value = shaped.value;
    if (field.type === "date") {
      const iso = formatValue(raw, { kind: "date", style: "iso" });
      if (iso.failed) { refuse(from, `"${raw}" could not be read as a date, and a date box takes only a date.`); continue; }
      value = iso.value;
    }
    if (field.type === "number" && !/^-?\d+(\.\d+)?$/.test(value.replace(/,/g, ""))) { refuse(from, `"${value}" is not a number, and a number box takes only a number.`); continue; }
    if (field.type === "number") value = value.replace(/,/g, "");
    if (field.type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) { refuse(from, `"${value}" is not an email address.`); continue; }
    if (b.maxLength && value.length > b.maxLength) { refuse(from, `"${value}" is longer than the ${b.maxLength} letters this field allows.`); continue; }
    if (/[\r\n]/.test(value) && field.type !== "textarea") { refuse(from, "a value with line breaks goes only in a large text box."); continue; }
    actions.push({ do: "type", field: b.token, value });
    put({ state: "filled", value, source: from, ...(note ? { note } : {}), problem: !!shaped.failed });
  }
  const leftAlone = form.web.leftAlone;
  const reminders = [
    "This is a plan only. Nothing has been typed into the page, and FormFill never presses submit: read the page and press the button yourself.",
    ...leftAlone.map((f) => `"${f.label}" will not be touched: ${f.why}.`),
    ...(page.frames.length ? [`This page has ${page.frames.length} frame${page.frames.length === 1 ? "" : "s"}; a form inside a frame on another site is not read.`] : []),
  ];
  const report = buildReport({ form: form.name, record: input.recordFrom, formHash: form.fileHash, mapHash: mapHashOf(form), madeAt: today.toISOString(), preview: !form.confirmedAt, rows, clauses: [], repeats: [], notes: [], reminders, stillBlankOnPage: rows.filter((r) => r.state !== "filled").length });
  return { actions, report: { ...report, headline: `PLAN, nothing typed yet. ${report.headline.replace(/Filled /, "Would fill ").replace(/ A blank written another way[^.]*\./, "")}` }, leftAlone, submits: false, page: { url: form.web.url, formIndex: form.web.formIndex, fieldKeys: form.web.fields.map((f) => f.key) } };
}

/** Plans for many records, one each, with a summary. Each plan still needs its own yes before anyone acts on it; nothing here acts. */
export function planWebFills(input: { form: Form; page: WebPage; records: RecordRow[]; where: (i: number) => string; source: string; today?: Date; dateLocale?: string }): { plans: Array<{ record: string; plan: WebPlan }>; ready: number; needALook: number } {
  const plans = input.records.map((record, i) => ({ record: input.where(i), plan: planWebFill({ form: input.form, page: input.page, record, recordFrom: `${input.source}, ${input.where(i)}`, today: input.today, dateLocale: input.dateLocale }) }));
  const needALook = plans.filter((p) => p.plan.report.problems > 0).length;
  return { plans, ready: plans.length - needALook, needALook };
}
