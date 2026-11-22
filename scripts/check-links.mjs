// Check L5 of the quality standard for links to outside sites. Asks each address once, one at a time,
// sends nothing but the request, and does not read the page. Not in CI: outside sites come and go.
//   node scripts/check-links.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const files = execFileSync("git", ["ls-files", "*.md"], { encoding: "utf8" }).trim().split("\n");
const SKIP = /^https?:\/\/(?:localhost|127\.0\.0\.1|[^/]*\.example(?:\/|$)|(?:[\w-]+\.)*example\.(?:com|org|net)|\.\.\.)|github\.com\/ajayjetty\//;
const where = new Map();
for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/https?:\/\/[^\s)>\]"'`|]+/g)) {
  const u = m[0].replace(/[.,;:]+$/, "").replace(/#.*$/, "");
  if (u.length > 10 && !SKIP.test(u) && !u.includes("...") && !u.includes("{") && !u.includes("<")) { if (!where.has(u)) where.set(u, f); }
}
const ask = async (url, method) => { const r = await fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "link-check" } }); await r.body?.cancel(); return r.status; };
let dead = 0, unsure = 0, ok = 0;
for (const [url, file] of where) {
  let status;
  try { status = await ask(url, "HEAD"); if (status >= 400) status = await ask(url, "GET"); } catch (e) { status = e.cause?.code ?? e.name; }
  if (typeof status === "number" && status < 400) ok++;
  else if (status === 404 || status === 410 || status === "ENOTFOUND") { console.log(`DEAD ${status}  ${url}  (${file})`); dead++; }
  else { console.log(`could not tell (${status})  ${url}  (${file})`); unsure++; }
  await new Promise((r) => setTimeout(r, 200));
}
console.log(`${where.size} outside links: ${ok} answer, ${dead} dead, ${unsure} could not be told.`);
process.exit(dead ? 1 : 0);
