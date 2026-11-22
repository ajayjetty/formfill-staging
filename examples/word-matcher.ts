/**
 * A word matcher for the examples and tests. It is NOT part of the product and is not in the package:
 * matching words to decide what a blank means breaks the project's own rule (check A4). It exists so the
 * walk-throughs can run with no key and no typing of every link. A person still confirms every map.
 *   formfill propose <form> <records> --proposer examples/word-matcher.ts
 * A file given to --proposer exports `propose(form, fields)`. Use your own the same way.
 */
import type { Blank, Form, Link } from "../src/model.js";
import type { Proposal } from "../src/propose.js";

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

/** Links blanks to fields by the words they share. */
export function propose(form: Pick<Form, "blanks">, fields: readonly string[]): Proposal {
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
