/**
 * PDF forms that have fields (AcroForm): read the fields, fill them from a confirmed map, report.
 *
 * The same way of working as a Word form. Each field is a blank; a person confirms the map once; a
 * fill is plain code with a report of every field, its value and its source. No model is asked here.
 *
 * What is refused, in plain words: XFA forms (the library cannot read them), encrypted files, and a
 * value a field cannot take (not one of a list's options, longer than the field allows, or letters
 * the PDF's built-in font cannot print). A field with no value is left empty, never guessed.
 *
 * Every call to the PDF library is in this file, so the library can be changed in one place.
 */
import { mapHashOf } from "./audit.js";
import type { PDFDocument as PDFDocumentType, PDFField, PDFForm } from "pdf-lib";
import { fileHashOf } from "./hash.js";
import { formatSaid, formatValue } from "./format.js";
import type { Blank, Form, RecordRow } from "./model.js";
import { buildReport, type FillReport, type ReportRow } from "./report.js";
import { pageText, readFlatBlanks, type Ocr } from "./flatpdf.js";
import { pictureFromDataUri, readPicture } from "./image.js";
import { valueOf } from "./values.js";

const lib = () => import("pdf-lib");

/** Whether a file is a PDF, by its own first bytes. */
export const isPdf = (file: Buffer): boolean => file.subarray(0, 5).toString("latin1") === "%PDF-";

