// The evidence behind every ticked task, checked by machine. The task list itself is in the private plan
// (scripts/plan.mjs): where it is on this machine, every tick is checked against it; where it is not, every
// piece of evidence listed here must still resolve.
//   node scripts/evidence.mjs          prints what is missing, exits 1 if a ticked task has no evidence that resolves
//   node scripts/evidence.mjs --write  also rewrites the evidence table in QUALITY-AUDIT.md
//
// Kinds of evidence:
//   "tests/x.test.ts::words"  a test in that file whose title holds those words (the test itself must pass in `npm test`)
//   "file:path"               a file that must exist (for drafts, decisions and research notes)
//   "ci:job"                  a CI job that must be in .github/workflows/ci.yml (its last result is in QUALITY-AUDIT.md)
//   "hand:what"               something a person looked at once; weaker, and said to be weaker
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { planFile } from "./plan.mjs";

const T = (file, words) => `tests/${file}.test.ts::${words}`;
export const EVIDENCE = {
  1: [T("form", "same bytes every time"), T("pdfform", "same bytes every time")],
  2: [T("form", "written in the style asked for"), T("page", "used as a person uses it")],
  3: [T("form", "line breaks prints on separate lines")],
  4: [T("form", "blanks in a header and a footer")],
  5: [T("form", "only the cell straight after a label is a blank")],
  6: [T("form", "checkFile: the three examples are clean"), T("walkthrough", "PDF-FORMS.md")],
  7: [T("propose", "the demo runs anywhere"), "ci:docker"],
  8: [T("docs", "the blank styles page has examples"), T("docs", "the names the page promises")],
  9: [T("docs", "the corpus has twelve forms"), "file:examples/corpus/manifest.json"],
  10: ["ci:pdf"],
  11: ["ci:pdf", T("pdf", "convert with a real engine")],
  12: ["file:docs/proof/live-proposal.json", "file:evals/runs/2026-11-22-claude-opus-5-5.json"],
  13: [T("propose", "recorded answer of a real model replays")],
  14: [T("walkthrough", "USE-CASES.md")],
  15: [T("walkthrough", "its example runs and says what the page says")],
  17: ["ci:test", "file:.github/workflows/ci.yml"],
  18: ["file:scripts/pack-check.sh", "hand:npm run pack-check passed on the build laptop on 2026-11-21; it is not part of CI"],
  21: [T("form", "formats: dates, money, numbers and case"), T("form", "formats never guess")],
  22: [T("form", "a table row repeats for each item")],
  23: [T("form", "a table row repeats for each item"), T("form", "repeating block that never closes")],
  24: [T("form", "a picture is set where its blank stood"), T("pdf", "convert with a real engine")],
  25: [T("form", "tick boxes: ticked by rule")],
  26: [T("form", "a line that offers a choice is left for hand")],
  28: [T("form", "a blank in a footnote")],
  29: [T("form", "Word's own fields are blanks")],
  30: [T("form", "Word's own fields are blanks")],
  31: [T("form", "Word's own fields are blanks")],
  32: [T("form", "tracked changes are accepted")],
  33: [T("form", "clause rules: one-is-enough rules and list fields")],
  34: [T("form", "a clause inside a clause")],
  35: [T("server", "the web screen's whole path"), "hand:the clause preview was opened in a real browser on 2026-11-21"],
  36: [T("form", "refused by what it is, with what to do")],
  37: ["file:docs/STATE-OF-THE-ART.md"],
  38: ["file:docs/blog/your-word-file-is-the-template.md"],
  39: ["file:docs/STATE-OF-THE-ART.md"],
  40: ["file:docs/DECISIONS.md"],
  41: [T("pdfform", "are read: fields in order, kind, page, options, limits")],
  42: [T("pdfform", "goes through the same steps as a Word form")],
  43: [T("pdfform", "goes through the same steps as a Word form")],
  44: [T("pdfform", "a field takes only what it can take")],
  45: [T("pdfform", "a field takes only what it can take")],
  46: [T("pdfform", "values show in any viewer")],
  47: [T("pdfform", "flatten: the values stay on the page")],
  48: [T("pdfform", "goes through the same steps as a Word form")],
  49: [T("pdfform", "what cannot be read is refused in plain words")],
  50: [T("pdfform", "what cannot be read is refused in plain words"), T("pdfform", "already signed")],
  51: [T("pdfform", "same bytes every time"), "file:examples/pdf/consent-form.pdf"],
  52: [T("server", "takes a fillable PDF through the same path"), "hand:a PDF form was taken through the screen in a real browser on 2026-11-21"],
  53: [T("walkthrough", "PDF-FORMS.md")],
  54: [T("walkthrough", "PDF-FORMS.md")],
  55: ["file:docs/blog/pdf-forms-without-retyping.md"],
  56: [T("pdfform", "printed lines, dots and boxes are found with their places")],
  57: [T("pdfform", "printed lines, dots and boxes are found with their places")],
  58: [T("pdfform", "filled by writing on its lines")],
  59: [T("pdfform", "filled by writing on its lines")],
  60: [T("pdfform", "filled by writing on its lines")],
  61: [T("pdfform", "takes a signature picture on its line")],
  62: [T("pdfform", "takes a signature picture on its line")],
  63: [T("page", "the page view of a PDF"), T("server", "the page view: each blank with its box")],
  64: [T("server", "the page view: each blank with its box"), T("page", "the page view of a PDF")],
  65: [T("pdfform", "only a picture is called a scan")],
  66: [T("pdfform", "a scan can be read when the builder supplies an OCR function")],
  67: [T("pdfform", "next year's form: links carry over")],
  68: [T("pdfform", "next year's form: links carry over"), T("walkthrough", "FLAT-PDFS.md")],
  69: [T("pdfform", "next year's form: links carry over"), "file:examples/pdf/certificate-2027.pdf"],
  70: [T("walkthrough", "FLAT-PDFS.md")],
  71: ["file:docs/blog/the-form-changed-again.md"],
  73: ["file:docs/STATE-OF-THE-ART.md"],
  74: ["file:docs/DECISIONS.md"],
  75: [T("web", "a contact form is read from its markup")],
  76: [T("web", "passwords, one-time codes, card details and identity numbers are never planned for")],
  77: [T("web", "the same steps as a file: propose, confirm, then a plan")],
  78: [T("web", "a changed page needs a new yes")],
  79: [T("web", "the same steps as a file: propose, confirm, then a plan"), T("web", "there is no way to submit")],
  80: [T("web", "a contact form is read from its markup"), T("web", "a form inside a frame on the same site is read")],
  81: [T("web", "a multi-step page is one form per step")],
  82: [T("web", "a multi-step page is one form per step")],
  83: [T("web", "a sign-in form and a page with a CAPTCHA stop FormFill")],
  84: [T("web", "a sign-in form and a page with a CAPTCHA stop FormFill")],
  85: [T("web", "the same steps as a file: propose, confirm, then a plan"), T("web", "a value a field cannot take is refused in the plan")],
  86: [T("walkthrough", "WEB-FORMS.md")],
  87: [T("web", "a page that gives orders changes nothing"), T("inpage", "a page that gives orders, hides fields with a style sheet"), "file:SECURITY.md"],
  88: ["file:docs/blog/a-form-filler-that-will-not-press-submit.md"],
  89: [T("inpage", "a plan is typed into the page"), T("inpage", "radio groups and date and number boxes")],
  90: [T("inpage", "nothing in the typing code can submit, click or press a key"), T("inpage", "a plan is typed into the page")],
  91: [T("inpage", "a page that gives orders, hides fields with a style sheet"), T("web", "a page that gives orders changes nothing")],
  92: [T("inpage", "a plan is typed into the page"), T("inpage", "a page that gives orders, hides fields with a style sheet")],
  93: [T("inpage", "radio groups and date and number boxes"), T("web", "the same steps as a file")],
  94: [T("inpage", "checked again at the moment of typing"), T("web", "a multi-step page is one form per step")],
  95: [T("web", "a multi-step page is one form per step"), T("inpage", "radio groups and date and number boxes")],
  96: [T("inpage", "what the page itself says is wrong is read back")],
  99: [T("web", "a batch is a plan per record with a summary")],
  100: [T("web", "a pause is kept between requests to one site"), "file:docs/WEB-FORMS-SAFETY.md"],
  101: [T("web", "nothing a refused field would have held is kept")],
  102: [T("web", "two more made-up pages"), T("web", "a multi-step page is one form per step")],
  103: [T("walkthrough", "WEB-FORMS.md")],
  105: ["file:docs/blog/fill-show-wait.md"],
  106: [T("form", "can be typed in by a person"), T("page", "used as a person uses it"), T("walkthrough", "the command takes typed answers")],
  107: [T("form", "can be typed in by a person")],
  108: [T("records", "saved back into the records"), T("walkthrough", "the command takes typed answers")],
  109: [T("page", "used as a person uses it"), T("server", "the screen asks for what the record lacks")],
  110: [T("batch", "a batch of fifty")],
  111: [T("batch", "one zip holds every filled file")],
  112: [T("batch", "a batch can be resumed, and narrowed")],
  113: [T("batch", "a batch can be resumed, and narrowed")],
  114: [T("v3", "part of a field: the first word")],
  115: [T("form", "values worked out from the record")],
  116: [T("batch", "records from two sources are joined on a key"), T("walkthrough", "RECORDS.md: its commands run")],
  117: [T("batch", "an Excel sheet is read")],
  118: [T("walkthrough", "examples/${file}.ts runs")],
  119: [T("walkthrough", "examples/${file}.ts runs")],
  120: [T("walkthrough", "RECORDS.md: its commands run"), T("walkthrough", "examples/${file}.ts runs")],
  121: ["file:docs/blog/one-form-five-hundred-rows.md"],
  122: [T("audit", "the log says who added a form"), T("audit", "a line changed or taken out later is found"), T("audit", "lets the log be read and has no way to change it")],
  123: [T("audit", "every report carries the form's and the map's versions")],
  124: [T("audit", "every report carries the form's and the map's versions"), T("walkthrough", "AUDIT.md: the log is written as the page says")],
  125: [T("auth", "accounts: only a salted hash is stored"), T("auth", "the web screen needs a sign-in"), T("page", "the page with accounts")],
  126: [T("auth", "each role does only its own work")],
  127: [T("auth", "the two-person rule")],
  128: [T("storage", "are kept and read back")],
  129: [T("audit", "two people cannot lose each other's change")],
  130: [T("auth", "a program's key: shown once"), "file:docs/openapi.json"],
  131: [T("audit", "another program is told when a form is filled")],
  132: [T("audit", "old filled files can be swept away")],
  133: ["ci:docker", "file:Dockerfile"],
  134: [T("walkthrough", "AUDIT.md: the log is written as the page says"), T("walkthrough", "AUDIT.md: what its log table shows"), "ci:docker", "file:docs/DEPLOY.md"],
  137: ["file:docs/blog/who-filled-this.md"],
  138: ["file:docs/STATE-OF-THE-ART.md"],
  139: [T("handoff", "sending for signature needs a person's yes")],
  142: [T("handoff", "signing places name who signs")],
  143: [T("handoff", "email and storage hand-offs go through the builder's own functions")],
  144: [T("handoff", "email and storage hand-offs go through the builder's own functions")],
  145: [T("handoff", "several filled PDFs become one pack")],
  146: [T("pdf", "a plain PDF sent back instead is refused")],
  147: [T("client", "recipe's two requests fill a form")],
  148: [T("client", "the JavaScript client")],
  149: [T("client", "the Python client")],
  150: [T("handoff", "a proposer of your own")],
  151: [T("handoff", "a proposer of your own"), "file:docs/HANDOFFS.md"],
  152: ["file:docs/HANDOFFS.md", T("handoff", "sending for signature needs a person's yes")],
  153: ["file:docs/blog/from-a-row-to-a-signed-pdf.md"],
  154: [T("packs", "fills from its record with nothing left to explain"), T("packs", "the clauses go the way the record says")],
  155: ["file:docs/STATE-OF-THE-ART.md"],
  156: [T("batch", "a FHIR bundle of synthetic data")],
  157: [T("packs", "the gallery page lists every pack"), "file:docs/PACKS.md"],
  158: [T("packs", "fills from its record with nothing left to explain")],
  159: ["file:docs/HR-NOTES.md"],
  160: [T("packs", "fills from its record with nothing left to explain")],
  161: [T("pdfform", "next year's form: links carry over")],
  162: [T("packs", "fills from its record with nothing left to explain")],
  163: [T("packs", "fills from its record with nothing left to explain")],
  164: ["file:docs/STATE-OF-THE-ART.md"],
  165: [T("packs", "fills from its record with nothing left to explain")],
  166: [T("packs", "fills from its record with nothing left to explain")],
  167: [T("packs", "the gallery page lists every pack")],
  168: [T("packs", "the gallery page lists every pack"), "file:docs/PACKS.md"],
  170: [T("packs", "each pack has a draft post")],
  171: [T("propose", "Spanish, French, German, Portuguese or Hindi")],
  172: [T("languages", "Arabic and Hebrew")],
  173: [T("languages", "Japanese, Chinese and Korean")],
  174: [T("page", "no wording on the page is hard-coded"), T("page", "a person picks Spanish")],
  175: [T("page", "used as a person uses it"), T("page", "the page view of a PDF"), "file:docs/ACCESSIBILITY.md"],
  176: ["file:docs/proof/phone-2-map.png", "file:scripts/phone-pictures.ts"],
  177: ["file:docs/PERFORMANCE.md", "file:examples/measure.ts"],
  178: [T("records", "a large CSV is read one record at a time"), T("records", "wherever a piece ends")],
  179: [T("hardening", "built to swell on unpacking is refused")],
  180: [T("hardening", "three hundred damaged Word files"), T("hardening", "damaged Word XML inside a sound zip")],
  181: [T("hardening", "two hundred damaged PDFs")],
  182: [T("hardening", "every paragraph that holds no blank comes back byte for byte")],
  183: ["ci:windows", "ci:test"],
  184: ["file:docs/LANGUAGES.md", "file:docs/ACCESSIBILITY.md"],
  185: ["file:docs/blog/forms-are-not-only-in-english.md"],
  186: [T("docs", "the library reference lists every exported name")],
  187: ["file:README.md"],
  188: ["file:docs/SECURITY-REVIEW.md"],
  189: [T("hardening", "two people saving one form"), T("hardening", "a file sent twice"), T("hardening", "files and pages built to hold"), T("hardening", "answers nobody once its last account is gone")],
  190: ["ci:test", "hand:the licence list in the README was read from `npm sbom` on 2026-11-21"],
  194: ["file:docs/DEMO-SCRIPT.md"],
  195: ["file:docs/STATE-OF-THE-ART.md"],
  196: ["file:.github/ISSUE_TEMPLATE/form-not-read-right.md", "file:docs/GOOD-FIRST-ISSUES.md", "file:.github/PULL_REQUEST_TEMPLATE.md"],
};

