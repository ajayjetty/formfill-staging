/**
 * How a value from a record is written into a blank, when the map asks for more than "as it is".
 *
 * Nothing here guesses. A value that cannot be read as the thing asked for (a date, a number) goes in
 * exactly as the record has it, and the report says so and flags it.
 */

export type Format =
  /** A date: "long" November 20, 2026; "short" 11/20/2026; "iso" 2026-11-20. */
  | { kind: "date"; style: "long" | "short" | "iso" }
  /** Money in a currency: 1234.5 becomes $1,234.50. */
  | { kind: "money"; currency: string }
  /** A number with thousands separators and a fixed count of decimals. */
  | { kind: "number"; decimals: number }
  | { kind: "upper" }
  | { kind: "lower" };

/** A format as given by a person or a file, checked. Null for anything that is not one. */
export function asFormat(v: unknown): Format | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.kind === "date") return o.style === "long" || o.style === "short" || o.style === "iso" ? { kind: "date", style: o.style } : null;
  if (o.kind === "money") return typeof o.currency === "string" && /^[A-Za-z]{3}$/.test(o.currency) ? { kind: "money", currency: o.currency.toUpperCase() } : null;
  if (o.kind === "number") return Number.isInteger(o.decimals) && (o.decimals as number) >= 0 && (o.decimals as number) <= 6 ? { kind: "number", decimals: o.decimals as number } : null;
  if (o.kind === "upper" || o.kind === "lower") return { kind: o.kind };
  return null;
}

/** "date:long", "money:USD", "number:2", "upper" as typed on the command line. */
export function parseFormat(text: string): Format | null {
  const [kind, arg] = text.trim().split(":");
  if (kind === "date") return asFormat({ kind, style: arg ?? "long" });
  if (kind === "money") return asFormat({ kind, currency: arg ?? "USD" });
  if (kind === "number") return asFormat({ kind, decimals: Number(arg ?? 0) });
  return asFormat({ kind });
}

export const formatSaid = (f: Format): string =>
  f.kind === "date" ? `as a ${f.style} date` : f.kind === "money" ? `as money in ${f.currency}` : f.kind === "number" ? `as a number with ${f.decimals} decimal${f.decimals === 1 ? "" : "s"}` : f.kind === "upper" ? "in capitals" : "in lower case";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
const DAY = "(\\d{1,2})(?:st|nd|rd|th)?";
const DAY_FIRST = new RegExp(`^${DAY} ${MONTH},? (\\d{4})$`, "i");
const MONTH_FIRST = new RegExp(`^${MONTH} ${DAY},? (\\d{4})$`, "i");

/**
 * A date read from a record: an ISO day (2027-01-15, with or without a time), or a whole date written
 * out ("1 March 1990", "March 1st, 1990"). The whole value must be the date, and the day must exist:
 * "February 31" is not rolled on to March, and words around a date are not read past. A bare
 * "03/04/2027" is not read: it could be either order.
 */
function readDate(raw: string): Date | null {
  const t = raw.trim().replace(/\s+/g, " ");
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t), df = DAY_FIRST.exec(t), mf = MONTH_FIRST.exec(t);
  const ymd = iso ? [iso[1], iso[2], iso[3]] : df ? [df[3], MONTHS.indexOf(df[2]!.slice(0, 3).toLowerCase()) + 1, df[1]] : mf ? [mf[3], MONTHS.indexOf(mf[1]!.slice(0, 3).toLowerCase()) + 1, mf[2]] : null;
  if (!ymd) return null;
  const [y, m, day] = ymd.map(Number) as [number, number, number];
  const d = new Date(Date.UTC(y, m - 1, day, 12));
  return d.getUTCMonth() === m - 1 && d.getUTCDate() === day ? d : null;
}

const SIGNS: Record<string, string[]> = { "€": ["EUR"], "£": ["GBP"], "¥": ["JPY", "CNY"], "₹": ["INR"] };

/**
 * The one way a number is read from a record, for formats, sums and clause rules. The whole value must
 * be one number in the form 1234.5 or 1,234.50, with at most a sign, a currency mark or brackets
 * around it. Anything else is not read: "Apt 4 $30" is not 430, "12 to 15" is not 1215, "1.234,56"
 * and "1,2" are written another country's way and are not guessed at. With `currency`, a value marked
 * as another currency, or one like "1.234" that could be either way of writing, is not read.
 */
export function readNumber(raw: string, currency?: string): number | null {
  const t = raw.trim();
  const inBrackets = /^\((.*)\)$/.exec(t);
  const m = /^([-+])?\s*(?:([A-Z]{3})\s*)?([$€£¥₹])?\s*([-+])?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*([€£¥₹])?\s*([A-Z]{3})?$/.exec(inBrackets ? inBrackets[1]!.trim() : t);
  if (!m) return null;
  const [, sign1, code1, mark1, sign2, whole, part, mark2, code2] = m;
  if ((sign1 && sign2) || (code1 && code2) || (mark1 && mark2) || (inBrackets && (sign1 || sign2))) return null;
  if (currency) {
    const code = code1 ?? code2, mark = mark1 ?? mark2;
    if (code && code !== currency) return null;
    if (mark === "$" ? !/D$|^MXN$/.test(currency) : mark && !SIGNS[mark]!.includes(currency)) return null;
    if (part && part.length === 4 && whole!.length <= 3 && whole !== "0") return null;
  }
  const n = Number(whole!.replace(/,/g, "") + (part ?? ""));
  return inBrackets || sign1 === "-" || sign2 === "-" ? -n : n;
}

/** The value as the format asks, or the value untouched with `failed` saying why. */
export function formatValue(raw: string, format: Format, locale = "en-US"): { value: string; failed?: string } {
  const v = raw.trim();
  if (format.kind === "upper") return { value: v.toLocaleUpperCase(locale) };
  if (format.kind === "lower") return { value: v.toLocaleLowerCase(locale) };
  if (format.kind === "date") {
    const d = readDate(v);
    if (!d) return { value: v, failed: `"${v}" could not be read as a date, so it went in as the record has it` };
    if (format.style === "iso") return { value: d.toISOString().slice(0, 10) };
    return { value: new Intl.DateTimeFormat(locale, { dateStyle: format.style, timeZone: "UTC" }).format(d) };
  }
  const n = readNumber(v, format.kind === "money" ? format.currency : undefined);
  if (n === null) return { value: v, failed: `"${v}" could not be read as a number, so it went in as the record has it` };
  if (format.kind === "money") return { value: new Intl.NumberFormat(locale, { style: "currency", currency: format.currency }).format(n) };
  return { value: new Intl.NumberFormat(locale, { minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals }).format(n) };
}
