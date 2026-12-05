/** The same store on every storage: a plain folder and one SQLite file. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { confirmMap, setLinks } from "../src/form.js";
import { StaleForm, Store } from "../src/store.js";
import { folderStorage, sqliteStorage, type Storage } from "../src/storage.js";
import { docx, p } from "../examples/make-forms.js";

const file = docx(p("Name: ____")), newer = docx(p("Full name: ____"));

const KINDS: Record<string, (dir: string) => Promise<Storage & { close?(): void }>> = {
  "a folder": async (dir) => folderStorage(dir),
  "one SQLite file": (dir) => sqliteStorage(join(dir, "deep", "forms.db")),
};

async function wholeStore(kind: keyof typeof KINDS): Promise<void> {
  const open = KINDS[kind]!;
  const dir = mkdtempSync(join(tmpdir(), "formfill-storage-"));
  let files = await open(dir);
  const store = new Store(files).as("Ada");
  const card = await store.add(file, "Card", "card.docx");
  assert.equal((await store.add(file, "Card", "card.docx")).id, "card-2", "a second form of one name gets an id of its own");
  await store.add(file, "Card 10", "card.docx");

  // A map, a yes, and a save from an old copy refused.
  const linked = await store.save(setLinks(card, { b1: { fill: "record", field: "name" } }).form);
  await assert.rejects(store.save(setLinks(card, { b1: { fill: "by_hand" } }).form), StaleForm);
  await store.save(confirmMap(linked));
  assert.deepEqual(await store.file("card"), file);

  // A new version keeps the old one beside it.
  await store.replace("card", newer);
  assert.deepEqual(await store.file("card"), newer);
  assert.equal((await files.list("forms/card/versions")).length, 1);

  // Filled files, read back by name, and swept when old. A name cannot reach outside.
  assert.match(await store.keep("card", "../out 1.docx", "filled"), /forms\/card\/out\/-out-1\.docx$/);
  assert.equal((await store.made("card", "-out-1.docx"))!.toString(), "filled");
  assert.equal(await store.made("card", "none.docx"), null);
  await assert.rejects(store.made("card", "../form.json"), /Not a file name/);
  assert.equal(await store.sweep(1), 0);
  assert.equal(await store.sweep(1, Date.now() + 2 * 86_400_000), 1);

  // Removed, then brought back whole; its neighbours are never touched.
  const removed = await store.remove("card");
  assert.deepEqual((await store.list()).map((f) => f.id), ["card-10", "card-2"]);
  assert.deepEqual((await store.removed()).map((r) => r.id), ["card"]);
  await store.restore(removed);
  assert.deepEqual((await store.list()).map((f) => f.id), ["card", "card-10", "card-2"]);

  await store.accounts.add("Ben", "a made-up pass phrase", ["filler"]);
  const key = await store.keys.add("job", ["filler"]);
  assert.deepEqual(await store.log.verify(), { ok: true, lines: (await store.log.read()).length });
  const lines = (await store.log.read()).map((e) => e.what);
  assert.deepEqual(lines, ["form.added", "form.added", "form.added", "map.changed", "map.confirmed", "form.replaced", "files.swept", "form.removed", "form.restored"]);

  // Closed and opened again: everything is still there.
  files.close?.();
  files = await open(dir);
  const again = new Store(files);
  assert.equal((await again.list()).length, 3);
  assert.equal((await again.keys.who(key))?.name, "key:job");
  assert.deepEqual((await again.accounts.list()).map((a) => a.name), ["Ben"]);
  assert.deepEqual(await again.log.verify(), { ok: true, lines: 9 });
  files.close?.();
  assert.equal(existsSync(join(dir, "forms")), kind === "a folder", "the SQLite store keeps nothing beside its one file");
}

test("a store in a folder: forms, maps, versions, filled files, the log, accounts and keys are kept and read back", () => wholeStore("a folder"));
test("a store in one SQLite file: the same things are kept and read back, with nothing beside the one file", () => wholeStore("one SQLite file"));
