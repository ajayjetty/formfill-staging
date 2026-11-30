/**
 * PDFs with no fields: pages with printed lines to write on.
 *
 * Blanks are found by how the page prints them, with where each one sits: a run of three or more
 * underscores, a run of five or more dots, a pair of square brackets holding only spaces (a box to
 * tick), or three or more such boxes in a row (one letter to a box). The words
 * to its left on the same line (or the line above) name it. No model is asked.
 *
 * Limits, said plainly: only blanks printed as TEXT are found. A line or a box drawn as a graphic is
 * not found yet, and a scanned page (a picture of a form) has no text to read at all.
 */
import type { Blank } from "./model.js";

/** One piece of a page's text and where it is printed, in PDF points from the bottom left. */
export type Item = { str: string; x: number; y: number; width: number; size: number };

/**
 * A reader for pages that are pictures, supplied by the builder: given the file and a page number, it
 * returns the words it sees with where each sits (PDF points from the bottom left). FormFill has no
 * OCR of its own and never sends a page anywhere; whatever this function does is the builder's choice.
 */
export type Ocr = (page: { file: Buffer; page: number; width: number; height: number }) => Promise<Item[]> | Item[];

/** Three or more boxes in a row with nothing between them are one blank written a letter to a box. */
const BLANK_RUN = /(?:\[ \]){3,}|_{3,}|\.{5,}|\[ +\]/g;

/** Each page's text, as the pieces the PDF holds, with where each piece sits. Also whether any page is only a picture. */
export async function pageText(file: Buffer, ocr?: Ocr): Promise<Array<{ page: number; items: Item[]; pictureOnly: boolean; readByOcr?: boolean }>> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(file), useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const out: Array<{ page: number; items: Item[]; pictureOnly: boolean; readByOcr?: boolean }> = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const all = (content.items as Array<{ str?: string; transform?: number[]; width?: number; height?: number }>).filter((i) => typeof i.str === "string" && i.str.trim() && i.transform);
      // Words printed sideways or on a slant: a value written level on them would land in the wrong place. Refused, never misplaced.
      if (all.some((i) => Math.abs(i.transform![1]!) > 0.01 && /(?:\[ \]){3,}|_{3,}|\.{5,}|\[ +\]/.test(i.str!))) throw new Error(`Page ${n} of this PDF has blanks printed sideways or on a slant, which FormFill cannot fill yet. Turn the page upright and save it again.`);
      const items = all
        .map((i) => ({ str: i.str!, x: i.transform![4], y: i.transform![5], width: i.width ?? 0, size: i.height || Math.abs(i.transform![3]) || 10 }));
      let pictureOnly = false;
      if (!items.length) {
        const ops = await page.getOperatorList();
        pictureOnly = ops.fnArray.some((f: number) => f === pdfjs.OPS.paintImageXObject || f === pdfjs.OPS.paintInlineImageXObject);
      }
      if (pictureOnly && ocr) {
        const view = page.getViewport({ scale: 1 });
        const seen = (await ocr({ file, page: n, width: view.width, height: view.height })).filter((i) => i && typeof i.str === "string" && i.str.trim() && [i.x, i.y, i.width, i.size].every(Number.isFinite));
        if (seen.length) { out.push({ page: n, items: seen, pictureOnly: false, readByOcr: true }); continue; }
      }
      out.push({ page: n, items, pictureOnly });
    }
    return out;
  } finally {
    await task.destroy();
  }
}

/** How wide a text is in Helvetica, in thousandths of its size: enough to place a run inside a piece of text of any similar font. */
function relativeWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === "_" ? 556 : ch === "." || ch === "," || ch === ":" || ch === ";" || ch === " " || ch === "[" || ch === "]" || ch === "i" || ch === "l" || ch === "I" || ch === "!" ? 278 : /[A-Zmw]/.test(ch) ? 700 : 520;
  return w;
}

/** The printed blanks of a flat PDF, each with its page and place. Empty when the pages hold none. */
export async function readFlatBlanks(file: Buffer, ocr?: Ocr): Promise<{ blanks: Blank[]; scannedPages: number[]; ocrPages: number[] }> {
  const pages = await pageText(file, ocr);
  const blanks: Blank[] = [];
  for (const { page, items } of pages) {
    // Lines: pieces at the same height, read left to right; pages read top to bottom.
    const lines: Item[][] = [];
    for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const line = lines.find((l) => Math.abs(l[0].y - item.y) < 2);
      if (line) line.push(item); else lines.push([item]);
    }
    lines.forEach((line, lineNo) => {
      line.sort((a, b) => a.x - b.x);
      const lineText = line.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
      let before = "";
      for (const item of line) {
        const total = relativeWidth(item.str) || 1;
        let last = 0;
        for (const m of item.str.matchAll(BLANK_RUN)) {
          const lead = item.str.slice(0, m.index!);
          const x = item.x + item.width * (relativeWidth(lead) / total);
          const width = item.width * (relativeWidth(m[0]) / total);
          const words = `${before} ${item.str.slice(last, m.index!)}`.replace(BLANK_RUN, " ").replace(/[\s:]+$/, "").replace(/\s+/g, " ").trim();
          const above = lineNo > 0 ? lines[lineNo - 1].map((i) => i.str).join(" ").replace(BLANK_RUN, " ").replace(/\s+/g, " ").trim() : "";
          const comb = /^(?:\[ \]){3,}$/.test(m[0]);
          const box = !comb && m[0].startsWith("[");
          blanks.push({
            id: `b${blanks.length + 1}`,
            token: `page ${page} #${blanks.length + 1}`,
            part: m[0],
            label: (words || above || `Blank ${blanks.length + 1}`).slice(-80),
            line: `page ${page}: ${lineText.length > 90 ? `${lineText.slice(0, 87)}...` : lineText}`,
            kind: comb ? "flatcomb" : box ? "flatbox" : "flat",
            ...(comb ? { maxLength: m[0].length / 3 } : {}),
            page,
            pos: { x: Math.round(x * 100) / 100, y: Math.round(item.y * 100) / 100, width: Math.round(width * 100) / 100, size: Math.round(item.size * 100) / 100 },
          });
          last = m.index! + m[0].length;
          before = "";
        }
        before = `${before} ${item.str.slice(last)}`;
      }
    });
  }
  return { blanks, scannedPages: pages.filter((p) => p.pictureOnly).map((p) => p.page), ocrPages: pages.filter((p) => p.readByOcr).map((p) => p.page) };
}
