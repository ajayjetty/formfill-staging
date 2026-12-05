/**
 * The two things FormFill does to a form: read it once, and fill it many times.
 *
 * Reading finds the blanks from how the form is laid out (no model). Filling takes the confirmed map
 * and one record and writes the values in (no model either). The only model call anywhere is the
 * proposal of the map (propose.ts), and a person confirms that before any fill is allowed.
 */
import { wholeXml } from "./markup.js";
import { mapHashOf } from "./audit.js";
import { fileHashOf } from "./hash.js";
import PizZip from "pizzip";
import { decideClauses, type ClauseRule } from "./clauses.js";
import { EMPTY_CELL_LINE, applyClauseBlocks, blanksIn, fillDocx, fillLetterheadPart, findClauseBlocks, formBytes, sideParts, placesInText, printedBlanks, textOf, xmlToText, type BlankNaming, PRINTED_BLANK, UNPRINTABLE } from "./docx.js";
import type { Blank, FieldMap, Form, Link, RecordRow } from "./model.js";
import { asFormat, formatSaid, formatValue } from "./format.js";
import { fieldsOfLink, valueOf, ticked } from "./values.js";
import { pictureFromDataUri, placePictures, readPicture, type Picture } from "./image.js";
import { withWordFieldsAsBlanks } from "./wordfields.js";
import { boxesBack, boxesOut, withOneCopyOfTextBoxes } from "./textbox.js";
import { withChangesAccepted } from "./tracked.js";
import { expandRepeats, findRepeats, withoutRepeats, type Repeat } from "./repeat.js";
import { buildReport, type ClauseRow, type FillReport, type ReportRow } from "./report.js";

export { fileHashOf };

const MARKER = /\[\[clause:([a-z0-9_-]+)\]\]|\[\[\/clause\]\]/gi;

/** The form's text with its clause markers taken out, and which clause each remaining letter sits in. */
function withoutMarkers(text: string): { text: string; clausesAt: (pos: number) => string[] } {
  const spans: Array<{ from: number; to: number; clauses: string[] }> = [];
  let out = "";
  let at = 0;
  const open: string[] = [];
  const take = (upTo: number) => {
    const piece = text.slice(at, upTo);
    spans.push({ from: out.length, to: out.length + piece.length, clauses: [...open] });
    out += piece;
  };
  for (const m of text.matchAll(MARKER)) {
    take(m.index!);
    at = m.index! + m[0].length;
    if (m[1]) open.push(m[1].toLowerCase()); else open.pop();
  }
  take(text.length);
  return { text: out, clausesAt: (pos) => spans.find((s) => pos >= s.from && pos < s.to)?.clauses ?? [] };
}

const tidy = (s: string) => s.replace(/[_＿\s]+/g, " ").trim();

const DOC = "word/document.xml";
const bodyXml = (file: Buffer): string => new PizZip(file).file(DOC)?.asText() ?? "";
function withBodyXml(file: Buffer, xml: string): Buffer {
  const zip = new PizZip(file);
  zip.file(DOC, xml);
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}

/** The form as it is read and filled: Word's own fields written as printed blanks, and empty value cells given a line. */
const prepared = (file: Buffer): Buffer => {
  const ready = formBytes(withWordFieldsAsBlanks(withOneCopyOfTextBoxes(withChangesAccepted(file).file)));
  const body = bodyXml(ready), out = boxesOut(body);
  return out === body ? ready : withBodyXml(ready, out);
};

