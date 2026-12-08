/**
 * The small web screen's server. It listens on this machine only (127.0.0.1) and has no sign-in,
 * so it must never be put on a network as it is. See SECURITY.md.
 *
 * Records reach it only as CSV or JSON text sent from the page. It never fetches a URL or opens a
 * database on a browser's say-so; those sources are for the library and the command.
 */
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config, serverSettings } from "./config.js";
import { clauseTexts, confirmMap, mapProblems, setLinks, setRules } from "./form.js";
import { fill } from "./any.js";
import { missingFields } from "./values.js";
import { may, type Account, type Role } from "./auth.js";
import { addFlatBlank, moveFlatBlank, pdfPages, removeFlatBlank } from "./pdfform.js";
import type { ClauseRule } from "./clauses.js";
import type { RecordSet } from "./model.js";
import { docxPdfEngine, docxToPdf, PdfFailed } from "./pdf.js";
import { proposeMap } from "./propose.js";
import { fromCsvText, fromJsonValue } from "./records.js";
import { reportMarkdown } from "./report.js";
import { StaleForm, type Store } from "./store.js";

const MAX_BODY = 25 * 1024 * 1024;
const OPS: readonly string[] = ["equals", "notEquals", "greaterThan", "lessThan", "exists", "missing", "includes"];
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
/** The page with its words in other languages put into it. "<" is escaped, so no wording can end the page's script. */
async function page(): Promise<string> {
  const words = JSON.stringify(JSON.parse(await readFile(join(WEB, "strings.json"), "utf8"))).replaceAll("<", "\\u003c");
  return (await readFile(join(WEB, "index.html"), "utf8")).replace("const STRINGS = {};", () => `const STRINGS = ${words};`);
}

/** Values a person typed for fields a record lacks. One that is too long is refused whole: it is never cut short. */
function typedValues(b: Record<string, unknown>): { typed?: Record<string, string>; typedBy?: string } {
  if (b.typedBy !== undefined && typeof b.typedBy !== "string") throw new HttpError(400, "typedBy must be a name, as text. Nothing was filled.");
  if (b.typed === undefined) return {};
  if (!b.typed || typeof b.typed !== "object" || Array.isArray(b.typed)) throw new HttpError(400, "typed must be a set of field names, each with the text typed for it. Nothing was filled.");
  const typed: Record<string, string> = {};
  for (const [field, value] of Object.entries(b.typed as Record<string, unknown>)) {
    if (typeof value !== "string") throw new HttpError(400, `The value typed for "${field}" is not text.`);
    if (value.length > 2000) throw new HttpError(400, `The value typed for "${field}" is ${value.length} letters long; the most a typed value may be is 2,000. Nothing was filled.`);
    typed[field] = value;
  }
  const by = typeof b.typedBy === "string" ? b.typedBy.trim() : "";
  if (by.length > 80) throw new HttpError(400, "The name of the person typing is longer than 80 letters. Nothing was filled.");
  return { typed, ...(by ? { typedBy: by } : {}) };
}

class HttpError extends Error { constructor(readonly status: number, message: string) { super(message); } }

