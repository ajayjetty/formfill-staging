/**
 * Records from a Google Sheet. FormFill does not sign in to Google for you: you fetch the sheet's
 * values with your own access (the Sheets API's values.get returns rows as lists), and hand the
 * rows over. The first row is the field names.
 *
 *   npx tsx examples/records-google-sheet.ts
 *
 * With real access, `getValues` is one request of your own to
 *   https://sheets.googleapis.com/v4/spreadsheets/<your sheet id>/values/<range>
 * with your own token in the Authorization header. Keep the token in your environment.
 */
import { fromJsonValue } from "../src/index.js";

// A stand-in for that request, so this example runs with no Google account.
const getValues = async (): Promise<{ values: string[][] }> => ({ values: [["full_name", "plan", "annual_fee"], ["Ada Example", "Standard", "40"], ["Ben Example", "Family", "65"]] });

const { values } = await getValues();
const [header, ...rows] = values;
const records = fromJsonValue(rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""]))), "Members sheet");
// Sheet rows count from 1 and the header is row 1, so the first record is row 2: say so in every report.
const withRows = { ...records, where: (i: number) => `row ${i + 2}` };
console.log(`${withRows.source}: ${withRows.records.length} records, fields ${withRows.fields.join(", ")}`);
console.log(`the first record is "${withRows.where(0)}" in every report`);
