/**
 * What happens to a filled form next: sent for signature, emailed, saved somewhere, or bundled with
 * others into one PDF. FormFill does none of these on its own. Each hand-off here needs the name of
 * the person who approved it, for that file, and says so in the log; with no name it refuses.
 *
 * The services themselves (a signing service, your mail system, your storage) are yours: you pass a
 * small object or function that talks to them. FormFill ships no service's code and holds no service's key.
 */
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

/** Thrown when a hand-off is asked for without a person's approval. */
export class NotApproved extends Error {
  constructor(what: string) { super(`${what} needs a person's yes. Give the name of the person who approved it (approvedBy).`); }
}

const approved = (by: string | undefined, what: string): string => {
  const name = (by ?? "").trim();
  if (!name) throw new NotApproved(what);
  return name;
};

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
export type Sent = { how: string; where: string; approvedBy: string; at: string };

/** Send a filled form for signature. Refused without an approver, without a signer, or while a signing place has no signer named. */
export async function sendForSignature(service: SigningService, input: { form: Form; file: Buffer; fileName: string; emails?: Record<string, string>; note?: string; approvedBy?: string }): Promise<Sent & { answer: SignatureAnswer }> {
  const by = approved(input.approvedBy, "Sending a form for signature");
  const { signers, unnamed } = signersOf(input.form, input.emails);
  if (unnamed.length) throw new Error(`These signing places do not say who signs: ${unnamed.join(", ")}. Name a signer on each in the map.`);
  if (!signers.length) throw new Error("This form has no signing places, so there is nobody to send it to.");
  const answer = await service.send({ file: input.file, fileName: input.fileName, signers, ...(input.note ? { note: input.note } : {}) });
  return { how: `sent for signature with ${service.name}`, where: answer.url ?? answer.id, approvedBy: by, at: new Date().toISOString(), answer };
}

/** An email as FormFill hands it to your own mail function: who to, the subject, the words, the files. */
export type Mail = { to: string[]; subject: string; text: string; attachments: Array<{ name: string; bytes: Buffer }> };

/** Email a filled form through your own mail function. Refused without an approver or a recipient. FormFill has no mail system of its own. */
export async function sendByEmail(send: (mail: Mail) => Promise<unknown>, input: { to: string[]; subject: string; text: string; file: Buffer; fileName: string; report?: string; approvedBy?: string }): Promise<Sent> {
  const by = approved(input.approvedBy, "Emailing a form");
  const to = input.to.map((t) => t.trim()).filter(Boolean);
  if (!to.length) throw new Error("There is nobody to send it to.");
  const bad = to.find((t) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t));
  if (bad) throw new Error(`"${bad}" is not an email address.`);
  await send({ to, subject: input.subject, text: input.text, attachments: [{ name: input.fileName, bytes: input.file }, ...(input.report ? [{ name: `${input.fileName}.report.md`, bytes: Buffer.from(input.report) }] : [])] });
  return { how: "emailed", where: to.join(", "), approvedBy: by, at: new Date().toISOString() };
}

/** Save a filled form into a folder of yours. The name is made safe and never leaves the folder. */
export async function saveToFolder(dir: string, input: { file: Buffer; fileName: string; report?: string; approvedBy?: string }): Promise<Sent> {
  const by = approved(input.approvedBy, "Saving a form to a shared folder");
  const name = basename(input.fileName).replace(/[^\w.-]+/g, "-").replace(/^\.+/, "") || "filled";
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), input.file);
  if (input.report) await writeFile(join(dir, `${name}.report.md`), input.report);
  return { how: "saved to a folder", where: join(dir, name), approvedBy: by, at: new Date().toISOString() };
}

/** Save through your own storage function (object storage, a document system). You hold its key; FormFill never sees it. */
export async function saveWith(put: (name: string, bytes: Buffer) => Promise<string>, input: { file: Buffer; fileName: string; approvedBy?: string }): Promise<Sent> {
  const by = approved(input.approvedBy, "Saving a form to storage");
  const where = await put(basename(input.fileName).replace(/[^\w.-]+/g, "-"), input.file);
  return { how: "saved to storage", where, approvedBy: by, at: new Date().toISOString() };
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
    try { doc.getForm().flatten(); } catch { /* a file with no form has nothing to flatten */ }
    for (const page of await pack.copyPages(doc, doc.getPageIndices())) pack.addPage(page);
  }
  return Buffer.from(await pack.save());
}
