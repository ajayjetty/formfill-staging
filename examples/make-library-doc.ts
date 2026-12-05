/**
 * Writes docs/LIBRARY.md: every name the library exports, with the first sentence of its own comment.
 * Read from the source, so the page cannot list something that is not there.   npm run docs:library
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as lib from "../src/index.js";

const index = readFileSync("src/index.ts", "utf8");
type Entry = { name: string; from: string; kind: string; says: string };
const entries: Entry[] = [];
for (const m of index.matchAll(/export (type )?\{([^}]*)\} from "\.\/([\w]+)\.js";/g)) {
  const from = `src/${m[3]}.ts`;
  const source = readFileSync(from, "utf8");
  for (const raw of m[2].split(",").map((x) => x.trim()).filter(Boolean)) {
    const isType = !!m[1] || raw.startsWith("type ");
    const name = raw.replace(/^type /, "").split(" as ").pop()!.trim();
    const own = raw.replace(/^type /, "").split(" as ")[0].trim();
    // The comment straight above the declaration of this name.
    const decl = new RegExp(`(?:/\\*\\*((?:(?!\\*/)[\\s\\S])*)\\*/\\s*)?export (?:async )?(?:function\\*?|const|class|type|interface) ${own}\\b`).exec(source);
    const comment = (decl?.[1] ?? "").split("\n").map((l) => l.replace(/^\s*\*? ?/, "")).join(" ").replace(/\s+/g, " ").trim();
    const says = comment ? (/^(.*?[.:])(?: |$)/.exec(comment)?.[1] ?? comment).replace(/:$/, ".") : "";
    entries.push({ name, from, kind: isType ? "type" : typeof (lib as Record<string, unknown>)[name] === "function" ? (/^[A-Z]/.test(name) ? "class" : "function") : "value", says });
  }
}
const groups = new Map<string, Entry[]>();
for (const e of entries) groups.set(e.from, [...(groups.get(e.from) ?? []), e]);
const out = ["# The library, name by name", "", "Every name `formfill` exports, grouped by the file it lives in, with the first sentence of its own comment. Written by `npm run docs:library` from the source; a test fails if this page and the code disagree.", "",
  "Start with `docs/FOR-BUILDERS.md` for how the pieces fit. The lower-level Word engine is exported whole as `docx`.", ""];
for (const [from, list] of groups) {
  out.push(`## ${from}`, "", "| Name | Kind | What it is |", "|---|---|---|", ...list.map((e) => `| \`${e.name}\` | ${e.kind} | ${e.says.replace(/\|/g, "\\|") || "(no comment yet)"} |`), "");
}
writeFileSync("docs/LIBRARY.md", `${out.join("\n")}\n`);
console.log(`wrote docs/LIBRARY.md: ${entries.length} names from ${groups.size} files; ${entries.filter((e) => !e.says).length} without a comment`);
