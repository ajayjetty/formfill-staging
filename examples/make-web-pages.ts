/**
 * Writes the made-up website's pages into examples/web/ as plain .html files, with a made-up record.
 *
 *   npm run examples:web
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WEB_PAGES, WEB_RECORD } from "../src/webexamples.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "web");
mkdirSync(dir, { recursive: true });
for (const [path, html] of Object.entries(WEB_PAGES)) { writeFileSync(join(dir, `${path.slice(1)}.html`), html); console.log(`wrote examples/web/${path.slice(1)}.html`); }
writeFileSync(join(dir, "people.json"), `${JSON.stringify([WEB_RECORD], null, 2)}\n`);
