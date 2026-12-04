#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { jobFacts, priceQuote, quoteRecord, type QuoteLineAsked } from "./quote.js";
import { answerJson } from "./tool.js";
/** FormFill as a command. Run `formfill help`. */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { actingUser, config, newPasswordSetting, serverSettings, modelPrices } from "./config.js";
import { asLink, checkFile, confirmMap, mapProblems, setLinks, setRules } from "./form.js";
import { fill } from "./any.js";
import { isPdf, readPdfBlanks } from "./pdfform.js";
import { fetchWebPage, newWebForm, planWebFill, planWebFills, readWebPage, type WebPage } from "./web.js";
import type { ClauseCondition } from "./clauses.js";
import type { Form, Link, RecordSet } from "./model.js";
import { docxToPdf, PdfFailed } from "./pdf.js";
import { proposeMap, type Proposal } from "./propose.js";
import { csvWithValues, fromApi, fromCsvFile, fromJsonFile, fromSqlite, fromSqliteTable, fromXlsxFile, joinRecordSets, jsonWithValues, pickRecord } from "./records.js";
import { batchZip, fillBatch, summaryMarkdown } from "./batch.js";
import { existsSync } from "node:fs";
import { userInfo } from "node:os";
import { verifyFilled } from "./audit.js";
import type { Role } from "./auth.js";
import { missingFields, partSaid } from "./values.js";
import { reportMarkdown } from "./report.js";
import { formatSaid, parseFormat } from "./format.js";
import { Store } from "./store.js";

const HELP = `formfill: fill your own Word forms from your own records.

  formfill demo [--out dir]                     Fill three made-up forms from a made-up CSV. No key needed
  formfill check <form.docx | form.pdf>         Look at a form: its blanks, and anything that would block it
  formfill add <form> [--name "Name"]           Read a Word form (.docx) or a fillable PDF and keep it on file
  formfill forms                                List the forms on file
  formfill replace <form> <new file>            Swap in a new version of the form's file, keeping the links that still fit
  formfill show <form>                          Show a form's blanks, map, clauses and rules
  formfill propose <form> <records>             Propose which field each blank wants (not yet confirmed)
  formfill link <form> <blank> <target>         Set one link by hand. Target: a field name, @today, @hand, @sign (or @sign:Who signs), @ignore, or =fixed text
                                                With a field, add --as date:long | date:short | date:iso | money:USD | number:2 | upper | lower
                                                For a tick box: <field> --tick Monthly (ticked when the field is Monthly)
                                                For a picture: <field> --picture 40 (width in mm); give fill --pictures <folder>
                                                Joined fields: --join "first,last" [--with " "]. A sum: --sum "a,b" [--currency USD]. A date later: <field> --plus-days 14
                                                Part of a field: <field> --take "first word" (or "last 4 letters")
  formfill rule <form> <clause> <field> <op> [value] [--why "text"]
                                                Include an optional clause when the rule holds.
                                                op: equals, notEquals, greaterThan, lessThan, exists, missing, includes (a list field holds the value)
  formfill rule <form> <clause> --clear         Remove the rules for a clause
  formfill confirm <form> [<records>]           Say yes to the map as shown. Needed once before filling
  formfill fill <form> <records> [--row N | --where field=value | --all] [--out dir] [--pdf | --pdfa] [--preview] [--date-locale en-GB] [--pictures folder] [--flatten]
                                                [--answers file.json | --ask] [--typed-by "Name"] [--save-answers]
                                                with --all: [--only "field op value"] [--resume] [--zip batch.zip]
                                                Fill the form. No model is called
  formfill page <address | file.html> [--url address] [--form N] [--add --name "Name"]
                                                Read the forms on a web page: what can be filled and what never is
  formfill plan <form> <records> [--row N | --all] [--html file.html]
                                                For a web form: what WOULD go into each field. Nothing is typed or sent
  formfill user add <name> --roles editor,confirmer,filler | user list | user remove <name>
                                                Accounts for the web screen. With none, it has no sign-in
  formfill remove <form>                        Take a form off the list. Nothing is deleted; it is moved aside
  formfill restore [<removed name>]             List removed forms, or bring one back
  formfill sweep --days N                       Remove filled files and reports older than N days (forms and the log stay)
  formfill key add <name> --roles filler | key list | key remove <name>
                                                Keys for programs that call the web server (see docs/API.md)
  formfill json < request.json                  For programs in any language: inspect or fill, JSON in and out (docs/DEVELOPERS.md)
  formfill quote <job.json> --rates <rates.csv> [--customers customers.csv] [--save quote.json] [--form <form id>]
                                                Price a job from your own rate card, and fill a quote form with it
  formfill calls [--last N]                     Each model call: size, time, and cost when a price is set
  formfill log [--last N] [--verify]            What was done, by whom and when; --verify checks no line was changed
  formfill verify <filled file> <report.json> [--form <form>]
                                                Check a filled file is the one its report was made for
  formfill web [--port N]                       Open the small web screen on this machine

<records> is one of:
  file.csv | file.json [--path data.items] | file.xlsx [--sheet Name]
  any of those with --join-with other.csv --on shared_field
  --sqlite file.db --table name [--key id]
  --sqlite file.db --sql "select ..." [--key id]
  --api https://... [--path data.items] [--auth-env NAME]   (sends "Authorization: Bearer $NAME")

Add --by "Name" to any command to say who is acting (default: your user name). Settings and your model key live in .env (see .env.example). With no key the stand-in proposer is used.`;

