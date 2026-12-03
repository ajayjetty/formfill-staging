/**
 * A priced quote from the business's own rate card. The prices are the rate card's, line for line:
 * a quantity times a rate, then a discount and a tax the business sets. Everything is worked in whole
 * cents, so the total is exact. Nothing is guessed: a code with no rate, a price that is not an amount,
 * a quantity that is not a number above zero, or two rates for one code stops the quote and is said.
 * No model is asked. A model may help a person choose which codes a job needs; it never sets a price.
 *
 * The result is one record, so a quote form (a Word file with a repeating row for the lines) is filled
 * the same way as any other form, with a report of where every value came from.
 */
import { readNumber } from "./format.js";
import type { RecordRow, RecordSet } from "./model.js";

/** One line asked for: a code from the rate card and how many. The quantity is text, as a person or a file gives it. */
export type QuoteLineAsked = { code: string; quantity: string };
/** One priced line. Money is in whole cents. `from` says which row of the rate card the price came from. */
export type QuoteLine = { code: string; description: string; unit: string; quantity: string; unitCents: number; amountCents: number; taxable: boolean; from: string };
/** A priced quote. The money is null when anything could not be priced; `problems` says what. */
export type Quote = {
  currency: string; lines: QuoteLine[]; problems: string[];
  subtotalCents: number | null; discountCents: number | null; taxCents: number | null; totalCents: number | null;
  taxPercent: string; discountPercent: string;
  /** The sum written out, for the report: "subtotal 416.50; 10% off 41.65; tax 8.25% on the taxable 347.85 is 28.70; total 403.55". */
  working: string;
};

/** A percentage as text ("8.25") in hundredths of a percent, or null when it is not one from 0 to 100. */
function hundredthsOfPercent(text: string): number | null {
  const t = text.trim().replace(/%$/, "").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const n = Number(w) * 100 + Number(f.padEnd(2, "0"));
  return n <= 10000 ? n : null;
}

/** A quantity in thousandths, exactly: "2.5" is 2500. Null when it is not a number above zero with three decimals at most. */
function thousandths(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const n = Number(w) * 1000 + Number(f.padEnd(3, "0"));
  return n > 0 ? n : null;
}

/** a * b / c, rounded half away from zero, in exact integer arithmetic. */
const mulDiv = (a: number, b: number, c: number): number => {
  const p = BigInt(a) * BigInt(b), q = BigInt(c);
  const r = (p * 2n + (p >= 0n ? q : -q)) / (2n * q);
  return Number(r);
};

const money = (cents: number): string => (cents / 100).toFixed(2);

