// Tick proven tasks in TASKS.md and refresh the task lines in STATUS.md.
//   node scripts/tick.mjs 1 2 3
import { readFileSync, writeFileSync } from "node:fs";
let tasks = readFileSync("TASKS.md", "utf8");
for (const n of process.argv.slice(2)) {
  const before = tasks;
  tasks = tasks.replace(`- [ ] **${n}.**`, `- [x] **${n}.**`);
  if (tasks === before) console.error(`task ${n}: not found or already ticked`);
}
writeFileSync("TASKS.md", tasks);
const done = [...tasks.matchAll(/^- \[x\] \*\*(\d+)\.\*\*/gm)].map((m) => m[1]);
const next = /^- \[ \] \*\*(\d+)\.\*\* (?!OWNER|BLOCKED)(.*?)\. \*Proof/m.exec(tasks);
const waiting = [...tasks.matchAll(/^- \[ \] \*\*(\d+)\.\*\* (?:OWNER|BLOCKED)/gm)].map((m) => Number(m[1])).filter((n) => !next || n < Number(next[1]));
const block = `## Tasks\n\n- Ticked: ${done.length} of 200 (${done.join(", ") || "none"}).\n- Waiting on the owner (or blocked behind an owner task) before this point: ${waiting.join(", ") || "none"}.\n- Next task for a build session: ${next ? `${next[1]}. ${next[2]}` : "none left"}.\n`;
let status = readFileSync("STATUS.md", "utf8").replace(/^Updated: .*?\./m, `Updated: ${new Date().toISOString().slice(0, 10)}.`);
status = /## Tasks\n[\s\S]*?(?=\n## |$)/.test(status) ? status.replace(/## Tasks\n[\s\S]*?(?=\n## |$)/, block) : status.replace("## Rules for whoever continues", `${block}\n## Rules for whoever continues`);
writeFileSync("STATUS.md", status);
console.log(block);