type Args = { _: string[]; flags: Record<string, string | true> };
const VALUE_FLAGS = new Set(["customers", "rates", "save", "proposer", "name", "row", "where", "out", "port", "path", "sqlite", "sql", "table", "key", "date-locale", "as", "tick", "picture", "pictures", "url", "form", "html", "join", "with", "sum", "currency", "plus-days", "take", "answers", "typed-by", "only", "zip", "sheet", "join-with", "on", "by", "last", "roles", "days", "api", "auth-env", "why"]);
function parse(argv: string[]): Args {
  const out: Args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) { const k = a.slice(2); out.flags[k] = VALUE_FLAGS.has(k) ? argv[++i] ?? "" : true; }
    else out._.push(a);
  }
  return out;
}
const str = (v: string | true | undefined): string | undefined => (typeof v === "string" && v ? v : undefined);

/** "field op value" as typed for --only: plan equals Family, deposit greaterThan 20, phone exists. */
function parseCondition(text: string): ClauseCondition {
  const [field, op, ...v] = text.trim().split(/\s+/);
  const ops = ["equals", "notEquals", "greaterThan", "lessThan", "exists", "missing", "includes"];
  if (!field || !ops.includes(op)) throw new Error(`--only takes: <field> <op> [value], where op is one of ${ops.join(", ")}.`);
  return { field, op: op as ClauseCondition["op"], ...(v.length ? { value: v.join(" ") } : {}) };
}

/** A page's HTML from a saved file, or fetched from its address. A fetch is a plain GET: nothing is sent to the site but the address. */
async function readPage(file: string | undefined, url: string): Promise<WebPage> {
  if (file) return readWebPage(await readFile(resolve(file), "utf8"), url);
  if (!/^https?:\/\//i.test(url)) throw new Error("Give the page as a saved .html file (--html file.html), or an http(s) address.");
  return fetchWebPage(url, async (u) => { const res = await fetch(u, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(30_000) }); if (!res.ok) throw new Error(`The page answered ${res.status}.`); return res.text(); });
}

async function loadRecords(file: string | undefined, f: Args["flags"]): Promise<RecordSet> {
  const first = await loadOne(file, f);
  if (!str(f["join-with"])) return first;
  if (!str(f.on)) throw new Error("--join-with needs --on <field both sources share>.");
  const joined = joinRecordSets(first, await loadOne(str(f["join-with"]), {}), str(f.on)!);
  for (const u of joined.unmatched.slice(0, 5)) console.error(`not joined: ${u}`);
  if (joined.unmatched.length > 5) console.error(`...and ${joined.unmatched.length - 5} more not joined`);
  return joined;
}

async function loadOne(file: string | undefined, f: Args["flags"]): Promise<RecordSet> {
  if (str(f.sqlite)) {
    if (str(f.table)) return fromSqliteTable(resolve(str(f.sqlite)!), str(f.table)!, { key: str(f.key) });
    if (!str(f.sql)) throw new Error("--sqlite needs --table name, or --sql \"select ...\".");
    return fromSqlite(resolve(str(f.sqlite)!), str(f.sql)!, { key: str(f.key) });
  }
  if (str(f.api)) {
    const env = str(f["auth-env"]);
    if (env && !process.env[env]) throw new Error(`The environment variable ${env} is empty.`);
    return fromApi({ url: str(f.api)!, path: str(f.path), ...(env ? { headers: { authorization: `Bearer ${process.env[env]}` } } : {}) });
  }
  if (!file) throw new Error("Say where the records are: a .csv or .json file, --sqlite, or --api.");
  if (/\.csv$/i.test(file)) return fromCsvFile(resolve(file));
  if (/\.xlsx$/i.test(file)) return fromXlsxFile(resolve(file), { sheet: str(f.sheet) });
  if (/\.json$/i.test(file)) return fromJsonFile(resolve(file), str(f.path));
  throw new Error(`Do not know how to read "${file}". Use a .csv, .json or .xlsx file, --sqlite, or --api.`);
}

/** `--take "last 4 letters"` as a link. */
function takeLink(link: Link, text: string): Link {
  const [take, ...rest] = text.trim().split(/\s+/);
  const [count, of] = rest.length === 1 ? ["1", rest[0]] : rest;
  const made = asLink({ fill: "part", field: link.fill === "record" ? link.field : "", take, count, of: of === "word" ? "words" : of === "letter" ? "letters" : of });
  if (!made || rest.length > 2) throw new Error('--take goes with a field and reads "first word", "last word", "first 2 words" or "last 4 letters".');
  return made;
}

const placeSaid = (where: string[]): string => (where.some((w) => w.includes("header")) ? "header" : where.some((w) => w.includes("footer")) ? "footer" : where.some((w) => w.includes("footnotes")) ? "footnotes" : "endnotes");
const linkSaid = (l: Link | undefined): string =>
  !l ? "NOT LINKED" : l.fill === "record" ? `field "${l.field}"${l.format ? `, written ${formatSaid(l.format)}` : ""}` : l.fill === "join" ? `fields ${l.fields.join(" + ")} joined${l.with !== undefined ? ` with "${l.with}"` : ""}` : l.fill === "sum" ? `the sum of ${l.fields.join(" + ")}${l.currency ? ` in ${l.currency}` : ""}` : l.fill === "dateplus" ? `"${l.field}" plus ${l.days} days` : l.fill === "part" ? `${partSaid(l)} of "${l.field}"` : l.fill === "image" ? `a picture named in "${l.field}", ${l.widthMm ?? 40} mm wide` : l.fill === "tick" ? `ticked when "${l.field}" ${l.equals ? `is "${l.equals}"` : "says yes"}` : l.fill === "today" ? "the date of the fill" : l.fill === "fixed" ? `fixed text "${l.value}"` : l.fill === "by_hand" ? "left to write in by hand" : l.fill === "ignore" ? "not a blank, left as it is" : l.fill === "signing" && l.signer ? `left for signing by ${l.signer}` : "left for signing";

