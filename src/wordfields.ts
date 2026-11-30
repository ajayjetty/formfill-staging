/**
 * Word's own ways of marking a place to fill, turned into printed blanks so the rest of FormFill
 * treats them like any other:
 *
 *   content controls   <w:sdt> with an alias or a tag            becomes {alias}
 *   legacy form fields  a FORMTEXT field with a name              becomes {name}
 *   mail-merge fields   a MERGEFIELD, complex or simple           becomes {field name}
 *
 * The name is the one the form's author gave in Word. Drop-down lists, check-box controls and every
 * other kind of field (page numbers, dates, cross-references) are left exactly as they are.
 * In the filled file the control or field is gone and plain text stands in its place.
 *
 * Written from the file format's specification and tested on markup built to it.
 */
import PizZip from "pizzip";

const PARA = /<w:p\b(?:[^>]*[^/>])?>[\s\S]*?<\/w:p>/g;
const RUN = /<w:r\b(?:(?!<w:r\b)[\s\S])*?<\/w:r>/g;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
/** A name fit to stand inside braces as a blank: no braces or line breaks, sixty letters at most. */
const blankName = (raw: string): string => unesc(raw).replace(/[{}<>\n\r\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const rPrOf = (run: string): string => /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? "";
const asRun = (name: string, rPr: string): string => `<w:r>${rPr}<w:t xml:space="preserve">{${esc(name)}}</w:t></w:r>`;

/** Complex fields (begin ... instruction ... separate ... result ... end) that are form or merge fields, within one paragraph. */
function complexFields(para: string): string {
  const runs = Array.from(para.matchAll(RUN), (m) => ({ at: m.index!, xml: m[0] }));
  let out = para;
  // From the end back, so earlier places do not move.
  for (let i = runs.length - 1; i >= 0; i--) {
    if (!/w:fldCharType="end"/.test(runs[i].xml)) continue;
    let begin = -1;
    for (let j = i - 1; j >= 0; j--) {
      if (/w:fldCharType="end"/.test(runs[j].xml)) break; // a field inside a field: left alone
      if (/w:fldCharType="begin"/.test(runs[j].xml)) { begin = j; break; }
    }
    if (begin < 0) continue;
    const span = runs.slice(begin, i + 1);
    const instr = unesc(span.map((r) => Array.from(r.xml.matchAll(/<w:instrText[^>]*>([\s\S]*?)<\/w:instrText>/g), (m) => m[1]).join("")).join("")).trim();
    const merge = /^MERGEFIELD\s+(?:"([^"]+)"|(\S+))/i.exec(instr);
    const formText = /^FORMTEXT\b/i.test(instr);
    if (!merge && !formText) { i = begin; continue; }
    const named = merge ? (merge[1] ?? merge[2]) : /<w:ffData>[\s\S]*?<w:name w:val="([^"]*)"/.exec(span[0].xml)?.[1] ?? "";
    const name = blankName(named);
    if (!name) { i = begin; continue; }
    const sepAt = span.findIndex((r) => /w:fldCharType="separate"/.test(r.xml));
    const resultRun = sepAt >= 0 ? span.slice(sepAt + 1, -1).find((r) => /<w:t[\s>]/.test(r.xml)) : undefined;
    const from = span[0].at, to = span[span.length - 1].at + span[span.length - 1].xml.length;
    out = out.slice(0, from) + asRun(name, rPrOf(resultRun?.xml ?? span[0].xml)) + out.slice(to);
    i = begin;
  }
  return out;
}

/** One part's XML with its content controls, form fields and merge fields written as printed blanks. */
function wordFieldsAsBlanks(xml: string): string {
  if (!/<w:sdt\b|w:fldChar|<w:fldSimple\b/.test(xml)) return xml;
  let out = xml;
  // Simple merge fields.
  out = out.replace(/<w:fldSimple\b[^>]*w:instr="([^"]*)"[^>]*>([\s\S]*?)<\/w:fldSimple>/g, (all, instr: string, inner: string) => {
    const m = /^\s*MERGEFIELD\s+(?:"([^"]+)"|(\S+))/i.exec(unesc(instr));
    const name = m ? blankName(m[1] ?? m[2]) : "";
    return name ? asRun(name, rPrOf(inner)) : all;
  });
  // Complex fields, paragraph by paragraph.
  out = out.replace(PARA, (para) => (para.includes("w:fldChar") ? complexFields(para) : para));
  // Content controls with a name, innermost first. Lists, check boxes and pictures are not text to fill.
  const SDT = /<w:sdt>((?:(?!<w:sdt>)[\s\S])*?)<\/w:sdt>/g;
  for (let pass = 0; pass < 5; pass++) {
    const before = out;
    out = out.replace(SDT, (all, inner: string) => {
      const pr = /<w:sdtPr>[\s\S]*?<\/w:sdtPr>/.exec(inner)?.[0] ?? "";
      const content = /<w:sdtContent>([\s\S]*)<\/w:sdtContent>/.exec(inner)?.[1];
      if (content === undefined) return all;
      const unwrapped = content;
      if (/<w:dropDownList|<w:comboBox|<w14:checkbox|<w:picture|<w:docPartObj|<w:docPartList/.test(pr)) return `\u0001${all.slice(1)}`; // marked as seen, left as it is
      const name = blankName(/<w:alias w:val="([^"]*)"/.exec(pr)?.[1] || /<w:tag w:val="([^"]*)"/.exec(pr)?.[1] || "");
      if (!name) return unwrapped;
      // A control around several paragraphs, a table or other blanks is a part of the form, not one blank: its words stay.
      if ((content.match(/<w:p[\s>]/g) ?? []).length > 1 || /<w:tbl[\s>]/.test(content) || /\{[^{}<>]+\}|_{3,}/.test(content.replace(/<[^>]*>/g, ""))) return unwrapped;
      const first = /<w:r\b(?:(?!<w:r\b)[\s\S])*?<w:t[\s>][\s\S]*?<\/w:r>/.exec(content)?.[0];
      const run = asRun(name, rPrOf(first ?? ""));
      // A control that holds whole paragraphs keeps its first paragraph's own properties around the one run.
      if (/<w:p[\s>]/.test(content)) {
        const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(content)?.[0] ?? "";
        return `<w:p>${pPr}${run}</w:p>`;
      }
      return run;
    });
    if (out === before) break;
  }
  return out.replace(/\u0001w:sdt>/g, "<w:sdt>");
}

/** A whole Word file with every part's own fields written as printed blanks. The same bytes when it has none. */
export function withWordFieldsAsBlanks(file: Buffer): Buffer {
  const zip = new PizZip(file);
  let changed = false;
  for (const part of zip.file(/^word\/(?:document|(?:header|footer)\d*|footnotes|endnotes)\.xml$/)) {
    const xml = part.asText();
    const next = wordFieldsAsBlanks(xml);
    if (next !== xml) { zip.file(part.name, next); changed = true; }
  }
  return changed ? (zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer) : file;
}
