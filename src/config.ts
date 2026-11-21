/**
 * The one place settings and the builder's own model key are read.
 *
 * Put them in a file named `.env` in the folder you run FormFill from (copy `.env.example`), or set
 * them in your environment. Nothing else in the code reads process.env for a key.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

let loaded = false;
function loadEnvOnce(): void {
  if (loaded) return;
  loaded = true;
  const file = resolve(process.cwd(), ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}

/** FormFill's settings: the proposer and its key, where forms are kept, the port, and the webhook. */
export type Config = {
  /** "standin": no key, no network. "anthropic": your key, one call per proposal. */
  proposer: "standin" | "anthropic";
  apiKey: string | null;
  model: string;
  /** Where forms, maps and filled files are kept. */
  dataDir: string;
  port: number;
  /** Where to send word of fills and map changes, with the secret that signs each message. Null: nowhere. */
  webhook: { url: string; secret?: string } | null;
};

/** The settings, read once from the environment and a .env file in the folder FormFill is run from. */
export function config(): Config {
  loadEnvOnce();
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() || null;
  const want = (process.env.FORMFILL_PROPOSER ?? "auto").trim().toLowerCase();
  if (want === "anthropic" && !apiKey) throw new Error("FORMFILL_PROPOSER is set to anthropic but ANTHROPIC_API_KEY is empty. Put your key in .env, or set FORMFILL_PROPOSER=standin.");
  return {
    proposer: want === "standin" ? "standin" : want === "anthropic" || apiKey ? "anthropic" : "standin",
    apiKey,
    model: process.env.FORMFILL_MODEL?.trim() || "claude-opus-5-5",
    dataDir: resolve(process.cwd(), process.env.FORMFILL_DATA_DIR?.trim() || "formfill-data"),
    port: Number(process.env.FORMFILL_PORT) || 4173,
    webhook: process.env.FORMFILL_WEBHOOK_URL?.trim() ? { url: process.env.FORMFILL_WEBHOOK_URL.trim(), ...(process.env.FORMFILL_WEBHOOK_SECRET?.trim() ? { secret: process.env.FORMFILL_WEBHOOK_SECRET.trim() } : {}) } : null,
  };
}
