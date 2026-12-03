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
  assert.equal(commands.length, 7);
  const data = mkdtempSync(join(tmpdir(), "formfill-quote-"));
  rmSync("examples/quote/out", { recursive: true, force: true });
  let said = "";
  for (const c of commands) said += execFileSync("sh", ["-c", `node --import tsx src/cli.ts ${c}`], { env: { ...process.env, FORMFILL_DATA_DIR: data, FORMFILL_PROPOSER: "standin", ANTHROPIC_API_KEY: "" }, encoding: "utf8" });
  assert.match(said, /subtotal 287\.50; 0% off 0\.00; tax 8\.25% on the taxable 257\.50 is 21\.24; total 308\.74/);
  const text = textOf(readFileSync("examples/quote/out/quote-form-Q-0042.docx"));
  assert.match(text, /QUOTE Q-0042/);
  assert.match(text, /Kitchen tap \(chrome\)\n1\neach\n\$89\.50\n\$89\.50/);
  assert.match(text, /Isolation valve\n2\neach\n\$12\.75\n\$25\.50/);
  assert.match(text, /Tax \(8\.25%\): \$21\.24\nTotal: \$308\.74/);
  assert.match(text, /Accepted by: _{5,}/, "left for the customer");
  const report = readFileSync("examples/quote/out/quote-form-Q-0042.report.md", "utf8");
  assert.match(report, /- TAP: 1 x 89\.50 = 89\.50 \(rates\.csv, row 4: "89\.50" per each\)/);
  rmSync("examples/quote/out", { recursive: true, force: true });
});
