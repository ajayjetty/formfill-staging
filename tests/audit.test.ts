import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fill } from "../src/any.js";
import { mapHashOf, verifyFilled } from "../src/audit.js";
import { confirmMap, setLinks } from "../src/form.js";
import { Store } from "../src/store.js";
import { startServer } from "../src/server.js";
import { docx, p } from "../examples/make-forms.js";

const file = docx(p("Name: ____") + p("Plan: ____"));

test("the log says who added a form, who changed and confirmed its map, and who filled what; never a record's values", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-log-"));
  const store = new Store(dir);
  store.who = "Ada";
  let form = await store.add(file, "Card", "card.docx");
  form = setLinks(form, { b1: { fill: "record", field: "name" }, b2: { fill: "record", field: "plan" } }).form;
  form = await store.save(form);
  form = await store.save(form); // saved again unchanged: nothing to say
  store.who = "Ben";
  form = await store.save(confirmMap(form));
  const out = await fill({ form, file, record: { name: "Carlos Sample", plan: "Family" }, recordFrom: "people.csv, row 2" });
  await store.filled(form, "people.csv, row 2", out.report);
  const entries = await store.log.read();
  assert.deepEqual(entries.map((e) => [e.who, e.what]), [["Ada", "form.added"], ["Ada", "map.changed"], ["Ben", "map.confirmed"], ["Ben", "form.filled"]]);
  assert.equal(entries[3].mapHash, mapHashOf(form));
  assert.match(entries[3].detail!, /^people\.csv, row 2; nothing to check; file [0-9a-f]{16}$/);
  assert.equal(readFileSync(join(dir, "log.jsonl"), "utf8").includes("Carlos"), false, "the log holds no record values");
  assert.deepEqual(await store.log.verify(), { ok: true, lines: 4 });
});

test("a line changed or taken out later is found", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-log-"));
  const store = new Store(dir);
  store.who = "Ada";
  let form = await store.add(file, "Card", "card.docx");
  form = await store.save(setLinks(form, { b1: { fill: "by_hand" } }).form);
  form = await store.save(setLinks(form, { b2: { fill: "by_hand" } }).form);
  const path = join(dir, "log.jsonl");
  const lines = readFileSync(path, "utf8").trim().split("\n");
  writeFileSync(path, `${[lines[0], lines[1].replace('"who":"Ada"', '"who":"Eve"'), lines[2]].join("\n")}\n`);
  const edited = await store.log.verify();
  assert.deepEqual([edited.ok, edited.brokenAt], [false, 3], "the line after the changed one no longer follows from it");
  writeFileSync(path, `${[lines[0], lines[2]].join("\n")}\n`);
  assert.deepEqual([(await store.log.verify()).ok, (await store.log.verify()).brokenAt], [false, 2]);
  writeFileSync(path, `${lines.join("\n")}\n`);
  assert.equal((await store.log.verify()).ok, true);
});

test("every report carries the form's and the map's versions and its own file's fingerprint, and a file is checked against its report", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-log-")));
  let form = await store.add(file, "Card", "card.docx");
  form = confirmMap(setLinks(form, { b1: { fill: "record", field: "name" }, b2: { fill: "record", field: "plan" } }).form);
  const out = await fill({ form, file, record: { name: "Ada", plan: "Standard" }, recordFrom: "x" });
  assert.equal(out.report.formHash, form.fileHash);
  assert.equal(out.report.mapHash, mapHashOf(form));
  assert.deepEqual(verifyFilled(out.file, out.report, form).ok, true);
  const tampered = Buffer.concat([out.file, Buffer.from("x")]);
  assert.match(verifyFilled(tampered, out.report).said.join(" "), /NOT the one this report was made for/);
  const remapped = confirmMap(setLinks(form, { b2: { fill: "by_hand" } }).form);
  const later = verifyFilled(out.file, out.report, remapped);
  assert.equal(later.ok, false);
  assert.match(later.said.join(" "), /The map has changed since it was filled/);
  const same = await fill({ form, file, record: { name: "Ben", plan: "Family" }, recordFrom: "y" });
  assert.equal(same.report.mapHash, out.report.mapHash, "two fills with one map share its version");
});

test("the web server lets the log be read and has no way to change it", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-log-")));
  const port = 41877;
  const server = await startServer({ port, store });
  try {
    const base = `http://127.0.0.1:${port}`;
    await fetch(`${base}/api/forms?fileName=card.docx`, { method: "POST", body: file });
    const got = await (await fetch(`${base}/api/log`)).json() as { entries: Array<{ who: string; what: string }>; check: { ok: boolean } };
    assert.deepEqual(got.entries.map((e) => [e.who, e.what]), [["web screen", "form.added"]]);
    assert.equal(got.check.ok, true);
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) assert.equal((await fetch(`${base}/api/log`, { method, headers: { "content-type": "application/json" }, body: method === "DELETE" ? undefined : "{}" })).status, 404, `${method} /api/log`);
    assert.equal((await fetch(`${base}/api/log/1`, { method: "DELETE" })).status, 404);
    assert.equal((await store.log.read()).length, 1);
  } finally { server.close(); }
});

test("two people cannot lose each other's change: a save from an older copy is refused, not merged", async () => {
  const { StaleForm } = await import("../src/store.js");
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-log-")));
  const added = await store.add(file, "Card", "card.docx");
  const adas = await store.get(added.id), bens = await store.get(added.id);
  const saved = await store.as("Ada").save(setLinks(adas, { b1: { fill: "by_hand" } }).form);
  assert.equal(saved.rev, 1);
  await assert.rejects(store.as("Ben").save(setLinks(bens, { b2: { fill: "by_hand" } }).form), StaleForm);
  assert.deepEqual(Object.keys((await store.get(added.id)).map), ["b1"], "Ada's change is still there");
  const again = await store.as("Ben").save(setLinks(await store.get(added.id), { b2: { fill: "by_hand" } }).form);
  assert.deepEqual([Object.keys(again.map), again.rev, again.changedBy], [["b1", "b2"], 2, "Ben"]);
});

test("old filled files can be swept away; forms, maps and the log stay, and the sweep is logged", async () => {
  const { utimesSync, existsSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "formfill-log-"));
  const store = new Store(dir);
  store.who = "Ada";
  const form = await store.add(file, "Card", "card.docx");
  const oldPath = await store.keep(form.id, "old.docx", "x");
  const newPath = await store.keep(form.id, "new.docx", "y");
  const longAgo = new Date(Date.now() - 40 * 86_400_000);
  utimesSync(oldPath, longAgo, longAgo);
  assert.equal(await store.sweep(30), 1);
  assert.deepEqual([existsSync(oldPath), existsSync(newPath)], [false, true]);
  assert.equal((await store.get(form.id)).id, form.id);
  const last = (await store.log.read()).at(-1)!;
  assert.deepEqual([last.who, last.what], ["Ada", "files.swept"]);
  await assert.rejects(store.sweep(0), /one or more/);
});
