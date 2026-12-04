// Check A4 of the quality standard: no regular expression or word match may decide what something
// MEANS. Matching is allowed for formats only (the shape of a date, a file's markup, an email address).
//
// Every source file that matches text is classed here, by a person who read it, with the reason.
// The check fails when a file matches text and is not classed, when a file's count of matches grows
// past what was reviewed, or while any file is classed as deciding meaning.
//   node scripts/check-no-word-decisions.mjs
import { readdirSync, readFileSync } from "node:fs";

const FORMAT = "format only";
const MEANING = "DECIDES MEANING";
// file: [class, the most matches reviewed, why]
const REVIEWED = {
  "docx.ts": [FORMAT, 175, "Word's XML markup, and the marks a form prints as a blank (underscores, brackets, braces). The words of a form are never read."],
  "wordfields.ts": [FORMAT, 30, "Word's own field and content-control markup; a merge field's name is taken as written."],
  "textbox.ts": [FORMAT, 5, "Word's text-box markup."],
  "tracked.ts": [FORMAT, 10, "Word's tracked-change markup."],
  "repeat.ts": [FORMAT, 17, "The [[each:...]] markers and {name} placeholders a form's author typed."],
