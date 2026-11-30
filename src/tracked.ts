/**
 * Tracked changes in a form are accepted before it is read or filled: what was struck is gone, what
 * was added stays, and the record of each change is dropped. A form with changes still pending would
 * otherwise print its deleted words in the filled copy.
 *
 * One limit: a tracked deletion of a paragraph mark (two paragraphs joined) is not applied; the two
 * paragraphs stay apart.
 */
import PizZip from "pizzip";

const HAS = /<w:(?:ins|del|moveFrom|moveTo)\b|<w:(?:rPr|pPr|tblPr|trPr|tcPr|sectPr)Change\b/;

/** Whether a part's XML carries tracked changes. */
const hasTrackedChanges = (xml: string): boolean => HAS.test(xml);

/** One part's XML with every tracked change accepted. */
function acceptTrackedChanges(xml: string): string {
  if (!HAS.test(xml)) return xml;
  return xml
    // A struck table row goes whole. Its own properties come straight after it opens.
    .replace(/<w:tr\b(?:[^>]*[^/>])?>(?:<w:tblPrEx>(?:(?!<\/w:tblPrEx>)[\s\S])*<\/w:tblPrEx>)?<w:trPr>(?:(?!<\/w:trPr>)[\s\S])*<w:del\b(?:(?!<\/w:trPr>)[\s\S])*<\/w:trPr>(?:(?!<w:tr\b)[\s\S])*?<\/w:tr>/g, "")
    // Struck or moved-away content goes, with its wrapper.
    .replace(/<w:(del|moveFrom)\b[^>]*\/>/g, "")
    .replace(/<w:(del|moveFrom)\b[^>]*>[\s\S]*?<\/w:\1>/g, "")
    // Added or moved-in content stays; only the wrapper goes.
    .replace(/<w:(?:ins|moveTo)\b[^>]*\/>/g, "")
    .replace(/<\/?w:(?:ins|moveTo)\b[^>]*>/g, "")
    // The markers of where a move started and ended.
    .replace(/<w:move(?:From|To)Range(?:Start|End)\b[^>]*\/>/g, "")
    // Records of what formatting used to be.
    .replace(/<w:(rPr|pPr|tblPr|trPr|tcPr|sectPr)Change\b[^>]*\/>/g, "")
    .replace(/<w:(rPr|pPr|tblPr|trPr|tcPr|sectPr)Change\b[^>]*>[\s\S]*?<\/w:\1Change>/g, "");
}

/** A whole Word file with its tracked changes accepted. The same bytes when it has none. */
export function withChangesAccepted(file: Buffer): { file: Buffer; had: boolean } {
  const zip = new PizZip(file);
  let had = false;
  for (const part of zip.file(/^word\/(?:document|(?:header|footer)\d*|footnotes|endnotes)\.xml$/)) {
    const xml = part.asText();
    if (!hasTrackedChanges(xml)) continue;
    zip.file(part.name, acceptTrackedChanges(xml));
    had = true;
  }
  return had ? { file: zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer, had } : { file, had };
}
