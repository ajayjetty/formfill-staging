/**
 * Runs the demo into this folder (examples/forms, examples/records, examples/out).
 *
 *   npm run demo
 */
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runDemo } from "../src/demo.js";

await runDemo(dirname(fileURLToPath(import.meta.url)));
