/**
 * Reading markup in one pass. A pattern that looks for a closing tag from every opening one takes time
 * that grows with the square of the file when the closing tags are missing: a small file made that way
 * could hold a server for hours. Nothing here looks at the same text twice.
 */

/** Whether a part of a Word file is whole XML: every tag closed, in order. Word always writes it so. */
export function wholeXml(xml: string): boolean {
  const open: string[] = [];
  for (let at = xml.indexOf("<"); at >= 0; at = xml.indexOf("<", at)) {
    const special = xml.startsWith("<!--", at) ? "-->" : xml.startsWith("<![CDATA[", at) ? "]]>" : xml.startsWith("<?", at) ? "?>" : xml.startsWith("<!", at) ? ">" : null;
    if (special) {
      const end = xml.indexOf(special, at + 2);
      if (end < 0) return false;
      at = end + special.length;
      continue;
    }
    // To the end of the tag. A ">" inside quotes is part of a value.
    let end = at + 1, quote = "";
    for (; end < xml.length; end++) {
      const ch = xml[end]!;
      if (quote) { if (ch === quote) quote = ""; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ">" || ch === "<") break;
    }
    if (xml[end] !== ">") return false;
    const closing = xml[at + 1] === "/";
    const name = /[^\s/>]*/.exec(xml.slice(at + (closing ? 2 : 1), Math.min(end, at + 200)))![0];
    if (closing) { if (open.pop() !== name) return false; }
    else if (xml[end - 1] !== "/") open.push(name);
    at = end + 1;
  }
  return open.length === 0;
}

/** One element of a web page: its tag, what its opening tag says, what is inside, and where it stands. */
type Element = { tag: string; attrs: string; inner: string; at: number; end: number };

/** Every element of these tags that stands outside another of them, in order. One that is never closed is passed over, unless `unclosed` says to keep it, with nothing inside. */
export function elements(html: string, tags: string[], unclosed: string[] = []): Element[] {
  const out: Element[] = [], never = new Set<string>(tags.filter((t) => t === "input"));
  const markup = html.slice(0, html.lastIndexOf(">") + 1); // nothing after the last ">" can be a tag
  const open = new RegExp(`<(${tags.join("|")})\\b([^>]*)>`, "gi");
  for (let m = open.exec(markup); m; m = open.exec(markup)) {
    const tag = m[1]!.toLowerCase(), from = open.lastIndex;
    let inner = "", end = from, found = false;
    if (!never.has(tag)) {
      const close = new RegExp(`</${tag}>`, "gi");
      close.lastIndex = from;
      const c = close.exec(html);
      if (c) { found = true; inner = html.slice(from, c.index); end = close.lastIndex; } else never.add(tag);
    }
    if (!found && !unclosed.includes(tag)) continue;
    out.push({ tag, attrs: m[2]!, inner, at: m.index, end });
    open.lastIndex = end;
  }
  return out;
}

/** The text with these parts replaced. */
export function without(html: string, parts: Array<{ at: number; end: number }>, put = ""): string {
  let out = "", at = 0;
  for (const p of parts) { out += html.slice(at, p.at) + put; at = p.end; }
  return out + html.slice(at);
}

/** Where the page's comments stand. */
export function comments(html: string): Array<{ at: number; end: number }> {
  const out: Array<{ at: number; end: number }> = [];
  for (let at = html.indexOf("<!--"); at >= 0; at = html.indexOf("<!--", at)) {
    const end = html.indexOf("-->", at + 4);
    if (end < 0) break;
    out.push({ at, end: end + 3 });
    at = end + 3;
  }
  return out;
}
