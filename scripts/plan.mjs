// The roadmap and the task list are kept in the owner's private plan, not in this repository.
// Where that plan's FormFill files are on this machine, when they are here at all.
import { existsSync } from "node:fs";
import { join } from "node:path";

/** The path of one file of the private plan (TASKS.md, ROADMAP.md), or null when the plan is not on this machine. */
export function planFile(name) {
  const dirs = [process.env.FORMFILL_PLAN_DIR, join("..", "OpenJetty-plan", "roadmaps", "FormFill"), join("..", "..", "OpenJetty-plan", "roadmaps", "FormFill")];
  return dirs.filter(Boolean).map((d) => join(d, name)).find((p) => existsSync(p)) ?? null;
}
