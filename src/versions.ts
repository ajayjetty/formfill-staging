/**
 * A form changes: next year's version, a corrected clause, a new line. The file is different, so the
 * old map's yes does not cover it. But most blanks are the same blanks, and linking them all again
 * by hand would be the retyping FormFill exists to remove.
 *
 * carryOver moves each link to the blank of the new version that has the same name and kind, when
 * exactly one blank of each version has that name. Nothing else is guessed: a blank that is new, or
 * whose name is shared by several, is left unlinked for a person. The result is never confirmed.
 */
import type { Blank, Form } from "./model.js";

/** The result of carrying a map to a new version of a form: what was carried, what needs a person, what has gone. */
export type CarryOver = {
  form: Form;
  /** Labels of blanks whose link was carried. */
  carried: string[];
  /** Labels of blanks of the new version that need a link from a person. */
  toLink: string[];
  /** Labels of blanks of the old version that the new one no longer has. */
  gone: string[];
};

const key = (b: Blank): string => `${b.kind ?? "word"}|${b.where ? "side" : "body"}|${b.label.toLowerCase().replace(/\s+/g, " ").trim()}`;

/** Carry a confirmed map from an old version of a form to a new one. The new form keeps the old one's id, name and rules, and is not confirmed. */
export function carryOver(old: Form, fresh: Form): CarryOver {
  const count = (blanks: Blank[]) => blanks.reduce((m, b) => m.set(key(b), (m.get(key(b)) ?? 0) + 1), new Map<string, number>());
  const oldCount = count(old.blanks), newCount = count(fresh.blanks);
  const map: Form["map"] = {};
  const carried: string[] = [], toLink: string[] = [];
  for (const b of fresh.blanks) {
    const k = key(b);
    const from = oldCount.get(k) === 1 && newCount.get(k) === 1 ? old.blanks.find((o) => key(o) === k) : undefined;
    const link = from ? old.map[from.id] : undefined;
    if (link) { map[b.id] = link; carried.push(b.label); } else toLink.push(b.label);
  }
  const gone = old.blanks.filter((o) => !newCount.has(key(o))).map((o) => o.label);
  // Rules are kept only for clauses the new version still has.
  const rules = old.rules.filter((r) => fresh.clauses.includes(r.clauseId.toLowerCase()));
  return { form: { ...fresh, id: old.id, name: old.name, map, rules, proposedBy: null, confirmedAt: null, createdAt: old.createdAt }, carried, toLink, gone };
}
