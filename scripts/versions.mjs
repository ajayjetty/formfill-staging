// Progress by version, worked out from TASKS.md and quality/EVIDENCE.md. Nothing here is typed by hand.
//   node scripts/versions.mjs           print it, and fail if the blocks in VERSIONS.md and STATUS.md are out of date
//   node scripts/versions.mjs --write   rewrite those blocks
import { readFileSync, writeFileSync } from "node:fs";

export const VERSIONS = [
  { v: "V1", tag: "v0.1.0", months: "December 2026", from: 1, to: 20, level: 2 },
  { v: "V2", tag: "v0.2.0", months: "January to March 2027", from: 21, to: 71, level: 2 },
  { v: "V3", tag: "v0.3.0", months: "April to August 2027", from: 72, to: 153, level: 2 },
  { v: "V4", tag: "v1.0.0", months: "September to November 2027", from: 154, to: 200, level: 3 },
];
// Who can move a check that is not a pass: the build session, the owner, or a key for a real model.
const NEEDS = {
  A3: "owner: a yes to run `knip` on the build machine", A4: "owner: the decision in QUALITY-AUDIT.md", A7: "owner: agree that a data folder on disk is by design, or ask for a database",
  C5: "owner: a word list kept outside the repo (with H4)", C6: "key", D2: "key", D3: "owner: there are no users yet; agree it starts at release",
  D4: "key", D7: "key", E3: "key", F1: "key", F7: "key", H1: "owner: a yes to install and run `gitleaks`", H4: "owner: the word list and the sweep",
  J1: "owner: agree that a command or library call has no request to name", J2: "owner: a price to record, or agree that size and time are enough until one is set", J3: "key: the cost and time of a model call",
  K1: "passes at the first release: there is nothing older to migrate from", K2: "passes at the first release: there is no release to upgrade from", K5: "passes at the first release: there is no release to roll back", L5: "owner: a yes to run a link checker that goes online", L6: "owner: a maintainer's name",
  M1: "owner: a yes to install and run an accessibility checker", N3: "owner: read KNOWN_ISSUES.md",
};

const tasks = [...readFileSync("TASKS.md", "utf8").matchAll(/^- \[(x| )\] \*\*(\d+)\.\*\* (.*)$/gm)].map((m) => ({ n: Number(m[2]), done: m[1] === "x", text: m[3] }));
const checks = [...readFileSync("quality/EVIDENCE.md", "utf8").matchAll(/^\| ([A-N]\d) \| (\d) \| (PASS|PART|FAIL|N\/A) \|/gm)].map((m) => ({ id: m[1], level: Number(m[2]), status: m[3] }));
const level = (n) => { const c = checks.filter((x) => x.level <= n); return { all: c.length, pass: c.filter((x) => x.status === "PASS").length, na: c.filter((x) => x.status === "N/A").length, open: c.filter((x) => x.status === "PART" || x.status === "FAIL") }; };

let gateOpen = false; // a version cannot pass while the one before it has not
const rows = VERSIONS.map((ver) => {
  const mine = tasks.filter((t) => t.n >= ver.from && t.n <= ver.to);
  const done = mine.filter((t) => t.done).length, q = level(ver.level);
  const passed = !gateOpen && done === mine.length && q.open.length === 0;
  const current = !gateOpen && !passed;
  if (!passed) gateOpen = true;
  return { ...ver, total: mine.length, done, open: mine.filter((t) => !t.done), q, passed, current };
});
const current = rows.find((r) => r.current);

const table = ["| Version | Tasks | Ticked | Counts? | Quality level asked | Checks passing | Gate |", "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| **${r.v}** (${r.months}) | ${r.from} to ${r.to} | ${r.done} of ${r.total} | ${r.passed || r.current ? "yes" : "no: early, re-verify at this version"} | ${r.level} | ${r.q.pass} of ${r.q.all - r.q.na}${r.q.na ? ` (${r.q.na} set aside as not applying, owner to agree)` : ""} | ${r.passed ? `PASSED, tagged ${r.tag}` : r.current ? "**NOT PASSED: this is the version being worked on**" : "not started: waits for the version before it"} |`)].join("\n");
const by = (who) => current.q.open.filter((c) => (NEEDS[c.id] ?? "").startsWith(who));
const list = (cs) => cs.length ? cs.map((c) => `| ${c.id} | ${c.level} | ${c.status === "PART" ? "part" : "fails"} | ${NEEDS[c.id].replace(/^(owner|key|build session): ?/, "") || "work in this repo"} |`).join("\n") : "| none | | | |";
const unassigned = current ? current.q.open.filter((c) => !NEEDS[c.id]) : [];
if (unassigned.length) { console.log(`No owner named for: ${unassigned.map((c) => c.id).join(", ")}. Add them to NEEDS in scripts/versions.mjs.`); process.exit(1); }
const head = "| Check | Level | Stands | What it waits for |\n|---|---|---|---|\n";
const gate = current ? [
  `**${current.v} has not passed its gate.** ${current.done} of ${current.total} tasks are ticked, and ${current.q.open.length} of the ${current.q.all - current.q.na} quality checks it needs are not yet a pass.`, "",
  `Open tasks of ${current.v} (each is a gate item, none is skipped):`, "", ...current.open.map((t) => `- **${t.n}.** ${t.text.replace(/ \*Proof:\*.*$/, "")}`), "",
  "Quality checks the build session can still move:", "", head + list(by("build session")), "",
  "Quality checks that wait for the owner, or for the first release:", "", head + list([...by("owner"), ...by("passes")]), "",
  "Quality checks that wait for a key to a real model (task 12):", "", head + list(by("key")),
].join("\n") : "Every version has passed its gate.";
const short = current ? `Working on **${current.v}** only. Its gate is not passed: ${current.open.length} of its tasks are open (${current.open.map((t) => t.n).join(", ")}; all need the owner or a key) and ${current.q.open.length} quality checks are not yet a pass (${by("build session").length} the build session can move, ${by("owner").length + by("passes").length} wait for the owner, ${by("key").length} wait for a key). No task of a later version is worked on until it passes. Ticks in later versions are early: the code stays, the ticks do not count until re-verified at that version. See [VERSIONS.md](VERSIONS.md).` : "Every version has passed.";

const fill = (file, name, body) => { const doc = readFileSync(file, "utf8"); const re = new RegExp(`<!-- ${name}:start -->[\\s\\S]*<!-- ${name}:end -->`); if (!re.test(doc)) throw new Error(`${file} has no ${name} block`); return doc.replace(re, `<!-- ${name}:start -->\n${body}\n<!-- ${name}:end -->`); };
const next = { "VERSIONS.md": fill("VERSIONS.md", "progress", table).replace(/<!-- gate:start -->[\s\S]*<!-- gate:end -->/, `<!-- gate:start -->\n${gate}\n<!-- gate:end -->`), "STATUS.md": fill("STATUS.md", "versions", `${table}\n\n${short}`) };
let stale = 0;
for (const [file, text] of Object.entries(next)) {
  if (process.argv.includes("--write")) writeFileSync(file, text);
  else if (readFileSync(file, "utf8") !== text) { console.log(`${file} is out of date. Run: npm run versions -- --write`); stale++; }
}
console.log(table + "\n\n" + short.replace(/\*\*/g, ""));
process.exit(stale ? 1 : 0);
