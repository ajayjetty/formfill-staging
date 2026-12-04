/**
 * Where the store keeps its files: a plain folder (the default), or one SQLite file. Both hold the
 * same names ("forms/<id>/form.json", "log.jsonl"), so a store behaves the same on either, and a
 * builder can write their own (Postgres, object storage) by meeting `Storage`.
 */
import { appendFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/** Something that keeps named files. Names use "/" whatever the machine; a folder exists while something is in it. */
export interface Storage {
  /** The file's bytes, or null when there is none of that name. */
  read(name: string): Promise<Buffer | null>;
  /** Write a whole file. `secret`: only its owner may read it, where the storage can say so. */
  write(name: string, bytes: Buffer | string, opts?: { secret?: boolean }): Promise<void>;
  /** Add to the end of a file, leaving what is there. */
  append(name: string, text: string): Promise<void>;
  /** What stands directly in a folder, in name order. `at`: when a file was last written, in milliseconds. */
  list(folder: string): Promise<Array<{ name: string; folder: boolean; at: number }>>;
  /** Whether a file or a folder of that name is there. */
  has(name: string): Promise<boolean>;
  /** Give a file or a whole folder another name. */
  move(from: string, to: string): Promise<void>;
  /** Remove one file. */
  remove(name: string): Promise<void>;
  /** Where a file is, for showing to a person. */
  where(name: string): string;
}

/** Plain files in one folder. */
export function folderStorage(dir: string): Storage {
  const at = (name: string): string => join(dir, name);
  const room = (name: string) => mkdir(dirname(at(name)), { recursive: true });
  return {
    read: async (name) => (existsSync(at(name)) ? readFile(at(name)) : null),
    write: async (name, bytes, opts) => { await room(name); await writeFile(at(name), bytes, opts?.secret ? { mode: 0o600 } : {}); },
    append: async (name, text) => { await room(name); await appendFile(at(name), text); },
    list: async (folder) => {
      if (!existsSync(at(folder))) return [];
      const found = await readdir(at(folder), { withFileTypes: true });
      return Promise.all(found.filter((e) => e.isDirectory() || e.isFile()).sort((a, b) => (a.name < b.name ? -1 : 1)).map(async (e) => ({ name: e.name, folder: e.isDirectory(), at: (await stat(join(at(folder), e.name))).mtimeMs })));
    },
    has: async (name) => existsSync(at(name)),
    move: async (from, to) => { await room(to); await rename(at(from), at(to)); },
    remove: (name) => rm(at(name)),
    where: at,
  };
}

/** One SQLite file, through Node's built-in driver. Close it when the program is done with it. */
export async function sqliteStorage(file: string): Promise<Storage & { close(): void }> {
  const { DatabaseSync } = await import("node:sqlite");
  await mkdir(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("pragma journal_mode = wal; pragma busy_timeout = 5000; create table if not exists files (name text primary key, bytes blob not null, written_at integer not null) without rowid");
  // Everything under a folder is every name from "folder/" up to "folder0": "0" is the letter after "/".
  const under = (folder: string): [string, string] => [`${folder}/`, `${folder}0`];
  const put = db.prepare("insert into files (name, bytes, written_at) values (?, ?, ?) on conflict (name) do update set bytes = excluded.bytes, written_at = excluded.written_at");
  const add = db.prepare("insert into files (name, bytes, written_at) values (?, ?, ?) on conflict (name) do update set bytes = cast(bytes || excluded.bytes as blob), written_at = excluded.written_at");
  const one = db.prepare("select bytes from files where name = ?");
  const some = db.prepare("select name, written_at from files where name >= ? and name < ? order by name");
  const any = db.prepare("select 1 from files where name = ? or (name >= ? and name < ?) limit 1");
  const rename = db.prepare("update files set name = ? || substr(name, ?) where name = ? or (name >= ? and name < ?)");
  const gone = db.prepare("delete from files where name = ?");
  const bytesOf = (b: Buffer | string): Buffer => (typeof b === "string" ? Buffer.from(b) : b);
  return {
    read: async (name) => { const row = one.get(name) as { bytes: Uint8Array } | undefined; return row ? Buffer.from(row.bytes) : null; },
    write: async (name, bytes) => { put.run(name, bytesOf(bytes), Date.now()); },
    append: async (name, text) => { add.run(name, bytesOf(text), Date.now()); },
    list: async (folder) => {
      const seen = new Map<string, { name: string; folder: boolean; at: number }>();
      for (const row of some.all(...under(folder)) as Array<{ name: string; written_at: number }>) {
        const [name, ...rest] = row.name.slice(folder.length + 1).split("/");
        const before = seen.get(name!);
        seen.set(name!, { name: name!, folder: rest.length > 0, at: Math.max(before?.at ?? 0, row.written_at) });
      }
      // "card-10/" stands before "card/" in the file, and after it by name.
      return Array.from(seen.values()).sort((a, b) => (a.name < b.name ? -1 : 1));
    },
    has: async (name) => any.get(name, ...under(name)) !== undefined,
    move: async (from, to) => { rename.run(to, from.length + 1, from, ...under(from)); },
    remove: async (name) => { gone.run(name); },
    where: (name) => `${file}: ${name}`,
    close: () => db.close(),
  };
}
