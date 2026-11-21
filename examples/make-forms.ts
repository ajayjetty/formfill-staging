/**
 * Writes the three example Word forms into examples/forms/. Everything in them is made up.
 *
 *   npm run examples
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLE_FORMS } from "../src/examples.js";

export * from "../src/examples.js";

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = join(dirname(fileURLToPath(import.meta.url)), "forms");
  mkdirSync(dir, { recursive: true });
  for (const f of EXAMPLE_FORMS) { writeFileSync(join(dir, f.file), f.make()); console.log(`wrote examples/forms/${f.file}`); }
}