/** The blanks of one text (the body, or one header or footer), without ids. */
function blanksOfText(text: string, clausesAt: (pos: number) => string[]): Array<Omit<Blank, "id">> {
  const lines = text.split("\n");
  const lineStarts: number[] = [];
  lines.reduce((n, l) => { lineStarts.push(n); return n + l.length + 1; }, 0);
  const hasWords = (t: string) => /[\p{L}\p{N}]/u.test(t);
  return printedBlanks(text).map((p): Omit<Blank, "id"> => {
    const places = placesInText(text, p.token);
    const start = places[0] ?? 0;
    const pos = start + Math.max(0, p.token.lastIndexOf(p.part));
    const lineNo = Math.max(0, lineStarts.findLastIndex((s) => s <= pos));
    const line = lines[lineNo] ?? "";
    const at = pos - lineStarts[lineNo];
    const around = blanksIn(text, [p.token], { [p.token]: p.part })[0];
    const named = /^[<{]+\s*([^<>{}]+?)\s*[>}]+$/.exec(p.part)?.[1];
    const enclosing = clausesAt(pos);
    const clause = enclosing[enclosing.length - 1];
    // The words that name this blank: its own name; else a caption printed straight after it ("____ (phone)"), led by the
    // words that open its line; else the words between the blank before it and itself; else the words left of or above it.
    const earlier = Array.from(line.slice(0, at).matchAll(PRINTED_BLANK));
    const lastEarlier = earlier[earlier.length - 1];
    const between = tidy(line.slice(lastEarlier ? lastEarlier.index! + lastEarlier[0].length : 0, at)).replace(/^[(（][^()（）]*[)）]\s*/, "").replace(/^[\s,;.:)、。，；：）]+/, "").replace(/[:：\s]+$/, "");
    const opening = tidy(line.slice(0, earlier[0]?.index ?? at)).replace(/[:：\s]+$/, "");
    const caption = /^\s*[(（]([^()（）]+)[)）]/.exec(line.slice(at + p.part.length))?.[1]?.trim();
    const label = tidy(named ?? "") || (caption ? `${hasWords(opening) ? `${opening} ` : ""}(${caption})` : hasWords(between) ? between : tidy(p.rowLabel)) || "Blank";
    const cut = (t: string, n: number, fromEnd: boolean) => { const w = t.trim().split(/\s+/).filter(Boolean); return (fromEnd ? w.slice(-n) : w.slice(0, n)).join(" "); };
    return {
      token: p.token,
      part: p.part,
      label: label.slice(-80),
      line: `${cut(line.slice(0, at), 6, true)} ${p.part.length > 30 ? p.part.slice(0, 30) : p.part} ${cut(line.slice(at + p.part.length), 4, false)}`.trim() || tidy(p.rowLabel),
      ...(around?.leadingMark ? { leadingMark: around.leadingMark } : {}),
      ...(around?.trailingWords ? { trailingWords: around.trailingWords } : {}),
      ...(places.length !== 1 ? { ambiguous: true } : {}),
      ...(clause ? { clause } : {}),
      ...(enclosing.length > 1 ? { clauses: enclosing } : {}),
    };
  });
}

/**
 * Lines that offer a choice to be struck out by hand: words with a spaced slash between them
 * ("Mr / Mrs / Ms", "Yes / No", "I am / am not a member"). Found by how the line is written; numbers
 * alone ("01 / 02") and an unspaced slash ("and/or") are not a choice. Each is the whole line, shortened.
 */
export function choicesIn(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!/(?<![\w/])[A-Za-z][\w.'-]* \/ [A-Za-z][\w.'-]*(?![\w/])/.test(line)) continue;
    const shown = line.length > 80 ? `${line.slice(0, 77)}...` : line;
    if (!out.includes(shown)) out.push(shown);
  }
  return out;
}

/** What a form holds: its blanks in order (the body, then headers and footers), and the optional clauses it declares. Pure; no model. */
export function readBlanks(file: Buffer): { blanks: Blank[]; clauses: string[]; repeats: Repeat[]; choices: string[]; clauseParents: Record<string, string[]>; text: string } {
  const whole = prepared(file);
  const repeats = findRepeats(bodyXml(whole));
  // Blanks inside a repeating part belong to its items, not to the map: the rest of the form is read without them.
  const ready = repeats.length ? withBodyXml(whole, withoutRepeats(bodyXml(whole))) : whole;
  const clauses = findClauseBlocks(ready).map((c) => c.toLowerCase());
  const { text, clausesAt } = withoutMarkers(textOf(ready));
  const found = blanksOfText(text, clausesAt);
  // A blank printed the same way in several headers or footers (first page, odd, even) is one blank.
  const inLetterhead = new Map<string, Omit<Blank, "id">>();
  for (const part of sideParts(ready)) {
    for (const b of blanksOfText(xmlToText(part.xml), () => [])) {
      const key = `${b.token}\u0000${b.part}`;
      const seen = inLetterhead.get(key);
      if (seen) seen.where!.push(part.name);
      else inLetterhead.set(key, { ...b, where: [part.name] });
    }
  }
  const blanks = [...found, ...inLetterhead.values()].map((b, i): Blank => ({ id: `b${i + 1}`, ...b, label: b.label === "Blank" ? `Blank ${i + 1}` : b.label }));
  const clauseParents: Record<string, string[]> = {};
  const open: string[] = [];
  for (const m of textOf(ready).matchAll(MARKER)) {
    if (!m[1]) { open.pop(); continue; }
    if (open.length) clauseParents[m[1].toLowerCase()] = [...open];
    open.push(m[1].toLowerCase());
  }
  return { blanks, clauses, repeats, choices: choicesIn(text), clauseParents, text };
}

