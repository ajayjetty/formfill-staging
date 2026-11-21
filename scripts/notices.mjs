// Writes THIRD_PARTY_NOTICES.md from what npm itself lists as shipped at run time.
//   node scripts/notices.mjs           write the file
//   node scripts/notices.mjs --check   fail if the file is out of date, or a licence is unknown or GPL-only
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const sbom = JSON.parse(execSync("npm sbom --sbom-format cyclonedx --omit dev", { stdio: ["ignore", "pipe", "ignore"] }).toString());
const rows = new Map();
for (const c of sbom.components) rows.set(`${c.name}@${c.version}`, [c.name, c.version, c.licenses?.[0]?.license?.id || c.licenses?.[0]?.expression || "unknown"]);
const list = [...rows.values()].sort((a, b) => a[0].localeCompare(b[0]));
const bad = list.filter(([, , l]) => l === "unknown" || (/GPL/.test(l) && !/\bOR\b/.test(l)));
const text = `# Third-party notices

What the published package depends on at run time, with each package's licence, as listed by \`npm sbom --omit dev\`. Written by \`npm run notices\`; a check in CI fails when it is out of date.

| Package | Version | Licence |
|---|---|---|
${list.map((r) => `| ${r.join(" | ")} |`).join("\n")}

Notes:

- \`pizzip\` is offered under MIT or GPL-3.0 at the user's choice. FormFill uses it under MIT.
- \`@napi-rs/canvas\` is an optional part of \`pdfjs-dist\`, installed for the machine's own system; FormFill does not call it.
- Each package's own licence text is in its folder under \`node_modules\` after an install.
`;
if (bad.length) { console.log(`Licence not compatible or unknown: ${bad.map((r) => r.join(" ")).join("; ")}`); process.exit(1); }
if (process.argv.includes("--check")) {
  // Optional packages differ by machine (one build per system), so the check compares names that are not system-specific.
  const names = (t) => [...t.matchAll(/^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)].map((m) => m.slice(1, 4).join(" ")).filter((r) => !/^@napi-rs\/canvas-/.test(r) && !r.startsWith("Package"));
  const have = names(readFileSync("THIRD_PARTY_NOTICES.md", "utf8")).join("\n"), want = names(text).join("\n");
  if (have !== want) { console.log("THIRD_PARTY_NOTICES.md is out of date. Run: npm run notices"); process.exit(1); }
  console.log(`${list.length} packages, every licence known and usable under MIT; the notices file is up to date.`);
} else { writeFileSync("THIRD_PARTY_NOTICES.md", text); console.log(`wrote THIRD_PARTY_NOTICES.md: ${list.length} packages`); }
