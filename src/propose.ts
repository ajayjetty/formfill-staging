/**
 * Proposing the map: which field each blank wants.
 *
 * This is the only step where a model is asked anything, and its answer is only ever a proposal.
 * A person reads the proposed map and confirms it once; after that every fill runs from the stored
 * map with no model call.
 *
 * Two proposers:
 *   stand-in   No key, no network. Compares the words beside each blank with the field names. Good
 *              enough to run the demo and the tests; it is a matcher, not a reader.
 *   anthropic  The builder's own key. Sends the form's blanks (their labels and the lines they stand
 *              on) and the FIELD NAMES of the records. It never sends a record's values.
 */
import type { Blank, Form, Link } from "./model.js";
import { asLink } from "./form.js";
import { config } from "./config.js";

/** A proposed map: a link for each blank the proposer could place, who proposed it, and notes for the person confirming. */
export type Proposal = {
  /** Blank id to proposed link. A blank the proposer could not place has no entry. */
  links: Record<string, Link>;
  /** "stand-in" or the model id. */
  by: string;
  /** Things the person confirming should know. */
  notes: string[];
  /** When a model was asked: how big the request and the answer were, and how long it took. Absent for the stand-in. */
  usage?: { model: string; inputTokens: number | null; outputTokens: number | null; ms: number };
};

const words = (s: string): string[] =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/\be-mail\b/g, "email").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
    // A word of another language is read as its English word (or words), so it can meet an English field name.
    .flatMap((w) => (OTHER_LANGUAGES[w] ?? OTHER_LANGUAGES[w.normalize("NFD").replace(/\p{M}/gu, "")] ?? w).split(" "))
    .filter((w) => w && !STOP.has(w)).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
const STOP = new Set(["the", "of", "a", "an", "to", "for", "and", "or", "in", "on", "is", "at", "by", "this", "that", "your", "no", "number", "nr", "de", "del", "la", "el", "le", "du", "des", "der", "die", "das", "do", "da", "y", "et", "und", "e", "की", "का"]);

/**
 * Common form words in Spanish, French, German, Portuguese and Hindi, each with the English word a
 * field name is likely to use. Only for the stand-in matcher, so a form in one of these languages can
 * be tried with no key. It is a short word list, not a translator: a model reads a form far better.
 */
const OTHER_LANGUAGES: Record<string, string> = {
  // name
  nombre: "name", nom: "name", name: "name", nome: "name", "नाम": "name", prenom: "first", "prénom": "first", vorname: "first", apellido: "last", apellidos: "last", nachname: "last", sobrenome: "last", "उपनाम": "last", completo: "full", complet: "full",
  // date, birth
  fecha: "date", date: "date", datum: "date", data: "date", "तारीख": "date", "दिनांक": "date", nacimiento: "birth", naissance: "birth", geburtsdatum: "date birth", geburt: "birth", nascimento: "birth", "जन्म": "birth",
  // address, city, postcode
  direccion: "address", "dirección": "address", adresse: "address", anschrift: "address", endereco: "address", "endereço": "address", "पता": "address", ciudad: "city", ville: "city", stadt: "city", ort: "city", cidade: "city", "शहर": "city", postal: "postcode", postleitzahl: "postcode", plz: "postcode", cep: "postcode",
  // phone, email
  telefono: "phone", "teléfono": "phone", telephone: "phone", "téléphone": "phone", telefon: "phone", telefone: "phone", "फ़ोन": "phone", "फोन": "phone", correo: "email", courriel: "email", "ईमेल": "email",
  // signature
  firma: "signature", unterschrift: "signature", assinatura: "signature", "हस्ताक्षर": "signature",
  // money, number
  importe: "amount", montant: "amount", betrag: "amount", valor: "amount", "राशि": "amount", numero: "number", "número": "number", nummer: "number",
};

function score(blank: Blank, field: string): number {
  const f = words(field);
  if (!f.length) return 0;
  const label = words(blank.label);
  const line = words(blank.line);
  const inLabel = f.filter((w) => label.includes(w)).length;
  const inLine = f.filter((w) => line.includes(w)).length;
  // Every word of the field name in the label is the strongest sign; the rest of the line counts for less.
  return (inLabel / f.length) * 2 + (label.length ? inLabel / label.length : 0) + (inLine / f.length) * 0.5;
}

