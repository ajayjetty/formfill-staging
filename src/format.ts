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

/** A date read from a record: an ISO day (2027-01-15, with or without a time), or a date written out with a four-digit year. */
function readDate(raw: string): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(raw.trim());
  if (iso) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12));
    return d.getUTCMonth() === Number(iso[2]) - 1 && d.getUTCDate() === Number(iso[3]) ? d : null;
  }
  // Written out ("1 March 1990", "March 1, 1990"). A bare "03/04/2027" is not read: it could be either order.
  if (!/[A-Za-z]{3,}/.test(raw) || !/\b\d{4}\b/.test(raw)) return null;
  const t = Date.parse(`${raw.trim()} 12:00 UTC`);
  return Number.isNaN(t) ? null : new Date(t);
}

function readNumber(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.,()-]/g, "").replace(/,/g, "");
  if (!/^\(?-?\d+(\.\d+)?\)?$/.test(cleaned)) return null;
  const n = Number(cleaned.replace(/[()]/g, ""));
  return Number.isFinite(n) ? (cleaned.startsWith("(") ? -n : n) : null;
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
  const n = readNumber(v);
  if (n === null) return { value: v, failed: `"${v}" could not be read as a number, so it went in as the record has it` };
  if (format.kind === "money") return { value: new Intl.NumberFormat(locale, { style: "currency", currency: format.currency }).format(n) };
  return { value: new Intl.NumberFormat(locale, { minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals }).format(n) };
}
