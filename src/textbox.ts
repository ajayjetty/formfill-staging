/**
 * Word keeps a text box twice: once for itself (mc:Choice) and once for very old readers
 * (mc:Fallback). Reading both would find every blank in the box twice, and filling one would leave
 * the other unfilled. The old copy is taken out when the box has text, so there is one box to read
 * and fill. A fallback with no text in it (a plain picture) is left alone.
 */
import PizZip from "pizzip";

const FALLBACK = /(<mc:Choice\b(?:(?!<\/mc:AlternateContent>)[\s\S])*?<w:txbxContent\b(?:(?!<\/mc:AlternateContent>)[\s\S])*?<\/mc:Choice>\s*)<mc:Fallback\b[^>]*>(?:(?!<\/mc:Fallback>)[\s\S])*<w:txbxContent\b(?:(?!<\/mc:Fallback>)[\s\S])*<\/mc:Fallback>/g;

/** A Word file with one copy of each text box. The same bytes when it has none to take out. */
export function withOneCopyOfTextBoxes(file: Buffer): Buffer {
  const zip = new PizZip(file);
  let had = false;
  for (const part of zip.file(/^word\/(?:document|(?:header|footer)\d*|footnotes|endnotes)\.xml$/)) {
    const xml = part.asText();
    if (!xml.includes("<mc:Fallback")) continue;
    const out = xml.replace(FALLBACK, "$1");
    if (out === xml) continue;
    zip.file(part.name, out);
    had = true;
  }
  return had ? (zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer) : file;
}

/*
 * A text box sits inside a paragraph and holds paragraphs of its own. Read in place, the words before
 * the box run into the box's first line. So while a form is read or filled the body's boxes are set
 * after the body's own paragraphs, each between two comments, and put back into their frames at the end.
 */
const BOX = /<w:txbxContent>((?:(?!<\/?w:txbxContent)[\s\S])*)<\/w:txbxContent>/g;

/** Body XML with each text box's words set at the end of the body. */
export function boxesOut(xml: string): string {
  const inners: string[] = [];
  const held = xml.replace(BOX, (_m, inner: string) => { inners.push(inner); return `<w:txbxContent><!--ffbox:${inners.length - 1}--></w:txbxContent>`; });
  if (!inners.length) return xml;
  const tail = inners.map((inner, n) => `<!--ffbox-in:${n}-->${inner}<!--ffbox-end:${n}-->`).join("");
  // The last section's settings must stay the last thing in the body.
  const at = /<w:sectPr\b(?:(?!<w:p\b)[\s\S])*<\/w:body>\s*<\/w:document>\s*$|<\/w:body>/.exec(held)!.index;
  return held.slice(0, at) + tail + held.slice(at);
}

/** The reverse of `boxesOut`: each box's words, filled or not, back in its frame. A box whose frame went with a clause goes too. */
export function boxesBack(xml: string): string {
  const inners = new Map<string, string>();
  const without = xml.replace(/<!--ffbox-in:(\d+)-->([\s\S]*?)<!--ffbox-end:\1-->/g, (_m, n: string, inner: string) => { inners.set(n, inner); return ""; });
  return without.replace(/<!--ffbox:(\d+)-->/g, (_m, n: string) => inners.get(n) ?? "<w:p/>");
}
