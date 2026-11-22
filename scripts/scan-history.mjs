// Check H1 of the quality standard, without an outside tool: reads every version of every file in the
// whole git history (all branches) and fails on anything shaped like a secret.
//   node scripts/scan-history.mjs
// Prints where a hit is, never the value. It knows the common key shapes below; it is narrower than a dedicated scanner.
import { execFileSync, spawnSync } from "node:child_process";
const RULES = [
  ["Anthropic key", /sk-ant-[A-Za-z0-9_-]{20,}/], ["OpenAI-style key", /\bsk-[A-Za-z0-9]{32,}/], ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{30,}/], ["GitHub fine-grained token", /github_pat_[A-Za-z0-9_]{30,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/], ["private key", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/], ["Slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,}/], ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Stripe live key", /\b[sr]k_live_[0-9a-zA-Z]{16,}/], ["signed token (JWT)", /\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{10,}\./], ["a real .env value", /^(?:ANTHROPIC_API_KEY|FORMFILL_WEBHOOK_SECRET)=\S{12,}/m],
];
const objects = execFileSync("git", ["rev-list", "--objects", "--all"], { encoding: "utf8", maxBuffer: 1 << 28 }).trim().split("\n").map((l) => { const at = l.indexOf(" "); return at < 0 ? [l, ""] : [l.slice(0, at), l.slice(at + 1)]; });
const kinds = spawnSync("git", ["cat-file", "--batch-check=%(objectname) %(objecttype)"], { input: objects.map((o) => o[0]).join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 28 }).stdout.trim().split("\n");
const blobs = objects.filter((_, i) => kinds[i].endsWith(" blob"));
let hits = 0;
for (const [id, path] of blobs) {
  const text = execFileSync("git", ["cat-file", "blob", id], { maxBuffer: 1 << 28 }).toString("latin1");
  for (const [name, re] of RULES) if (re.test(text)) { console.log(`${name}: ${path} (blob ${id.slice(0, 10)})`); hits++; }
}
const commits = execFileSync("git", ["rev-list", "--all", "--count"], { encoding: "utf8" }).trim();
console.log(`${commits} commits, ${blobs.length} file versions read, ${RULES.length} kinds of secret looked for: ${hits} found.`);
process.exit(hits ? 1 : 0);