/** The stand-in proposer. Deterministic: the same form and fields always give the same proposal. */
export function proposeStandIn(form: Pick<Form, "blanks">, fields: readonly string[]): Proposal {
  const links: Record<string, Link> = {};
  const notes: string[] = [];
  for (const b of form.blanks) {
    const label = words(b.label);
    // A signature line is never a record's to fill, whatever else its label says.
    if (label.some((w) => w === "signature" || w === "signed" || w === "sign")) { links[b.id] = { fill: "signing" }; continue; }
    // A blank that says only "date", with no field that is only a date, wants the date of the fill.
    if (label.length === 1 && label[0] === "date" && !fields.some((f) => words(f).join(" ") === "date")) { links[b.id] = { fill: "today" }; continue; }
    const ranked = fields.map((f) => ({ f, s: score(b, f) })).sort((x, y) => y.s - x.s);
    const best = ranked[0];
    if (best && best.s >= 1.5 && (!ranked[1] || best.s > ranked[1].s)) { links[b.id] = { fill: "record", field: best.f }; continue; }
    if (best && best.s >= 1.5) notes.push(`"${b.label}" could be ${ranked.filter((r) => r.s === best.s).map((r) => r.f).join(" or ")}. Pick one.`);
  }
  notes.unshift("Proposed by the stand-in matcher (no model). It compares words; read every line before you confirm.");
  return { links, by: "stand-in", notes };
}

