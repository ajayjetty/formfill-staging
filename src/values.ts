/**
 * Where a blank's value comes from, for every kind of form. One place, so a Word form, a PDF and a
 * web form all read a record the same way and say the same thing about it in the report.
 *
 * Besides a plain field: several fields joined, a sum with its working shown, a date plus a number
 * of days, and a value a person typed in because the record had nothing. A typed value never hides
 * that the record was empty: the report says who typed it and when.
 */
import { formatValue, readNumber } from "./format.js";
import type { Link, RecordRow } from "./model.js";

export type ValueContext = {
  recordFrom: string;
  /** The date of the fill, already written in the chosen style. */
  today: string;
  locale: string;
  /** Values a person typed for fields the record leaves empty, by field name. */
  typed?: Record<string, string>;
  typedBy?: string;
  typedAt?: Date;
};

export type Got = { raw: string; from: string; typed?: boolean };

const YES = ["yes", "y", "true", "x", "1", "on"];
const NO = ["no", "n", "false", "0", "off"];

/**
 * Whether a box is ticked, for every kind of form. With a value named in the rule: when the record has
 * that value. With none: on a plain yes or no only. Null means neither, and the box is left for a person.
 */
export function ticked(link: Link, raw: string): boolean | null {
  const low = raw.trim().toLowerCase();
  if (link.fill === "tick" && link.equals) return low === link.equals.toLowerCase();
  return YES.includes(low) ? true : NO.includes(low) ? false : null;
}

/** The record fields a link reads, for checking them against the records. */
export function fieldsOfLink(link: Link): string[] {
  if (link.fill === "record" || link.fill === "tick" || link.fill === "image" || link.fill === "dateplus") return [link.field];
  if (link.fill === "join" || link.fill === "sum") return link.fields;
  return [];
}

const has = (v: unknown): string => String(v ?? "").trim();

/** One field of the record, or what a person typed for it when the record has nothing. */
function field(name: string, record: RecordRow, ctx: ValueContext): Got {
  const own = has(record[name]);
  if (own) return { raw: own, from: `${ctx.recordFrom}, field "${name}"` };
  const typed = has(ctx.typed?.[name]);
  if (typed) return { raw: typed, typed: true, from: `Typed in by ${ctx.typedBy?.trim() || "a person"} on ${(ctx.typedAt ?? new Date()).toISOString().slice(0, 16).replace("T", " ")} UTC, because ${ctx.recordFrom} has nothing in "${name}"` };
  return { raw: "", from: `${ctx.recordFrom}, field "${name}"` };
}

/** The value a link gives for one record, and where it came from. An empty `raw` means there is nothing to write, and `from` says why. */
export function valueOf(link: Link, record: RecordRow, ctx: ValueContext): Got {
  switch (link.fill) {
    case "record": case "tick": case "image": return field(link.field, record, ctx);
    case "today": return { raw: ctx.today, from: "The date of this fill." };
    case "fixed": return { raw: link.value, from: "Fixed text set in the map." };
    case "join": {
      const parts = link.fields.map((f) => ({ f, got: field(f, record, ctx) }));
      const present = parts.filter((p) => p.got.raw);
      const named = link.fields.map((f) => `"${f}"`).join(" + ");
      if (!present.length) return { raw: "", from: `${ctx.recordFrom}, fields ${named}` };
      const left = parts.filter((p) => !p.got.raw).map((p) => `"${p.f}"`);
      return { raw: present.map((p) => p.got.raw).join(link.with ?? " "), typed: present.some((p) => p.got.typed), from: `${ctx.recordFrom}, fields ${named} joined${left.length ? ` (${left.join(", ")} empty, left out)` : ""}` };
    }
    case "sum": {
      const parts = link.fields.map((f) => ({ f, raw: field(f, record, ctx).raw }));
      const named = link.fields.map((f) => `"${f}"`).join(" + ");
      const empty = parts.filter((p) => !p.raw);
      if (empty.length) return { raw: "", from: `${ctx.recordFrom}, the sum of ${named}: ${empty.map((p) => `"${p.f}"`).join(", ")}` };
      const bad = parts.find((p) => readNumber(p.raw, link.currency) === null);
      if (bad) return { raw: "", from: `${ctx.recordFrom}, the sum of ${named} could not be worked out ("${bad.f}" holds "${bad.raw}", which is not a number), so it` };
      const total = Math.round(parts.reduce((n, p) => n + readNumber(p.raw, link.currency)!, 0) * 100) / 100;
      const shown = link.currency ? new Intl.NumberFormat(ctx.locale, { style: "currency", currency: link.currency }).format(total) : String(total);
      return { raw: shown, from: `${ctx.recordFrom}, worked out: ${parts.map((p) => `${p.f} ${p.raw}`).join(" + ")} = ${total}` };
    }
    case "dateplus": {
      const start = field(link.field, record, ctx);
      if (!start.raw) return start;
      const iso = formatValue(start.raw, { kind: "date", style: "iso" });
      if (iso.failed) return { raw: "", from: `${ctx.recordFrom}, field "${link.field}" holds "${start.raw}", which could not be read as a date, so the date ${link.days} days later` };
      const d = new Date(`${iso.value}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + link.days);
      const out = formatValue(d.toISOString().slice(0, 10), { kind: "date", style: link.style ?? "long" }, ctx.locale).value;
      return { raw: out, typed: start.typed, from: `${ctx.recordFrom}, worked out: "${link.field}" (${iso.value}) plus ${link.days} day${link.days === 1 ? "" : "s"}` };
    }
    default: return { raw: "", from: "" };
  }
}

/** The fields a person would need to type for this record before the form is whole: linked, and empty in the record. In the form's own order. */
export function missingFields(form: { blanks: Array<{ id: string; label: string; clause?: string }>; map: Record<string, Link> }, record: RecordRow): Array<{ field: string; blank: string; label: string }> {
  const out: Array<{ field: string; blank: string; label: string }> = [];
  for (const b of form.blanks) {
    const link = form.map[b.id];
    if (!link) continue;
    for (const f of fieldsOfLink(link)) if (!has(record[f]) && !out.some((o) => o.field === f)) out.push({ field: f, blank: b.id, label: b.label });
  }
  return out;
}
