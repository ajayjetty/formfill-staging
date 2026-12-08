# The server's routes, for programs

The web screen talks to a small server on `127.0.0.1`. A program of yours can call the same routes. The machine-readable list is [openapi.json](openapi.json); a test checks that every route in it exists.

For most builders the library is the better way in (`docs/FOR-BUILDERS.md`): it has no server to run. Use these routes when your program is not written in JavaScript, or when people and programs should share one store of forms and one log.

## Keys

```bash
npm run cli -- key add "invoice job" --roles filler
```

The key is shown once and only its hash is kept. Send it on every request:

```text
Authorization: Bearer ffk_...
```

A key has roles, like an account: `editor` puts forms on file and changes maps, `confirmer` says yes to a map, `filler` fills, `admin` may do all three. Give a program the least it needs; a job that fills letters needs `filler` and nothing else. What a key does is logged under `key:<its name>`. As soon as one key or one account exists, every route but the state and the sign-in needs one.

## Routes

| Route | What it does | Role needed |
|---|---|---|
| `GET /api/state` | What proposes maps, whether a PDF converter is set up, and who is signed in | none |
| `POST /api/login` | Sign in with a name and password; sets a session cookie | none |
| `POST /api/logout` | End the session | none |
| `POST /api/records` | Read CSV or JSON text and list its fields and rows | any |
| `GET /api/log` | The last 200 lines of the record of what was done, and whether the log is whole | any |
| `GET /api/forms` | The forms on file | any |
| `POST /api/forms` | Put a Word .docx or a PDF form on file. The body is the file; `fileName` is a query parameter | editor |
| `GET /api/forms/{id}` | One form, what stands between its map and a yes, and what each clause covers | any |
| `DELETE /api/forms/{id}` | Remove a form and its filled files | editor |
| `GET /api/forms/{id}/pages` | For a PDF: each page with its words and every blank's box | any |
| `POST /api/forms/{id}/blanks` | On a PDF with no fields: add a blank by hand | editor |
| `PUT /api/forms/{id}/blanks/{blank}` | Move or resize a blank on a PDF with no fields | editor |
| `DELETE /api/forms/{id}/blanks/{blank}` | Take a blank off a PDF with no fields | editor |
| `POST /api/forms/{id}/propose` | Propose a map from the records' field names | editor |
| `PUT /api/forms/{id}/map` | Set links and clause rules. Any change clears the yes | editor |
| `POST /api/forms/{id}/confirm` | Say yes to the map as it stands | confirmer |
| `POST /api/forms/{id}/fill` | Fill the form for one record. Returns the report and the names of the files made | filler |
| `GET /api/forms/{id}/out/{file}` | Download a filled file or a report | any |

"any" means any signed-in person or valid key. "none" means it is open.

## An example: fill one record

```text
POST /api/forms/loan-agreement/fill
Authorization: Bearer ffk_...
Content-Type: application/json

{ "records": { "kind": "csv", "name": "members.csv", "text": "full_name,...\nAda Example,..." }, "index": 0 }
```

The answer holds the report (every blank, its value, its source) and the names of the files made; fetch them from `/api/forms/loan-agreement/out/<name>`. Records are sent as CSV or JSON text with the request, or as plain JSON: `"records": { "name": "new sign-ups", "rows": [{ "full_name": "Ada Example" }] }`. The server never fetches a URL or opens a database because a request asked it to.

## Clients

- **JavaScript:** `FormFillClient`, exported by the package: `await new FormFillClient(server, key).fill("loan-agreement", record)`.
- **Python:** one file with nothing to install, [clients/formfill.py](../clients/formfill.py).
- **Zapier, Make, n8n:** [RECIPES.md](RECIPES.md).

Each tries a request once and passes on the server's own words when it is refused. Both clients are tested against a running server.

## Being told when something happens

Set `FORMFILL_WEBHOOK_URL` and FormFill sends one POST there when a form is put on file or replaced, when a map changes or is confirmed, and when a form is filled. The message is the log line: who, what, which form, the fingerprints. It never holds a record's values or a filled file.

With `FORMFILL_WEBHOOK_SECRET` set, each message carries `x-formfill-signature: sha256=<HMAC of the body>`; check it before you trust a message. A receiver that is slow, down or answering with an error never holds up or fails a fill: the failure is written to the server's log and nothing is retried.

## What there is no route for

- Submitting a form on a website. There is no such code anywhere in FormFill.
- Changing or removing a line of the log.
- Reading another person's session, or a key after it was made.

## Limits

Plain HTTP on one machine: put it behind your own HTTPS before it leaves the machine. No rate limit beyond the pause after wrong passwords. One store of forms per server.
