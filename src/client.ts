/**
 * A small client for the web server's routes (docs/API.md), for a program on another machine or one
 * that shares a store of forms with people. A program on the same machine can use the library itself.
 * It uses `fetch` and nothing else of Node's, and it tries each request once.
 */
import type { Form, Link, RecordRow } from "./model.js";
import type { ClauseRule } from "./clauses.js";
import type { FillReport } from "./report.js";

/** The server refused a request: its own words, and the status it gave. */
export class ServerRefused extends Error { constructor(message: string, readonly status: number) { super(message); } }

/** What the server answers about a form after a change: the form, and what stands between its map and a yes. */
export type FormAnswer = { form: Form; problems: string[]; notes?: string[] };
/** What the server answers to a fill: the report, and the names of the files it made. */
export type FillAnswer = { report: FillReport; files: { docx: string; kind: string; report: string; pdf: string | null }; missing: Array<{ field: string; blank: string; label: string }>; pdfProblem?: string };

/** A FormFill server, reached over HTTP. `key` is one made with `formfill key add`. */
export class FormFillClient {
  constructor(private readonly server: string, private readonly key?: string, private readonly timeoutMs = 120_000) {}

  private async ask(method: string, path: string, body?: unknown): Promise<Response> {
    const file = body instanceof Uint8Array;
    const res = await fetch(`${this.server.replace(/\/+$/, "")}/api/${path}`, {
      method, signal: AbortSignal.timeout(this.timeoutMs),
      headers: { ...(this.key ? { authorization: `Bearer ${this.key}` } : {}), ...(body !== undefined ? { "content-type": file ? "application/octet-stream" : "application/json" } : {}) },
      ...(body !== undefined ? { body: file ? new Uint8Array(body) : JSON.stringify(body) } : {}),
    });
    if (res.ok) return res;
    const said = await res.text();
    let words = said;
    try { words = (JSON.parse(said) as { error: string }).error; } catch { /* not FormFill's own answer (a proxy's page, say): its text is passed on as it is */ }
    throw new ServerRefused(words, res.status);
  }
  private async json<T>(method: string, path: string, body?: unknown): Promise<T> { return (await (await this.ask(method, path, body)).json()) as T; }
  private form(id: string): string { return `forms/${encodeURIComponent(id)}`; }

  /** The forms on file. */
  forms(): Promise<Form[]> { return this.json("GET", "forms"); }
  /** One form, and what stands between its map and a yes. */
  get(id: string): Promise<FormAnswer> { return this.json("GET", this.form(id)); }
  /** Put a Word or PDF form on file. */
  add(file: Uint8Array, fileName: string, name?: string): Promise<Form> { return this.json("POST", `forms?${new URLSearchParams({ fileName, ...(name ? { name } : {}) })}`, file); }
  /** Set links, and clause rules when given. Any change clears the yes. */
  setMap(id: string, links: Record<string, Link | null>, rules?: ClauseRule[]): Promise<FormAnswer> { return this.json("PUT", `${this.form(id)}/map`, { links, ...(rules ? { rules } : {}) }); }
  /** Say yes to the map as it stands. Give a program's key the `confirmer` role only when a program, not a person, is meant to. */
  confirm(id: string): Promise<FormAnswer> { return this.json("POST", `${this.form(id)}/confirm`, {}); }
  /** Fill the form for one record. `from` names the record's source in the report. */
  fill(id: string, record: RecordRow, opts: { from?: string; pdf?: boolean; flatten?: boolean; dateLocale?: string } = {}): Promise<FillAnswer> {
    const { from, ...rest } = opts;
    return this.json("POST", `${this.form(id)}/fill`, { records: { name: from ?? "a program", rows: [record] }, index: 0, ...rest });
  }
  /** A file the server made, by the name `fill` gave. */
  async download(id: string, name: string): Promise<Uint8Array> { return new Uint8Array(await (await this.ask("GET", `${this.form(id)}/out/${encodeURIComponent(name)}`)).arrayBuffer()); }
}