async function body(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new HttpError(413, "That file is too large (the limit is 25 MB).");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}
async function json(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON.");
  let value: unknown;
  try { value = JSON.parse((await body(req)).toString("utf8") || "{}"); } catch { throw new HttpError(400, "That is not valid JSON."); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Send a JSON object: names and values inside { }.");
  return value as Record<string, unknown>;
}

/** Records as the page sends them, { kind: "csv" | "json", text, name }, or as a program does, { rows: [{...}], name }. */
function recordsFrom(v: unknown): RecordSet {
  const o = (v ?? {}) as { kind?: string; text?: string; name?: string; rows?: unknown };
  if (o.rows === undefined && (typeof o.text !== "string" || !o.text.trim())) throw new HttpError(400, "Choose a records file first.");
  if (o.rows !== undefined && (!Array.isArray(o.rows) || !o.rows.length || o.rows.some((r) => !r || typeof r !== "object" || Array.isArray(r)))) throw new HttpError(400, "rows must be a list of records, each a set of field names and values.");
  const name = String(o.name ?? "records").replace(/[^\w. -]+/g, "").slice(0, 80) || "records";
  try { return o.rows !== undefined ? fromJsonValue(o.rows, name) : o.kind === "json" ? fromJsonValue(JSON.parse(o.text!), name) : fromCsvText(o.text!, name); }
  catch (e) { throw new HttpError(400, e instanceof Error ? e.message : "Could not read those records."); }
}

/** Whether an address can be reached from this machine only. */
export const isLocal = (host: string): boolean => host === "127.0.0.1" || host === "localhost" || host === "::1";

/** The web screen and the routes behind it. With no `host` it answers this machine only. */
export async function startServer(opts: { port: number; store: Store; host?: string }): Promise<Server> {
  const { store: base, port } = opts;
  const settings = serverSettings();
  const twoPerson = settings.twoPerson;
  base.webhook ??= config().webhook;
  const host = opts.host ?? "127.0.0.1";
  // The names this server answers to. Others are refused, which stops a page on another site reaching it through a made-up name.
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, ...settings.allowedHosts]);

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const send = (status: number, data: unknown, type = "application/json; charset=utf-8", extra: Record<string, string> = {}) => {
      const out = Buffer.isBuffer(data) ? data : Buffer.from(typeof data === "string" ? data : JSON.stringify(data));
      res.writeHead(status, { "content-type": type, "content-length": out.length, "x-content-type-options": "nosniff", "cache-control": "no-store", ...extra });
      res.end(out);
    };
    // Only this machine's own page may talk to it: the Host must be ours, and so must the Origin when a browser sends one.
    if (!allowedHosts.has(String(req.headers.host ?? "").toLowerCase())) throw new HttpError(403, "Not allowed.");
    const origin = req.headers.origin;
    if (origin && !allowedHosts.has(origin.replace(/^https?:\/\//, "").toLowerCase())) throw new HttpError(403, "Not allowed.");

    // Sign-in is on as soon as one account exists. Then every request but the page itself, the state and the sign-in needs a session.
    const authOn = (await base.accounts.on()) || (await base.keys.on());
    // Checked on every request, not only at the start: the last account can be removed while the server runs.
    if (!authOn && !isLocal(host)) throw new HttpError(403, "This server can be reached from other machines and has no account and no key, so it answers nobody. Add an account first.");
    const token = /(?:^|;\s*)formfill_session=([A-Za-z0-9_-]+)/.exec(String(req.headers.cookie ?? ""))?.[1];
    // A program sends a key; a person's browser sends a session cookie.
    const bearer = /^Bearer\s+(\S+)$/i.exec(String(req.headers.authorization ?? ""))?.[1];
    const account: Pick<Account, "name" | "roles"> | null = authOn ? (await base.keys.who(bearer)) ?? (await base.accounts.who(token)) : null;
    // One id per request: every log line the request causes carries it, and so does the answer.
    const requestId = randomUUID();
    res.setHeader("x-request-id", requestId);
    const store = base.as(account?.name ?? "web screen", requestId);
    const need = (role: Role) => { if (authOn && (!account || !may(account, role))) throw new HttpError(403, `Your account may not do this. It needs the "${role}" role.`); };

    // The server's own address plays no part in reading the path, so any address may be listened on.
    let url: URL, parts: string[];
    try { url = new URL(req.url ?? "/", "http://localhost"); parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent); }
    catch { throw new HttpError(400, "That address cannot be read."); }
    const method = req.method ?? "GET";

    if (method === "GET" && url.pathname === "/") {
      return send(200, await page(), "text/html; charset=utf-8", { "content-security-policy": "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'" });
    }
    if (parts[0] !== "api") throw new HttpError(404, "Not found.");

    // Open to anyone who can reach the server: it says only that the server is up and can read its store.
    if (parts[1] === "health" && method === "GET") { await base.list(); return send(200, { ok: true }); }
    if (parts[1] === "state" && method === "GET") {
      const c = config();
      return send(200, { proposer: c.proposer === "anthropic" ? c.model : "stand-in", pdf: docxPdfEngine(), auth: authOn, user: account?.name ?? null, roles: account?.roles ?? [], twoPerson });
    }
    if (parts[1] === "login" && method === "POST") {
      const b = await json(req);
      const result = await base.accounts.signIn(String(b.name ?? ""), String(b.password ?? ""));
      if ("error" in result) throw new HttpError(result.error === "wait" ? 429 : 401, result.error === "wait" ? "Too many wrong tries for that name. Wait ten minutes." : "That name and password do not match an account.");
      return send(200, { user: result.account.name, roles: result.account.roles }, undefined, { "set-cookie": `formfill_session=${result.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800` });
    }
    if (parts[1] === "logout" && method === "POST") {
      base.accounts.signOut(token);
      return send(200, { ok: true }, undefined, { "set-cookie": "formfill_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (authOn && !account) throw new HttpError(401, "Sign in first.");
    if (parts[1] === "records" && method === "POST") {
      const set = recordsFrom(await json(req));
      return send(200, { source: set.source, fields: set.fields, rows: set.records.map((r, i) => ({ where: set.where(i), first: String(Object.values(r).find((x) => String(x ?? "").trim()) ?? "") })) });
    }
    // The log can be read here and nothing else: there is no route that changes or removes a line.
    if (parts[1] === "log" && parts.length === 2 && method === "GET") return send(200, { entries: (await store.log.read()).slice(-200), check: await store.log.verify() });
    if (parts[1] !== "forms") throw new HttpError(404, "Not found.");

    if (parts.length === 2 && method === "GET") return send(200, await store.list());
    if (parts.length === 2 && method === "POST") {
      need("editor");
      const fileName = (url.searchParams.get("fileName") ?? "form.docx").replace(/[^\w. -]+/g, "").slice(0, 120) || "form.docx";
      if (!/\.(docx|pdf)$/i.test(fileName)) throw new HttpError(400, "FormFill reads Word .docx forms and fillable PDF forms.");
      const name = (url.searchParams.get("name") ?? "").trim().slice(0, 120) || fileName.replace(/\.(docx|pdf)$/i, "");
      try { return send(200, await store.add(await body(req), name, fileName)); }
      catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, e instanceof Error ? e.message : "Could not read that file."); }
    }

    const id = parts[2];
    let form;
    try { form = await store.get(id); } catch { throw new HttpError(404, "There is no such form on file."); }

    if (parts.length === 3 && method === "GET") return send(200, { form, problems: mapProblems(form), clauseTexts: form.clauses.length ? clauseTexts(await store.file(id)) : {} });
    if (parts.length === 3 && method === "DELETE") { need("editor"); await store.remove(id); return send(200, { ok: true }); }

    if (parts[3] === "pages" && method === "GET") {
      if (form.kind !== "pdf") return send(200, { pages: [] });
      return send(200, { pages: await pdfPages(await store.file(id), form), canEdit: !!form.flatPdf });
    }
    if (parts[3] === "blanks") {
      need("editor");
      let next;
      try {
        if (method === "POST" && !parts[4]) next = addFlatBlank(form, (await json(req)) as never);
        else if (method === "PUT" && parts[4]) next = moveFlatBlank(form, parts[4], await json(req));
        else if (method === "DELETE" && parts[4]) next = removeFlatBlank(form, parts[4]);
        else throw new HttpError(404, "Not found.");
      } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, e instanceof Error ? e.message : "Could not change that blank."); }
      next = await store.save(next);
      return send(200, { form: next, problems: mapProblems(next), pages: await pdfPages(await store.file(id), next) });
    }
    if (parts[3] === "propose" && method === "POST") {
      need("editor");
      const set = recordsFrom((await json(req)).records);
      const proposal = await proposeMap(form, set.fields);
      if (proposal.usage) await store.modelCalled(form, proposal.usage);
      const { form: next, refused } = setLinks({ ...form, map: {} }, proposal.links, set.fields, proposal.by);
      const saved = { ...next, confirmedAt: null, proposedBy: proposal.by };
      const kept = await store.save(saved);
      return send(200, { form: kept, notes: [...proposal.notes, ...refused], problems: mapProblems(saved, set.fields) });
    }
    if (parts[3] === "map" && method === "PUT") {
      need("editor");
      const b = await json(req);
      const fields = b.records ? recordsFrom(b.records).fields : undefined;
      let { form: next, refused } = setLinks(form, (b.links ?? {}) as Record<string, unknown>, fields);
      if (b.rules !== undefined && !Array.isArray(b.rules)) throw new HttpError(400, "rules must be a list. Nothing was saved.");
      if (b.links !== undefined && (!b.links || typeof b.links !== "object" || Array.isArray(b.links))) throw new HttpError(400, "links must be a set of blank ids, each with a link. Nothing was saved.");
      if (Array.isArray(b.rules)) {
        // A rule that is not in shape is refused with the whole request. It is never dropped quietly: a dropped rule would change which clauses a form prints.
        const rules = (b.rules as unknown[]).map((raw, n) => {
          const r = raw as Partial<ClauseRule> | null;
          const bad = (why: string): never => { throw new HttpError(400, `Rule ${n + 1} is not a rule: ${why}. Nothing was saved.`); };
          if (!r || typeof r !== "object") return bad("it is not a set of names and values");
          if (typeof r.clauseId !== "string" || !form.clauses.includes(r.clauseId)) bad(`its clause is not one of this form's (${form.clauses.join(", ") || "the form has none"})`);
          if (typeof r.describedAs !== "string") bad("it has no describedAs sentence");
          if (r.when !== undefined && (!Array.isArray(r.when) || r.when.some((c) => !c || typeof c.field !== "string" || !OPS.includes(c.op)))) bad(`each condition needs a field and an op, and an op is one of: ${OPS.join(", ")}`);
          if (r.match !== undefined && r.match !== "all" && r.match !== "any") bad("match is all or any");
          return r as ClauseRule;
        });
        if (JSON.stringify(rules) !== JSON.stringify(next.rules)) next = setRules(next, rules);
      }
      next = await store.save(next);
      return send(200, { form: next, notes: refused, problems: mapProblems(next, fields) });
    }
    if (parts[3] === "confirm" && method === "POST") {
      need("confirmer");
      // With the two-person rule on, the person who last changed a map cannot be the one who says yes to it.
      if (twoPerson && authOn && form.changedBy && form.changedBy === account?.name) throw new HttpError(403, `You changed this map last, so someone else must confirm it (the two-person rule is on).`);
      const b = await json(req);
      const fields = b.records ? recordsFrom(b.records).fields : undefined;
      let next;
      try { next = confirmMap(form, fields); } catch (e) { throw new HttpError(409, e instanceof Error ? e.message : "Cannot confirm."); }
      next = await store.save(next);
      return send(200, { form: next, problems: [] });
    }
    if (parts[3] === "fill" && method === "POST") {
      need("filler");
      const b = await json(req);
      const set = recordsFrom(b.records);
      const i = b.index;
      if (typeof i !== "number" || !Number.isInteger(i) || !set.records[i]) throw new HttpError(400, `Pick a record: index must be a whole number from 0 to ${set.records.length - 1}. Nothing was filled.`);
      for (const flag of ["preview", "pdf", "flatten"]) if (b[flag] !== undefined && typeof b[flag] !== "boolean") throw new HttpError(400, `${flag} must be true or false. Nothing was filled.`);
      if (b.dateLocale !== undefined && b.dateLocale !== "" && (typeof b.dateLocale !== "string" || !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(b.dateLocale))) throw new HttpError(400, "dateLocale must be a language tag such as en-GB. Nothing was filled.");
      let filled;
      try { filled = await fill({ form, file: await store.file(id), record: set.records[i], recordFrom: `${set.source}, ${set.where(i)}`, preview: b.preview === true, ...(typeof b.dateLocale === "string" && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(b.dateLocale) ? { dateLocale: b.dateLocale } : {}) , flatten: b.flatten === true, ...typedValues(b) }); }
      catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(409, e instanceof Error ? e.message : "Could not fill."); }
      const base = `${id}-${set.where(i).replace(/[^\w]+/g, "-")}`;
      await store.keep(id, `${base}.${filled.ext}`, filled.file);
      await store.keep(id, `${base}.report.md`, reportMarkdown(filled.report));
      await store.keep(id, `${base}.report.json`, `${JSON.stringify(filled.report, null, 2)}\n`);
      await store.filled(form, `${set.source}, ${set.where(i)}`, filled.report);
      // The fill is done and kept. A PDF that could not be made is said in the answer; it does not undo the fill.
      let pdf: Buffer | null = null, pdfProblem: string | undefined;
      if (b.pdf === true && filled.ext === "docx") {
        try { pdf = await docxToPdf(filled.file, `${base}.docx`); } catch (e) { if (!(e instanceof PdfFailed)) throw e; pdfProblem = e.message; }
      }
      if (pdf) await store.keep(id, `${base}.pdf`, pdf);
      return send(200, { report: filled.report, ...(pdfProblem ? { pdfProblem } : {}), missing: missingFields(form, set.records[i]).filter((m) => !(b.typed as Record<string, string> | undefined)?.[m.field]), files: { docx: `${base}.${filled.ext}`, kind: filled.ext, report: `${base}.report.md`, pdf: pdf ? `${base}.pdf` : null }, pdfEngine: docxPdfEngine() });
    }
    if (parts[3] === "out" && parts[4] && method === "GET") {
      const made = await store.made(id, parts[4]).catch(() => { throw new HttpError(400, "Not a file name."); });
      if (!made) throw new HttpError(404, "No such file.");
      const type = parts[4].endsWith(".pdf") ? "application/pdf" : parts[4].endsWith(".md") ? "text/markdown; charset=utf-8" : parts[4].endsWith(".json") ? "application/json; charset=utf-8" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      return send(200, made, type, { "content-disposition": `attachment; filename="${parts[4]}"` });
    }
    throw new HttpError(404, "Not found.");
  };

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => {
      const status = e instanceof HttpError ? e.status : e instanceof StaleForm ? 409 : 500;
      if (status === 500) console.error(e);
      const message = e instanceof HttpError || e instanceof StaleForm ? e.message : "Something went wrong on the server. See its log.";
      if (!res.headersSent) res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: message }));
    });
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, host, resolve); });
  return server;
}
