import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { closeSync, mkdtempSync, openSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { csvWithValues, jsonWithValues, fromApi, eachCsvRecord, fromCsvFile, fromCsvText, fromJsonValue, fromQuery, fromSqlite, fromSqliteTable, parseCsv, pickRecord } from "../src/records.js";

test("CSV: quotes, commas, doubled quotes and line breaks inside a field", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","he said ""hi"""\n"two\nlines",z\n\n'), [["a", "b"], ["x, y", 'he said "hi"'], ["two\nlines", "z"]]);
});

test("CSV records say which spreadsheet row they are", () => {
  const set = fromCsvText("﻿name, city\nAda,Anytown\nBen,Otherville\n", "people.csv");
  assert.deepEqual(set.fields, ["name", "city"]);
  assert.equal(set.where(1), "row 3");
  assert.equal(set.records[1].city, "Otherville");
});

test("CSV with a repeated or empty column name is refused", () => {
  assert.throws(() => fromCsvText("a,a\n1,2"), /used twice/);
  assert.throws(() => fromCsvText("a,,c\n1,2,3"), /no name/);
});

test("JSON: a list, one object, a list at a path, nested objects flattened", () => {
  const set = fromJsonValue({ data: { items: [{ name: "Ada", address: { city: "Anytown" }, tags: ["a", "b"] }] } }, "x.json", "data.items");
  assert.deepEqual(set.records[0], { name: "Ada", "address.city": "Anytown", tags: "a, b" });
  assert.equal(fromJsonValue({ name: "Ada" }).records.length, 1);
  assert.throws(() => fromJsonValue({ data: 5 }, "x.json", "data"), /expected a list/);
});

test("pickRecord: by position, by a field's value, and refuses none or several", () => {
  const set = fromCsvText("id,name\n1,Ada\n2,Ben\n2,Cy\n");
  assert.equal(pickRecord(set, 1).record.name, "Ben");
  assert.equal(pickRecord(set, { field: "name", equals: "Ada" }).index, 0);
  assert.throws(() => pickRecord(set, { field: "id", equals: "9" }), /No record/);
  assert.throws(() => pickRecord(set, { field: "id", equals: "2" }), /2 records/);
  assert.throws(() => pickRecord(set, 7), /no record 8/);
});

test("a database through your own driver: fromQuery names rows by their key", async () => {
  const set = await fromQuery(async () => [{ id: 41, name: "Ada" }], { source: "clients table", key: "id" });
  assert.equal(set.where(0), "id 41");
  assert.deepEqual(set.fields, ["id", "name"]);
});

test("SQLite with the built-in driver, read-only", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "formfill-")), "t.db");
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(file);
  db.exec("create table people (id integer primary key, name text); insert into people (name) values ('Ada'), ('Ben');");
  db.close();
  const set = await fromSqlite(file, "select * from people order by id", { key: "id" });
  assert.equal(set.records.length, 2);
  assert.equal(set.where(1), "id 2");
  const table = await fromSqliteTable(file, "people", { key: "id" });
  assert.equal(table.source, "t.db, table people");
  assert.deepEqual(table.records.map((r) => r.name), ["Ada", "Ben"]);
  await assert.rejects(fromSqliteTable(file, "people; drop table people"), /not a plain table name/);
  await assert.rejects(fromSqlite(file, "delete from people"), /readonly|read-only/i);
});

test("an API call: JSON at a path, headers sent, a query-string key never repeated", async () => {
  let seen = "";
  const server = createServer((req, res) => {
    seen = String(req.headers.authorization);
    if (req.url?.startsWith("/bad")) { res.writeHead(500); res.end(); return; }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ results: [{ name: "Ada" }] }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  try {
    const set = await fromApi({ url: `http://127.0.0.1:${port}/people?key=not-shown`, path: "results", headers: { authorization: "Bearer test-token" } });
    assert.equal(set.records[0].name, "Ada");
    assert.equal(seen, "Bearer test-token");
    assert.doesNotMatch(set.source, /not-shown/);
    await assert.rejects(fromApi({ url: `http://127.0.0.1:${port}/bad?key=not-shown` }), (e: Error) => /answered 500/.test(e.message) && !/not-shown/.test(e.message));
  } finally { server.close(); }
});

test("a typed value can be saved back into the records: into empty cells only, never over what is there", () => {
  const csv = 'name,phone,note\nAda,,"says ""hi"", twice"\nBen,555-0102,\n';
  const saved = csvWithValues(csv, 0, { phone: "555-0199", name: "Someone Else" });
  assert.deepEqual([saved.written, saved.kept], [["phone"], ["name"]]);
  assert.equal(saved.text, 'name,phone,note\nAda,555-0199,"says ""hi"", twice"\nBen,555-0102,\n');
  assert.deepEqual(fromCsvText(saved.text).records[0], { name: "Ada", phone: "555-0199", note: 'says "hi", twice' });
  assert.throws(() => csvWithValues(csv, 0, { email: "a@example.com" }), /no column "email"/);
  assert.throws(() => csvWithValues(csv, 9, { phone: "x" }), /no record 10/);
  const json = jsonWithValues({ data: [{ name: "Ada", phone: "" }] }, 0, { phone: "555-0199", name: "X" }, "data");
  assert.deepEqual(json.value, { data: [{ name: "Ada", phone: "555-0199" }] });
  assert.deepEqual(json.kept, ["name"]);
});

test("row numbers are rows as a spreadsheet shows them: a blank row counts, a cell spanning lines is one row", () => {
  const set = fromCsvText('name,town\r\nAda,X\r\n\r\nBo,Y\n"Cy\nwith two lines",Z\nDi,V\n', "t.csv");
  assert.deepEqual(set.records.map((r) => r.name), ["Ada", "Bo", "Cy\nwith two lines", "Di"]);
  assert.deepEqual(set.records.map((_, i) => set.where(i)), ["row 2", "row 4", "row 5", "row 6"]);
});

test("two records after a multi-line cell keep the rows a spreadsheet shows", () => {
  const set = fromCsvText('name,town\nAda,X\n\nBo,"Suite 200\nFloor 3"\nDi,V\nEd,W\n', "r.csv");
  assert.deepEqual(set.records.map((_, i) => set.where(i)), ["row 2", "row 4", "row 5", "row 6"]);
});

test("a row with more cells than columns is refused and its line is named", () => {
  assert.throws(() => fromCsvText("name,town\nAda,X\n\nDi,V,extra\n", "t.csv"), /t\.csv: row 4 has 3 cells but the first row names only 2 columns\./);
  // A trailing empty cell (a stray comma) holds nothing and is not refused.
  assert.deepEqual(fromCsvText("name,town\nAda,X,\n").records, [{ name: "Ada", town: "X" }]);
});

test("a CSV file read in pieces gives the same rows wherever a piece ends: in a quote, a line break, or the middle of a letter", async () => {
  const body = '"Zoë ""Z"" Example","two\r\nlines"\r\n\r\n"",x\rBen,"a, b"\n"last","" ';
  const whole = fromCsvText(`name,note\n${body}`, "cut.csv");
  assert.deepEqual(whole.records.map((r) => r.name), ['Zoë "Z" Example', "", "Ben", "last"]);
  const path = join(mkdtempSync(join(tmpdir(), "formfill-")), "cut.csv");
  // The reader takes 1 MB at a time, so a first record of the right length puts the cut at each byte in turn.
  for (let cut = 0; cut <= Buffer.byteLength(body); cut++) {
    writeFileSync(path, `name,note\n${"p".repeat((1 << 20) - 11 - cut)}\n${body}`);
    const read = await fromCsvFile(path);
    assert.deepEqual(read.records.slice(1), whole.records, `cut ${cut} bytes in`);
    assert.deepEqual([1, 2, 3, 4].map(read.where), ["row 3", "row 5", "row 6", "row 7"]);
  }
});

test("a large CSV is read one record at a time, without holding the file", async () => {
  const path = join(mkdtempSync(join(tmpdir(), "formfill-")), "large.csv");
  const out = openSync(path, "w"), filler = "x".repeat(200);
  writeSync(out, "id,name,note\n");
  for (let n = 0; n < 400; n++) writeSync(out, Array.from({ length: 1000 }, (_, i) => `${n * 1000 + i},"Person, ${i}",${filler}\n`).join(""));
  closeSync(out);
  const megabytes = statSync(path).size / 1e6;
  assert.ok(megabytes > 80, `${megabytes} MB`);
  setFlagsFromString("--expose-gc");
  const held = () => { (runInNewContext("gc") as () => void)(); return process.memoryUsage().heapUsed / 1e6; };
  const before = held();
  let count = 0, most = 0, last = "";
  for await (const { record, where } of eachCsvRecord(path)) { count++; last = `${record.id} ${record.name} at ${where}`; if (count % 50_000 === 0) most = Math.max(most, held() - before); }
  rmSync(path);
  assert.equal(count, 400_000);
  assert.equal(last, "399999 Person, 999 at row 400001");
  assert.ok(most < 15, `held ${most.toFixed(0)} MB while reading ${megabytes.toFixed(0)} MB`);
});
