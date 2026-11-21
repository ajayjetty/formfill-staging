// Proves the tests can fail (check C4 of the quality standard). Each entry breaks one line of the
// code on purpose, runs the test file that should catch it, and expects that file to go red. The
// source file is put back exactly as it was, whatever happens.
//   node scripts/break-check.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const BREAKS = [
  { what: "a value is written into the Word file without being made safe for XML", file: "src/docx.ts", find: "const valueXml = (value: string): string => escapeXml(value)", put: "const valueXml = (value: string): string => String(value)", test: "tests/docx.test.ts" },
  { what: "a form is filled although its map was never confirmed", file: "src/form.ts", find: "if (!form.confirmedAt && !input.preview) throw", put: "if (false) throw", test: "tests/form.test.ts" },
  { what: "a fill accepts a file that is not the one the map was confirmed on", file: "src/form.ts", find: "if (fileHashOf(file) !== form.fileHash) throw", put: "if (false) throw", test: "tests/form.test.ts" },
  { what: "a clause whose rule cannot be decided is quietly left out, as if the answer were no", file: "src/clauses.ts", find: "if (missing.length) {\n      undecided.push(", put: "if (false) {\n      undecided.push(", test: "tests/form.test.ts" },
  { what: "a password box on a web page is treated as an ordinary field", file: "src/web.ts", find: 'if (f.type === "password" ||', put: 'if (false && f.type === "password" ||', test: "tests/web.test.ts" },
  { what: "the code that types into a page treats a password box as an ordinary field", file: "src/inpage.ts", find: 'if (type === "password" ||', put: 'if (false && type === "password" ||', test: "tests/inpage.test.ts" },
  { what: "the code that types into a page stops re-checking the never-fill rules", file: "src/inpage.ts", find: "  const never = (el: Element): string | null => {\n", put: "  const never = (el: Element): string | null => {\n    if (el) return null;\n", test: "tests/inpage.test.ts" },
  { what: "a save from a stale copy overwrites someone else's change", file: "src/store.ts", find: "if (before && (before.rev ?? 0) !== (form.rev ?? 0)) throw new StaleForm(form.name);", put: "", test: "tests/audit.test.ts" },
  { what: "a hand-off goes ahead on a yes that was given for a different file", file: "src/handoff.ts", find: "if (input.approval.fileHash !== fileHash) throw", put: "if (false) throw", test: "tests/quality.test.ts" },
  { what: "an editor is allowed to confirm a map", file: "src/server.ts", find: '      need("confirmer");\n', put: "", test: "tests/auth.test.ts" },
];

let failures = 0;
for (const b of BREAKS) {
  const original = readFileSync(b.file, "utf8");
  if (!original.includes(b.find)) { console.log(`STALE   ${b.file}: the line to break was not found (${b.what})`); failures++; continue; }
  try {
    writeFileSync(b.file, original.replace(b.find, b.put));
    const run = spawnSync("node", ["--import", "tsx", "--test", b.test], { encoding: "utf8" });
    const red = /^# fail [1-9]/m.test(run.stdout);
    const named = /^not ok \d+ - (.*)$/m.exec(run.stdout)?.[1] ?? "";
    console.log(`${red ? "CAUGHT " : "MISSED "} ${b.what}\n         broke ${b.file}; ran ${b.test}; ${red ? `went red at: "${named.slice(0, 110)}"` : "STAYED GREEN"}`);
    if (!red) failures++;
  } finally {
    writeFileSync(b.file, original);
  }
}
console.log(`\n${BREAKS.length - failures} of ${BREAKS.length} deliberate breaks were caught by a test.`);
process.exit(failures ? 1 : 0);
