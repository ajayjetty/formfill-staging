/** The JavaScript client, the Python client and the recipes, each against a running server. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Server } from "node:http";
import { FormFillClient, ServerRefused } from "../src/client.js";
import { textOf } from "../src/docx.js";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";
import { docx, p } from "../examples/make-forms.js";

const PORT = 41879, url = `http://127.0.0.1:${PORT}`;
const store = new Store(mkdtempSync(join(tmpdir(), "formfill-client-")));
const file = docx(p("Name: ____") + p("Plan: ____"));
const links = { b1: { fill: "record", field: "name" }, b2: { fill: "record", field: "plan" } } as const;
let server: Server, admin: string, filler: string;
before(async () => {
  admin = await store.keys.add("admin job", ["admin"]);
  filler = await store.keys.add("filler job", ["filler"]);
  server = await startServer({ port: PORT, store });
});
after(() => { server.close(); });

test("the JavaScript client: a form put on file, mapped, confirmed, filled and fetched; refusals keep the server's words", async () => {
  const ff = new FormFillClient(`${url}/`, admin);
  const form = await ff.add(file, "card.docx", "Card");
  assert.equal((await ff.forms()).length, 1);
  await assert.rejects(ff.fill(form.id, { name: "Ada" }), (e: unknown) => e instanceof ServerRefused && e.status === 409);
  assert.deepEqual((await ff.setMap(form.id, links)).problems, []);
  assert.ok((await ff.confirm(form.id)).form.confirmedAt);
  const job = new FormFillClient(url, filler);
  const done = await job.fill(form.id, { name: "Ada Example", plan: "Family" }, { from: "sign-ups" });
  assert.equal(done.report.problems, 0);
  assert.match(done.report.rows[0]!.source, /^sign-ups, item 1, field "name"/);
  assert.equal(textOf(Buffer.from(await job.download(form.id, done.files.docx))).trim(), "Name: Ada Example\nPlan: Family");
  await assert.rejects(job.add(file, "x.docx"), (e: unknown) => e instanceof ServerRefused && e.status === 403 && /"editor" role/.test(e.message));
  await assert.rejects(new FormFillClient(url, "ffk_wrong").forms(), (e: unknown) => e instanceof ServerRefused && e.status === 401);
});

test("the recipe's two requests fill a form and fetch the file", async () => {
  const body = /```json recipe\n([\s\S]*?)```/.exec(readFileSync("docs/RECIPES.md", "utf8"))![1]!;
  const headers = { authorization: `Bearer ${filler}`, "content-type": "application/json" };
  const one = await fetch(`${url}/api/forms/card/fill`, { method: "POST", headers, body });
  const answer = (await one.json()) as { report: { problems: number; headline: string }; files: { docx: string } };
  assert.equal(answer.report.problems, 0);
  assert.ok(answer.report.headline);
  const two = await fetch(`${url}/api/forms/card/out/${answer.files.docx}`, { headers: { authorization: headers.authorization } });
  assert.equal(textOf(Buffer.from(await two.arrayBuffer())).trim(), "Name: Ada Example\nPlan: Family");
});

const python = ["python3", "python"].find((cmd) => spawnSync(cmd, ["-c", "import sys; sys.exit(sys.version_info < (3, 9))"]).status === 0);
test("the Python client: the same path, with nothing installed", { skip: python ? false : "no Python 3.9 or later on this machine" }, async () => {
  const script = `
import sys, json
sys.path.insert(0, "clients"); sys.dont_write_bytecode = True
from formfill import FormFill, ServerRefused
url, admin, filler = sys.argv[1:]
ff = FormFill(url + "/", key=admin)
form = ff.add(sys.stdin.buffer.read(), "snake.docx", name="Snake")
assert ff.set_map(form["id"], json.loads('${JSON.stringify(links)}'))["problems"] == []
assert ff.confirm(form["id"])["form"]["confirmedAt"]
job = FormFill(url, key=filler)
done = job.fill(form["id"], {"name": "Zoë Example", "plan": "Family"}, source="python")
assert done["report"]["problems"] == 0
try:
    job.add(b"x", "x.docx"); raise SystemExit("not refused")
except ServerRefused as e:
    assert e.status == 403 and "editor" in str(e), str(e)
sys.stdout.buffer.write(job.download(form["id"], done["files"]["docx"]))
`;
  const run = promisify(execFile)(python!, ["-c", script, url, admin, filler], { encoding: "buffer" });
  run.child.stdin!.end(file);
  assert.equal(textOf((await run).stdout).trim(), "Name: Zoë Example\nPlan: Family");
});
