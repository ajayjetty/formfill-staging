/**
 * Deciding which optional clauses belong in a filled form.
 *
 * A clause is switched by a plain rule over the record, evaluated in code. No model is asked.
 * Two things it always does: it says why each clause went in, in the words the rule was written
 * in, and it says which rules it could not decide because a field was empty, instead of treating
 * an empty field as a no.
 */

/** One test of a rule against a record field. */
export type ClauseCondition = {
  field: string;
  /** `includes`: the field holds a list ("a, b" or a JSON list) and one of its items is the value. Whole items are compared; words inside an item are never searched. */
  op: "equals" | "notEquals" | "greaterThan" | "lessThan" | "exists" | "missing" | "includes";
  value?: string | number | boolean;
};

/** Include clause `clauseId` when ALL conditions hold. No conditions: always included. */
export type ClauseRule = {
  clauseId: string;
  describedAs: string;
  when?: ClauseCondition[];
  /** "all" (the default): every condition must hold. "any": one is enough. */
  match?: "all" | "any";
};

export type Facts = Record<string, string | number | boolean | null | undefined>;

/** Which clauses a set of rules puts in for one record, why, and which could not be decided. */
export type ClauseDecision = {
  include: string[];
  because: Array<{ clauseId: string; rule: string }>;
  undecided: Array<{ clauseId: string; rule: string; missing: string[] }>;
};

const present = (v: unknown): boolean =>
  v !== undefined && v !== null && String(v).trim() !== "";

const asNumber = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const cleaned = String(v ?? "").replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

export type ConditionResult = { verdict: boolean | "unknown"; missing?: string };

/** One condition against the record. "unknown" means the field it needs is empty or not a number. */
export function evaluateCondition(cond: ClauseCondition, facts: Facts): ConditionResult {
  const raw = facts[cond.field];
  if (cond.op === "exists") return { verdict: present(raw) };
  if (cond.op === "missing") return { verdict: !present(raw) };
  if (!present(raw)) return { verdict: "unknown", missing: cond.field };
  const value = raw as string | number | boolean;
  switch (cond.op) {
    case "equals":
      return { verdict: String(value).trim().toLowerCase() === String(cond.value ?? "").trim().toLowerCase() };
    case "notEquals":
      return { verdict: String(value).trim().toLowerCase() !== String(cond.value ?? "").trim().toLowerCase() };
    case "includes": {
      const text = String(value).trim();
      let items: unknown[] | null = null;
      if (text.startsWith("[")) { try { const v = JSON.parse(text); if (Array.isArray(v)) items = v; } catch { items = null; } }
      items ??= text.split(",");
      const want = String(cond.value ?? "").trim().toLowerCase();
      return { verdict: items.some((i) => String(i ?? "").trim().toLowerCase() === want) };
    }
    case "greaterThan":
    case "lessThan": {
      const left = asNumber(value);
      const right = asNumber(cond.value);
      if (left === null || right === null) return { verdict: "unknown", missing: cond.field };
      return { verdict: cond.op === "greaterThan" ? left > right : left < right };
    }
    default:
      return { verdict: "unknown", missing: cond.field };
  }
}

/** Which clauses belong. A plain no on any condition wins over an empty field on another. */
export function decideClauses(rules: ClauseRule[], facts: Facts): ClauseDecision {
  const include: string[] = [];
  const because: ClauseDecision["because"] = [];
  const undecided: ClauseDecision["undecided"] = [];
  for (const rule of rules) {
    if (!rule.when?.length) {
      include.push(rule.clauseId);
      because.push({ clauseId: rule.clauseId, rule: rule.describedAs });
      continue;
    }
    const results = rule.when.map((c) => evaluateCondition(c, facts));
    const missing = results.filter((r) => r.verdict === "unknown").map((r) => r.missing!).filter(Boolean);
    const anyFalse = results.some((r) => r.verdict === false);
    if (rule.match === "any") {
      // One true condition is enough. With none true, an empty field still means "not decided", never "no".
      if (results.some((r) => r.verdict === true)) { include.push(rule.clauseId); because.push({ clauseId: rule.clauseId, rule: rule.describedAs }); }
      else if (missing.length) undecided.push({ clauseId: rule.clauseId, rule: rule.describedAs, missing: Array.from(new Set(missing)) });
      continue;
    }
    if (anyFalse) continue;
    if (missing.length) {
      undecided.push({ clauseId: rule.clauseId, rule: rule.describedAs, missing: Array.from(new Set(missing)) });
      continue;
    }
    include.push(rule.clauseId);
    because.push({ clauseId: rule.clauseId, rule: rule.describedAs });
  }
  return { include, because, undecided };
}