/** Price the lines of a job from a rate card. The rate card's columns: code, description, unit, price, and taxable (yes or no). */
export function priceQuote(input: { lines: QuoteLineAsked[]; rates: RecordSet; currency: string; taxPercent?: string; discountPercent?: string }): Quote {
  const { rates } = input;
  const currency = input.currency.trim().toUpperCase();
  const problems: string[] = [];
  if (!/^[A-Z]{3}$/.test(currency)) problems.push(`"${input.currency}" is not a currency code such as USD.`);
  for (const col of ["code", "description", "unit", "price", "taxable"]) if (!rates.fields.includes(col)) problems.push(`${rates.source} has no column "${col}".`);
  const taxPercent = (input.taxPercent ?? "0").trim(), discountPercent = (input.discountPercent ?? "0").trim();
  const tax = hundredthsOfPercent(taxPercent), discount = hundredthsOfPercent(discountPercent);
  if (tax === null) problems.push(`The tax "${taxPercent}" is not a percentage from 0 to 100 with two decimals at most.`);
  if (discount === null) problems.push(`The discount "${discountPercent}" is not a percentage from 0 to 100 with two decimals at most.`);
  if (!input.lines.length) problems.push("The quote has no lines.");
  const lines: QuoteLine[] = [];
  input.lines.forEach((asked, i) => {
    const n = i + 1;
    const code = String(asked.code ?? "").trim();
    const qty = thousandths(String(asked.quantity ?? ""));
    if (qty === null) { problems.push(`Line ${n}: the quantity "${asked.quantity}" is not a number above zero.`); return; }
    const hits = rates.records.map((r, at) => ({ r, at })).filter(({ r }) => String(r.code ?? "").trim() === code);
    if (!hits.length) { problems.push(`Line ${n}: there is no rate with the code "${code}" in ${rates.source}.`); return; }
    if (hits.length > 1) { problems.push(`Line ${n}: ${rates.source} has ${hits.length} rates with the code "${code}" (${hits.map((h) => rates.where(h.at)).join(", ").replace(/row /g, "rows ").replace(/, rows /g, ", ").replace(/^rows rows /, "rows ")}). Keep one.`); return; }
    const { r, at } = hits[0]!;
    const where = `${rates.source}, ${rates.where(at)}`;
    const priceText = String(r.price ?? "").trim();
    const price = readNumber(priceText, currency);
    if (price === null || price < 0) { problems.push(`Line ${n}: the rate for "${code}" (${where}) has the price "${priceText}", which is not an amount in ${currency}.`); return; }
    const unitCents = Math.round(price * 100);
    if (Math.abs(price * 100 - unitCents) > 1e-6) { problems.push(`Line ${n}: the rate for "${code}" (${where}) has the price "${priceText}", with more than two decimals.`); return; }
    const taxable = String(r.taxable ?? "").trim().toLowerCase();
    if (!["yes", "no"].includes(taxable)) { problems.push(`Line ${n}: the rate for "${code}" (${where}) says "${r.taxable ?? ""}" for taxable; it must be yes or no.`); return; }
    lines.push({ code, description: String(r.description ?? "").trim(), unit: String(r.unit ?? "").trim(), quantity: String(asked.quantity).trim(), unitCents, amountCents: mulDiv(unitCents, qty, 1000), taxable: taxable === "yes", from: `${where}: "${priceText}" per ${String(r.unit ?? "").trim() || "unit"}` });
  });
  const none = { subtotalCents: null, discountCents: null, taxCents: null, totalCents: null };
  if (problems.length) return { currency, lines, problems, ...none, taxPercent, discountPercent, working: "Not priced: see the problems." };
  const subtotal = lines.reduce((s, l) => s + l.amountCents, 0);
  const off = mulDiv(subtotal, discount!, 10000);
  // The discount is shared over the lines in proportion, so tax is charged on what is actually paid.
  const taxableSubtotal = lines.filter((l) => l.taxable).reduce((s, l) => s + l.amountCents, 0);
  const taxableAfter = taxableSubtotal - mulDiv(taxableSubtotal, discount!, 10000);
  const taxCents = mulDiv(taxableAfter, tax!, 10000);
  const total = subtotal - off + taxCents;
  const working = `subtotal ${money(subtotal)}; ${discountPercent}% off ${money(off)}; tax ${taxPercent}% on the taxable ${money(taxableAfter)} is ${money(taxCents)}; total ${money(total)}`;
  return { currency, lines, problems, subtotalCents: subtotal, discountCents: off, taxCents, totalCents: total, taxPercent, discountPercent, working };
}

/**
 * A priced quote as one record to fill a quote form from: the job's own fields, the lines as a list
 * (for a repeating row with {code} {description} {quantity} {unit} {price} {amount}), and subtotal,
 * discount, tax and total written as money in the quote's currency. Refused while the quote has problems.
 */
export function quoteRecord(q: Quote, job: RecordRow, locale = "en-US"): RecordRow {
  if (q.problems.length || q.totalCents === null) throw new Error(`The quote cannot be filled in: ${q.problems.join(" ")}`);
  const m = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: q.currency }).format(cents / 100);
  return {
    ...job,
    lines: JSON.stringify(q.lines.map((l) => ({ code: l.code, description: l.description, unit: l.unit, quantity: l.quantity, price: m(l.unitCents), amount: m(l.amountCents) }))),
    subtotal: m(q.subtotalCents!), discount: m(q.discountCents!), tax: m(q.taxCents!), total: m(q.totalCents!),
    tax_percent: q.taxPercent, discount_percent: q.discountPercent, working: q.working,
  };
}