/**
 * A look at a Word file before it is put on file: every blank with its place, and anything that would
 * stop its map being confirmed or its form being filled. Nothing is stored and no model is asked.
 */
export function checkFile(file: Buffer): { blanks: Blank[]; clauses: string[]; problems: string[] } {
  const not = notADocx(file);
  if (not) return { blanks: [], clauses: [], problems: [not] };
  let read;
  try { read = readBlanks(file); } catch (e) { return { blanks: [], clauses: [], problems: [e instanceof Error ? e.message : String(e)] }; }
  const problems: string[] = [];
  if (!read.blanks.length) problems.push("No blanks were found. Blanks are found by how they are printed: underscores, [ ], a name in < > or { }, or an empty table cell beside a label.");
  for (const b of read.blanks) if (b.ambiguous) problems.push(`"${b.label}" (${b.line}) reads the same as another place on the form. Give it different words beside it.`);
  // A clause that opens and never closes only shows when the clauses are applied.
  try { applyClauseBlocks(new PizZip(prepared(file)).file("word/document.xml")?.asText() ?? "", read.clauses); } catch (e) { problems.push(e instanceof Error ? e.message : String(e)); }
  for (const b of read.blanks) if (b.clause && b.where) problems.push(`"${b.label}" is inside a clause in a header or footer; clauses work in the body only.`);
  return { ...read, problems };
}

/** The most a form's file may unpack to. A real form is far below these; a file built to exhaust memory is far above. */
export const UNPACK_LIMITS = { oneEntry: 60 * 1024 * 1024, all: 200 * 1024 * 1024, entries: 3000 };

/**
 * Whether a zip claims to unpack to more than a form ever would, read from its own list of contents
 * before anything is unpacked. Stops a small file that swells to gigabytes from being opened at all.
 */
export function zipTooBig(file: Buffer): string | null {
  let total = 0, entries = 0;
  for (let at = file.indexOf("PK\u0001\u0002", 0, "latin1"); at >= 0 && at + 46 <= file.length; at = file.indexOf("PK\u0001\u0002", at + 46, "latin1")) {
    const size = file.readUInt32LE(at + 24);
    entries++;
    total += size;
    if (size > UNPACK_LIMITS.oneEntry || total > UNPACK_LIMITS.all || entries > UNPACK_LIMITS.entries) return "That file unpacks to far more than a form would, so it was not opened. If it is a real form, save a clean copy from Word and try again.";
  }
  return null;
}

/** Why a file is not a .docx FormFill can read, with what to do about it. Null when it is one. By the file's own bytes, never its name. */
export function notADocx(file: Buffer): string | null {
  const head = file.subarray(0, 8);
  const only = "FormFill reads Word forms only (.docx).";
  if (head.subarray(0, 4).toString("latin1") === "%PDF") return "That file is a PDF, not a Word file. A PDF with fields is read with readForm(), the command, or the web screen.";
  if (head.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) return `That file is an old-style Word .doc file. ${only} Open it in Word and use Save As, Word Document (.docx).`;
  if (head.subarray(0, 5).toString("latin1") === "{\\rtf") return `That file is a Rich Text (.rtf) file. ${only} Open it in Word and use Save As, Word Document (.docx).`;
  if (head.subarray(0, 2).toString("latin1") !== "PK") return `That file is not a Word .docx file. ${only}`;
  const tooBig = zipTooBig(file);
  if (tooBig) return tooBig;
  let zip;
  try { zip = new PizZip(file); } catch { return `That file is damaged or is not a Word .docx file. ${only}`; }
  if (zip.file("word/document.xml")) {
    const broken = zip.file(/^word\/(?:document|(?:header|footer)\d*|footnotes|endnotes)\.xml$/).find((part) => { try { return !wholeXml(part.asText()); } catch { return true; } }); // a part that will not unpack is damaged too
    return broken ? "That Word file is damaged: part of its text is cut short or out of order. Open it in Word and save a clean copy." : null;
  }
  if (zip.file("mimetype")?.asText().includes("opendocument")) return `That file is an OpenDocument (.odt) file. ${only} Open it in your editor and save a copy as Word (.docx).`;
  if (zip.file("xl/workbook.xml")) return `That file is a spreadsheet. ${only}`;
  if (zip.file("ppt/presentation.xml")) return `That file is a slide deck. ${only}`;
  return `That file is not a Word .docx file. ${only}`;
}

