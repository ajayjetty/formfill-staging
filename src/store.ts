/**
 * Forms on file, kept as named files in one folder, or in any other `Storage` (one SQLite file):
 *
 *   <dataDir>/forms/<id>/form.docx    the form as uploaded (form.pdf for a fillable PDF)
 *   <dataDir>/forms/<id>/form.json    what was read from it, the map, the rules, the yes
 *   <dataDir>/forms/<id>/out/         filled files and their reports
 */
import { createHmac } from "node:crypto";
import type { Form } from "./model.js";
import { readForm } from "./any.js";
import { LINK_KINDS } from "./form.js";
import { carryOver, type CarryOver } from "./versions.js";
import { AuditLog, mapHashOf, type LogEntry } from "./audit.js";
import { Accounts, ApiKeys } from "./auth.js";
import { folderStorage, type Storage } from "./storage.js";

/** Thrown when a form is saved from a copy that is older than the one on file. */
export class StaleForm extends Error {
  constructor(name: string) { super(`"${name}" was changed by someone else since you opened it. Open it again and make your change on the newest copy.`); }
}

const linkWords = (l: Form["map"][string] | undefined): string =>
  !l ? "not linked" : l.fill === "record" || l.fill === "tick" || l.fill === "image" || l.fill === "dateplus" || l.fill === "part" ? `${l.fill} ${l.field}` : l.fill === "join" || l.fill === "sum" ? `${l.fill} ${l.fields.join("+")}` : l.fill === "fixed" ? "fixed text" : l.fill;

/** What changed in a map, blank by blank, from what to what: for the log. Links and rules only; never a record's values. */
function linkChanges(before: Form, after: Form): string {
  const ids = Array.from(new Set([...Object.keys(before.map), ...Object.keys(after.map)]));
  const changed = ids.filter((id) => JSON.stringify(before.map[id]) !== JSON.stringify(after.map[id])).map((id) => `${id}: ${linkWords(before.map[id])} -> ${linkWords(after.map[id])}`);
  const rules = JSON.stringify(before.rules) !== JSON.stringify(after.rules) ? [`rules: ${before.rules.length} -> ${after.rules.length}`] : [];
  const all = [...changed, ...rules];
  return all.length ? all.join(", ") : "no link changed";
}

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;

/** Forms on file, in one folder or another storage, with the log, the accounts and the keys beside them. */
export class Store {
  /** The record of what was done with these forms. Only ever added to. */
  readonly log: AuditLog;
  /** Who is acting, for the log: a name the caller sets. */
  who = "unknown";
  /** The id of what asked for this work: one web request or one run of the command. Written on each log line. */
  request?: string;
  /**
   * Say in the log that a model was asked for a proposal: which model, how many tokens went in and came
   * out, and how long it took. FormFill holds no price list, so it records the counts a bill is made from, not a cost.
   */
  modelCalled(form: Form, usage: { model: string; inputTokens: number | null; outputTokens: number | null; ms: number }): Promise<void> {
    const tokens = usage.inputTokens === null && usage.outputTokens === null ? "token counts not given" : `${usage.inputTokens ?? "?"} tokens in, ${usage.outputTokens ?? "?"} out`;
    return this.note("model.called", form, `${usage.model}; ${tokens}; ${usage.ms} ms`, usage);
  }

  /** Say in the log that a filled form was handed on (for signature, by email, to storage), and who approved it. */
  handed(form: Form, record: string, sent: { how: string; where: string; by: string; key?: string }): Promise<void> {
    return this.note("form.handed", form, `${record}; ${sent.how}; approved by ${sent.by}${sent.key ? `; hand-off ${sent.key}` : ""}`);
  }

