/**
 * Records from Postgres or MySQL, through the driver you already use. FormFill does not bundle a
 * database driver: you pass a function that runs your query and returns its rows.
 *
 *   npx tsx examples/records-database.ts
 *
 * With the real drivers the two lines marked below become:
 *   Postgres (the `pg` package):     () => pool.query("select * from members where active").then((r) => r.rows)
 *   MySQL (the `mysql2` package):    () => pool.query("select * from members where active").then(([rows]) => rows)
 * Use an account that can only read.
 */
import { fromQuery } from "../src/index.js";

// A stand-in for a connection pool, so this example runs with no database.
const pool = { query: async (_sql: string) => ({ rows: [{ id: 41, full_name: "Ada Example", plan: "Standard" }, { id: 42, full_name: "Ben Example", plan: "Family" }] }) };

const records = await fromQuery(() => pool.query("select * from members where active").then((r) => r.rows), { source: "members table", key: "id" }); // <- your driver here
console.log(`${records.source}: ${records.records.length} records, fields ${records.fields.join(", ")}`);
console.log(`the second record is "${records.where(1)}" in every report`);
