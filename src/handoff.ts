/**
 * What happens to a filled form next: sent for signature, emailed, saved somewhere, or bundled with
 * others into one PDF. FormFill does none of these on its own. Each hand-off here needs the name of
 * the person who approved it, for that file, and says so in the log; with no name it refuses.
 *
 * The services themselves (a signing service, your mail system, your storage) are yours: you pass a
 * small object or function that talks to them. FormFill ships no service's code and holds no service's key.
 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Form } from "./model.js";

/** A person who signs, and the signing places on the form that are theirs. */
export type Signer = { name: string; email?: string; places: string[] };

/** A filled file with the people who are to sign it. */
export type SignatureRequest = { file: Buffer; fileName: string; signers: Signer[]; note?: string };
/** A signing service's answer: an id, how it stands, and a link when it gives one. */
export type SignatureAnswer = { id: string; status: string; url?: string };

/** A signing service, as FormFill needs it: one call to send, one to ask how it stands. You write these two against your service's own API. */
export interface SigningService {
  name: string;
  send(request: SignatureRequest): Promise<SignatureAnswer>;
  status?(id: string): Promise<SignatureAnswer>;
}

/**
 * A person's yes to one hand-off: THIS file, going to THIS place. It is made at the moment they say yes,
 * from the file and the destination they were shown, with `approve`. A yes for one file does not release
 * another, and a yes for one destination does not release a different one.
 */
export type Approval = { by: string; fileHash: string; to: string; at: string };

/** Record a person's yes for one file going to one place. Call this when they say it, with what they were shown. */
export function approve(by: string, file: Buffer, to: string): Approval {
  const name = by.trim();
  if (!name) throw new NotApproved("A hand-off");
  return { by: name, fileHash: createHash("sha256").update(file).digest("hex"), to: to.trim(), at: new Date().toISOString() };
}

/** What was already handed on, so the same file cannot go to the same place twice. `Store` keeps one in its log; any object with these two calls will do. */
export interface Ledger { has(key: string): Promise<boolean> | boolean; add(key: string): Promise<void> | void }

/** Thrown when a hand-off is asked for without a person's approval. */
export class NotApproved extends Error {
  constructor(what: string) { super(`${what} needs a person's yes for this file and this destination. Make one with approve(who, file, destination) when they say yes, and pass it as approval.`); }
}

/** Thrown when the same file has already gone to the same place. */
export class AlreadySent extends Error {
  constructor(what: string, to: string) { super(`${what} was refused: this exact file has already gone to ${to}. To send it again, a person must approve it again and say so (again: true).`); }
}

type Gate = { approval?: Approval; ledger?: Ledger; again?: boolean };

/** A ledger that lasts as long as the program runs. For a script that sends once; a server should use `store.ledger()`, which is the log. */
export function memoryLedger(): Ledger {
  const seen = new Set<string>();
  return { has: (key) => seen.has(key), add: (key) => { seen.add(key); } };
}

/**
 * The gate every hand-off passes: a person's yes, for this exact file and this exact destination, and
 * not sent before. The only yes it takes is an `approval` made with `approve`, which is checked against
 * the file and the destination. A bare name is not a yes.
 */
async function gate<T>(input: Gate, what: string, file: Buffer, to: string, how: string, send: () => Promise<T>): Promise<{ by: string; key: string; at: string; result: T }> {
  const fileHash = createHash("sha256").update(file).digest("hex");
  if (!input.approval) throw new NotApproved(what);
  if (input.approval.fileHash !== fileHash) throw new NotApproved(`${what} (the yes on record was for a different file)`);
  if (input.approval.to !== to) throw new NotApproved(`${what} (the yes on record was for a different destination: "${input.approval.to}")`);
  const by = input.approval.by.trim();
  if (!by) throw new NotApproved(what);
  const key = createHash("sha256").update(`${how}\n${fileHash}\n${to}`).digest("hex").slice(0, 24);
  const ledger = input.ledger;
  if (!ledger) throw new Error(`${what} needs a ledger, so the same file cannot go to the same place twice. Pass store.ledger(), or memoryLedger() in a script that runs once.`);
  // Claimed before anything is waited for: two asked for at the same moment cannot both find the ledger empty.
  if (underWay.has(key)) throw new AlreadySent(what, to);
  underWay.add(key);
  try {
    if (!input.again && (await ledger.has(key))) throw new AlreadySent(what, to);
    const result = await send();
    await ledger.add(key);
    return { by, key, at: new Date().toISOString(), result };
  } finally { underWay.delete(key); }
}

/** Hand-offs being sent at this moment, by their key. */
const underWay = new Set<string>();

/** Who signs a form, from its map: each signing place names its signer, and places with the same signer are one person's. */
export function signersOf(form: Form, emails: Record<string, string> = {}): { signers: Signer[]; unnamed: string[] } {
  const signers: Signer[] = [];
  const unnamed: string[] = [];
  for (const b of form.blanks) {
    const link = form.map[b.id];
    if (link?.fill !== "signing") continue;
    const who = link.signer?.trim();
    if (!who) { unnamed.push(b.label); continue; }
    const found = signers.find((s) => s.name.toLowerCase() === who.toLowerCase());
    if (found) found.places.push(b.label);
    else signers.push({ name: who, places: [b.label], ...(emails[who] ? { email: emails[who] } : {}) });
  }
  return { signers, unnamed };
}