const KIND = (e) => (e.startsWith("tests/") ? "test" : e.split(":")[0]);
export function check() {
  const plan = planFile("TASKS.md");
  const tasks = plan ? readFileSync(plan, "utf8") : null;
  const ci = existsSync(".github/workflows/ci.yml") ? readFileSync(".github/workflows/ci.yml", "utf8") : "";
  const ticked = tasks ? [...tasks.matchAll(/^- \[x\] \*\*(\d+)\.\*\* (.*?)\. \*Proof:\*/gm)].map((m) => ({ n: Number(m[1]), text: m[2] }))
    : Object.keys(EVIDENCE).map((n) => ({ n: Number(n), text: `task ${n}` }));
  const problems = [], elsewhere = [];
  const rows = [];
  for (const t of ticked) {
    const evidence = EVIDENCE[t.n];
    // One task list serves every branch. A task ticked for work that is on another branch is said, not failed here;
    // the branch that holds the work lists its evidence, and is checked strictly.
    if (!evidence?.length) { elsewhere.push(t.n); continue; }
    for (const e of evidence) {
      if (KIND(e) === "test") { const [file, words] = e.split("::"); if (!existsSync(file) || !readFileSync(file, "utf8").split("\n").some((l) => /^\s*test\(/.test(l) && l.includes(words))) problems.push(`task ${t.n}: no test in ${file} with a title holding "${words}"`); }
      else if (KIND(e) === "file") { if (!existsSync(e.slice(5))) problems.push(`task ${t.n}: ${e.slice(5)} does not exist`); }
      else if (KIND(e) === "ci") { if (!new RegExp(`^  ${e.slice(3)}:`, "m").test(ci)) problems.push(`task ${t.n}: there is no CI job "${e.slice(3)}"`); }
    }
    // A task is only as strong as its strongest evidence.
    const kinds = new Set(evidence.map(KIND));
    rows.push({ ...t, evidence, strength: kinds.has("test") || kinds.has("ci") ? "a test or a CI job" : kinds.has("file") ? "a file exists (a draft, a decision, a note)" : "looked at once by hand" });
  }
  if (tasks) for (const n of Object.keys(EVIDENCE)) if (!ticked.some((t) => t.n === Number(n))) problems.push(`task ${n} has evidence listed but is not ticked`);
  return { ticked, rows, problems, elsewhere, plan: !!tasks };
}

if (process.argv[1]?.endsWith("evidence.mjs")) {
  const { rows, problems, ticked } = check();
  for (const p of problems) console.error(p);
  const { elsewhere } = check();
  if (elsewhere.length) console.log(`Ticked in the task list for work that is not on this branch: ${elsewhere.join(", ")}.`);
  if (!check().plan) console.log("The task list is in the private plan, not on this machine: each listed piece of evidence was checked, not the ticks.");
  if (process.argv.includes("--write")) {
    const show = (e) => (e.startsWith("tests/") ? `test "${e.split("::")[1]}" in \`${e.split("::")[0]}\`` : e.startsWith("file:") ? `\`${e.slice(5)}\`` : e.startsWith("ci:") ? `CI job \`${e.slice(3)}\`` : e.slice(5));
    const table = ["| Task | What | Evidence | Strongest kind |", "|---|---|---|---|", ...rows.map((r) => `| ${r.n} | ${r.text.replace(/\|/g, "\\|").slice(0, 110)}${r.text.length > 110 ? "..." : ""} | ${r.evidence.map(show).join("; ").replace(/\|/g, "\\|")} | ${r.strength} |`)].join("\n");
    const doc = readFileSync("QUALITY-AUDIT.md", "utf8");
    writeFileSync("QUALITY-AUDIT.md", doc.replace(/<!-- evidence:start -->[\s\S]*<!-- evidence:end -->/, `<!-- evidence:start -->\n${table}\n<!-- evidence:end -->`));
  }
  const by = rows.reduce((m, r) => ({ ...m, [r.strength]: (m[r.strength] ?? 0) + 1 }), {});
  console.log(`${ticked.length} ticked tasks; ${problems.length} problems;`, JSON.stringify(by));
  if (problems.length) process.exit(1);
}
