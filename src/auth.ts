/**
 * Sign-in for the web screen: local accounts kept beside the forms, each with a role.
 *
 * Off unless accounts exist. With none, the screen works as before for one person on one machine.
 * With one or more, every request needs a signed-in session, and what a person may do depends on
 * their role:
 *
 *   editor      put forms on file, change maps and blanks, remove forms
 *   confirmer   say yes to a map
 *   filler      fill forms
 *   admin       all of those
 *
 * A person may hold several roles. Passwords are never stored: only a salted scrypt hash is. A
 * session is a random token in a cookie the page's scripts cannot read; the server keeps only a
 * hash of it, in memory, for eight hours.
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number, options: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

/** The roles an account or a key may hold: editor, confirmer, filler, admin. */
export const ROLES = ["editor", "confirmer", "filler", "admin"] as const;
/** One of the roles an account or a key may hold. */
export type Role = (typeof ROLES)[number];
/** An account: a name, its roles, and a salted hash of its password. Never the password. */
export type Account = { name: string; roles: Role[]; salt: string; hash: string; createdAt: string };

const SESSION_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 10 * 60 * 1000;

/** The accounts that may sign in to the web screen, their roles, and their sessions. */
export class Accounts {
  private sessions = new Map<string, { name: string; until: number }>();
  private fails = new Map<string, number[]>();
  constructor(private readonly path: string) {}

  async list(): Promise<Account[]> {
    if (!existsSync(this.path)) return [];
    return JSON.parse(await readFile(this.path, "utf8")) as Account[];
  }

  /** Sign-in is on as soon as one account exists. */
  async on(): Promise<boolean> { return (await this.list()).length > 0; }

  /** Add an account, or replace one of the same name. A password needs twelve letters or more. */
  async add(name: string, password: string, roles: Role[]): Promise<void> {
    const clean = name.trim();
    if (!/^[\w .@-]{1,60}$/.test(clean)) throw new Error("A name is letters, numbers, spaces, dots, dashes or @, sixty at most.");
    if (password.length < 12) throw new Error("A password needs twelve letters or more.");
    const wanted = Array.from(new Set(roles));
    if (!wanted.length || wanted.some((r) => !ROLES.includes(r))) throw new Error(`A role is one or more of: ${ROLES.join(", ")}.`);
    const salt = randomBytes(16);
    const hash = await scrypt(password, salt, 32, SCRYPT);
    const all = (await this.list()).filter((a) => a.name.toLowerCase() !== clean.toLowerCase());
    all.push({ name: clean, roles: wanted, salt: salt.toString("hex"), hash: hash.toString("hex"), createdAt: new Date().toISOString() });
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, `${JSON.stringify(all, null, 2)}\n`, { mode: 0o600 });
  }

  async remove(name: string): Promise<boolean> {
    const all = await this.list();
    const kept = all.filter((a) => a.name.toLowerCase() !== name.trim().toLowerCase());
    if (kept.length === all.length) return false;
    await writeFile(this.path, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
    for (const [key, s] of this.sessions) if (s.name.toLowerCase() === name.trim().toLowerCase()) this.sessions.delete(key);
    return true;
  }

  /**
   * Check a name and password. On success: a new session token. The same answer and the same work
   * whether the name or the password was wrong, and a pause after five wrong tries for one name.
   */
  async signIn(name: string, password: string, now = Date.now()): Promise<{ token: string; account: Account } | { error: "wrong" | "wait" }> {
    const key = name.trim().toLowerCase();
    const recent = (this.fails.get(key) ?? []).filter((t) => now - t < FAIL_WINDOW_MS);
    if (recent.length >= MAX_FAILS) return { error: "wait" };
    const account = (await this.list()).find((a) => a.name.toLowerCase() === key);
    // The hash is worked out even for a name that does not exist, so the time taken gives nothing away.
    const salt = account ? Buffer.from(account.salt, "hex") : Buffer.alloc(16);
    const got = await scrypt(password, salt, 32, SCRYPT);
    const want = account ? Buffer.from(account.hash, "hex") : Buffer.alloc(32);
    if (!account || !timingSafeEqual(got, want)) { this.fails.set(key, [...recent, now]); return { error: "wrong" }; }
    this.fails.delete(key);
    const token = randomBytes(32).toString("base64url");
    this.sessions.set(createHash("sha256").update(token).digest("hex"), { name: account.name, until: now + SESSION_MS });
    return { token, account };
  }

  /** Who a session token belongs to, when it is still good and the account still exists. */
  async who(token: string | undefined, now = Date.now()): Promise<Account | null> {
    if (!token) return null;
    const key = createHash("sha256").update(token).digest("hex");
    const session = this.sessions.get(key);
    if (!session) return null;
    if (session.until < now) { this.sessions.delete(key); return null; }
    return (await this.list()).find((a) => a.name === session.name) ?? null;
  }

  signOut(token: string | undefined): void {
    if (token) this.sessions.delete(createHash("sha256").update(token).digest("hex"));
  }
}

/** Whether an account may do something that needs `role`. An admin may do anything. */
export const may = (account: Pick<Account, "roles">, role: Role): boolean => account.roles.includes("admin") || account.roles.includes(role);

export type ApiKey = { name: string; roles: Role[]; hash: string; createdAt: string };

/**
 * Keys for programs that call the web server: a builder's own app, a script, a recipe. A key is shown
 * once, when it is made; only its hash is kept. A key has roles like an account, and is sent as
 * `Authorization: Bearer <key>`. Keys are long random strings, so no slow hash is needed to guard them.
 */
export class ApiKeys {
  constructor(private readonly path: string) {}
  async list(): Promise<ApiKey[]> { return existsSync(this.path) ? (JSON.parse(await readFile(this.path, "utf8")) as ApiKey[]) : []; }
  async on(): Promise<boolean> { return (await this.list()).length > 0; }

  /** Make a key. The returned text is the only time the key itself exists outside the caller's hands. */
  async add(name: string, roles: Role[]): Promise<string> {
    const clean = name.trim();
    if (!/^[\w .@-]{1,60}$/.test(clean)) throw new Error("A name is letters, numbers, spaces, dots, dashes or @, sixty at most.");
    const wanted = Array.from(new Set(roles));
    if (!wanted.length || wanted.some((r) => !ROLES.includes(r))) throw new Error(`A role is one or more of: ${ROLES.join(", ")}.`);
    const all = await this.list();
    if (all.some((k) => k.name.toLowerCase() === clean.toLowerCase())) throw new Error(`There is already a key named "${clean}". Remove it first, or use another name.`);
    const key = `ffk_${randomBytes(32).toString("base64url")}`;
    all.push({ name: clean, roles: wanted, hash: createHash("sha256").update(key).digest("hex"), createdAt: new Date().toISOString() });
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, `${JSON.stringify(all, null, 2)}\n`, { mode: 0o600 });
    return key;
  }

  async remove(name: string): Promise<boolean> {
    const all = await this.list();
    const kept = all.filter((k) => k.name.toLowerCase() !== name.trim().toLowerCase());
    if (kept.length === all.length) return false;
    await writeFile(this.path, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
    return true;
  }

  /** Whose key this is, when it is one. Compared in constant time. */
  async who(key: string | undefined): Promise<Pick<Account, "name" | "roles"> | null> {
    if (!key || !key.startsWith("ffk_")) return null;
    const got = createHash("sha256").update(key).digest();
    for (const k of await this.list()) if (timingSafeEqual(got, Buffer.from(k.hash, "hex"))) return { name: `key:${k.name}`, roles: k.roles };
    return null;
  }
}
