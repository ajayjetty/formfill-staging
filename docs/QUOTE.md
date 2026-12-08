# Quote: a priced quote from your own rate card

A quote is a form like any other, with one difference: its figures are worked out first. FormFill prices each line from **your own rate card** (a quantity times the rate on file), adds the discount and the tax you set, and fills your quote form with the result. Every price in the filled quote names the row of the rate card it came from.

**No model sets a price.** The sums are plain code, in whole cents. A code with no rate, a price that is not an amount, a quantity that is not a number above zero, or two rates for one code stops the quote, and each one is said. Nothing is filled until the quote is whole.

Every command on this page is run by the test suite against the made-up files in `examples/quote/`.

## What you need

- **A rate card**, a CSV with the columns `code`, `description`, `unit`, `price` and `taxable` (yes or no). [examples/quote/rates.csv](../examples/quote/rates.csv) is a made-up plumber's.
- **Your customer records**, any record source with a `customer_id` column. [examples/quote/customers.csv](../examples/quote/customers.csv). The customer's name and address on the quote come from here, not from the job. A job that says something different from the records is refused.
- **A job**, a JSON file: the customer's id, the currency, the tax and discount in percent, how many days the quote holds (`valid_days`), and the lines as codes and quantities. [examples/quote/job.json](../examples/quote/job.json).
- **A quote form**, a Word file with a row that repeats for each line (`[[each:lines]]` with `{description}`, `{quantity}`, `{unit}`, `{price}`, `{amount}`), and `{subtotal}`, `{discount}`, `{tax}`, `{total}`. [examples/quote/quote-form.docx](../examples/quote/quote-form.docx).

## Price the job

```bash
npm run cli -- quote examples/quote/job.json --rates examples/quote/rates.csv --customers examples/quote/customers.csv --save examples/quote/out/quote.json
```

Each line is printed with its working and the row of the rate card it came from, then the sum: `subtotal 287.50; 0% off 0.00; tax 8.25% on the taxable 257.50 is 21.24; total 308.74`. Waste disposal is not taxable on this rate card, so it is left out of the taxed amount. `--save` keeps the priced quote as a record, so a quote form's map can be confirmed against it.

## Set up the quote form once

```bash
npm run cli -- add examples/quote/quote-form.docx --name "Quote form"
```

```bash
npm run cli -- propose quote-form examples/quote/out/quote.json
```

Every blank named like a field of the quote is linked, the date and the day the quote holds until among them. One is not: the acceptance line.

```bash
npm run cli -- link quote-form b13 @sign
```

```bash
npm run cli -- confirm quote-form examples/quote/out/quote.json
```

## Fill it

```bash
npm run cli -- quote examples/quote/job.json --rates examples/quote/rates.csv --customers examples/quote/customers.csv --form quote-form --out examples/quote/out
```

The filled quote is `examples/quote/out/quote-form-Q-0042.docx`. Its report ends with how the total was worked out, line by line, with the rate card row of each price. The acceptance line is left for the customer to sign.

## From your own program

```ts
import { priceQuote, quoteRecord, fromCsvFile } from "formfill";

const q = priceQuote({ lines: [{ code: "LAB", quantity: "1.5" }], rates: await fromCsvFile("rates.csv"), currency: "USD", taxPercent: "8.25" });
if (q.problems.length) throw new Error(q.problems.join(" "));
const record = quoteRecord(q, { customer: "Ada Example" }); // fill any quote form from this record
```

## Limits

- One currency and one tax rate per quote. Tax is charged on the taxable lines after the discount, rounded once, to the cent, half away from zero.
- A price may have two decimals at most, and a quantity three.
- The rate card is read as it is: a rate that has changed since a quote was made is not tracked. Keep the filled quote and its report.
- The quote's date is the day it is made, in the time zone of the machine running FormFill, and `valid_until` is that day plus `valid_days`. On a server kept in UTC, set `TZ` to the business's zone (for example `TZ=America/Los_Angeles`).
- Choosing which codes a job needs is yours. A model could suggest them in a later version; it would still not set a price.
