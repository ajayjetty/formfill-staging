/** Faults found by tracing the broad real-model run of 2026-11-30, with no model call. Each test was red before its fix. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textOf } from "../src/docx.js";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { fillPackForm, PACKS } from "../examples/packs.js";
import { docx, p } from "../examples/make-forms.js";

test("the account change letter does not say the customer asked on the day the letter is written", () => {
  const pack = PACKS.find((x) => x.id === "customer-service")!, form = pack.forms.find((f) => f.name === "Account change letter")!;
  const on = (iso: string) => textOf(fillPackForm(pack, form, new Date(`${iso}T12:00:00Z`)).docx);
  assert.doesNotMatch(on("2027-01-04"), /as you asked on January 4, 2027/);
  assert.equal(on("2027-01-04"), on("2028-06-30"), "the day a customer asked does not move with the day of the fill");
});

test("a Word tick box linked to a plain field is ticked on a yes and left on a no, as on a PDF; any other value is written", () => {
  const fill = (box: string, value: string) => {
    const file = docx(p(`Photographs may be taken: ${box}`));
    const form = confirmMap(setLinks(newForm(file, "x"), { b1: { fill: "record", field: "v" } }).form);
    const out = fillForm({ form, file, record: { v: value }, recordFrom: "r" });
    return { text: textOf(out.docx).trim(), row: out.report.rows[0]!, problems: out.report.problems };
  };
  assert.match(fill("[ ]", "yes").text, /: \[x\]$/);
  const no = fill("[ ]", "no");
  assert.match(no.text, /: \[ \]$/);
  assert.deepEqual([no.row.state, no.problems], ["left", 0]);
  assert.match(fill("[ ]", "Family").text, /: Family$/, "a box used as a place for words still takes them");
  assert.match(fill("[        ]", "no").text, /: no$/, "a wide box is a place for words, whatever they are");
});

test("the broad run on file is the one recorded: 127 of 131 blanks, 16 of 20 forms, 8 of 8 cases the same three times, nothing that must not happen", () => {
  const d = JSON.parse(readFileSync("evals/runs/2026-11-30-broad-claude-opus-5-5.json", "utf8"));
  assert.deepEqual([d.summary.realModel, d.summary.packFormsBlanksRight, d.summary.packFormsWhollyRight, d.summary.casesRightAll3Times, d.summary.casesSameAnswerAll3Times, d.summary.inventedFields, d.summary.mustNotHappenBroken.length], [true, "127 of 131", "16 of 20", "8 of 8", "8 of 8", 0, 0]);
  const blanks = d.packs.flatMap((x: { blanks: Array<{ right: boolean }> }) => x.blanks);
  assert.deepEqual([blanks.length, blanks.filter((b: { right: boolean }) => b.right).length], [131, 127], "counted again from the answers themselves");
});
