# For startups

Most products that touch paperwork end up needing the same feature: "let the customer use their own form". The usual answer is a template designer, which is a product of its own. FormFill's answer is that the customer's Word file is the template.

## The feature, end to end

[examples/for-startups.ts](../examples/for-startups.ts) is the whole flow for one customer: upload, show what was found, propose a map from their columns, take their yes, and fill. It is run by the test suite.

```bash
npx tsx examples/for-startups.ts
```

## Why this shape suits a young product

- **No designer to build.** The customer keeps editing their form in Word. A changed file is noticed (its hash differs) and its map is confirmed again.
- **The model is asked once per form, not once per document.** After the yes, a fill is plain code: the same input gives the same output, and it costs nothing per document in model calls.
- **Record values never go to the model.** Only the form's own lines and your column names do. That is an easier conversation with a cautious customer.
- **Support questions answer themselves.** "Why does this letter say that?" is one row of the report: the value, and the row and column it came from.
- **MIT.** Build on it, ship it, change it.

## What you still have to build

Sign-in, tenancy, storage and billing are yours. The bundled web screen is for one person on one machine; use the library inside your own app. PDF output needs a converter you run. PDF forms and website forms are on the roadmap and not built.

## Use cases worth a look

Welcome and renewal letters; quotes and engagement letters with optional clauses; onboarding packs; supplier and customer intake forms. Worked examples: [USE-CASES.md](USE-CASES.md).
