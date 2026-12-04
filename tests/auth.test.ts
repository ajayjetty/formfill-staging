import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { Accounts, may } from "../src/auth.js";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";
import { folderStorage } from "../src/storage.js";
import { docx, p } from "../examples/make-forms.js";

// Test passwords are made here, at random, for accounts that exist only in a temp folder.
const pw = () => randomBytes(12).toString("base64url");
const file = docx(p("Name: ____"));
const records = { kind: "csv", name: "p.csv", text: "name\nAda Example\n" };

test("accounts: only a salted hash is stored, a wrong password and an unknown name get the same answer, and five wrong tries bring a pause", async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-auth-")), path = join(dir, "accounts.json");
  const accounts = new Accounts(folderStorage(dir));
  assert.equal(await accounts.on(), false);
  const good = pw();
  await accounts.add("Ada", good, ["editor", "filler"]);
  await assert.rejects(accounts.add("Short", "tooshort", ["editor"]), /twelve letters/);
  await assert.rejects(accounts.add("Odd", pw(), ["owner" as never]), /A role is one or more of/);
  assert.equal(readFileSync(path, "utf8").includes(good), false, "the password itself is not in the file");
  const ok = await accounts.signIn("ada", good);
  assert.ok("token" in ok);
  assert.equal((await accounts.who((ok as { token: string }).token))?.name, "Ada");
  assert.equal(await accounts.who("made-up-token"), null);
  assert.deepEqual(await accounts.signIn("Ada", "wrong-password-here"), { error: "wrong" });
  assert.deepEqual(await accounts.signIn("Nobody", "wrong-password-here"), { error: "wrong" });
  for (let i = 0; i < 4; i++) await accounts.signIn("Ada", "wrong-password-here");
  assert.deepEqual(await accounts.signIn("Ada", good), { error: "wait" }, "even the right password waits after five wrong tries");
  assert.equal(await accounts.who((ok as { token: string }).token, Date.now() + 9 * 60 * 60 * 1000), null, "a session ends after eight hours");
  assert.equal(may({ roles: ["filler"] }, "confirmer"), false);
  assert.equal(may({ roles: ["admin"] }, "confirmer"), true);
});

test("with accounts, the web screen needs a sign-in, each role does only its own work, and the log names the person", { timeout: 60_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-auth-")));
  const pass = { ed: pw(), co: pw(), fi: pw() };
  await store.accounts.add("Edie", pass.ed, ["editor"]);
  await store.accounts.add("Connor", pass.co, ["confirmer"]);
  await store.accounts.add("Fay", pass.fi, ["filler"]);
  const port = 41879;
  const server = await startServer({ port, store });
  const base = `http://127.0.0.1:${port}`;
  const as = async (name: string, password: string) => {
    const res = await fetch(`${base}/api/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, password }) });
    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];
    return { status: res.status, cookieFlags: res.headers.get("set-cookie") ?? "", call: async (method: string, path: string, body?: unknown) => {
      const r = await fetch(base + path, { method, headers: { cookie, ...(body && !Buffer.isBuffer(body) ? { "content-type": "application/json" } : {}) }, body: Buffer.isBuffer(body) ? new Uint8Array(body) : body ? JSON.stringify(body) : undefined });
      return { status: r.status, data: await r.json().catch(() => ({})) as Record<string, any> };
    } };
  };
  try {
    assert.equal((await fetch(`${base}/api/forms`)).status, 401, "no session, no forms");
    assert.equal((await fetch(`${base}/`)).status, 200, "the page itself loads, to show the sign-in form");
    assert.deepEqual(await (await fetch(`${base}/api/state`)).json().then((s: any) => [s.auth, s.user]), [true, null]);
    assert.equal((await as("Edie", "not-her-password")).status, 401);
    const edie = await as("Edie", pass.ed);
    assert.match(edie.cookieFlags, /HttpOnly; SameSite=Strict/);
    const up = await edie.call("POST", "/api/forms?fileName=card.docx", file);
    assert.equal(up.status, 200);
    const id = up.data.id as string;
    assert.equal((await edie.call("PUT", `/api/forms/${id}/map`, { records, links: { b1: { fill: "record", field: "name" } } })).status, 200);
    assert.equal((await edie.call("POST", `/api/forms/${id}/confirm`, { records })).status, 403, "an editor cannot say yes");
    const fay = await as("Fay", pass.fi);
    assert.equal((await fay.call("POST", `/api/forms/${id}/confirm`, { records })).status, 403);
    assert.equal((await fay.call("PUT", `/api/forms/${id}/map`, { links: {} })).status, 403, "a filler cannot change a map");
    const connor = await as("Connor", pass.co);
    assert.equal((await connor.call("POST", `/api/forms/${id}/confirm`, { records })).status, 200);
    assert.equal((await connor.call("POST", `/api/forms/${id}/fill`, { records, index: 0 })).status, 403, "a confirmer cannot fill");
    assert.equal((await fay.call("POST", `/api/forms/${id}/fill`, { records, index: 0 })).status, 200);
    const form = (await fay.call("GET", `/api/forms/${id}`)).data.form;
    assert.deepEqual([form.changedBy, form.confirmedBy], ["Edie", "Connor"]);
    assert.deepEqual((await store.log.read()).map((e) => [e.who, e.what]), [["Edie", "form.added"], ["Edie", "map.changed"], ["Connor", "map.confirmed"], ["Fay", "form.filled"]]);
    await fay.call("POST", "/api/logout", {});
    assert.equal((await fay.call("GET", "/api/forms")).status, 401, "a signed-out session is gone");
  } finally { server.close(); }
});

test("the two-person rule: whoever changed a map last cannot be the one to confirm it", { timeout: 60_000 }, async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-auth-")));
  const pass = { a: pw(), b: pw() };
  await store.accounts.add("Ada", pass.a, ["admin"]);
  await store.accounts.add("Ben", pass.b, ["admin"]);
  process.env.FORMFILL_TWO_PERSON = "on";
  const port = 41881;
  const server = await startServer({ port, store });
  const base = `http://127.0.0.1:${port}`;
  const session = async (name: string, password: string) => {
    const res = await fetch(`${base}/api/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, password }) });
    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];
    return async (method: string, path: string, body?: unknown) => { const r = await fetch(base + path, { method, headers: { cookie, ...(body && !Buffer.isBuffer(body) ? { "content-type": "application/json" } : {}) }, body: Buffer.isBuffer(body) ? new Uint8Array(body) : body ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) as Record<string, any> }; };
  };
  try {
    const ada = await session("Ada", pass.a), ben = await session("Ben", pass.b);
    const id = (await ada("POST", "/api/forms?fileName=card.docx", file)).data.id as string;
    await ada("PUT", `/api/forms/${id}/map`, { records, links: { b1: { fill: "record", field: "name" } } });
    const self = await ada("POST", `/api/forms/${id}/confirm`, { records });
    assert.equal(self.status, 403);
    assert.match(self.data.error, /someone else must confirm it/);
    assert.equal((await ben("POST", `/api/forms/${id}/confirm`, { records })).status, 200);
    await ben("PUT", `/api/forms/${id}/map`, { records, links: { b1: { fill: "by_hand" } } });
    assert.equal((await ben("POST", `/api/forms/${id}/confirm`, { records })).status, 403, "now Ben changed it last");
    assert.equal((await ada("POST", `/api/forms/${id}/confirm`, { records })).status, 200);
  } finally { server.close(); delete process.env.FORMFILL_TWO_PERSON; }
});

test("with no accounts the screen works as before, for one person on one machine", async () => {
  const store = new Store(mkdtempSync(join(tmpdir(), "formfill-auth-")));
  const port = 41883;
  const server = await startServer({ port, store });
  try {
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/forms`)).status, 200);
    assert.equal((await (await fetch(`http://127.0.0.1:${port}/api/state`)).json() as { auth: boolean }).auth, false);
  } finally { server.close(); }
});

test("a program's key: shown once, kept only as a hash, bound to its roles, and logged under its own name", { timeout: 60_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "formfill-auth-"));
  const store = new Store(dir);
  const fillKey = await store.keys.add("letter job", ["filler"]);
  const adminKey = await store.keys.add("setup script", ["admin"]);
  assert.match(fillKey, /^ffk_[A-Za-z0-9_-]{40,}$/);
  assert.equal(readFileSync(join(dir, "keys.json"), "utf8").includes(fillKey), false, "the key itself is not in the file");
  await assert.rejects(store.keys.add("letter job", ["filler"]), /already a key named/);
  const port = 41885;
  const server = await startServer({ port, store });
  const base = `http://127.0.0.1:${port}`;
  const call = async (key: string | null, method: string, path: string, body?: unknown) => { const r = await fetch(base + path, { method, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...(body && !Buffer.isBuffer(body) ? { "content-type": "application/json" } : {}) }, body: Buffer.isBuffer(body) ? new Uint8Array(body) : body ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) as Record<string, any> }; };
  try {
    assert.equal((await call(null, "GET", "/api/forms")).status, 401, "a key existing turns protection on");
    assert.equal((await call("ffk_not-a-real-key-at-all-000000000000000000000", "GET", "/api/forms")).status, 401);
    assert.equal((await call(fillKey, "POST", "/api/forms?fileName=card.docx", file)).status, 403, "a filler key cannot put a form on file");
    const id = (await call(adminKey, "POST", "/api/forms?fileName=card.docx", file)).data.id as string;
    await call(adminKey, "PUT", `/api/forms/${id}/map`, { records, links: { b1: { fill: "record", field: "name" } } });
    assert.equal((await call(fillKey, "POST", `/api/forms/${id}/confirm`, { records })).status, 403);
    await call(adminKey, "POST", `/api/forms/${id}/confirm`, { records });
    const filled = await call(fillKey, "POST", `/api/forms/${id}/fill`, { records, index: 0 });
    assert.equal(filled.status, 200);
    assert.equal((await store.log.read()).at(-1)!.who, "key:letter job");
    assert.equal(await store.keys.remove("letter job"), true);
    assert.equal((await call(fillKey, "GET", "/api/forms")).status, 401, "a removed key is refused at once");

    // Every route the OpenAPI file lists exists on the server (it answers with something other than "not found").
    const spec = JSON.parse(readFileSync("docs/openapi.json", "utf8")) as { paths: Record<string, Record<string, unknown>> };
    const outName = filled.data.files.report as string;
    for (const [path, ops] of Object.entries(spec.paths)) for (const method of Object.keys(ops)) {
      if (method === "delete" && path === "/api/forms/{id}") continue; // checked last, so the form is there for the others
      const real = path.replace("{id}", id).replace("{blank}", "b1").replace("{file}", outName);
      const r = await call(adminKey, method.toUpperCase(), real + (path === "/api/forms" && method === "post" ? "?fileName=x.docx" : ""), ["post", "put"].includes(method) ? (path === "/api/forms" ? file : {}) : undefined);
      assert.notEqual(r.status, 404, `${method.toUpperCase()} ${path} is listed and must exist`);
      assert.notEqual(r.status, 500, `${method.toUpperCase()} ${path} must not fall over on an empty request`);
    }
    assert.equal((await call(adminKey, "DELETE", `/api/forms/${id}`)).status, 200);
    assert.match(readFileSync("docs/API.md", "utf8"), /POST \/api\/forms\/\{id\}\/fill/);
  } finally { server.close(); }
});