/** The words each optional clause covers, as the form prints them, for showing beside its rule. A clause inside it is shown in place. */
export function clauseTexts(file: Buffer): Record<string, string> {
  const text = textOf(prepared(file));
  const out: Record<string, string> = {};
  const open: Array<{ id: string; from: number }> = [];
  for (const m of text.matchAll(MARKER)) {
    if (m[1]) { open.push({ id: m[1].toLowerCase(), from: m.index! + m[0].length }); continue; }
    const o = open.pop();
    if (o) out[o.id] = text.slice(o.from, m.index!).replace(MARKER, "").split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  }
  return out;
}

/** A new form on file from an uploaded Word file: read, nothing linked, not confirmed. */
export function newForm(file: Buffer, name: string, fileName = "form.docx"): Form {
  const why = notADocx(file);
  if (why) throw new Error(why);
  const { blanks, clauses, repeats, choices, clauseParents } = readBlanks(file);
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "form";
  return { id, name, fileName, fileHash: fileHashOf(file), blanks, clauses, ...(repeats.length ? { repeats } : {}), ...(choices.length ? { choices } : {}), ...(Object.keys(clauseParents).length ? { clauseParents } : {}), ...(withChangesAccepted(file).had ? { trackedChanges: true } : {}), map: {}, rules: [], proposedBy: null, confirmedAt: null, createdAt: new Date().toISOString() };
}

/** Every kind of link a map can hold. */
export const LINK_KINDS = ["record", "tick", "image", "join", "sum", "part", "dateplus", "today", "fixed", "by_hand", "signing", "ignore"];

/** A link as given by a person, a file or a model, checked. Null for anything that is not one. */
export function asLink(v: unknown): Link | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!LINK_KINDS.includes(o.fill as string)) return null;
  if (o.fill === "record") {
    if (typeof o.field !== "string" || !o.field.trim()) return null;
    if (o.format === undefined || o.format === null) return { fill: "record", field: o.field.trim() };
    const format = asFormat(o.format);
    return format ? { fill: "record", field: o.field.trim(), format } : null;
  }
  if (o.fill === "tick") return typeof o.field === "string" && o.field.trim() ? { fill: "tick", field: o.field.trim(), ...(typeof o.equals === "string" && o.equals.trim() ? { equals: o.equals.trim() } : {}) } : null;
  if (o.fill === "image") {
    if (typeof o.field !== "string" || !o.field.trim()) return null;
    const w = o.widthMm === undefined ? undefined : Number(o.widthMm);
    if (w !== undefined && !(w >= 5 && w <= 200)) return null;
    return { fill: "image", field: o.field.trim(), ...(w ? { widthMm: w } : {}) };
  }
  if (o.fill === "join" || o.fill === "sum") {
    const list = Array.isArray(o.fields) ? o.fields.filter((f): f is string => typeof f === "string" && !!f.trim()).map((f) => f.trim()) : [];
    if (list.length < 2 || list.length > 12) return null;
    if (o.fill === "join") return { fill: "join", fields: list, ...(typeof o.with === "string" ? { with: o.with.slice(0, 10) } : {}) };
    return { fill: "sum", fields: list, ...(typeof o.currency === "string" && /^[A-Za-z]{3}$/.test(o.currency) ? { currency: o.currency.toUpperCase() } : {}) };
  }
  if (o.fill === "part") {
    const count = o.count === undefined ? 1 : Number(o.count);
    if (typeof o.field !== "string" || !o.field.trim() || !Number.isInteger(count) || count < 1) return null;
    return (o.take === "first" || o.take === "last") && (o.of === "words" || o.of === "letters") ? { fill: "part", field: o.field.trim(), take: o.take, count, of: o.of } : null;
  }
  if (o.fill === "dateplus") {
    const days = Number(o.days);
    if (typeof o.field !== "string" || !o.field.trim() || !Number.isInteger(days) || Math.abs(days) > 36600) return null;
    return { fill: "dateplus", field: o.field.trim(), days, ...(o.style === "long" || o.style === "short" || o.style === "iso" ? { style: o.style } : {}) };
  }
  if (o.fill === "fixed") return typeof o.value === "string" && o.value.trim() ? { fill: "fixed", value: o.value } : null;
  if (o.fill === "signing") return { fill: "signing", ...(typeof o.signer === "string" && o.signer.trim() ? { signer: o.signer.trim().slice(0, 80) } : {}) };
  return { fill: o.fill } as Link;
}

/**
 * Put links onto a form's map. Each is checked: the blank must be one of the form's, and a record field
 * must be one the records have (when `fields` is given). What is refused is said back, and every other
 * link is kept. Any change clears the earlier yes, so a changed map is confirmed again.
 */
