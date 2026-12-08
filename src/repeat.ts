/**
 * Repeating parts of a form: one table row, or one block of paragraphs, for each item of a list.
 *
 * The form's author marks the part in the Word file itself:
 *
 *   a table row whose text holds  [[each:items]]   and placeholders such as {description} and {price}
 *   paragraphs between            [[each:items]]   and   [[/each]]
 *
 * The list comes from the record: the field `items` holds a list of objects (as a JSON source gives
 * it), and each placeholder takes the item's field of that name. `{item}` is the item itself when the
 * list holds plain values. No model is asked, and nothing is guessed: a record with no such list keeps
 * the part as the form has it and the report flags it; an empty list removes the part.
 */
import { UNPRINTABLE, escapeXml, mergeRuns, xmlForms, xmlToText } from "./docx.js";

const EACH_OPEN = /\[\[each:([A-Za-z0-9_.-]+)\]\]/;
const EACH_CLOSE = /\[\[\/each\]\]/;
const ROW = /<w:tr\b(?:[^>]*[^/>])?>[\s\S]*?<\/w:tr>/g;
const PARA = /<w:p\b(?:[^>]*[^/>])?>[\s\S]*?<\/w:p>/g;
const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}|\{\s*([A-Za-z0-9_.-]+)\s*\}/g;

/** A part of a form that repeats for each item of a list: a table row or a block of paragraphs. */
export type Repeat = { list: string; kind: "row" | "block"; fields: string[] };
type RepeatDone = { list: string; kind: "row" | "block"; rows: number | null; problem: boolean; said: string };

type Part = { at: number; xml: string; list: string; kind: "row" | "block" };

/** The repeating parts of a document's XML, in order. A block that opens and never closes is an error, never a guess. */
function partsOf(xml: string): Part[] {
  const parts: Part[] = [];
  for (const m of xml.matchAll(ROW)) {
    const list = EACH_OPEN.exec(xmlToText(m[0]))?.[1];
    if (list) parts.push({ at: m.index!, xml: m[0], list, kind: "row" });
  }
  const inRow = (at: number) => parts.some((p) => p.kind === "row" && at >= p.at && at < p.at + p.xml.length);
  let open: { at: number; list: string } | null = null;
  for (const m of xml.matchAll(PARA)) {
    if (inRow(m.index!)) continue;
    const text = xmlToText(m[0]);
    const list = EACH_OPEN.exec(text)?.[1];
    if (list && !open) open = { at: m.index!, list };
    if (EACH_CLOSE.test(text)) {
      if (!open) throw new Error("This form closes a repeating block ([[/each]]) that was never opened.");
      parts.push({ at: open.at, xml: xml.slice(open.at, m.index! + m[0].length), list: open.list, kind: "block" });
      open = null;
    }
  }
  if (open) throw new Error(`This form opens the repeating block "${open.list}" ([[each:${open.list}]]) and never closes it.`);
  return parts.sort((a, b) => a.at - b.at);
}

const fieldsIn = (partXml: string): string[] =>
  Array.from(new Set(Array.from(xmlToText(partXml).replace(EACH_OPEN, "").replace(EACH_CLOSE, "").matchAll(PLACEHOLDER), (m) => m[1] ?? m[2])));

/** What repeats in a form, for showing to the person who confirms its map. */
export function findRepeats(xml: string): Repeat[] {
  return partsOf(xml).map((p) => ({ list: p.list, kind: p.kind, fields: fieldsIn(p.xml) }));
}

/** The document with its repeating parts taken out, so the blanks outside them can be read on their own. */
export function withoutRepeats(xml: string): string {
  let out = xml;
  for (const p of partsOf(xml).reverse()) out = out.slice(0, p.at) + out.slice(p.at + p.xml.length);
  return out;
}

/** A record's list: a real list, or the JSON text of one. Undefined when the record has none to read. */
function listOf(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim().startsWith("[")) return undefined;
  try { const v = JSON.parse(value); return Array.isArray(v) ? v : undefined; } catch { return undefined; }
}

/** One copy of a repeating part for one item: markers out, each placeholder replaced by the item's value. */
function copyFor(partXml: string, kind: Part["kind"], item: unknown, missing: Set<string>): string {
  const tokens = Array.from(xmlToText(partXml).matchAll(PLACEHOLDER), (m) => ({ token: m[0], field: m[1] ?? m[2] }));
  const marks = Array.from(new Set([...(xmlToText(partXml).match(new RegExp(`${EACH_OPEN.source}|${EACH_CLOSE.source}`, "g")) ?? [])]));
  let xml = mergeRuns(partXml, [...marks, ...tokens.map((t) => t.token)]);
  // A marker alone in its paragraph takes the paragraph with it; inside a row or a longer line only the marker goes.
  if (kind === "block") xml = xml.replace(PARA, (para) => (marks.includes(xmlToText(para).trim()) ? "" : para));
  for (const mark of marks) xml = xml.split(mark).join("");
  // All placeholders are replaced in one pass, so a value that itself holds "{price}" is never read as a placeholder.
  const puts = new Map<string, string>();
  for (const { token, field } of tokens) {
    const value = field === "item" && (item === null || typeof item !== "object") ? item : item && typeof item === "object" ? (item as Record<string, unknown>)[field] : undefined;
    if (value === undefined || value === null || String(value).trim() === "" || UNPRINTABLE.test(String(value))) { missing.add(field); continue; }
    for (const held of xmlForms(token)) puts.set(held, escapeXml(String(value)));
  }
  if (puts.size) {
    const any = [...puts.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    xml = xml.replace(new RegExp(any, "g"), (held) => puts.get(held)!);
  }
  return xml;
}

/** Expand every repeating part of a document from one record. */
export function expandRepeats(xml: string, record: Record<string, unknown>): { xml: string; done: RepeatDone[] } {
  const done: RepeatDone[] = [];
  let out = xml;
  for (const p of partsOf(xml).reverse()) {
    const what = p.kind === "row" ? "row" : "block";
    const items = listOf(record[p.list]);
    if (!items) {
      done.unshift({ list: p.list, kind: p.kind, rows: null, problem: true, said: `The record has no list in "${p.list}", so this ${what} was left as the form has it. Check it.` });
      continue;
    }
    const missing = new Set<string>();
    const copies = items.map((item) => copyFor(p.xml, p.kind, item, missing)).join("");
    out = out.slice(0, p.at) + copies + out.slice(p.at + p.xml.length);
    const n = items.length;
    done.unshift(missing.size
      ? { list: p.list, kind: p.kind, rows: n, problem: true, said: `${n} ${what}${n === 1 ? "" : "s"} written, but some items have nothing in ${Array.from(missing).map((f) => `"${f}"`).join(", ")}; those places still show the placeholder.` }
      : { list: p.list, kind: p.kind, rows: n, problem: false, said: n ? `${n} ${what}${n === 1 ? "" : "s"} written, one for each item.` : `The list is empty, so the ${what} was taken out.` });
  }
  return { xml: out, done };
}
