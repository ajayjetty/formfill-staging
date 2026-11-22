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

/**
 * Every other setting FormFill reads, each in its own small reader so that reading one never depends
 * on another being valid. This file is the only one that reads the environment for a named setting.
 * (Two readings elsewhere are of names the person chooses at the time: the variable named by
 * `--auth-env`, and FORMFILL_NEW_PASSWORD for the one command that adds an account.)
 */
export const SETTINGS = [
  "ANTHROPIC_API_KEY", "FORMFILL_PROPOSER", "FORMFILL_MODEL", "FORMFILL_DATA_DIR", "FORMFILL_PORT", "FORMFILL_HOST", "FORMFILL_ALLOWED_HOSTS",
  "FORMFILL_TWO_PERSON", "FORMFILL_USER", "FORMFILL_WEBHOOK_URL", "FORMFILL_WEBHOOK_SECRET", "FORMFILL_NEW_PASSWORD", "SOFFICE_PATH", "GOTENBERG_URL", "FORMFILL_PRICE_IN_PER_MTOK", "FORMFILL_PRICE_OUT_PER_MTOK",
] as const;

/** The PDF converter settings: a Gotenberg address, and where LibreOffice is when it is not in a usual place. */
export function pdfSettings(): { gotenbergUrl: string | null; sofficePath: string | null } {
  return { gotenbergUrl: process.env.GOTENBERG_URL?.trim() || null, sofficePath: process.env.SOFFICE_PATH?.trim() || null };
}

/** Where the web server listens, the extra names it answers to, and whether the two-person rule is on. */
export function serverSettings(): { host: string; allowedHosts: string[]; twoPerson: boolean } {
  loadEnvOnce();
  return {
    host: process.env.FORMFILL_HOST?.trim() || "127.0.0.1",
    allowedHosts: (process.env.FORMFILL_ALLOWED_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean),
    twoPerson: (process.env.FORMFILL_TWO_PERSON ?? "").toLowerCase() === "on",
  };
}

/**
 * What the operator pays per million tokens, when they have said. FormFill holds no price of its own:
 * with none set, a call's cost is shown as unknown. Used only to report; it never limits anything.
 */
export function modelPrices(): { inPerMillion: number; outPerMillion: number } | null {
  loadEnvOnce();
  const [i, o] = [process.env.FORMFILL_PRICE_IN_PER_MTOK, process.env.FORMFILL_PRICE_OUT_PER_MTOK].map((v) => v?.trim());
  if (!i && !o) return null;
  const [inPerMillion, outPerMillion] = [Number(i), Number(o)];
  if (!i || !o || !(inPerMillion >= 0) || !(outPerMillion >= 0)) throw new Error("Set both FORMFILL_PRICE_IN_PER_MTOK and FORMFILL_PRICE_OUT_PER_MTOK, each a number, or neither.");
  return { inPerMillion, outPerMillion };
}

/** The name to write in the log for someone using the command, when they set one. */
export function actingUser(): string | null {
  loadEnvOnce();
  return process.env.FORMFILL_USER?.trim() || null;
}

/** The password for the one command that adds an account, when it is given as a setting instead of typed. */
export function newPasswordSetting(): string {
  return process.env.FORMFILL_NEW_PASSWORD ?? "";
}
