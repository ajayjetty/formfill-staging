import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textOf } from "../src/docx.js";
import { PACKS, fillPackForm } from "../examples/packs.js";

test("there are seven packs, and the gallery page lists every pack and every form", () => {
  assert.equal(PACKS.length, 7);
  const page = readFileSync("docs/PACKS.md", "utf8");
  for (const pack of PACKS) { assert.ok(page.includes(`## ${pack.title}`), pack.title); for (const form of pack.forms) assert.ok(page.includes(`### ${form.name}`), form.name); }
});

for (const pack of PACKS) for (const form of pack.forms) {
  test(`pack ${pack.id}: "${form.name}" fills from its record with nothing left to explain`, () => {
    const { docx, report } = fillPackForm(pack, form);
    assert.equal(report.problems, 0, JSON.stringify(report.rows.filter((r) => r.problem)));
    const text = textOf(docx);
    assert.doesNotMatch(text, /\{[a-z_]+\}|\[\[/, "no placeholder or clause marker is left on the page");
    assert.ok(report.rows.filter((r) => r.state === "filled").length >= 3);
    for (const row of report.rows.filter((r) => r.state === "filled")) assert.ok(row.source.length > 5, `${row.label} has a source`);
  });
}

test("packs: the clauses go the way the record says, and worked-out values show their working", () => {
  const find = (packId: string, name: string) => { const pack = PACKS.find((p) => p.id === packId)!; return fillPackForm(pack, pack.forms.find((f) => f.name === name)!); };
  const referral = find("healthcare", "Referral letter");
  assert.doesNotMatch(textOf(referral.docx), /URGENT/, "the record says the referral is not urgent");
  assert.match(textOf(referral.docx), /needs an interpreter\. Language: Spanish\./);
  assert.match(textOf(referral.docx), /born March 1, 1990/);
  const offer = find("hr", "Offer letter");
  assert.match(textOf(offer.docx), /starting on February 1, 2027, at a salary of \$32,500\.00 a year/);
  assert.doesNotMatch(textOf(offer.docx), /towards the cost of your move/);
  const loan = find("finance", "Loan application");
  assert.match(textOf(loan.docx), /Total to be repaid before interest: \$5,075\.00/);
  assert.match(loan.report.rows.find((r) => r.label.startsWith("Total"))!.source, /worked out: loan_amount 5000 \+ arrangement_fee 75 = 5075/);
  const letter = find("legal", "Engagement letter");
  assert.match(textOf(letter.docx), /fixed fee of \$1,800\.00/);
  assert.doesNotMatch(textOf(letter.docx), /an hour/);
  assert.match(textOf(find("legal", "Notice before action").docx), /within 14 days, that is by January 24, 2027,/);
  assert.match(textOf(find("legal", "Court-style cover sheet").docx), /IN THE EXAMPLE COUNTY COURT/);
  assert.match(textOf(find("public", "Enrolment form").docx), /Photographs may be taken: \[ \]\nMay go on local trips: \[x\]/);
  assert.match(textOf(find("public", "Permit application").docx), /Valid until: March 30, 2028/);
});

test("each pack has a draft post, marked as a draft, that shows its form before and after", () => {
  for (const pack of PACKS) {
    const post = readFileSync(`docs/blog/pack-${pack.id}.md`, "utf8");
    assert.match(post, /^# DRAFT, not published: /);
    assert.match(post, /## The same form, filled from one record/);
    assert.doesNotMatch(post, /\u2014/, "no em dash");
  }
});