export function setLinks(form: Form, links: Record<string, unknown>, fields?: readonly string[], proposedBy: string | null = null): { form: Form; refused: string[] } {
  const map: FieldMap = { ...form.map };
  const refused: string[] = [];
  for (const [blankId, raw] of Object.entries(links)) {
    const blank = form.blanks.find((b) => b.id === blankId);
    if (!blank) { refused.push(`${blankId}: not a blank of this form`); continue; }
    if (raw === null) { delete map[blankId]; continue; }
    const link = asLink(raw);
    if (!link) { refused.push(`${blank.label}: not a link (${JSON.stringify(raw)})`); continue; }
    const unknown = fields ? fieldsOfLink(link).find((f) => !fields.includes(f)) : undefined;
    if (unknown) { refused.push(`${blank.label}: the records have no field "${unknown}"`); continue; }
    map[blankId] = link;
  }
  const changed = JSON.stringify(map) !== JSON.stringify(form.map);
  return { form: { ...form, map, ...(changed ? { confirmedAt: null, proposedBy } : {}) }, refused };
}

/** Set the clause rules. Clears the earlier yes: the rules are part of what was confirmed. */
export function setRules(form: Form, rules: ClauseRule[]): Form {
  return { ...form, rules, confirmedAt: null };
}

/** What stands between this map and a yes. Empty: it can be confirmed. */
export function mapProblems(form: Form, fields?: readonly string[]): string[] {
  const out: string[] = [];
  for (const b of form.blanks) {
    const link = form.map[b.id];
    if (!link) out.push(`"${b.label}" (${b.line}) is not linked. Link it to a field, or mark it by hand or for signing.`);
    else if (fields) for (const f of fieldsOfLink(link)) if (!fields.includes(f)) out.push(`"${b.label}" is linked to "${f}", which the records do not have.`);
  }
  for (const b of form.blanks) if (b.ambiguous) out.push(`"${b.label}" (${b.line}) reads the same as another place on the form, so it cannot be told apart. Give it different words beside it in the Word file and upload it again.`);
  for (const r of form.repeats ?? []) if (fields && !fields.includes(r.list)) out.push(`The form repeats a ${r.kind} for each item of "${r.list}", which the records do not have.`);
  for (const r of form.rules) {
    if (!form.clauses.includes(r.clauseId.toLowerCase())) out.push(`A rule names the clause "${r.clauseId}", which this form does not have.`);
    for (const c of r.when ?? []) if (fields && !fields.includes(c.field)) out.push(`The rule for "${r.clauseId}" reads the field "${c.field}", which the records do not have.`);
  }
  return out;
}

/** The person's yes to this exact map. Refused while anything stands in the way. */
export function confirmMap(form: Form, fields?: readonly string[], now = new Date()): Form {
  const problems = mapProblems(form, fields);
  if (problems.length) throw new Error(`This map cannot be confirmed yet:\n- ${problems.join("\n- ")}`);
  return { ...form, confirmedAt: now.toISOString() };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A value that repeats what the form already prints around its blank ("$" before, "months" after) drops the repeat. */
export function fitValue(value: string, blank: Pick<Blank, "leadingMark" | "trailingWords">): { value: string; note?: string } {
  let v = value.trim();
  const notes: string[] = [];
  if (blank.leadingMark && v.startsWith(blank.leadingMark) && v.length > blank.leadingMark.length) {
    v = v.slice(blank.leadingMark.length).trimStart();
    notes.push(`the form prints "${blank.leadingMark}" itself`);
  }
  const next = blank.trailingWords?.split(" ")[0]?.replace(/[,.;:]+$/, "");
  if (next && /^[A-Za-z%]+$/.test(next)) {
    const m = new RegExp(`^(.*\\S)\\s+${escapeRe(next)}$`, "i").exec(v);
    if (m) { v = m[1]; notes.push(`the form prints "${next}" itself`); }
  }
  return { value: v, ...(notes.length ? { note: `shortened: ${notes.join(", ")}` } : {}) };
}

/** Stands in for "nothing" while a cell marked as no blank is cleared; taken out of the file straight after. */
const CLEARED = "\u200b";
function withoutClearedMarks(file: Buffer): Buffer {
  const zip = new PizZip(file);
  const part = zip.file("word/document.xml");
  if (!part) return file;
  zip.file("word/document.xml", part.asText().split(CLEARED).join(""));
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}

/** What a fill needs: the form, its file, one record, and where that record came from. */
export type FillInput = {
  form: Form;
  /** The same Word file the form was read from. */
  file: Buffer;
  record: RecordRow;
  /** Where the record came from, for the report: "clients.csv, row 3". */
  recordFrom: string;
  /** Fill although the map is not confirmed. The report is marked as a preview. */
  preview?: boolean;
  /** The date a "today" blank takes. Default: now. */
  today?: Date;
  /** How that date is written. Default "en-US": "November 20, 2026". */
  dateLocale?: string;
  /** Values a person typed for fields this record leaves empty, by field name. The report says who typed each and when. */
  typed?: Record<string, string>;
  typedBy?: string;
  /** Pictures a record may name (a signature, a logo), by the name the record uses: "ada-signature.png". PNG or JPEG bytes. */
  pictures?: Record<string, Buffer>;
};

/** A filled Word file with its report. */
export type Filled = { docx: Buffer; report: FillReport };

const WHY_NOT: Record<string, string> = {
  places: "the words that name this blank stand in more than one place on the form",
  part: "this blank could not be told apart from another on its line",
  absent: "the form no longer holds this blank where it was read",
  inside: "this blank sits inside other words",
};

/** Fill a form from one record. No model call: the map and the rules decide everything. */
export function fillForm(input: FillInput): Filled {
  const { form, file, record } = input;
  if (fileHashOf(file) !== form.fileHash) throw new Error(`This is not the file "${form.name}" was read from. Upload it as a new form and confirm its map.`);
  if (!form.confirmedAt && !input.preview) throw new Error(`The map for "${form.name}" is not confirmed yet. Confirm it once, then fill.`);

  // Clauses first, by rule.
  const decision = decideClauses(form.rules.map((r) => ({ ...r, clauseId: r.clauseId.toLowerCase() })), record);
  const clauseRows: ClauseRow[] = form.clauses.map((clause) => {
    const rules = form.rules.filter((r) => r.clauseId.toLowerCase() === clause);
    const because = decision.because.find((b) => b.clauseId === clause);
    const undecided = decision.undecided.find((u) => u.clauseId === clause);
    if (!rules.length) return { clause, included: true, why: "No rule is set for this clause, so it stays in.", problem: false };
    if (because) return { clause, included: true, why: `Rule met: ${because.rule}`, problem: false };
    if (undecided) return { clause, included: true, problem: true, why: `Could not decide (${undecided.rule}): ${undecided.missing.map((m) => `"${m}"`).join(", ")} is empty or not a number in the record. Kept in so it is seen; check it.` };
    return { clause, included: false, why: `Rule not met: ${rules.map((r) => r.describedAs).join("; ")}`, problem: false };
  });
  // A clause inside a clause that is out goes with it, whatever its own rule says.
  for (const row of clauseRows) {
    const gone = (form.clauseParents?.[row.clause] ?? []).find((parent) => !clauseRows.find((c) => c.clause === parent)?.included);
    if (gone && row.included) Object.assign(row, { included: false, problem: false, why: `Left out with the clause "${gone}" around it.` });
  }
  const include = clauseRows.filter((c) => c.included).map((c) => c.clause);
  const notes = form.rules.filter((r) => !form.clauses.includes(r.clauseId.toLowerCase())).map((r) => `A rule names the clause "${r.clauseId}", which this form does not have.`);

  // Then the value for each blank, with where it came from.
  const locale = input.dateLocale ?? "en-US";
  if (!Intl.DateTimeFormat.supportedLocalesOf([locale]).length) throw new Error(`"${locale}" is not a date style this machine knows. Try en-US, en-GB, de-DE or fr-FR.`);
  const today = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(input.today ?? new Date());
  const values: Record<string, string> = {};
  const naming: Record<string, BlankNaming> = {};
  const pending = new Map<string, ReportRow>();
  const cleared = new Set<string>();
  const pictureMarks: Record<string, { picture: Picture; widthMm: number }> = {};
  /** Values for header and footer parts, by the part's name in the file. */
  const partValues: Record<string, Record<string, string>> = {};
  const rows: ReportRow[] = form.blanks.map((b) => {
    const base = { blank: b.id, label: b.label, line: b.line };
    const link = form.map[b.id];
    const out = (b.clauses ?? (b.clause ? [b.clause] : [])).find((c) => !include.includes(c));
    if (out) return { ...base, state: "left_out", value: null, source: `The clause "${out}" was left out.`, problem: false };
    if (!link) return { ...base, state: "not_linked", value: null, source: "No link in the map.", problem: true };
    if (link.fill === "by_hand") return { ...base, state: "left", value: null, source: "Left to be written in by hand.", problem: false };
    if (link.fill === "signing") return { ...base, state: "left", value: null, source: link.signer ? `Left empty for signing by ${link.signer}.` : "Left empty for signing.", problem: false };
    if (link.fill === "image") {
      const named = String(record[link.field] ?? "").trim();
      const from = `${input.recordFrom}, field "${link.field}"`;
      if (!named) return { ...base, state: "missing", value: null, source: `${from} is empty.`, problem: true };
      if (b.where) return { ...base, state: "not_placed", value: null, source: from, note: "Not written: a picture can go in the body only, not a header or footer.", problem: true };
      const picture = pictureFromDataUri(named) ?? (input.pictures?.[named] ? readPicture(input.pictures[named]) : null);
      const shown = named.startsWith("data:") ? "a picture held in the record" : `"${named.slice(0, 60)}"`;
      if (!picture) return { ...base, state: "not_placed", value: null, source: from, note: `Not written: ${shown} is not a PNG or JPEG picture that was supplied.`, problem: true };
      const widthMm = link.widthMm ?? 40;
      const mark = `@@FORMFILL-PICTURE-${Object.keys(pictureMarks).length + 1}@@`;
      pictureMarks[mark] = { picture, widthMm };
      const row: ReportRow = { ...base, state: "filled", value: `[picture, ${widthMm} mm wide]`, source: `${from}: ${shown}`, problem: false };
      values[b.token] = mark; naming[b.token] = { part: b.part };
      pending.set(b.id, row);
      return row;
    }
    if (link.fill === "tick") {
      const got = valueOf(link, record, { recordFrom: input.recordFrom, today, locale, typed: input.typed, typedBy: input.typedBy, typedAt: input.today });
      const has = got.raw.trim(), from = got.from;
      const box = /^([\[(［（])[ _＿\u00a0\u3000]+([\])］）])$/.exec(b.part);
      if (!box) return { ...base, state: "not_placed", value: null, source: from, note: "Not written: this blank is not a tick box.", problem: true };
      if (!has) return { ...base, state: "missing", value: null, source: `${from} is empty, so the box could not be decided.`, problem: true };
      const yes = ticked(link, has);
      if (yes === null) return { ...base, state: "not_placed", value: null, source: from, note: `Not written: "${has}" is not a yes or a no. Link the box with a tick rule that names the value.`, problem: true };
      if (!yes) return { ...base, state: "left", value: null, source: `${from} is "${has}"; the box is ticked ${link.equals ? `when it is "${link.equals}"` : "when it says yes"}. Left unticked.`, problem: false };
      const mark = `${box[1]}x${box[2]}`;
      const row: ReportRow = { ...base, state: "filled", value: mark, source: `${from} is "${has}"`, problem: false };
      values[b.token] = mark; naming[b.token] = { part: b.part };
      pending.set(b.id, row);
      return row;
    }
    if (link.fill === "ignore") {
      // An empty table cell was given a line only so it could be read as a blank: marked as no blank, it goes back to empty.
      if (!b.where && b.part === EMPTY_CELL_LINE && b.token.includes("\n")) { values[b.token] = CLEARED; naming[b.token] = { part: b.part }; cleared.add(b.id); }
      return { ...base, state: "left", value: null, source: "Marked as not a blank; left as the form has it.", problem: false };
    }
    const got = valueOf(link, record, { recordFrom: input.recordFrom, today, locale, typed: input.typed, typedBy: input.typedBy, typedAt: input.today });
    const raw = got.raw;
    const source = got.from;
    if (!raw.trim()) return { ...base, state: "missing", value: null, source: `${source} is empty.`, problem: true };
    // A one-space box beside words is a tick box when the record says a plain yes or no, whichever way it was linked. A wide box, or any other value, takes the words.
    const tickBox = link.fill === "record" && !link.format && /^(?:\[[ \u00a0\u3000]\]|［[ \u00a0\u3000]］)$/.test(b.part);
    const yes = tickBox ? ticked(link, raw) : null;
    if (yes === false) return { ...base, state: "left", value: null, source: `${source} is "${raw.trim()}". Left unticked.`, problem: false };
    if (tickBox && yes) {
      const mark = b.part.startsWith("［") ? "［x］" : "[x]";
      const row: ReportRow = { ...base, state: "filled", value: mark, source: `${source} is "${raw.trim()}"`, problem: false };
      if (b.where) for (const part of b.where) ((partValues[part] ??= {})[b.token] = mark);
      else { values[b.token] = mark; naming[b.token] = { part: b.part }; }
      pending.set(b.id, row);
      return row;
    }
    const shaped = link.fill === "record" && link.format ? formatValue(raw, link.format, locale) : { value: raw };
    if (UNPRINTABLE.test(shaped.value)) return { ...base, state: "not_placed", value: null, source, note: "Not written: the value holds a control character or half a letter, which would make a file Word cannot open.", problem: true };
    const fit = fitValue(shaped.value, b);
    const said = [link.fill === "record" && link.format && !shaped.failed ? `written ${formatSaid(link.format)}; the record has "${raw.trim()}"` : "", shaped.failed ?? "", fit.note ?? ""].filter(Boolean).join("; ");
    // Wide brackets around a space are part of the sentence (age（　　）), so they stay around the value.
    const written = b.part.startsWith("（") ? `（${fit.value}）` : fit.value;
    const row: ReportRow = { ...base, state: "filled", value: fit.value, source, ...(said ? { note: said } : {}), problem: !!shaped.failed };
    if (b.where) for (const part of b.where) ((partValues[part] ??= {})[b.token] = written);
    else { values[b.token] = written; naming[b.token] = { part: b.part }; }
    pending.set(b.id, row);
    return row;
  });

  const ready = prepared(file);
  const expanded = form.repeats?.length ? expandRepeats(bodyXml(ready), record) : null;
  const result = fillDocx(expanded ? withBodyXml(ready, expanded.xml) : ready, values, include, form.blanks.filter((b) => !b.where).map((b) => b.token), undefined, naming);
  let filledFile = cleared.size ? withoutClearedMarks(result.buffer) : result.buffer;
  if (Object.keys(pictureMarks).length) filledFile = placePictures(filledFile, pictureMarks).buffer;
  if (bodyXml(filledFile).includes("<!--ffbox")) filledFile = withBodyXml(filledFile, boxesBack(bodyXml(filledFile)));
  const filledIn: Record<string, string[]> = {};
  for (const [part, vals] of Object.entries(partValues)) {
    const partNaming = Object.fromEntries(form.blanks.filter((b) => b.where?.includes(part) && vals[b.token] !== undefined).map((b) => [b.token, { part: b.part }]));
    const out = fillLetterheadPart(filledFile, part, vals, partNaming);
    filledFile = out.buffer;
    filledIn[part] = out.filled;
  }
  for (const [id, row] of pending) {
    const b = form.blanks.find((x) => x.id === id)!;
    const ok = b.where ? b.where.every((part) => filledIn[part]?.includes(b.token)) : result.filled.includes(b.token);
    if (ok) continue;
    const why = b.where ? "absent" : result.notTaken?.find((n) => n.token === b.token)?.why ?? "absent";
    Object.assign(row, { state: "not_placed", problem: true, note: `Not written: ${WHY_NOT[why]}.` });
  }

  // Counted from the page itself, not from the map.
  const stillBlankOnPage = printedBlanks(textOf(filledFile)).length + sideParts(filledFile).reduce((n, part) => n + printedBlanks(xmlToText(part.xml)).length, 0);
  const expected = rows.filter((r) => r.state !== "filled" && r.state !== "left_out" && !cleared.has(r.blank)).reduce((n, r) => n + (form.blanks.find((b) => b.id === r.blank)?.where?.length ?? 1), 0);
  if (stillBlankOnPage !== expected) notes.push(`The filled page shows ${stillBlankOnPage} printed blank${stillBlankOnPage === 1 ? "" : "s"}; this report accounts for ${expected}. Read the form.`);

  // Looked for on the filled page, so a choice inside a clause that was left out is not asked for. Read from the page as filled, so a line shows with its values in.
  const choicesStanding = choicesIn(textOf(filledFile));
  const reminders = (form.choices?.length ? choicesStanding : []).map((c) => `Choose one by hand and strike out the rest, on the line: "${c}".`);
  if (form.trackedChanges) reminders.unshift("This form had tracked changes. They were accepted for this copy: struck words are gone and added words are in. Check the wording is the one you mean.");
  const report = buildReport({ form: form.name, record: input.recordFrom, formHash: form.fileHash, mapHash: mapHashOf(form), madeAt: (input.today ?? new Date()).toISOString(), preview: !form.confirmedAt, rows, clauses: clauseRows, repeats: (expanded?.done ?? []).map((d) => ({ ...d, source: `${input.recordFrom}, field "${d.list}"` })), notes, reminders, stillBlankOnPage });
  return { docx: filledFile, report };
}
