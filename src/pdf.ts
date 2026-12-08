/**
 * A filled Word file made into a PDF by a Word engine, so the form keeps its own layout.
 *
 * Two ways in, tried in order:
 *   1. GOTENBERG_URL   a Gotenberg service (LibreOffice in a container): POST the file, get the PDF.
 *   2. LibreOffice     SOFFICE_PATH, or a well-known install path. One conversion at a time, each
 *                      with a kill timeout, because a corrupt input can hang instead of failing.
 * With neither, docxToPdf returns null and the caller says plainly that no PDF was made.
 * Fonts decide how close the PDF is to Word: a font the machine lacks is swapped and lines can move.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pdfSettings } from "./config.js";

const CONVERT_TIMEOUT_MS = 90_000;

const KNOWN_SOFFICE = [
  "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
  "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
  "/usr/bin/soffice",
  "/usr/bin/libreoffice",
  "/usr/lib/libreoffice/program/soffice",
  "/Applications/LibreOffice.app/Contents/MacOS/soffice",
];

function sofficePath(): string | null {
  const set = pdfSettings().sofficePath;
  if (set) return existsSync(set) ? set : null;
  for (const p of KNOWN_SOFFICE) if (existsSync(p)) return p;
  return null;
}

/** Which PDF converter a conversion would use right now, or null when none is set up. */
export function docxPdfEngine(): "gotenberg" | "soffice" | null {
  if (pdfSettings().gotenbergUrl) return "gotenberg";
  if (sofficePath()) return "soffice";
  return null;
}

let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}

async function viaGotenberg(bytes: Buffer, fileName: string, archive: boolean): Promise<Buffer> {
  const base = pdfSettings().gotenbergUrl!.replace(/\/+$/, "");
  const form = new FormData();
  form.append("files", new Blob([new Uint8Array(bytes)]), fileName);
  if (archive) form.append("pdfa", "PDF/A-2b");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CONVERT_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/forms/libreoffice/convert`, { method: "POST", body: form, signal: ctrl.signal });
    if (!res.ok) throw new PdfFailed(`the Gotenberg service answered ${res.status}`);
    const out = Buffer.from(await res.arrayBuffer());
    if (!out.length) throw new PdfFailed("the Gotenberg service sent back an empty file");
    return out;
  } catch (e) {
    throw e instanceof PdfFailed ? e : new PdfFailed(`the Gotenberg service could not be reached or did not finish (${e instanceof Error ? e.message : String(e)})`);
  } finally {
    clearTimeout(timer);
  }
}

/** LibreOffice's settings folder: made new for this program, so nobody else on a shared machine can have put macros in it first. */
let profile: Promise<string> | undefined;

async function viaSoffice(bytes: Buffer, fileName: string, archive: boolean): Promise<Buffer | null> {
  const bin = sofficePath();
  if (!bin) return null;
  return serial(async () => {
    const dir = await mkdtemp(join(tmpdir(), "docx-pdf-"));
    try {
      const safe = fileName.replace(/[^\w.-]+/g, "-").replace(/\.docx$/i, "") + ".docx";
      const src = join(dir, safe);
      await writeFile(src, bytes);
      const own = await (profile ??= mkdtemp(join(tmpdir(), "docx-pdf-profile-")));
      const args = [
        "--headless", "--norestore", "--nologo", "--nodefault",
        `-env:UserInstallation=file:///${own.replace(/\\/g, "/")}`,
        "--convert-to", archive ? `pdf:writer_pdf_Export:${JSON.stringify({ SelectPdfVersion: { type: "long", value: "2" } })}` : "pdf", "--outdir", dir, src,
      ];
      await new Promise<void>((resolve, reject) => {
        execFile(bin, args, { timeout: CONVERT_TIMEOUT_MS, windowsHide: true }, (err, _out, stderr) => {
          if (err) reject(new Error(`${err.message}${stderr ? ` :: ${String(stderr).slice(0, 200)}` : ""}`));
          else resolve();
        });
      });
      const pdf = await readFile(join(dir, safe.replace(/\.docx$/i, ".pdf")));
      if (!pdf.length) throw new PdfFailed("LibreOffice wrote an empty file");
      return pdf;
    } catch (e) {
      throw e instanceof PdfFailed ? e : new PdfFailed(`LibreOffice did not make the PDF (${e instanceof Error ? e.message.split("\n")[0] : String(e)})`);
    } finally {
      // The PDF, if there is one, has already been read. A temp folder that will not go is said, not hidden.
      await rm(dir, { recursive: true, force: true }).catch((e) => console.error(`[docx-pdf] could not remove the temp folder ${dir}: ${e instanceof Error ? e.message : String(e)}`));
    }
  });
}

/** Thrown when a PDF converter is set up and the conversion failed. The filled Word file is not affected. */
export class PdfFailed extends Error {
  constructor(why: string) { super(`The PDF was not made: ${why}. The filled Word file is as it should be.`); }
}

/**
 * A PDF of a Word file, made by LibreOffice or a Gotenberg service. Null means one thing only: no
 * converter is set up. A converter that is set up and fails throws `PdfFailed`, so a failure is never
 * mistaken for "none set up".
 *
 * `archive` asks for PDF/A-2b, the kind made for keeping. A PDF that comes back without the mark of one
 * is refused: FormFill checks the mark, and does not check the file against the standard itself.
 */
export async function docxToPdf(bytes: Buffer, fileName = "document.docx", opts: { archive?: boolean } = {}): Promise<Buffer | null> {
  const archive = !!opts.archive;
  if (!bytes?.length) throw new PdfFailed("there was no Word file to convert");
  const pdf = pdfSettings().gotenbergUrl ? await viaGotenberg(bytes, fileName, archive) : await viaSoffice(bytes, fileName, archive);
  if (archive && pdf && !pdf.includes("pdfaid:part")) throw new PdfFailed("the converter made a plain PDF, not the PDF/A that was asked for");
  return pdf;
}