  /**
   * What has already been handed on, read from the log, so the same file cannot go to the same place twice.
   * Pass it to a hand-off as its `ledger`, and write `handed(...)` once the hand-off returns.
   */
  ledger(): { has(key: string): Promise<boolean>; add(key: string): Promise<void> } {
    return {
      has: async (key) => this.handedOn.has(key) || (await this.log.read()).some((e) => e.what === "form.handed" && (e.detail ?? "").includes(`hand-off ${key}`)),
      // The line written by `handed` is the record; until it is written, this is.
      add: async (key) => { this.handedOn.add(key); },
    };
  }

  private readonly handedOn = new Set<string>();

  /** Where to send word when a form is filled or a map changes, if anywhere. Set by whoever starts the store. */
  webhook: { url: string; secret?: string } | null = null;
  /** Sends still on their way. One object, shared by every view of this store (see `as`), so any of them can wait for all of them. */
  private readonly outbox = { sending: Promise.resolve() as Promise<unknown> };
  /** Resolves when every webhook message sent so far has been delivered or has failed. */
  settled(): Promise<unknown> { return this.outbox.sending; }

  private async note(what: LogEntry["what"], form: Form, detail?: string, usage?: LogEntry["usage"]): Promise<void> {
    const entry = { who: this.who, what, form: form.id, formHash: form.fileHash, mapHash: mapHashOf(form), ...(detail ? { detail } : {}), ...(usage ? { usage } : {}), ...(this.request ? { request: this.request } : {}) };
    await this.log.add(entry);
    const hook = this.webhook;
    if (!hook || !["form.filled", "map.changed", "map.confirmed", "form.added", "form.replaced"].includes(what)) return;
    // Told after the log is written, and never waited on: a receiver that is slow or down cannot hold up or fail a fill.
    // The message is the log line: names and fingerprints, never a record's values or a filled file.
    const body = JSON.stringify({ event: what, at: new Date().toISOString(), ...entry });
    this.outbox.sending = this.outbox.sending.then(() => fetch(hook.url, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "formfill-webhook", ...(hook.secret ? { "x-formfill-signature": `sha256=${createHmac("sha256", hook.secret).update(body).digest("hex")}` } : {}) },
      body, signal: AbortSignal.timeout(10_000), redirect: "error",
    }).then((r) => { if (!r.ok) console.error(`[webhook] the receiver answered ${r.status} for ${what}`); }, (e) => console.error(`[webhook] not delivered (${what}): ${e instanceof Error ? e.message : String(e)}`)));
  }
  /** Say in the log that a form was filled (or, for a web form, that a plan was made) for one record. Never the record's values. */
  filled(form: Form, record: string, report: { problems: number; outputHash?: string; preview: boolean }, plan = false): Promise<void> {
    return this.note(plan ? "plan.made" : "form.filled", form, `${record}; ${report.problems ? `${report.problems} to check` : "nothing to check"}${report.preview ? "; a preview, map not confirmed" : ""}${report.outputHash ? `; file ${report.outputHash.slice(0, 16)}` : ""}`);
  }
  /** The accounts that may sign in to the web screen. With none, sign-in is off. */
  readonly accounts: Accounts;
  /** Keys for programs that call the web server. */
  readonly keys: ApiKeys;
  private readonly files: Storage;
  /** Give a folder's path, or a storage of another kind. */
  constructor(where: string | Storage) {
    this.files = typeof where === "string" ? folderStorage(where) : where;
    this.log = new AuditLog(this.files);
    this.accounts = new Accounts(this.files);
    this.keys = new ApiKeys(this.files);
  }

  /** The same store, acting as one named person: what they do is logged under their name, with the id of the request that asked when one is given. */
  as(who: string, request?: string): Store {
    const view = Object.create(this) as Store;
    view.who = who;
    view.request = request;
    return view;
  }

  /** Changes to forms wait their turn, for every view of this store, so two made at the same moment cannot both start from the same copy. */
  private readonly turns = { last: Promise.resolve() as Promise<unknown> };
  private inTurn<T>(change: () => Promise<T>): Promise<T> {
    const done = this.turns.last.then(change);
    this.turns.last = done.catch(() => undefined);
    return done;
  }

  /** An id is only ever a plain slug, so it can never reach outside the forms. */
  private dir(id: string): string {
    if (!SAFE_ID.test(id)) throw new Error(`"${id}" is not a form id.`);
    return `forms/${id}`;
  }

  add(file: Buffer, name: string, fileName?: string): Promise<Form> { return this.inTurn(async () => {
    let form = await readForm(file, name, fileName);
    for (let n = 2; await this.files.has(this.dir(form.id)); n++) form = { ...form, id: `${form.id.replace(/-\d+$/, "")}-${n}` };
    await this.files.write(`${this.dir(form.id)}/${form.kind === "pdf" ? "form.pdf" : "form.docx"}`, file);
    await this.write(form);
    await this.note("form.added", form, `${form.fileName}, ${form.blanks.length} blanks`);
    return form;
  }); }

  /** Keep a form that has no file of its own (a form on a website): only what was read and its map are stored. */
  addForm(form: Form): Promise<Form> { return this.inTurn(async () => {
    let kept = form;
    for (let n = 2; await this.files.has(this.dir(kept.id)); n++) kept = { ...kept, id: `${form.id.replace(/-\d+$/, "")}-${n}` };
    await this.write(kept);
    await this.note("form.added", kept, `${kept.fileName}, ${kept.blanks.length} blanks`);
    return kept;
  }); }

  /** Put a new version of a form's file in place of the old one, carrying over the links that still fit. The map then needs a new yes. */
  replace(id: string, file: Buffer, fileName?: string): Promise<CarryOver> { return this.inTurn(async () => {
    const old = await this.get(id);
    const fresh = await readForm(file, old.name, fileName ?? old.fileName);
    if ((fresh.kind ?? "docx") !== (old.kind ?? "docx")) throw new Error("The new version is a different kind of file (Word or PDF) from the old one. Add it as a new form.");
    const result = carryOver(old, fresh);
    // The old file and its map are kept beside the form: a new version never writes over the old one.
    const ext = old.kind === "pdf" ? "pdf" : "docx";
    const kept = `${this.dir(id)}/versions/${new Date().toISOString().replace(/[:.]/g, "-")}-${old.fileHash.slice(0, 12)}`;
    await this.files.write(`${kept}/form.${ext}`, await this.file(id));
    await this.files.write(`${kept}/form.json`, `${JSON.stringify(old, null, 2)}\n`);
    // The count of saves goes on from the old version's, so a save from a copy read before the swap is refused.
    result.form = { ...result.form, rev: (old.rev ?? 0) + 1 };
    await this.files.write(`${this.dir(id)}/form.${ext}`, file);
    await this.write(result.form);
    await this.note("form.replaced", result.form, `was ${old.fileHash.slice(0, 12)}; ${result.carried.length} links carried, ${result.toLink.length} to link`);
    return result;
  }); }

  private async write(form: Form): Promise<void> {
    await this.files.write(`${this.dir(form.id)}/form.json`, `${JSON.stringify(form, null, 2)}\n`);
  }

  /** Keep a form as it now stands. A changed map, and a yes, are each written to the log. */
  save(form: Form): Promise<Form> { return this.inTurn(async () => {
    const now = await this.files.read(`${this.dir(form.id)}/form.json`);
    const before = now ? (JSON.parse(now.toString("utf8")) as Form) : null;
    // The copy being saved must be the newest one: if someone else saved since it was read, this save is refused, not merged.
    if (before && (before.rev ?? 0) !== (form.rev ?? 0)) throw new StaleForm(form.name);
    form = { ...form, rev: (form.rev ?? 0) + 1 };
    const blanksChanged = !!before && JSON.stringify(before.blanks) !== JSON.stringify(form.blanks);
    const mapChanged = !!before && (mapHashOf(before) !== mapHashOf(form) || blanksChanged);
    const nowConfirmed = !!before && !!form.confirmedAt && form.confirmedAt !== before.confirmedAt;
    // Who changed the map last, and who said yes, travel with the form.
    form = { ...form, ...(mapChanged ? { changedBy: this.who } : {}), ...(nowConfirmed ? { confirmedBy: this.who } : !form.confirmedAt ? { confirmedBy: undefined } : {}) };
    await this.write(form);
    if (!before) return form;
    if (mapChanged) await this.note("map.changed", form, `${linkChanges(before!, form)}; ` + `${Object.keys(form.map).length} of ${form.blanks.length} blanks linked${form.proposedBy ? `; proposed by ${form.proposedBy}` : ""}${blanksChanged ? "; blanks changed by hand" : ""}`);
    if (nowConfirmed) await this.note("map.confirmed", form);
    return form;
  }); }

  async get(id: string): Promise<Form> {
    const kept = await this.files.read(`${this.dir(id)}/form.json`);
    if (!kept) throw new Error(`There is no form "${id}" on file.`);
    return storedForm(JSON.parse(kept.toString("utf8")), id);
  }

  async file(id: string): Promise<Buffer> {
    const kept = (await this.files.read(`${this.dir(id)}/form.pdf`)) ?? (await this.files.read(`${this.dir(id)}/form.docx`));
    if (!kept) throw new Error(`There is no file kept for the form "${id}".`);
    return kept;
  }

  /** The ids of every form on file, readable or not, in order. */
  private async ids(): Promise<string[]> {
    return (await this.files.list("forms")).filter((e) => e.folder && SAFE_ID.test(e.name)).map((e) => e.name);
  }

  async list(): Promise<Form[]> {
    // One damaged form must not hide the others. It is said on standard error and by `unreadable`; asking for it by name still fails in words.
    const read = await Promise.all((await this.ids()).map((id) => this.get(id).catch((e: unknown) => { console.error(`[forms] ${e instanceof Error ? e.message : String(e)}`); return null; })));
    return read.filter((f): f is Form => f !== null);
  }

  /** Forms on disk that cannot be read, each with why. */
  async unreadable(): Promise<Array<{ id: string; why: string }>> {
    const out: Array<{ id: string; why: string }> = [];
    for (const id of await this.ids()) await this.get(id).catch((e: unknown) => out.push({ id, why: e instanceof Error ? e.message : String(e) }));
    return out;
  }

  /**
   * Take a form off the list. Nothing is deleted: the form, its file, its map and its filled files are
   * moved aside whole, and `restore` brings them back. The log says who removed it.
   */
  remove(id: string): Promise<string> { return this.inTurn(async () => {
    const form = await this.get(id);
    const name = `${id}--${new Date().toISOString().replace(/[:.]/g, "-")}`;
    await this.files.move(this.dir(id), `removed/${name}`);
    await this.note("form.removed", form, `moved aside as removed/${name}; nothing was deleted`);
    return name;
  }); }

  /** The forms that were removed and can be brought back, newest first. */
  async removed(): Promise<Array<{ name: string; id: string; removedAt: string }>> {
    return (await this.files.list("removed")).map((e) => e.name).filter((n) => n.includes("--")).sort().reverse().map((name) => ({ name, id: name.split("--")[0], removedAt: name.split("--")[1] }));
  }

  /** Bring a removed form back, as it was. Refused when a form of that id is on file again. */
  restore(name: string): Promise<Form> { return this.inTurn(async () => {
    if (!/^[a-z0-9][a-z0-9-]*--[0-9TZ-]+$/.test(name)) throw new Error(`"${name}" is not the name of a removed form.`);
    const from = `removed/${name}`;
    const id = name.split("--")[0];
    if (!(await this.files.has(from))) throw new Error(`There is no removed form "${name}".`);
    if (await this.files.has(this.dir(id))) throw new Error(`A form "${id}" is on file again. Remove or rename it before bringing the old one back.`);
    await this.files.move(from, this.dir(id));
    const form = await this.get(id);
    await this.note("form.restored", form, `brought back from removed/${name}`);
    return form;
  }); }

  /**
   * Remove filled files and reports older than a number of days, for every form. The forms, their maps
   * and the log are never touched. Returns how many files went; the log says who swept and how many.
   */
  async sweep(olderThanDays: number, now = Date.now()): Promise<number> {
    if (!(olderThanDays >= 1)) throw new Error("Give a whole number of days, one or more.");
    let removed = 0;
    for (const form of await this.list()) {
      const out = `${this.dir(form.id)}/out`;
      let here = 0;
      for (const f of await this.files.list(out)) if (!f.folder && now - f.at > olderThanDays * 86_400_000) { await this.files.remove(`${out}/${f.name}`); here++; }
      if (here) await this.log.add({ who: this.who, what: "files.swept", form: form.id, detail: `${here} filled files and reports older than ${olderThanDays} days removed`, ...(this.request ? { request: this.request } : {}) });
      removed += here;
    }
    return removed;
  }

  /** Keep a made file under the form's out folder and say where it is. The name is made safe. */
  async keep(id: string, name: string, bytes: Buffer | string): Promise<string> {
    const path = `${this.dir(id)}/out/${name.replace(/[^\w.-]+/g, "-").replace(/^\.+/, "")}`;
    await this.files.write(path, bytes);
    return this.files.where(path);
  }

  /** A made file, by its name. Null when there is none. */
  async made(id: string, name: string): Promise<Buffer | null> {
    if (!/^[\w.-]+$/.test(name) || name.startsWith(".")) throw new Error("Not a file name.");
    return this.files.read(`${this.dir(id)}/out/${name}`);
  }
}