/** What a hand-off did: how, where to, who approved it, and when. */
export type Sent = { how: string; where: string; by: string; at: string;
  /** A fingerprint of this hand-off (how, which file, where to): what a ledger remembers so it cannot happen twice. */
  key: string };

/**
 * The words that name where a hand-off goes. Show these to the person, and pass the same words to
 * `approve`: each hand-off checks the yes against exactly what these return.
 */
export const destination = {
  email: (to: string[]): string => to.map((t) => t.trim()).filter(Boolean).join(", "),
  folder: (dir: string, fileName: string): string => join(dir, safeName(fileName)),
  storage: (fileName: string): string => `storage: ${basename(fileName).replace(/[^\w.-]+/g, "-")}`,
  signature: (service: Pick<SigningService, "name">, form: Form, emails: Record<string, string> = {}): string =>
    `${service.name}: ${signersOf(form, emails).signers.map((s) => (s.email ? `${s.name} <${s.email}>` : s.name)).join(", ")}`,
};
const safeName = (fileName: string): string => basename(fileName).replace(/[^\w.-]+/g, "-").replace(/^\.+/, "") || "filled";

/** Send a filled form for signature. Refused without an approver, without a signer, or while a signing place has no signer named. */
export async function sendForSignature(service: SigningService, input: { form: Form; file: Buffer; fileName: string; emails?: Record<string, string>; note?: string } & Gate): Promise<Sent & { answer: SignatureAnswer }> {
  const { signers, unnamed } = signersOf(input.form, input.emails);
  const to = destination.signature(service, input.form, input.emails);
  const ok = await gate(input, "Sending a form for signature", input.file, to, "signature", async () => {
    if (unnamed.length) throw new Error(`These signing places do not say who signs: ${unnamed.join(", ")}. Name a signer on each in the map.`);
    if (!signers.length) throw new Error("This form has no signing places, so there is nobody to send it to.");
    return service.send({ file: input.file, fileName: input.fileName, signers, ...(input.note ? { note: input.note } : {}) });
  });
  return { how: `sent for signature with ${service.name}`, where: ok.result.url ?? ok.result.id, by: ok.by, at: ok.at, key: ok.key, answer: ok.result };
}

/** An email as FormFill hands it to your own mail function: who to, the subject, the words, the files. */
export type Mail = { to: string[]; subject: string; text: string; attachments: Array<{ name: string; bytes: Buffer }> };

/** Email a filled form through your own mail function. Refused without an approver or a recipient. FormFill has no mail system of its own. */
export async function sendByEmail(send: (mail: Mail) => Promise<unknown>, input: { to: string[]; subject: string; text: string; file: Buffer; fileName: string; report?: string } & Gate): Promise<Sent> {
  const to = input.to.map((t) => t.trim()).filter(Boolean);
  const ok = await gate(input, "Emailing a form", input.file, destination.email(to), "email", async () => {
    if (!to.length) throw new Error("There is nobody to send it to.");
    const bad = to.find((t) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t));
    if (bad) throw new Error(`"${bad}" is not an email address.`);
    await send({ to, subject: input.subject, text: input.text, attachments: [{ name: input.fileName, bytes: input.file }, ...(input.report ? [{ name: `${input.fileName}.report.md`, bytes: Buffer.from(input.report) }] : [])] });
  });
  return { how: "emailed", where: to.join(", "), by: ok.by, at: ok.at, key: ok.key };
}

/** Save a filled form into a folder of yours. The name is made safe and never leaves the folder. */
export async function saveToFolder(dir: string, input: { file: Buffer; fileName: string; report?: string } & Gate): Promise<Sent> {
  const name = safeName(input.fileName);
  const ok = await gate(input, "Saving a form to a shared folder", input.file, join(dir, name), "folder", async () => {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, name), input.file);
    if (input.report) await writeFile(join(dir, `${name}.report.md`), input.report);
  });
  return { how: "saved to a folder", where: join(dir, name), by: ok.by, at: ok.at, key: ok.key };
}

/** Save through your own storage function (object storage, a document system). You hold its key; FormFill never sees it. */
export async function saveWith(put: (name: string, bytes: Buffer) => Promise<string>, input: { file: Buffer; fileName: string; destination?: string } & Gate): Promise<Sent> {
  const name = basename(input.fileName).replace(/[^\w.-]+/g, "-");
  const ok = await gate(input, "Saving a form to storage", input.file, input.destination ?? destination.storage(input.fileName), "storage", async () => {
    return put(name, input.file);
  });
  return { how: "saved to storage", where: ok.result, by: ok.by, at: ok.at, key: ok.key };
}

/** Several filled PDFs as one, in the order given: a pack to print or send. Word files must be made into PDFs first. */
export async function mergePdfs(files: Buffer[]): Promise<Buffer> {
  if (!files.length) throw new Error("There is nothing to put in the pack.");
  const { PDFDocument } = await import("pdf-lib");
  const pack = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    if (file.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error(`File ${i + 1} is not a PDF. Make a PDF of a Word form first, then add it to the pack.`);
    const doc = await PDFDocument.load(file, { ignoreEncryption: true });
    // Fields are flattened as each file goes in, so two forms with a field of the same name do not overwrite each other.
    if (doc.getForm().getFields().length) doc.getForm().flatten();
    for (const page of await pack.copyPages(doc, doc.getPageIndices())) pack.addPage(page);
  }
  return Buffer.from(await pack.save());
}
