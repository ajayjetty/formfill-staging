/**
 * Writes one draft blog post per industry pack into docs/blog/, from the packs themselves, so each
 * post shows a form that really exists and what it really prints.   npm run docs:posts
 */
import { writeFileSync } from "node:fs";
import { docx } from "../src/index.js";
import { PACKS, fillPackForm } from "./packs.js";

const TITLES: Record<string, string> = {
  healthcare: "The referral letter that gets retyped every day",
  hr: "An offer letter is the same letter with different facts",
  finance: "Four forms, one customer, one address typed once",
  legal: "The lawyer writes the clause. The rule decides when it goes in",
  "customer-service": "A reply with money in it should show its working",
  public: "A school office, a register, and a stack of forms",
  personal: "One person, one annoying form",
};

for (const pack of PACKS) {
  // The form with the most to show: the one with clauses, else the first.
  const form = pack.forms.find((f) => f.rules?.length) ?? pack.forms[0];
  const done = fillPackForm(pack, form);
  const clauses = done.report.clauses;
  const shown = done.report.rows.filter((r) => r.state === "filled").slice(0, 4);
  const out = [
    `# DRAFT, not published: ${TITLES[pack.id] ?? pack.title}`, "",
    `*Draft post in the owner's voice, written from the "${pack.title}" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*`, "",
    "---", "",
    `${pack.who} ${pack.enterprise}`, "",
    "[One or two sentences from the owner on where he has seen this.]", "",
    "## The form, as someone typed it in Word", "",
    "```text", ...form.lines.map((l) => l.replace(/^# /, "")), "```", "",
    "Nothing special was done to it. The blanks are names in curly brackets and lines to sign on." + (clauses.length ? " The paragraphs that only sometimes apply have a marker either side of them." : ""), "",
    "## The same form, filled from one record", "",
    "```text", ...docx.textOf(done.docx).trim().split("\n"), "```", "",
    ...(clauses.length ? ["## Why each optional paragraph is in or out", "", ...clauses.map((c) => `- **${c.clause}**: ${c.included ? "in" : "out"}. ${c.why}`), "", "Nobody asked a model whether a paragraph belonged. A person wrote the rule once, and the report prints the rule's own words as the reason.", ""] : []),
    "## Where each value came from", "",
    "| Blank | What went in | From |", "|---|---|---|", ...shown.map((r) => `| ${r.label} | ${r.value} | ${r.source}${r.note ? ` (${r.note})` : ""} |`), "",
    "That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.", "",
    "## For one person, too", "", pack.consumer, "",
    ...(pack.caution ? ["## A caution", "", pack.caution, ""] : []),
    `The other forms in this pack: ${pack.forms.filter((f) => f !== form).map((f) => f.name).join(", ")}. All of them are in \`docs/PACKS.md\`.`, "",
    "[Link to the repository once it is public.]", "",
  ];
  writeFileSync(`docs/blog/pack-${pack.id}.md`, out.join("\n"));
}
console.log(`wrote ${PACKS.length} draft posts into docs/blog/`);