const SYSTEM = `You link the blanks of a Word form to the fields of a record set.
For each blank you are given its id, a label, and the line of the form it stands on. You are given the field names of the records, and nothing else about them.
For each blank choose exactly one:
- "record": a field holds what this blank wants. Give the field name exactly as listed.
- "today": the blank wants the date the form is filled in.
- "signing": the blank is a signature line, or a name or date written by whoever signs.
- "by_hand": no field fits. A person will write it in.
Never invent a field name. When unsure between two fields, choose "by_hand" and say why in notes. A person will confirm your map before it is used.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["links", "notes"],
  properties: {
    links: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["blank", "fill", "field"],
        properties: {
          blank: { type: "string", description: "The blank's id, as given." },
          fill: { type: "string", enum: ["record", "today", "signing", "by_hand"] },
          field: { type: "string", description: "The field name when fill is record, else an empty string." },
        },
      },
    },
    notes: { type: "array", items: { type: "string" }, description: "Anything the person confirming should check." },
  },
} as const;

/** What is sent to the model, exactly: blank ids, labels and lines, and field names. No record values. */
export function proposalRequest(form: Pick<Form, "blanks" | "name">, fields: readonly string[]): string {
  return JSON.stringify({
    form: form.name,
    blanks: form.blanks.map((b) => ({ id: b.id, label: b.label, line: b.line, ...(b.clause ? { insideOptionalClause: b.clause } : {}) })),
    fields,
  }, null, 2);
}

/** A model's answer turned into a proposal. Anything it got wrong (an unknown blank or field) is dropped and said. */
export function readProposal(answer: unknown, form: Pick<Form, "blanks">, fields: readonly string[], by: string): Proposal {
  const links: Record<string, Link> = {};
  const a = (answer ?? {}) as { links?: unknown; notes?: unknown };
  const notes = Array.isArray(a.notes) ? a.notes.filter((n): n is string => typeof n === "string") : [];
  for (const raw of Array.isArray(a.links) ? a.links : []) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const blank = form.blanks.find((b) => b.id === o.blank);
    if (!blank) { notes.push(`The model named a blank this form does not have (${String(o.blank)}); ignored.`); continue; }
    const link = asLink(o.fill === "record" ? { fill: "record", field: o.field } : { fill: o.fill });
    if (!link) { notes.push(`"${blank.label}": the model gave no usable link; left unlinked.`); continue; }
    if (link.fill === "record" && !fields.includes(link.field)) { notes.push(`"${blank.label}": the model named a field the records do not have ("${link.field}"); left unlinked.`); continue; }
    links[blank.id] = link;
  }
  return { links, by, notes };
}

/** How long one proposal may take before it is stopped. A long form's proposal is one request; two minutes is far past the slowest expected. */
const MODEL_TIMEOUT_MS = 120_000;

/** The model proposer, on the builder's own key. One request per proposal. */
export async function proposeWithAnthropic(form: Pick<Form, "blanks" | "name">, fields: readonly string[], opts: { apiKey: string; model: string; timeoutMs?: number; baseURL?: string }): Promise<Proposal> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const timeoutMs = opts.timeoutMs ?? MODEL_TIMEOUT_MS;
  // One request, one try. A call that fails is said; it is never tried again quietly.
  const client = new Anthropic({ apiKey: opts.apiKey, timeout: timeoutMs, maxRetries: 0, ...(opts.baseURL ? { baseURL: opts.baseURL } : {}) });
  const started = Date.now();
  const response = await client.messages.create({
    model: opts.model,
    max_tokens: 16000,
    system: SYSTEM,
    messages: [{ role: "user", content: proposalRequest(form, fields) }],
    output_config: { format: { type: "json_schema", schema: SCHEMA } },
  }).catch((e: unknown) => {
    if (e instanceof Anthropic.APIConnectionTimeoutError) throw new Error(`The model did not answer within ${Math.ceil(timeoutMs / 1000)} second${Math.ceil(timeoutMs / 1000) === 1 ? "" : "s"}, so the request was stopped. Nothing was changed. Try again, or link the blanks by hand.`);
    if (e instanceof Anthropic.APIConnectionError) throw new Error("The model could not be reached. Nothing was changed. Check the network, or link the blanks by hand.");
    throw e;
  });
  if (response.stop_reason === "refusal") throw new Error("The model declined to read this form. Link the blanks by hand, or use the stand-in proposer.");
  if (response.stop_reason === "max_tokens") throw new Error("The model's answer was cut off. This form has too many blanks for one proposal; link them by hand.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return { ...readProposal(JSON.parse(text), form, fields, opts.model), usage: { model: opts.model, inputTokens: response.usage?.input_tokens ?? null, outputTokens: response.usage?.output_tokens ?? null, ms: Date.now() - started } };
}

/**
 * A proposer of your own: any model, anywhere, including one running on your own machine. It is given
 * the instructions, the request (the form's blanks and the field names, as JSON text: never record
 * values) and the shape of the answer wanted, and returns that answer as an object. Whatever it
 * returns is checked like any model's answer: unknown blanks and fields are dropped and said.
 */
export type Proposer = { name: string; ask(input: { system: string; request: string; schema: unknown }): Promise<unknown> };

/** Propose a map with a proposer of your own. */
export async function proposeWith(proposer: Proposer, form: Pick<Form, "blanks" | "name">, fields: readonly string[]): Promise<Proposal> {
  const started = Date.now();
  const answer = await proposer.ask({ system: SYSTEM, request: proposalRequest(form, fields), schema: SCHEMA });
  // A proposer of your own may say how big its request and answer were, in an `usage` object beside its answer.
  const said = (answer ?? {}) as { usage?: { inputTokens?: unknown; outputTokens?: unknown } };
  const count = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return { ...readProposal(answer, form, fields, proposer.name), usage: { model: proposer.name, inputTokens: count(said.usage?.inputTokens), outputTokens: count(said.usage?.outputTokens), ms: Date.now() - started } };
}

/** Propose a map with whichever proposer the settings choose (config.ts), or with one of your own. */
export async function proposeMap(form: Pick<Form, "blanks" | "name">, fields: readonly string[], opts: { proposer?: Proposer } = {}): Promise<Proposal> {
  if (opts.proposer) return proposeWith(opts.proposer, form, fields);
  const c = config();
  return c.proposer === "anthropic" && c.apiKey ? proposeWithAnthropic(form, fields, { apiKey: c.apiKey, model: c.model }) : proposeStandIn(form, fields);
}