/** A field's name made readable: "applicant.full_name" reads "applicant full name". */
const readable = (name: string): string => name.replace(/[._\[\]-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();

async function open(file: Buffer): Promise<{ doc: PDFDocumentType; form: PDFForm }> {
  const { PDFDocument, PDFName, PDFDict } = await lib();
  let doc: PDFDocumentType;
  try { doc = await PDFDocument.load(file, { ignoreEncryption: true, updateMetadata: false }); }
  catch { throw new Error("That PDF could not be read. It may be damaged."); }
  if (doc.isEncrypted) throw new Error("That PDF is locked with a password or permissions. Save an unlocked copy and upload that.");
  // Looked for before the form is opened: the library silently strips XFA data the moment it opens a form.
  let acro: unknown;
  try { acro = doc.catalog.lookup(PDFName.of("AcroForm")); } catch { throw new Error("That PDF could not be read. It may be damaged."); }
  if (acro instanceof PDFDict && acro.has(PDFName.of("XFA"))) throw new Error("That PDF is an XFA form (made with Adobe LiveCycle). FormFill cannot read XFA forms; ask for a standard fillable PDF.");
  try { return { doc, form: doc.getForm() }; } catch { throw new Error("That PDF could not be read. It may be damaged."); }
}

type Kind = NonNullable<Blank["kind"]>;

async function kindOf(field: PDFField): Promise<Kind | null> {
  const { PDFTextField, PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFSignature } = await lib();
  if (field instanceof PDFTextField) return "text";
  if (field instanceof PDFCheckBox) return "checkbox";
  if (field instanceof PDFRadioGroup) return "radio";
  if (field instanceof PDFDropdown || field instanceof PDFOptionList) return "choice";
  if (field instanceof PDFSignature) return "signature";
  return null; // push buttons are not places to fill
}

const KIND_WORDS: Record<Kind, string> = { text: "text field", checkbox: "tick box", radio: "choose-one group", choice: "list", signature: "signature field", flat: "printed line", flatbox: "printed box", flatcomb: "row of letter boxes" };

/** What a PDF form holds: its fields in the file's own order, each as a blank. Push buttons and read-only fields are left out. */
export async function readPdfBlanks(file: Buffer): Promise<{ blanks: Blank[]; signed: boolean }> {
  const { doc, form } = await open(file);
  const { PDFName, PDFString, PDFHexString } = await lib();
  const pages = doc.getPages();
  const blanks: Blank[] = [];
  let signed = false;
  for (const field of form.getFields()) {
    const kind = await kindOf(field);
    if (!kind) continue;
    if (kind === "signature" && field.acroField.dict.has(PDFName.of("V"))) signed = true;
    if (field.isReadOnly()) continue;
    const name = field.getName();
    const tip = field.acroField.dict.lookup(PDFName.of("TU"));
    const tooltip = tip instanceof PDFString || tip instanceof PDFHexString ? tip.decodeText().trim() : "";
    const pageRef = field.acroField.getWidgets()[0]?.P();
    const page = pageRef ? pages.findIndex((p) => p.ref === pageRef) + 1 : 0;
    const options = "getOptions" in field ? (field as unknown as { getOptions(): string[] }).getOptions() : undefined;
    const maxLength = kind === "text" ? (field as unknown as { getMaxLength(): number | undefined }).getMaxLength() : undefined;
    blanks.push({
      id: `b${blanks.length + 1}`,
      token: name,
      part: name,
      label: tooltip || readable(name) || `Field ${blanks.length + 1}`,
      line: `${page ? `page ${page}, ` : ""}${KIND_WORDS[kind]} "${name}"${options?.length ? `: ${options.join(" / ")}` : ""}`,
      kind,
      ...(page ? { page } : {}),
      ...(options?.length ? { options } : {}),
      ...(maxLength ? { maxLength } : {}),
    });
  }
  return { blanks, signed };
}

/** A new form on file from a fillable PDF: read, nothing linked, not confirmed. */
export async function newPdfForm(file: Buffer, name: string, fileName = "form.pdf", opts: { ocr?: Ocr } = {}): Promise<Form> {
  let { blanks, signed } = await readPdfBlanks(file);
  let flat = false;
  let ocrPages: number[] = [];
  if (!blanks.length) {
    // No fields: look for blanks printed on the page itself.
    const read = await readFlatBlanks(file, opts.ocr);
    ocrPages = read.ocrPages;
    if (read.scannedPages.length && !read.blanks.length) throw new Error(`That PDF is a scan: page ${read.scannedPages.join(", ")} is a picture with no text to read. FormFill has no OCR built in; a builder can supply one (see docs/FLAT-PDFS.md).`);
    if (!read.blanks.length) throw new Error("That PDF has no fields and no printed blanks that could be found. Blanks drawn as graphics (ruled lines, boxes) are not found yet; lines of underscores or dots are.");
    blanks = read.blanks; flat = true; signed = false;
  }
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "form";
  return { id, name, fileName, fileHash: fileHashOf(file), kind: "pdf", ...(flat ? { flatPdf: true } : {}), ...(ocrPages.length ? { ocrPages } : {}), blanks, clauses: [], ...(signed ? { signedPdf: true } : {}), map: {}, rules: [], proposedBy: null, confirmedAt: null, createdAt: new Date().toISOString() };
}

const YES = ["yes", "y", "true", "x", "1", "on"];
const NO = ["no", "n", "false", "0", "off"];

/** What a PDF fill needs: the form, its file, one record, and where that record came from. */
export type PdfFillInput = {
  form: Form;
  file: Buffer;
  record: RecordRow;
  recordFrom: string;
  preview?: boolean;
  today?: Date;
  dateLocale?: string;
  typed?: Record<string, string>;
  typedBy?: string;
  /** Pictures a record may name (a signature), by the name the record uses. PNG or JPEG bytes. */
  pictures?: Record<string, Buffer>;
  /** Turn the fields into plain page content, so the result can no longer be edited as a form. */
  flatten?: boolean;
};

/** Fill a PDF form from one record. No model call: the map decides everything. */
export async function fillPdfForm(input: PdfFillInput): Promise<{ pdf: Buffer; report: FillReport }> {
  const { form, file, record } = input;
  if (fileHashOf(file) !== form.fileHash) throw new Error(`This is not the file "${form.name}" was read from. Upload it as a new form and confirm its map.`);
  if (!form.confirmedAt && !input.preview) throw new Error(`The map for "${form.name}" is not confirmed yet. Confirm it once, then fill.`);
  const locale = input.dateLocale ?? "en-US";
  if (!Intl.DateTimeFormat.supportedLocalesOf([locale]).length) throw new Error(`"${locale}" is not a date style this machine knows. Try en-US, en-GB, de-DE or fr-FR.`);
  const today = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(input.today ?? new Date());
  const { doc, form: pdf } = await open(file);
  const vctx = { recordFrom: input.recordFrom, today, locale, typed: input.typed, typedBy: input.typedBy, typedAt: input.today };

  const flatFont = await doc.embedFont((await lib()).StandardFonts.Helvetica);
  const rows: ReportRow[] = [];
  for (const b of form.blanks) {
    const base = { blank: b.id, label: b.label, line: b.line };
    const link = form.map[b.id];
    const kind = b.kind ?? "text";
    const put = (row: Omit<ReportRow, "blank" | "label" | "line">) => rows.push({ ...base, ...row });
    const refuse = (source: string, why: string) => put({ state: "not_placed", value: null, source, note: `Not written: ${why}`, problem: true });
    if (!link) { put({ state: "not_linked", value: null, source: "No link in the map.", problem: true }); continue; }
    if (link.fill === "by_hand") { put({ state: "left", value: null, source: "Left to be filled in by hand.", problem: false }); continue; }
    if (link.fill === "signing") { put({ state: "left", value: null, source: "Left empty for signing.", problem: false }); continue; }
    if (link.fill === "ignore") { put({ state: "left", value: null, source: "Marked as not a blank; left as the form has it.", problem: false }); continue; }
    if (link.fill === "image") {
      const fromI = `${input.recordFrom}, field "${link.field}"`;
      if (kind !== "flat" || !b.pos) { refuse(fromI, "a picture can be set on a printed line of a PDF with no fields, not into a field or a box."); continue; }
      const named = String(record[link.field] ?? "").trim();
      if (!named) { put({ state: "missing", value: null, source: `${fromI} is empty.`, problem: true }); continue; }
      const picture = pictureFromDataUri(named) ?? (input.pictures?.[named] ? readPicture(input.pictures[named]) : null);
      const shown = named.startsWith("data:") ? "a picture held in the record" : `"${named.slice(0, 60)}"`;
      if (!picture) { refuse(fromI, `${shown} is not a PNG or JPEG picture that was supplied.`); continue; }
      const page = doc.getPages()[(b.page ?? 1) - 1];
      // As wide as asked (40 mm unless the link says), never wider than the line; it stands on the line.
      const width = Math.min(b.pos.width, ((link.widthMm ?? 40) * 72) / 25.4);
      const height = width * (picture.height / Math.max(1, picture.width));
      const embedded = picture.kind === "png" ? await doc.embedPng(picture.bytes) : await doc.embedJpg(picture.bytes);
      page.drawImage(embedded, { x: b.pos.x, y: b.pos.y + 1, width, height });
      put({ state: "filled", value: `[picture, ${Math.round((width * 25.4) / 72)} mm wide]`, source: `${fromI}: ${shown}`, problem: false });
      continue;
    }
    if (kind === "signature") { refuse("The map", "a signature field is signed in a PDF reader, not filled. Mark it for signing."); continue; }
    if (kind === "flat" || kind === "flatbox" || kind === "flatcomb") {
      const gotF = valueOf(link, record, vctx);
      const fromF = gotF.from;
      const rawF = gotF.raw.trim();
      const page = doc.getPages()[(b.page ?? 1) - 1];
      if (!page || !b.pos) { refuse(fromF, "this blank's place on the page was not kept."); continue; }
      if (!rawF) { put({ state: "missing", value: null, source: `${fromF} is empty${kind === "flatbox" ? ", so the box could not be decided" : ""}.`, problem: true }); continue; }
      try {
        if (kind === "flatbox") {
          const low = rawF.toLowerCase();
          const yes = link.fill === "tick" && link.equals ? low === link.equals.toLowerCase() : YES.includes(low) ? true : NO.includes(low) || link.fill === "tick" ? false : null;
          if (yes === null) { refuse(fromF, `"${rawF}" is not a yes or a no. Link the box with a tick rule that names the value.`); continue; }
          if (!yes) { put({ state: "left", value: null, source: `${fromF} is "${rawF}". Left unticked.`, problem: false }); continue; }
          const size = b.pos.size;
          page.drawText("x", { x: b.pos.x + (b.pos.width - flatFont.widthOfTextAtSize("x", size)) / 2, y: b.pos.y, size, font: flatFont });
          put({ state: "filled", value: "ticked", source: `${fromF} is "${rawF}"`, problem: false });
          continue;
        }
        if (link.fill === "tick") { refuse(fromF, "a tick rule goes on a box, and this is a line."); continue; }
        if (kind === "flatcomb") {
          // One letter to a box, from the left. Spaces in the value take a box too; a value with more letters than boxes is refused.
          const letters = Array.from(link.fill === "record" && link.format ? formatValue(rawF, link.format, locale).value : rawF);
          const boxes = b.maxLength ?? 0;
          if (letters.length > boxes) { refuse(fromF, `"${rawF}" has ${letters.length} letters and there are ${boxes} boxes.`); continue; }
          const cell = b.pos.width / boxes;
          letters.forEach((ch, i) => { if (ch.trim()) page.drawText(ch, { x: b.pos!.x + cell * i + (cell - flatFont.widthOfTextAtSize(ch, b.pos!.size)) / 2, y: b.pos!.y, size: b.pos!.size, font: flatFont }); });
          put({ state: "filled", value: letters.join(""), source: fromF, note: `written one letter to a box (${letters.length} of ${boxes})`, problem: false });
          continue;
        }
        const shapedF = link.fill === "record" && link.format ? formatValue(rawF, link.format, locale) : { value: rawF };
        if (/[\r\n]/.test(shapedF.value)) { refuse(fromF, "a value with line breaks cannot be written on one printed line."); continue; }
        // The value is written on the line at the size of the words beside it, made smaller if it must be, and never below 6 points.
        let size = b.pos.size;
        while (size > 6 && flatFont.widthOfTextAtSize(shapedF.value, size) > b.pos.width - 2) size -= 0.5;
        if (flatFont.widthOfTextAtSize(shapedF.value, size) > b.pos.width - 2) { refuse(fromF, `"${shapedF.value}" is too long for its line, even in small print.`); continue; }
        page.drawText(shapedF.value, { x: b.pos.x + 1, y: b.pos.y + 1.5, size, font: flatFont });
        const notesF = [link.fill === "record" && link.format && !shapedF.failed ? `written ${formatSaid(link.format)}; the record has "${rawF}"` : shapedF.failed ?? "", size < b.pos.size ? `made smaller to fit its line (${size} point, the form prints ${b.pos.size})` : ""].filter(Boolean).join("; ");
        put({ state: "filled", value: shapedF.value, source: fromF, ...(notesF ? { note: notesF } : {}), problem: !!shapedF.failed });
      } catch (e) {
        refuse(fromF, `the page would not take it (${e instanceof Error ? e.message.split("\n")[0].slice(0, 120) : "unknown reason"}).`);
      }
      continue;
    }

    const got = valueOf(link, record, vctx);
    const from = got.from;
    const raw = got.raw.trim();

    try {
      if (kind === "checkbox") {
        const box = pdf.getCheckBox(b.token);
        if (!raw) { put({ state: "missing", value: null, source: `${from} is empty, so the box could not be decided.`, problem: true }); continue; }
        const low = raw.toLowerCase();
        const yes = link.fill === "tick" && link.equals ? low === link.equals.toLowerCase() : YES.includes(low) ? true : NO.includes(low) || link.fill === "tick" ? false : null;
        if (yes === null) { refuse(from, `"${raw}" is not a yes or a no. Link the box with a tick rule that names the value.`); continue; }
        if (yes) { box.check(); put({ state: "filled", value: "ticked", source: `${from} is "${raw}"`, problem: false }); }
        else { box.uncheck(); put({ state: "left", value: null, source: `${from} is "${raw}". Left unticked.`, problem: false }); }
        continue;
      }
      if (link.fill === "tick") { refuse(from, "a tick rule goes on a tick box, and this is not one."); continue; }
      if (!raw) { put({ state: "missing", value: null, source: `${from} is empty.`, problem: true }); continue; }
      const shaped = link.fill === "record" && link.format ? formatValue(raw, link.format, locale) : { value: raw };
      const note = link.fill === "record" && link.format && !shaped.failed ? `written ${formatSaid(link.format)}; the record has "${raw}"` : shaped.failed;
      if (kind === "text") {
        if (b.maxLength && shaped.value.length > b.maxLength) { refuse(from, `"${shaped.value}" is longer than the ${b.maxLength} letters this field allows.`); continue; }
        pdf.getTextField(b.token).setText(shaped.value);
        put({ state: "filled", value: shaped.value, source: from, ...(note ? { note } : {}), problem: !!shaped.failed });
        continue;
      }
      // A list or a choose-one group takes only one of its own options.
      const option = (b.options ?? []).find((o) => o.trim().toLowerCase() === shaped.value.toLowerCase());
      if (!option) { refuse(from, `"${shaped.value}" is not one of this field's options (${(b.options ?? []).join(", ")}).`); continue; }
      if (kind === "radio") pdf.getRadioGroup(b.token).select(option);
      else { const f = pdf.getField(b.token) as unknown as { select(v: string): void }; f.select(option); }
      put({ state: "filled", value: option, source: from, problem: false });
    } catch (e) {
      refuse(from, `the PDF would not take it (${e instanceof Error ? e.message.split("\n")[0].slice(0, 120) : "unknown reason"}).`);
    }
  }

  let bytes: Uint8Array;
  try {
    if (input.flatten) pdf.flatten();
    bytes = await doc.save({ updateFieldAppearances: true });
  } catch (e) {
    // The built-in font holds Western European letters only. Say which rows may be the cause; never write a file that hides the failure.
    throw new Error(`The filled PDF could not be written: ${e instanceof Error ? e.message.split("\n")[0] : "unknown reason"}. A value may hold letters the PDF's built-in font cannot print.`);
  }
  const out = Buffer.from(bytes);

  // Counted from the file itself: fields that take a value and still have none.
  const notes: string[] = [];
  let stillBlank = 0;
  if (form.flatPdf) {
    // A page's printed lines stay printed whether or not something was written on them, so this is counted from the report.
    stillBlank = rows.filter((r) => r.state !== "filled").length;
  } else if (!input.flatten) {
    const emptyAfter = await emptyFields(out);
    stillBlank = emptyAfter.length;
    const expected = rows.filter((r) => r.state !== "filled").map((r) => form.blanks.find((b) => b.id === r.blank)!).filter((b) => b.kind !== "checkbox" && b.kind !== "signature").length;
    if (stillBlank !== expected) notes.push(`The filled PDF has ${stillBlank} empty field${stillBlank === 1 ? "" : "s"}; this report accounts for ${expected}. Read the form.`);
  }
  const reminders = form.signedPdf ? ["This PDF carried a signature before it was filled. Filling changes the file, so that signature no longer covers it."] : [];
  if (form.ocrPages?.length) reminders.push(`Page ${form.ocrPages.join(", ")} is a scan, read by the OCR that was supplied. Where each value sits depends on how well it read the page: look at this copy.`);
  if (input.flatten) reminders.push("The fields were flattened: the result can no longer be edited as a form.");
  const report = buildReport({ form: form.name, record: input.recordFrom, formHash: form.fileHash, mapHash: mapHashOf(form), madeAt: (input.today ?? new Date()).toISOString(), preview: !form.confirmedAt, rows, clauses: [], repeats: [], notes, reminders, stillBlankOnPage: stillBlank });
  return { pdf: out, report };
}

/** The names of the fields of a PDF that take a value and have none. */
export async function emptyFields(file: Buffer): Promise<string[]> {
  const { form } = await open(file);
  const out: string[] = [];
  for (const field of form.getFields()) {
    const kind = await kindOf(field);
    if (!kind || kind === "checkbox" || kind === "signature" || field.isReadOnly()) continue;
    const f = field as unknown as { getText?(): string | undefined; getSelected?(): string | string[] | undefined };
    const value = kind === "text" ? f.getText?.() : f.getSelected?.();
    if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) out.push(field.getName());
  }
  return out;
}

/** The values a PDF's fields hold, by field name: for reading a filled file back. */
export async function pdfFieldValues(file: Buffer): Promise<Record<string, string | boolean>> {
  const { form } = await open(file);
  const out: Record<string, string | boolean> = {};
  for (const field of form.getFields()) {
    const kind = await kindOf(field);
    const f = field as unknown as { getText?(): string | undefined; getSelected?(): string | string[] | undefined; isChecked?(): boolean };
    if (kind === "text") out[field.getName()] = f.getText?.() ?? "";
    else if (kind === "checkbox") out[field.getName()] = !!f.isChecked?.();
    else if (kind === "radio" || kind === "choice") { const v = f.getSelected?.(); out[field.getName()] = Array.isArray(v) ? v.join(", ") : v ?? ""; }
  }
  return out;
}

/** One page of a PDF as the web screen draws it: its size, its words, and every blank's box. */
export type PageView = {
  page: number; width: number; height: number;
  /** The page's own words, each where it is printed. */
  words: Array<{ str: string; x: number; y: number; size: number }>;
  /** Every blank on this page, with its box. */
  blanks: Array<{ id: string; label: string; kind: string; x: number; y: number; width: number; height: number; byHand: boolean }>;
};

/** What the web screen needs to draw each page with its blanks outlined, so a person can see what was found before saying yes. */
export async function pdfPages(file: Buffer, form: Form): Promise<PageView[]> {
  const { doc, form: pdf } = await open(file);
  const text = await pageText(file);
  return doc.getPages().map((p, i) => {
    const { width, height } = p.getSize();
    const blanks: PageView["blanks"] = [];
    for (const b of form.blanks) {
      if ((b.page ?? 1) !== i + 1) continue;
      if (b.pos) { blanks.push({ id: b.id, label: b.label, kind: b.kind ?? "flat", x: b.pos.x, y: b.pos.y - 2, width: b.pos.width, height: b.pos.size + 3, byHand: !!b.byHand }); continue; }
      // The form on file was read from this very file, so its fields are in it; if one is not, that is a fault to be seen, not hidden.
      const rect = pdf.getField(b.token).acroField.getWidgets()[0]?.getRectangle();
      if (rect) blanks.push({ id: b.id, label: b.label, kind: b.kind ?? "text", x: rect.x, y: rect.y, width: rect.width, height: rect.height, byHand: false });
    }
    return { page: i + 1, width, height, words: (text[i]?.items ?? []).map((w) => ({ str: w.str, x: w.x, y: w.y, size: w.size })), blanks };
  });
}

const flatOnly = (form: Form) => { if (!form.flatPdf) throw new Error("Blanks can be drawn by hand only on a PDF with no fields."); };
const num = (v: unknown, what: string, min: number, max: number): number => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${what} is not a sensible number.`);
  return Math.round(n * 100) / 100;
};

/** A blank a person drew on the page: a line to write on, where the reader found none (a ruled line drawn as a graphic, say). Clears the yes. */
export function addFlatBlank(form: Form, at: { page: unknown; x: unknown; y: unknown; width: unknown; size?: unknown; label: unknown }): Form {
  flatOnly(form);
  const label = String(at.label ?? "").replace(/\s+/g, " ").trim();
  if (!label) throw new Error("Give the blank a name.");
  if (label.length > 80) throw new Error("A blank's name may be 80 letters at most.");
  const n = form.blanks.reduce((m, b) => Math.max(m, Number(b.id.slice(1)) || 0), 0) + 1;
  const page = num(at.page, "The page", 1, 5000);
  const blank: Blank = { id: `b${n}`, token: `page ${page} #${n}`, part: "", label, line: `page ${page}: drawn by hand`, kind: "flat", page, byHand: true,
    pos: { x: num(at.x, "The place", 0, 20000), y: num(at.y, "The place", 0, 20000), width: num(at.width, "The width", 10, 20000), size: num(at.size ?? 11, "The size", 5, 72) } };
  return { ...form, blanks: [...form.blanks, blank], confirmedAt: null };
}

/** Move or resize a blank on a PDF with no fields. Clears the yes. */
export function moveFlatBlank(form: Form, id: string, to: { x?: unknown; y?: unknown; width?: unknown }): Form {
  flatOnly(form);
  const b = form.blanks.find((x) => x.id === id);
  if (!b?.pos) throw new Error("There is no such blank on this form.");
  const pos = { ...b.pos, ...(to.x !== undefined ? { x: num(to.x, "The place", 0, 20000) } : {}), ...(to.y !== undefined ? { y: num(to.y, "The place", 0, 20000) } : {}), ...(to.width !== undefined ? { width: num(to.width, "The width", 10, 20000) } : {}) };
  return { ...form, blanks: form.blanks.map((x) => (x.id === id ? { ...x, pos } : x)), confirmedAt: null };
}

/** Take a blank off a PDF with no fields: one that is not a blank at all, or one drawn by mistake. Its link goes with it. Clears the yes. */
export function removeFlatBlank(form: Form, id: string): Form {
  flatOnly(form);
  if (!form.blanks.some((x) => x.id === id)) throw new Error("There is no such blank on this form.");
  const map = { ...form.map }; delete map[id];
  return { ...form, blanks: form.blanks.filter((x) => x.id !== id), map, confirmedAt: null };
}
