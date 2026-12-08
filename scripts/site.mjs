// The docs as a small website: every page of docs/ and the README, as plain HTML with nothing loaded from elsewhere.
//   npm run site        writes site/ (not committed); exits 1 when a link inside the docs leads nowhere
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, normalize } from "node:path";

const pages = ["README.md", "CHANGELOG.md", "KNOWN_ISSUES.md", "SECURITY.md", "UPGRADING.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
const out = (md) => (md === "README.md" ? "index.html" : `${basename(md, ".md").toLowerCase()}.html`);
const names = new Map(pages.map((p) => [p, out(p)]));
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/ /g, "-");
const broken = [], images = new Set();

/** One line's own marks: code, links, pictures, bold. Code is taken out first, so nothing inside it is read as a mark. */
function inline(text, page) {
  const kept = [];
  const keep = (html) => `\u0001${kept.push(html) - 1}\u0001`;
  const where = (to) => {
    if (/^(https?:|mailto:|#)/.test(to)) return to;
    const [path, hash] = to.split("#"), file = normalize(join(dirname(page), path));
    if (names.has(file)) return names.get(file) + (hash ? `#${hash}` : "");
    try { readFileSync(file); } catch (e) { if (e.code !== "EISDIR") broken.push(`${page} -> ${to}`); }
    return null; // a file of the repository that is not a page of the site: its words stay, without a link
  };
  return esc(text.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => { if (/^https?:/.test(src)) return alt; const file = normalize(join(dirname(page), src)); images.add(file); return keep(`<img src="${esc(basename(file))}" alt="${esc(alt)}">`); })
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, words, to) => { const href = where(to); return href ? keep(`<a href="${esc(href)}">`) + words + keep("</a>") : words; }))
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\u0001(\d+)\u0001/g, (_, n) => kept[n]);
}

function html(md, page) {
  const lines = md.split("\n"), done = [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, "|"), page));
  const item = /^(\s*)(?:[-*]|\d+\.) (.*)$/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], heading = /^(#{1,6}) (.*)$/.exec(line);
    if (/^\s*```/.test(line)) { const code = []; while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]); done.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`); }
    else if (heading) done.push(`<h${heading[1].length} id="${slug(heading[2].replace(/[`*]/g, ""))}">${inline(heading[2], page)}</h${heading[1].length}>`);
    else if (/^\|/.test(line) && /^\|[\s:|-]+\|$/.test(lines[i + 1] ?? "")) {
      const rows = []; const head = cells(line); i++;
      while (/^\|/.test(lines[i + 1] ?? "")) rows.push(cells(lines[++i]));
      done.push(`<div class="wide"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (item.test(line)) {
      const tag = /^\s*\d/.test(line) ? "ol" : "ul", items = [];
      const start = /^\s*(\d+)/.exec(line)?.[1];
      for (; i < lines.length && (item.test(lines[i]) || /^\s+\S/.test(lines[i])); i++) { const m = item.exec(lines[i]); if (m) items.push(m[2]); else items[items.length - 1] += ` ${lines[i].trim()}`; }
      i--;
      done.push(`<${tag}${tag === "ol" && start !== "1" ? ` start="${start}"` : ""}>${items.map((t) => `<li>${inline(t, page)}</li>`).join("")}</${tag}>`);
    } else if (/^\s*(<!--.*-->)?\s*$/.test(line)) continue;
    else { const text = [line]; while (lines[i + 1]?.trim() && !/^(#|\||\s*```|\s*[-*] |\s*\d+\. |<!--)/.test(lines[i + 1])) text.push(lines[++i]); done.push(`<p>${inline(text.join(" ").replace(/^> /, ""), page)}</p>`); }
  }
  return done.join("\n");
}

rmSync("site", { recursive: true, force: true });
mkdirSync("site");
const titles = new Map(pages.map((p) => [p, /^# (.*)$/m.exec(readFileSync(p, "utf8"))?.[1].replace(/[`*]/g, "") ?? p]));
const nav = pages.map((p) => `<li><a href="${names.get(p)}">${esc(titles.get(p))}</a></li>`).join("");
const style = `:root{color-scheme:light dark}body{font:17px/1.6 system-ui,sans-serif;max-width:820px;margin:0 auto;padding:24px 16px 80px;overflow-wrap:anywhere}pre{overflow-x:auto;padding:12px;border:1px solid #8885;border-radius:8px}code{font-size:.88em}.wide{overflow-x:auto}table{border-collapse:collapse;font-size:15px}th,td{text-align:left;vertical-align:top;padding:6px 10px;border-top:1px solid #8885}img{max-width:100%}`;
for (const p of pages) writeFileSync(`site/${names.get(p)}`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titles.get(p))}</title><style>${style}</style><body><details><summary>FormFill: all pages</summary><ul>${nav}</ul></details><main>${html(readFileSync(p, "utf8"), p)}</main></body></html>\n`);
for (const file of images) copyFileSync(file, `site/${basename(file)}`);
console.log(`${pages.length} pages written to site/${broken.length ? `; ${broken.length} links lead nowhere:\n${broken.join("\n")}` : ", every link inside them leads somewhere"}.`);
process.exit(broken.length ? 1 : 0);