function show(form: Form): string {
  const lines = [
    `${form.name}  (id: ${form.id})`,
    `Map: ${form.confirmedAt ? `confirmed ${form.confirmedAt}` : "NOT confirmed"}${form.proposedBy ? `, proposed by ${form.proposedBy}` : ""}`,
    "", "Blanks:",
    ...form.blanks.map((b) => `  ${b.id.padEnd(4)} ${b.label}\n       on the form: ${b.line}${b.clause ? `\n       inside optional clause: ${b.clause}` : ""}${b.where ? `\n       in the ${placeSaid(b.where)}` : ""}\n       filled from: ${linkSaid(form.map[b.id])}`),
  ];
  if (form.repeats?.length) {
    lines.push("", "Repeating parts (one for each item of a list field):");
    for (const r of form.repeats) lines.push(`  a ${r.kind} for each item of "${r.list}", taking: ${r.fields.join(", ") || "nothing"}`);
  }
  if (form.trackedChanges) lines.push("", "This form has tracked changes. They are accepted when it is filled.");
  if (form.choices?.length) lines.push("", "Choices left for hand (FormFill does not strike options out):", ...form.choices.map((c) => `  ${c}`));
  if (form.clauses.length) {
    lines.push("", "Optional clauses:");
    for (const c of form.clauses) {
      const rules = form.rules.filter((r) => r.clauseId.toLowerCase() === c);
      lines.push(`  ${c}: ${rules.length ? rules.map((r) => r.describedAs).join("; ") : "no rule, always in"}`);
    }
  }
  return lines.join("\n");
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = parse(rest);
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") { console.log(HELP); return; }
  const c = config();
  const store = new Store(c.dataDir);
  store.webhook = c.webhook;
  store.who = str(a.flags.by) ?? actingUser() ?? userInfo().username;
  // One id per run of the command, so every log line it causes can be traced to that run.
  store.request = randomUUID();

  if (cmd === "web") {
    const { startServer } = await import("./server.js");
    const port = Number(str(a.flags.port)) || c.port;
    const host = serverSettings().host;
    const local = host === "127.0.0.1" || host === "localhost" || host === "::1";
    // Listening beyond this machine with no sign-in would hand every form and filled file to anyone who can reach it.
    if (!local && !(await store.accounts.on()) && !(await store.keys.on())) throw new Error(`FORMFILL_HOST is ${host}, which other machines can reach, and there is no account and no key. Add one first: formfill user add <name> --roles admin`);
    await startServer({ port, store, host });
    console.log(local ? `FormFill is open at http://127.0.0.1:${port}  (this machine only). Process id ${process.pid}. Ctrl+C to stop.` : `FormFill is listening on ${host}:${port} with sign-in on. It speaks plain HTTP: put it behind HTTPS. Process id ${process.pid}.`);
    return;
  }
  if (cmd === "user") {
    const [action, name] = a._;
    if (action === "list" || !action) {
      const all = await store.accounts.list();
      console.log(all.length ? all.map((u) => `${u.name.padEnd(24)} ${u.roles.join(", ")}`).join("\n") : "No accounts. The web screen has no sign-in until one is added: formfill user add <name> --roles admin");
      return;
    }
    if (action === "remove" && name) { console.log((await store.accounts.remove(name)) ? `Removed ${name}.` : `There is no account "${name}".`); return; }
    if (action === "add" && name) {
      const roles = (str(a.flags.roles) ?? "").split(",").map((r) => r.trim()).filter(Boolean) as Role[];
      // The password is never taken from the command line, where it would be kept in the shell's history.
      let password = newPasswordSetting();
      if (!password) {
        if (!process.stdin.isTTY) throw new Error("Give the password at the prompt (run this in a terminal), or in the FORMFILL_NEW_PASSWORD setting.");
        const { createInterface } = await import("node:readline/promises");
        const { Writable } = await import("node:stream");
        process.stdout.write(`Password for ${name} (twelve letters or more; typing is hidden): `);
        const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: true });
        password = await rl.question("");
        rl.close();
        process.stdout.write("\n");
      }
      await store.accounts.add(name, password, roles);
      console.log(`Account "${name}" may now sign in to the web screen as: ${roles.join(", ")}.`);
      return;
    }
    throw new Error("formfill user list | formfill user add <name> --roles editor,confirmer,filler,admin | formfill user remove <name>");
  }
  if (cmd === "remove") {
    const id = a._[0];
    if (!id) throw new Error("formfill remove <form>");
    const name = await store.remove(id);
    console.log(`"${id}" is off the list. Nothing was deleted: it was moved aside as ${name}. Bring it back with: formfill restore ${name}`);
    return;
  }
  if (cmd === "restore") {
    if (!a._[0]) { const gone = await store.removed(); console.log(gone.length ? gone.map((g) => `${g.name}`).join("\n") : "No removed forms."); return; }
    const form = await store.restore(a._[0]);
    console.log(`"${form.name}" is back on file as ${form.id}, as it was.`);
    return;
  }
  if (cmd === "sweep") {
    const days = Number(str(a.flags.days));
    const removed = await store.sweep(days);
    console.log(`${removed} filled file${removed === 1 ? "" : "s"} and report${removed === 1 ? "" : "s"} older than ${days} days removed. Forms, maps and the log were not touched.`);
    return;
  }
  if (cmd === "key") {
    const [action, name] = a._;
    if (action === "list" || !action) { const all = await store.keys.list(); console.log(all.length ? all.map((k) => `${k.name.padEnd(24)} ${k.roles.join(", ")}  made ${k.createdAt.slice(0, 10)}`).join("\n") : "No keys."); return; }
    if (action === "remove" && name) { console.log((await store.keys.remove(name)) ? `Removed the key "${name}". Programs using it are refused from now on.` : `There is no key "${name}".`); return; }
    if (action === "add" && name) {
      const key = await store.keys.add(name, (str(a.flags.roles) ?? "").split(",").map((r) => r.trim()).filter(Boolean) as Role[]);
      console.log(`A key for "${name}". It is shown this once and is not kept; store it where your program reads its settings.\n\n  ${key}\n\nSend it as:  Authorization: Bearer <the key>`);
      return;
    }
    throw new Error("formfill key list | formfill key add <name> --roles filler | formfill key remove <name>");
  }
  if (cmd === "log") {
    const check = await store.log.verify();
    if (a.flags.verify) { console.log(check.ok ? `The log is whole: ${check.lines} lines, each following from the one before.` : `The log is BROKEN at line ${check.brokenAt}: ${check.why}.`); if (!check.ok) process.exitCode = 2; return; }
    const entries = await store.log.read();
    for (const e of entries.slice(-(Number(str(a.flags.last)) || 50))) console.log(`${e.at.slice(0, 16).replace("T", " ")}  ${e.who.padEnd(14)} ${e.what.padEnd(14)} ${e.form}${e.detail ? `  (${e.detail})` : ""}`);
    if (!check.ok) { console.log(`\nThe log is BROKEN at line ${check.brokenAt}: ${check.why}.`); process.exitCode = 2; }
    return;
  }
  if (cmd === "json") {
    // One JSON request on standard input, one JSON answer on standard output. Nothing else is printed.
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    let request: unknown;
    try { request = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { request = null; }
    const answer = request === null ? { ok: false, code: "bad_request", error: "Standard input is not one JSON object.", details: [] } : await answerJson(request);
    process.stdout.write(`${JSON.stringify(answer)}\n`);
    if (answer.ok !== true) process.exitCode = 2;
    return;
  }
  if (cmd === "quote") {
    const jobPath = a._[0], ratesPath = str(a.flags.rates);
    if (!jobPath || !ratesPath) throw new Error("formfill quote <job.json> --rates <rates.csv> [--save quote.json] [--form <form id>] [--out dir]");
    const job = JSON.parse(await readFile(resolve(jobPath), "utf8")) as Record<string, unknown>;
    if (!Array.isArray(job.lines)) throw new Error(`${basename(jobPath)} has no "lines": a list of { "code", "quantity" }.`);
    const rates = await loadRecords(ratesPath, {});
    const q = priceQuote({ lines: job.lines as QuoteLineAsked[], rates, currency: String(job.currency ?? "USD"), taxPercent: job.tax_percent === undefined ? undefined : String(job.tax_percent), discountPercent: job.discount_percent === undefined ? undefined : String(job.discount_percent) });
    if (q.problems.length) { console.log(`Not priced. Nothing was filled.\n- ${q.problems.join("\n- ")}`); process.exitCode = 2; return; }
    for (const l of q.lines) console.log(`${l.code.padEnd(8)} ${l.quantity.padStart(6)} x ${(l.unitCents / 100).toFixed(2).padStart(9)} = ${(l.amountCents / 100).toFixed(2).padStart(10)}   ${l.description}  (${l.from})`);
    console.log(q.working);
    const { lines: _asked, ...given } = job;
    const customersPath = str(a.flags.customers);
    const facts = jobFacts(Object.fromEntries(Object.entries(given).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)])), customersPath ? await loadRecords(customersPath, {}) : undefined);
    if (customersPath) console.log(`Customer: ${facts.customer ?? facts.customer_id} (${facts.customer_from})`);
    const record = quoteRecord(q, facts, { ...(str(a.flags["date-locale"]) ? { locale: str(a.flags["date-locale"])! } : {}) });
    const save = str(a.flags.save);
    if (save) { await mkdir(dirname(resolve(save)), { recursive: true }); await writeFile(resolve(save), `${JSON.stringify([record], null, 2)}\n`); console.log(`\nThe priced quote is saved as a record in ${save}: propose and confirm a quote form's map against it.`); }
    const formId = str(a.flags.form);
    if (!formId) { console.log("\nPriced. To fill a quote form with it: --form <form id> (a form on file, its map confirmed)."); return; }
    const form = await store.get(formId);
    const out = await fill({ form, file: await store.file(formId), record, recordFrom: `${basename(jobPath)} priced from ${rates.source}`, ...(str(a.flags["date-locale"]) ? { dateLocale: str(a.flags["date-locale"])! } : {}) });
    const name = `${form.id}-${String(job.quote_number ?? "quote").replace(/[^\w-]+/g, "-")}`;
    const dir = resolve(str(a.flags.out) ?? join(c.dataDir, "forms", form.id, "out"));
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${name}.${out.ext}`), out.file);
    await writeFile(join(dir, `${name}.report.md`), `${reportMarkdown(out.report)}\n## How the total was worked out\n\n${q.lines.map((l) => `- ${l.code}: ${l.quantity} x ${(l.unitCents / 100).toFixed(2)} = ${(l.amountCents / 100).toFixed(2)} (${l.from})`).join("\n")}\n- ${q.working}\n`);
    await store.filled(form, `${basename(jobPath)} priced from ${rates.source}`, out.report);
    console.log(`\n${out.report.headline}\nWritten: ${join(dir, `${name}.${out.ext}`)} and its report.`);
    if (out.report.problems) process.exitCode = 2;
    return;
  }
  if (cmd === "calls") {
    const calls = (await store.log.read()).filter((e) => e.what === "model.called").slice(-(Number(str(a.flags.last)) || 20));
    if (!calls.length) { console.log("No model has been called from this data folder."); return; }
    const price = modelPrices();
    for (const e of calls) {
      const u = e.usage;
      if (!u) { console.log(`${e.at.slice(0, 16).replace("T", " ")}  ${e.form}  ${e.detail ?? ""}`); continue; }
      const cost = !price ? "cost unknown: no price is set" : u.inputTokens === null || u.outputTokens === null ? "cost unknown: token counts not given" : `$${((u.inputTokens * price.inPerMillion + u.outputTokens * price.outPerMillion) / 1_000_000).toFixed(4)}`;
      console.log(`${e.at.slice(0, 16).replace("T", " ")}  ${e.form}  ${u.model}  ${u.inputTokens ?? "?"} in, ${u.outputTokens ?? "?"} out  ${u.ms} ms  ${cost}`);
    }
    return;
  }
  if (cmd === "verify") {
    const [filePath, reportPath] = a._;
    if (!filePath || !reportPath) throw new Error("formfill verify <filled file> <its .report.json> [--form <form id>]");
    const result = verifyFilled(await readFile(resolve(filePath)), JSON.parse(await readFile(resolve(reportPath), "utf8")), str(a.flags.form) ? await store.get(str(a.flags.form)!) : undefined);
    for (const line of result.said) console.log(line);
    if (!result.ok) process.exitCode = 2;
    return;
  }
  if (cmd === "forms") {
    const forms = await store.list();
    for (const u of await store.unreadable()) { console.log(`CANNOT BE READ  ${u.id}: ${u.why}`); process.exitCode = 2; }
    console.log(forms.length ? forms.map((f) => `${f.id.padEnd(30)} ${f.blanks.length} blanks  ${f.confirmedAt ? "confirmed" : "not confirmed"}  ${f.name}`).join("\n") : "No forms on file yet. Add one: formfill add <form.docx>");
    return;
  }
  if (cmd === "demo") {
    const { runDemo } = await import("./demo.js");
    await runDemo(resolve(str(a.flags.out) ?? "formfill-demo"));
    return;
  }
  if (cmd === "check") {
    const file = a._[0];
    if (!file) throw new Error("Which file? formfill check <form.docx>");
    const bytes = await readFile(resolve(file));
    const c = isPdf(bytes) ? await readPdfBlanks(bytes).then((r) => ({ blanks: r.blanks, clauses: [] as string[], problems: r.blanks.length ? [] : ["This PDF has no fields to fill."] }), (e: Error) => ({ blanks: [], clauses: [] as string[], problems: [e.message] })) : checkFile(bytes);
    console.log(`${basename(file)}: ${c.blanks.length} blank${c.blanks.length === 1 ? "" : "s"}${c.clauses.length ? `, optional clauses: ${c.clauses.join(", ")}` : ""}`);
    for (const b of c.blanks) console.log(`  ${b.id.padEnd(4)} ${b.label}\n       on the form: ${b.line}\n       place: ${b.where ? (placeSaid(b.where)) : "body"}${b.clause ? `, inside optional clause ${b.clause}` : ""}`);
    console.log(c.problems.length ? `\nBefore this form can be used:\n- ${c.problems.join("\n- ")}` : "\nNothing stands in the way. Next: formfill add <form.docx>");
    if (c.problems.length) process.exitCode = 2;
    return;
  }
  if (cmd === "page") {
    const where = a._[0];
    if (!where) throw new Error("formfill page <https address | file.html> [--url address] [--form N] [--add --name Name]");
    const isFile = !/^https?:\/\//i.test(where);
    const page = await readPage(isFile ? where : undefined, isFile ? str(a.flags.url) ?? `file:${basename(where)}` : where);
    console.log(`${page.url}: ${page.forms.length} form${page.forms.length === 1 ? "" : "s"}${page.captcha ? "; it has a CAPTCHA or bot check, so FormFill stops here" : ""}${page.needsBrowser ? "; the page builds itself with scripts, which needs a browser (not built yet)" : ""}`);
    for (const f of page.forms) {
      console.log(`\nForm ${f.index}${f.title ? `: ${f.title}` : ""}${f.signIn ? "  (a sign-in form: sign in yourself)" : ""}`);
      for (const x of f.fields) console.log(`  ${x.never ? "NEVER FILLED" : "can be filled"}  ${x.label}  [${x.type}${x.required ? ", required" : ""}]${x.options ? `  options: ${x.options.join(" / ")}` : ""}${x.never ? `  (${x.never})` : ""}`);
    }
    if (page.frames.length) console.log(`\nFrames: ${page.frames.join(", ")}`);
    if (a.flags.add) {
      const kept = await store.addForm(newWebForm(page, str(a.flags.name) ?? (page.forms[(Number(str(a.flags.form)) || 1) - 1]?.title || "Web form"), Number(str(a.flags.form)) || 1));
      console.log(`\nKept as "${kept.name}" (id: ${kept.id}). Next: formfill propose ${kept.id} <records>`);
    }
    return;
  }
  if (cmd === "add") {
    const file = a._[0];
    if (!file) throw new Error("Which file? formfill add <form.docx>");
    const form = await store.add(await readFile(resolve(file)), str(a.flags.name) ?? basename(file).replace(/\.(docx|pdf)$/i, ""), basename(file));
    console.log(show(form));
    console.log(`\nNext: formfill propose ${form.id} <records>`);
    return;
  }

  if (!["show", "replace", "propose", "link", "rule", "confirm", "fill", "plan"].includes(cmd)) throw new Error(`Unknown command "${cmd}". Run: formfill help`);
  const id = a._[0];
  if (!id) throw new Error(`Which form? Run "formfill forms" to see them.`);
  const form = await store.get(id);

  if (cmd === "replace") {
    const file = a._[1];
    if (!file) throw new Error("formfill replace <form> <new version of the file>");
    const r = await store.replace(form.id, await readFile(resolve(file)), basename(file));
    console.log(`"${form.name}" now uses ${basename(file)}.`);
    console.log(`Links carried over: ${r.carried.length}${r.carried.length ? ` (${r.carried.join(", ")})` : ""}`);
    if (r.toLink.length) console.log(`To link by hand: ${r.toLink.join(", ")}`);
    if (r.gone.length) console.log(`No longer on the form: ${r.gone.join(", ")}`);
    console.log(`The map needs a new yes: formfill show ${form.id}, then formfill confirm ${form.id} <records>`);
    return;
  }
  if (cmd === "plan") {
    if (form.kind !== "web" || !form.web) throw new Error(`"${form.name}" is not a web form. Use: formfill fill`);
    const set = await loadRecords(a._[1], a.flags);
    const page = await readPage(str(a.flags.html), form.web.url);
    if (a.flags.all) {
      const batch = planWebFills({ form, page, records: set.records, where: set.where, source: set.source, dateLocale: str(a.flags["date-locale"]) });
      const dir = resolve(str(a.flags.out) ?? join(c.dataDir, "forms", form.id, "out"));
      await mkdir(dir, { recursive: true });
      for (const p of batch.plans) {
        await writeFile(join(dir, `${form.id}-${p.record.replace(/[^\w]+/g, "-")}.plan.json`), `${JSON.stringify(p.plan, null, 2)}\n`);
        console.log(`${p.record}: ${p.plan.report.headline}`);
      }
      console.log(`${batch.ready} of ${batch.plans.length} plans have nothing to check; ${batch.needALook} need a look. Nothing was typed or sent, and each plan needs its own yes before anyone acts on it.\n  ${dir}`);
      if (batch.needALook) process.exitCode = 2;
      return;
    }
    const where = str(a.flags.where);
    const i = where ? pickRecord(set, { field: where.split("=")[0], equals: where.split("=").slice(1).join("=") }).index : pickRecord(set, (Number(str(a.flags.row)) || 1) - 1).index;
    const plan = planWebFill({ form, page, record: set.records[i], recordFrom: `${set.source}, ${set.where(i)}`, preview: !!a.flags.preview, dateLocale: str(a.flags["date-locale"]) });
    const outDir = resolve(str(a.flags.out) ?? join(c.dataDir, "forms", form.id, "out"));
    await mkdir(outDir, { recursive: true });
    const base = join(outDir, `${form.id}-${set.where(i).replace(/[^\w]+/g, "-")}`);
    await writeFile(`${base}.plan.json`, `${JSON.stringify(plan, null, 2)}\n`);
    await store.filled(form, `${set.source}, ${set.where(i)}`, plan.report, true);
    await writeFile(`${base}.report.md`, reportMarkdown(plan.report));
    console.log(plan.report.headline);
    for (const act of plan.actions) console.log(`  ${act.do === "type" ? `type "${act.value}" into` : act.do === "choose" ? `choose "${act.shown}" in` : act.do === "tick" ? "tick" : "leave unticked"} ${act.field}`);
    for (const f of plan.leftAlone) console.log(`  will not touch "${f.label}": ${f.why}`);
    console.log(`Nothing was typed into the page and nothing was sent. Submitting is yours to do.\n  ${base}.plan.json`);
    if (plan.report.problems) process.exitCode = 2;
    return;
  }
  if (cmd === "show") { console.log(show(form)); const p = mapProblems(form); if (p.length) console.log(`\nBefore this map can be confirmed:\n- ${p.join("\n- ")}`); return; }

  if (cmd === "propose") {
    const set = await loadRecords(a._[1], a.flags);
    // A proposer of your own, from a file that exports propose(form, fields). What it returns is checked when the links are set.
    const own = str(a.flags.proposer);
    const proposal: Proposal = own ? (await import(pathToFileURL(resolve(own)).href) as { propose(f: typeof form, x: readonly string[]): Proposal }).propose(form, set.fields) : await proposeMap(form, set.fields);
    if (proposal.usage) await store.modelCalled(form, proposal.usage);
    const { form: next, refused } = setLinks({ ...form, map: {} }, proposal.links, set.fields, proposal.by);
    await store.save({ ...next, confirmedAt: null, proposedBy: proposal.by });
    console.log(show({ ...next, proposedBy: proposal.by }));
    for (const n of [...proposal.notes, ...refused]) console.log(`note: ${n}`);
    console.log(`\nRead every line. Fix one with: formfill link ${form.id} <blank> <target>\nThen: formfill confirm ${form.id} <records>`);
    return;
  }
  if (cmd === "link") {
    const [, blank, ...t] = a._;
    const target = t.join(" ") || (str(a.flags.join) || str(a.flags.sum) ? "@special" : "");
    if (!blank || !target) throw new Error("formfill link <form> <blank> <field | @today | @hand | @sign | @ignore | =fixed text>");
    const link: Link = target === "@today" ? { fill: "today" } : target === "@hand" ? { fill: "by_hand" } : target === "@sign" || target.startsWith("@sign:") ? { fill: "signing", ...(target.length > 6 ? { signer: target.slice(6).trim() } : {}) } : target === "@ignore" ? { fill: "ignore" } : target.startsWith("=") ? { fill: "fixed", value: target.slice(1) } : { fill: "record", field: target };
    const special: Link | null =
      str(a.flags.join) ? { fill: "join", fields: str(a.flags.join)!.split(",").map((f) => f.trim()).filter(Boolean), ...(typeof a.flags.with === "string" ? { with: a.flags.with } : {}) }
      : str(a.flags.sum) ? { fill: "sum", fields: str(a.flags.sum)!.split(",").map((f) => f.trim()).filter(Boolean), ...(str(a.flags.currency) ? { currency: str(a.flags.currency)! } : {}) }
      : str(a.flags["plus-days"]) && link.fill === "record" ? { fill: "dateplus", field: link.field, days: Number(str(a.flags["plus-days"])) }
      : str(a.flags.take) ? takeLink(link, str(a.flags.take)!)
      : null;
    if (special) {
      const done = setLinks(form, { [blank]: special });
      if (done.refused.length) throw new Error(`${done.refused.join("; ")}. A join or a sum names two or more fields, separated by commas.`);
      await store.save(done.form);
      console.log(`${blank}: ${linkSaid(done.form.map[blank])}. The map needs confirming again.`);
      return;
    }
    if (a.flags.picture !== undefined) {
      if (link.fill !== "record") throw new Error("--picture goes with a field: formfill link <form> <blank> <field> --picture [width in mm]");
      const pic: Link = { fill: "image", field: link.field, ...(Number(str(a.flags.picture)) ? { widthMm: Number(str(a.flags.picture)) } : {}) };
      const done = setLinks(form, { [blank]: pic });
      if (done.refused.length) throw new Error(done.refused.join("; "));
      await store.save(done.form);
      console.log(`${blank}: ${linkSaid(pic)}. The map needs confirming again.`);
      return;
    }
    if (a.flags.tick !== undefined) {
      if (link.fill !== "record") throw new Error("--tick goes with a field: formfill link <form> <blank> <field> --tick [value]");
      const tick: Link = { fill: "tick", field: link.field, ...(str(a.flags.tick) ? { equals: str(a.flags.tick)! } : {}) };
      const done = setLinks(form, { [blank]: tick });
      if (done.refused.length) throw new Error(done.refused.join("; "));
      await store.save(done.form);
      console.log(`${blank}: ${linkSaid(tick)}. The map needs confirming again.`);
      return;
    }
    if (str(a.flags.as)) {
      const format = parseFormat(str(a.flags.as)!);
      if (!format || link.fill !== "record") throw new Error("--as goes with a field, and is one of: date:long, date:short, date:iso, money:USD (any currency code), number:2 (decimals), upper, lower.");
      link.format = format;
    }
    const { form: next, refused } = setLinks(form, { [blank]: link });
    if (refused.length) throw new Error(refused.join("; "));
    await store.save(next);
    console.log(`${blank}: ${linkSaid(link)}. The map needs confirming again.`);
    return;
  }
  if (cmd === "rule") {
    const [, clause, field, op, ...v] = a._;
    if (!clause) throw new Error("formfill rule <form> <clause> <field> <op> [value]");
    const others = form.rules.filter((r) => r.clauseId.toLowerCase() !== clause.toLowerCase());
    if (a.flags.clear) { await store.save(setRules(form, others)); console.log(`Rules for "${clause}" removed. It is always in now.`); return; }
    const ops = ["equals", "notEquals", "greaterThan", "lessThan", "exists", "missing", "includes"];
    if (!field || !ops.includes(op)) throw new Error(`A rule is: <field> <op> [value], where op is one of ${ops.join(", ")}.`);
    if (!form.clauses.includes(clause.toLowerCase())) throw new Error(`This form has no optional clause "${clause}". It has: ${form.clauses.join(", ") || "none"}.`);
    const value = v.join(" ");
    const when: ClauseCondition = { field, op: op as ClauseCondition["op"], ...(value ? { value } : {}) };
    const describedAs = str(a.flags.why) ?? `${field} ${op}${value ? ` ${value}` : ""}`;
    await store.save(setRules(form, [...form.rules, { clauseId: clause.toLowerCase(), describedAs, when: [when] }]));
    console.log(`"${clause}" goes in when: ${describedAs}. The map needs confirming again.`);
    return;
  }
  if (cmd === "confirm") {
    const set = a._[1] || str(a.flags.sqlite) || str(a.flags.api) ? await loadRecords(a._[1], a.flags) : undefined;
    await store.save(confirmMap(form, set?.fields));
    console.log(`Confirmed. "${form.name}" is filled from this map from now on, with no model call.`);
    return;
  }
  if (cmd === "fill") {
    if (form.kind === "web") throw new Error(`"${form.name}" is a form on a website. FormFill does not type into pages or submit them. Use: formfill plan ${form.id} <records>`);
    const set = await loadRecords(a._[1], a.flags);
    const file = await store.file(form.id);
    const where = str(a.flags.where);
    const picks = a.flags.all ? set.records.map((_, i) => i)
      : [where ? pickRecord(set, { field: where.split("=")[0], equals: where.split("=").slice(1).join("=") }).index : pickRecord(set, (Number(str(a.flags.row)) || 1) - 1).index];
    const pictures: Record<string, Buffer> = {};
    if (str(a.flags.pictures)) {
      const dir = resolve(str(a.flags.pictures)!);
      for (const name of await readdir(dir)) if (/\.(png|jpe?g)$/i.test(name)) pictures[name] = await readFile(join(dir, name));
    }
    const outDir = resolve(str(a.flags.out) ?? join(c.dataDir, "forms", form.id, "out"));
    await mkdir(outDir, { recursive: true });
    // Values a person supplies for fields the record leaves empty: from a file, or asked for here.
    let typed: Record<string, string> = str(a.flags.answers) ? JSON.parse(await readFile(resolve(str(a.flags.answers)!), "utf8")) : {};
    const typedBy = str(a.flags["typed-by"]);
    if (a.flags.ask && picks.length === 1 && process.stdin.isTTY) {
      const { createInterface } = await import("node:readline/promises");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      for (const m of missingFields(form, set.records[picks[0]])) { const answer = (await rl.question(`${m.label} (field "${m.field}" is empty in ${set.where(picks[0])}): `)).trim(); if (answer) typed = { ...typed, [m.field]: answer }; }
      rl.close();
    }
    if (a.flags.all) {
      // Every record (or those that pass --only), each with its own file and report, and one summary to read.
      const only = str(a.flags.only) ? [parseCondition(str(a.flags.only)!)] : undefined;
      const batch = await fillBatch({ form, file, set, only, preview: !!a.flags.preview, pictures, typed, typedBy, dateLocale: str(a.flags["date-locale"]), flatten: !!a.flags.flatten,
        alreadyDone: a.flags.resume ? (name) => existsSync(join(outDir, `${name}.report.md`)) : undefined });
      for (const it of batch.items) {
        await writeFile(join(outDir, `${it.name}.${it.ext}`), it.file);
        await writeFile(join(outDir, `${it.name}.report.md`), reportMarkdown(it.report));
        await writeFile(join(outDir, `${it.name}.report.json`), `${JSON.stringify(it.report, null, 2)}\n`);
        await store.filled(form, `${set.source}, ${it.where}`, it.report);
        console.log(`${it.where}: ${it.report.headline}`);
      }
      const sum = batch.summary;
      await writeFile(join(outDir, `${form.id}-SUMMARY.md`), summaryMarkdown(sum));
      if (str(a.flags.zip)) await writeFile(resolve(str(a.flags.zip)!), batchZip(batch.items, sum));
      console.log(`\n${sum.filled} filled: ${sum.ready} ready, ${sum.needALook} need a look.${sum.filteredOut ? ` ${sum.filteredOut} left out by the filter.` : ""}${sum.alreadyDone ? ` ${sum.alreadyDone} were already done.` : ""}`);
      for (const r of sum.reasons.slice(0, 8)) console.log(`  ${r.records} x ${r.why}`);
      console.log(`  ${join(outDir, `${form.id}-SUMMARY.md`)}${str(a.flags.zip) ? `\n  ${resolve(str(a.flags.zip)!)}` : ""}`);
      if (sum.needALook) process.exitCode = 2;
      return;
    }
    let problems = 0;
    for (const i of picks) {
      const { file: made, ext, report } = await fill({ form, file, record: set.records[i], recordFrom: `${set.source}, ${set.where(i)}`, preview: !!a.flags.preview, pictures, typed, typedBy, dateLocale: str(a.flags["date-locale"]) , flatten: !!a.flags.flatten });
      const base = join(outDir, `${form.id}-${set.where(i).replace(/[^\w]+/g, "-")}`);
      await writeFile(`${base}.${ext}`, made);
      await writeFile(`${base}.report.md`, reportMarkdown(report));
      await writeFile(`${base}.report.json`, `${JSON.stringify(report, null, 2)}\n`);
      await store.filled(form, `${set.source}, ${set.where(i)}`, report);
      let pdfSaid = "";
      if ((a.flags.pdf || a.flags.pdfa) && ext === "docx") {
        try {
          const pdf = await docxToPdf(made, `${basename(base)}.docx`, { archive: !!a.flags.pdfa });
          if (pdf) await writeFile(`${base}.pdf`, pdf);
          pdfSaid = pdf ? (a.flags.pdfa ? "  + PDF/A" : "  + PDF") : "  (no PDF: no converter is set up, see README)";
        } catch (e) { if (!(e instanceof PdfFailed)) throw e; pdfSaid = `  (${e.message})`; }
      }
      const stillMissing = missingFields(form, set.records[i]).filter((m) => !typed[m.field]?.trim());
      if (stillMissing.length) console.log(`  ${set.where(i)} has nothing in: ${stillMissing.map((m) => m.field).join(", ")}. Give them with --answers file.json (or --ask).`);
      if (a.flags["save-answers"] && Object.keys(typed).length && a._[1] && /\.(csv|json)$/i.test(a._[1])) {
        // Only on this flag: the values a person typed are written back into the records file, into empty cells only.
        const path = resolve(a._[1]);
        const original = await readFile(path, "utf8");
        const saved = /\.csv$/i.test(path) ? csvWithValues(original, i, typed) : (() => { const r = jsonWithValues(JSON.parse(original), i, typed, str(a.flags.path)); return { text: `${JSON.stringify(r.value, null, 2)}\n`, written: r.written, kept: r.kept }; })();
        if (saved.written.length) { await writeFile(path, saved.text); console.log(`  saved into ${basename(path)}, ${set.where(i)}: ${saved.written.join(", ")}`); }
      }
      problems += report.problems;
      console.log(`${set.where(i)}: ${report.headline}\n  ${base}.${ext}${pdfSaid}`);
    }
    if (problems) process.exitCode = 2;
    return;
  }
  throw new Error(`Unknown command "${cmd}". Run: formfill help`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });
