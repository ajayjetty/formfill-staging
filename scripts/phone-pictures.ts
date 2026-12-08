/**
 * Pictures of every screen at phone width, taken with a Chrome already on this machine, and a check of
 * what a picture can hide: nothing wider than the phone, and nothing to tap that is too small.
 *   CHROME="/path/to/chrome" npx tsx scripts/phone-pictures.ts
 * Chrome runs unseen with an empty profile of its own in a temp folder. Writes docs/proof/phone-*.png.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { membershipApplication } from "../examples/make-forms.js";
import { flatCertificate } from "../src/pdfexamples.js";
import { startServer } from "../src/server.js";
import { Store } from "../src/store.js";

const WIDTH = 375, HEIGHT = 812, PORT = 41901;
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "formfill-chrome-"));
const store = new Store(mkdtempSync(join(tmpdir(), "formfill-pictures-")));
const server = await startServer({ port: PORT, store });
const browser = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--disable-extensions", "--disable-background-networking", "about:blank"], { stdio: "ignore" });

let failed = 0;
try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let n = 0; !existsSync(portFile); n++) { if (n > 100) throw new Error("Chrome did not start."); await wait(100); }
  const devtools = `http://127.0.0.1:${readFileSync(portFile, "utf8").split("\n")[0]}`;
  const tab = ((await (await fetch(`${devtools}/json`)).json()) as Array<{ type: string; webSocketDebuggerUrl: string }>).find((t) => t.type === "page")!;
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map<number, (m: { result?: never; error?: { message: string } }) => void>();
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); waiting.get(d.id)?.(d); waiting.delete(d.id); };
  const ask = <T>(method: string, params: object = {}) => new Promise<T>((resolve, reject) => { waiting.set(++id, (d) => d.error ? reject(new Error(d.error.message)) : resolve(d.result!)); ws.send(JSON.stringify({ id, method, params })); });
  const run = async <T>(expression: string): Promise<T> => {
    const r = await ask<{ result: { value: T }; exceptionDetails?: { exception?: { description?: string } } }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "the page refused a step");
    return r.result.value;
  };
  const choose = async (input: string, name: string, bytes: Buffer) => {
    await run(`(() => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob("${bytes.toString("base64")}"), (c) => c.charCodeAt(0))], "${name}")); const i = document.getElementById("${input}"); i.files = d.files; i.dispatchEvent(new Event("change")); })()`);
    await wait(900);
  };
  const press = async (button: string) => { await run(`document.getElementById("${button}").click()`); await wait(900); };
  const open = async () => { await ask("Page.navigate", { url: `http://127.0.0.1:${PORT}/` }); await wait(900); };
  const picture = async (name: string) => {
    const seen = await run<{ width: number; height: number; wide: string[]; small: string[] }>(`(() => {
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0; };
      const said = (el) => el.tagName.toLowerCase() + " " + (el.getAttribute("aria-label") || el.textContent.trim()).slice(0, 40);
      return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
        wide: [...document.querySelectorAll("body *")].filter((el) => shown(el) && !el.closest(".wrap") && el.getBoundingClientRect().right > ${WIDTH} + 1).map(said),
        small: [...document.querySelectorAll("button, select, input:not([type=checkbox]):not([type=file])")].filter((el) => shown(el) && el.getBoundingClientRect().height < 44).map(said) };
    })()`);
    const shot = await ask<{ data: string }>("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: WIDTH, height: seen.height, scale: 1 } });
    writeFileSync(`docs/proof/phone-${name}.png`, Buffer.from(shot.data, "base64"));
    const bad = [...(seen.width > WIDTH ? [`the page is ${seen.width} wide`] : []), ...seen.wide.map((w) => `runs off the side: ${w}`), ...seen.small.map((s) => `too small to tap: ${s}`)];
    failed += bad.length;
    console.log(`${name}: ${bad.length ? bad.join("; ") : "fits, and everything can be tapped"}`);
  };

  await ask("Page.enable");
  await ask("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: true });
  await ask("Emulation.setLocaleOverride", { locale: "en-US" });
  await open();
  await picture("1-start");
  await choose("formFile", "membership-application.docx", membershipApplication());
  await choose("recFile", "members.csv", readFileSync("examples/records/members.csv"));
  await press("proposeBtn");
  await picture("2-map");
  await run(`document.getElementById("rowPick").value = "2"`);
  await press("previewBtn");
  await picture("3-result");
  await choose("formFile", "certificate.pdf", await flatCertificate());
  await run(`document.querySelector("#pageView rect.blank").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
  await picture("4-pdf-page");
  await run(`(() => { const p = document.getElementById("langPick"); p.value = "es"; p.dispatchEvent(new Event("change")); })()`);
  await wait(900);
  await picture("5-spanish");
  await store.accounts.add("Ada Example", randomBytes(12).toString("base64url"), ["admin"]);
  await run(`localStorage.clear()`);
  await open();
  await picture("6-sign-in");
  ws.close();
} finally { browser.kill(); server.close(); server.closeAllConnections(); }
process.exitCode = failed ? 1 : 0;
