/** Quote: a priced quote from the business's own rate card. Every price comes from a row of the rates; none is made up. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fromCsvText } from "../src/records.js";
import { priceQuote, quoteRecord } from "../src/quote.js";

const RATES = fromCsvText(`code,description,unit,price,taxable
LAB,Labour,hour,"$65.00",yes
CALL,Call-out charge,visit,45,yes
TAP,Kitchen tap (chrome),each,"$89.50",yes
DISP,Waste disposal,load,30,no
`, "rates.csv");

test("each line is quantity times the rate card's own price; subtotal, discount, tax and total add up in cents", () => {
  const q = priceQuote({ lines: [{ code: "CALL", quantity: "1" }, { code: "LAB", quantity: "2.5" }, { code: "TAP", quantity: "2" }, { code: "DISP", quantity: "1" }], rates: RATES, currency: "USD", taxPercent: "8.25", discountPercent: "10" });
  assert.deepEqual(q.problems, []);
  assert.deepEqual(q.lines.map((l) => [l.code, l.description, l.unit, l.quantity, l.unitCents, l.amountCents]), [
    ["CALL", "Call-out charge", "visit", "1", 4500, 4500], ["LAB", "Labour", "hour", "2.5", 6500, 16250], ["TAP", "Kitchen tap (chrome)", "each", "2", 8950, 17900], ["DISP", "Waste disposal", "load", "1", 3000, 3000]]);
  // 41650 subtotal; 10% off is 4165; taxable after discount 38650 * 0.9 = 34785; 8.25% of that is 2869.7625, so 2870; total 41650 - 4165 + 2870
  assert.deepEqual([q.subtotalCents, q.discountCents, q.taxCents, q.totalCents], [41650, 4165, 2870, 40355]);
  assert.match(q.lines[1]!.from, /rates\.csv, row 2: "\$65\.00" per hour/);
  assert.match(q.working, /10% off .* tax 8\.25% on the taxable 347\.85/);
});

test("nothing is guessed: an unknown code, a price that is not a number, a bad quantity and a second currency each stop the quote, and every one is said", () => {
  const rates = fromCsvText("code,description,unit,price,taxable\nA,Thing,each,ask us,yes\nB,Other,each,€20,yes\nC,Dup,each,1,yes\nC,Dup again,each,2,yes\n", "r.csv");
  const q = priceQuote({ lines: [{ code: "ZZZ", quantity: "1" }, { code: "A", quantity: "1" }, { code: "B", quantity: "1" }, { code: "C", quantity: "1" }, { code: "A", quantity: "-1" }, { code: "A", quantity: "two" }], rates, currency: "USD" });
  assert.equal(q.totalCents, null);
  assert.deepEqual(q.problems, [
    'Line 1: there is no rate with the code "ZZZ" in r.csv.',
    'Line 2: the rate for "A" (r.csv, row 2) has the price "ask us", which is not an amount in USD.',
    'Line 3: the rate for "B" (r.csv, row 3) has the price "€20", which is not an amount in USD.',
    'Line 4: r.csv has 2 rates with the code "C" (rows 4, 5). Keep one.',
    'Line 5: the quantity "-1" is not a number above zero.',
    'Line 6: the quantity "two" is not a number above zero.',
  ]);
});

test("rounding is to the cent, half away from zero, and a quantity's own decimals are kept exactly", () => {
  const rates = fromCsvText("code,description,unit,price,taxable\nX,Thing,each,0.33,no\nY,Hour,hour,10.005,no\n", "r.csv");
  const q = priceQuote({ lines: [{ code: "X", quantity: "3" }, { code: "X", quantity: "0.5" }], rates, currency: "USD" });
  assert.deepEqual(q.lines.map((l) => l.amountCents), [99, 17]);
  assert.match(priceQuote({ lines: [{ code: "Y", quantity: "1" }], rates, currency: "USD" }).problems[0]!, /"10.005", which is not an amount in USD/);
});

test("a quote becomes one record a form is filled from: lines as a list, money written in the currency, the working shown", () => {
  const q = priceQuote({ lines: [{ code: "LAB", quantity: "1.5" }, { code: "DISP", quantity: "1" }], rates: RATES, currency: "USD", taxPercent: "10" });
  const r = quoteRecord(q, { customer: "Ada Example", quote_number: "Q-0042" });
  assert.deepEqual([r.customer, r.quote_number, r.subtotal, r.tax, r.total, r.discount], ["Ada Example", "Q-0042", "$127.50", "$9.75", "$137.25", "$0.00"]);
  assert.deepEqual(JSON.parse(String(r.lines)), [
    { code: "LAB", description: "Labour", unit: "hour", quantity: "1.5", price: "$65.00", amount: "$97.50" },
    { code: "DISP", description: "Waste disposal", unit: "load", quantity: "1", price: "$30.00", amount: "$30.00" }]);
  assert.throws(() => quoteRecord(priceQuote({ lines: [{ code: "ZZZ", quantity: "1" }], rates: RATES, currency: "USD" }), {}), /no rate with the code "ZZZ"/);
});

test("docs/QUOTE.md: every command runs, and the filled quote holds the rate card's prices and the right total", { timeout: 120_000 }, async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { textOf } = await import("../src/docx.js");
  const page = readFileSync("docs/QUOTE.md", "utf8");
  const commands = Array.from(page.matchAll(/```bash\nnpm run cli -- (.+)\n```/g), (m) => m[1]!);
  assert.equal(commands.length, 6);
  const data = mkdtempSync(join(tmpdir(), "formfill-quote-"));
  rmSync("examples/quote/out", { recursive: true, force: true });
  let said = "";
  for (const c of commands) said += execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${c}`], { env: { ...process.env, FORMFILL_DATA_DIR: data, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
  assert.match(said, /subtotal 287\.50; 0% off 0\.00; tax 8\.25% on the taxable 257\.50 is 21\.24; total 308\.74/);
  const text = textOf(readFileSync("examples/quote/out/quote-form-Q-0042.docx"));
  assert.match(text, /QUOTE Q-0042/);
  assert.match(text, /For: Ada Example\nSite: 17 Specimen Close, Anytown/, "the customer from the records, not the job");
  assert.match(text, /hold until \w+ \d{1,2}, \d{4}\./);
  assert.match(said, /Customer: Ada Example \(customers\.csv, row 2\)/);
  assert.match(text, /Kitchen tap \(chrome\)\n1\neach\n\$89\.50\n\$89\.50/);
  assert.match(text, /Isolation valve\n2\neach\n\$12\.75\n\$25\.50/);
  assert.match(text, /Tax \(8\.25%\): \$21\.24\nTotal: \$308\.74/);
  assert.match(text, /Accepted by: _{5,}/, "left for the customer");
  const report = readFileSync("examples/quote/out/quote-form-Q-0042.report.md", "utf8");
  assert.match(report, /- TAP: 1 x 89\.50 = 89\.50 \(rates\.csv, row 4: "89\.50" per each\)/);
  rmSync("examples/quote/out", { recursive: true, force: true });
});

test("the customer comes from the business's own records by its id, and a job that disagrees with them is refused", async () => {
  const { jobFacts } = await import("../src/quote.js");
  const customers = fromCsvText("customer_id,customer,site_address,phone\nC-0007,Ada Example,\"17 Specimen Close, Anytown\",555-0101\nC-0008,Bo Sample,9 Demo Street,555-0102\n", "customers.csv");
  const facts = jobFacts({ quote_number: "Q-1", customer_id: "C-0007", job: "Tap" }, customers);
  assert.deepEqual(facts, { quote_number: "Q-1", customer_id: "C-0007", job: "Tap", customer: "Ada Example", site_address: "17 Specimen Close, Anytown", phone: "555-0101", customer_from: "customers.csv, row 2" });
  assert.throws(() => jobFacts({ customer_id: "C-9999" }, customers), /no record with customer_id = "C-9999"/);
  assert.throws(() => jobFacts({ customer_id: "C-0007", customer: "Somebody Else" }, customers), /The job says customer "Somebody Else" but customers\.csv, row 2 says "Ada Example"/);
  assert.throws(() => jobFacts({ job: "Tap" }, customers), /no "customer_id"/);
  assert.deepEqual(jobFacts({ customer: "Walk-in" }), { customer: "Walk-in" }, "with no customer records the job's own facts are used");
});

test("a quote holds for the days the job says, counted from the day it is made, and written in the quote's date style", () => {
  const q = priceQuote({ lines: [{ code: "LAB", quantity: "1" }], rates: RATES, currency: "USD" });
  const r = quoteRecord(q, { valid_days: "30" }, { today: new Date("2027-01-04T12:00:00Z"), locale: "en-GB" });
  assert.deepEqual([r.quote_date, r.valid_until], ["4 January 2027", "3 February 2027"]);
  assert.throws(() => quoteRecord(q, { valid_days: "a month" }), /"a month" is not a whole number of days/);
  assert.equal(quoteRecord(q, {}).valid_until, undefined, "no validity given, none is made up");
});

test("a quote is dated by the business's local day, not the UTC day: an evening quote in California and a morning one in Tokyo", () => {
  const q = priceQuote({ lines: [{ code: "LAB", quantity: "1" }], rates: RATES, currency: "USD" });
  const was = process.env.TZ;
  try {
    process.env.TZ = "America/Los_Angeles"; // 17:42 on 7 December there is 01:42 on 8 December UTC
    let r = quoteRecord(q, { valid_days: "30" }, { today: new Date("2026-12-08T01:42:00Z") });
    assert.deepEqual([r.quote_date, r.valid_until], ["December 7, 2026", "January 6, 2027"]);
    process.env.TZ = "Asia/Tokyo"; // 05:00 on 8 December there is 20:00 on 7 December UTC
    r = quoteRecord(q, { valid_days: "30" }, { today: new Date("2026-12-07T20:00:00Z") });
    assert.deepEqual([r.quote_date, r.valid_until], ["December 8, 2026", "January 7, 2027"]);
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

test("property: for 300 made-up rate cards and jobs, every figure is the rate card's or worked from it exactly, and none is made up", () => {
  let seed = 20261204;
  const rand = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let run = 0; run < 300; run++) {
    const rows = Array.from({ length: 1 + rand(6) }, (_, i) => ({ code: `R${i}`, cents: rand(500000), taxable: rand(2) === 0 }));
    const rates = fromCsvText(`code,description,unit,price,taxable\n${rows.map((r) => `${r.code},Item ${r.code},each,${(r.cents / 100).toFixed(2)},${r.taxable ? "yes" : "no"}`).join("\n")}\n`, "r.csv");
    const asked = Array.from({ length: 1 + rand(5) }, () => ({ row: rows[rand(rows.length)]!, milli: 1 + rand(99999) }));
    const tax = rand(2501), off = rand(5001);
    const pct = (h: number) => `${Math.floor(h / 100)}.${String(h % 100).padStart(2, "0")}`;
    const q = priceQuote({ lines: asked.map((a) => ({ code: a.row.code, quantity: (a.milli / 1000).toString() })), rates, currency: "USD", taxPercent: pct(tax), discountPercent: pct(off) });
    assert.deepEqual(q.problems, [], `run ${run}`);
    // Worked again here, independently, in exact integers.
    const half = (p: bigint, d: bigint) => Number((p * 2n + d) / (2n * d));
    const amounts = asked.map((a) => half(BigInt(a.row.cents) * BigInt(a.milli), 1000n));
    const sub = amounts.reduce((s, x) => s + x, 0);
    const taxable = asked.reduce((s, a, i) => s + (a.row.taxable ? amounts[i]! : 0), 0);
    const discount = half(BigInt(sub) * BigInt(off), 10000n);
    const taxed = half(BigInt(taxable - half(BigInt(taxable) * BigInt(off), 10000n)) * BigInt(tax), 10000n);
    assert.deepEqual([q.lines.map((l) => l.amountCents), q.subtotalCents, q.discountCents, q.taxCents, q.totalCents], [amounts, sub, discount, taxed, sub - discount + taxed], `run ${run}`);
    // Every unit price on the quote is a price on the rate card.
    for (const l of q.lines) assert.ok(rows.some((r) => r.code === l.code && r.cents === l.unitCents), `run ${run}: ${l.code} ${l.unitCents}`);
  }
});