/**
 * A form read back from disk is checked before anything uses it: the file may have been edited by hand,
 * cut short, or written by another version. A form that is not in shape is refused in words, never
 * taken on trust. Fields this version does not know are kept as they are.
 */
export function storedForm(value: unknown, id: string): Form {
  const bad = (what: string): never => { throw new Error(`The stored form "${id}" cannot be read: ${what}. Nothing was changed. Its files are in the data folder as they were.`); };
  if (!value || typeof value !== "object" || Array.isArray(value)) bad("form.json does not hold a form");
  const f = value as Record<string, unknown>;
  for (const key of ["id", "name", "fileName", "fileHash", "createdAt"]) if (typeof f[key] !== "string" || !f[key]) bad(`"${key}" is missing or is not text`);
  if (f.kind !== undefined && f.kind !== "pdf" && f.kind !== "web") bad(`"kind" is "${String(f.kind)}", which is not a kind of form`);
  if (!Array.isArray(f.blanks)) bad(`"blanks" is not a list`);
  const ids = new Set<string>();
  for (const b of f.blanks as unknown[]) {
    const blank = b as Record<string, unknown> | null;
    if (!blank || typeof blank.id !== "string" || typeof blank.label !== "string") bad("a blank has no id or no label");
    else ids.add(blank.id);
  }
  if (!Array.isArray(f.clauses) || (f.clauses as unknown[]).some((c) => typeof c !== "string")) bad(`"clauses" is not a list of names`);
  if (!f.map || typeof f.map !== "object" || Array.isArray(f.map)) bad(`"map" is not a map`);
  for (const [blank, link] of Object.entries(f.map as Record<string, unknown>)) {
    if (!ids.has(blank)) bad(`the map links "${blank}", which is not a blank of this form`);
    const fill = (link as Record<string, unknown> | null)?.fill;
    if (typeof fill !== "string" || !LINK_KINDS.includes(fill)) bad(`the link on "${blank}" is of a kind this version does not know ("${String(fill)}")`);
  }
  if (!Array.isArray(f.rules)) bad(`"rules" is not a list`);
  if (f.confirmedAt !== null && typeof f.confirmedAt !== "string") bad(`"confirmedAt" is neither a time nor empty`);
  if (f.rev !== undefined && !Number.isInteger(f.rev)) bad(`"rev" is not a whole number`);
  return value as Form;
}
