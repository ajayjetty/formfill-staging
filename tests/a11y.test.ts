import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("web/index.html", "utf8");

test("every select and input the page builds or holds has a name a screen reader can read", () => {
  // Controls written in the page itself.
  for (const m of page.matchAll(/<(select|input)\b([^>]*)>/g)) {
    const attrs = m[2];
    if (/type="(?:file|checkbox)"/.test(attrs) || /\bhidden\b/.test(attrs)) continue; // a file box sits behind its button; a checkbox sits inside its label
    assert.ok(/aria-label=|placeholder=/.test(attrs), `no name on: <${m[1]}${attrs}>`);
  }
  // Controls built by the page's script: h("select", {...}) and h("input", {...}).
  for (const m of page.matchAll(/h\("(select|input)", \{([^}]*)\}/g)) {
    assert.ok(/"aria-label"|placeholder:|title:/.test(m[2]), `no name on a built ${m[1]}: {${m[2].slice(0, 80)}}`);
  }
});

test("what changes is announced, focus is visible, and nothing is a click-only div", () => {
  for (const id of ["result", "mapProblems", "mapNotes"]) assert.match(page, new RegExp(`id="${id}" role="status" aria-live="polite"`));
  assert.match(page, /:focus-visible \{ outline:/);
  assert.match(page, /<html lang="en">/);
  assert.match(page, /class="skip" href="#s1"/);
  assert.doesNotMatch(page, /<div[^>]*onclick=/, "no div is used as a button");
  for (const m of page.matchAll(/<button\b[^>]*>([^<]*)<\/button>/g)) assert.ok(m[1].trim().length > 1, "every button has words");
  assert.match(page, /role: "button", "aria-label": `Blank:/, "a blank on the page view can be reached and named");
});
