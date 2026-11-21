# Running FormFill for more than one person

The plain way to use FormFill is on your own machine: `sh setup.sh`, then `npm run web`. This page is for the next step: several people, or programs, sharing one store of forms.

**Read `SECURITY.md` first.** The short version: FormFill's sign-in is basic, and the server speaks plain HTTP. It is suitable behind your own HTTPS and your own network rules, not on the open internet as it comes.

## What has been proven

- The server with accounts, roles, keys, the two-person rule and the log: by the test suite.
- The container image builds and fills the example forms to Word and PDF: in this repository's CI (job `docker`), not on the machine it was written on, which has no Docker.
- **Not run by anyone yet:** `compose.yaml`, and the commands below that add an account inside a container. They are written from how the image and the command behave in tests.
- Nobody has yet run it for a real team.

## With Docker

```text
docker compose build
```

Add the first account. The password is read from a setting for this one command and stored only as a salted hash:

```text
FORMFILL_NEW_PASSWORD='a long passphrase of your own' docker compose run --rm -e FORMFILL_NEW_PASSWORD formfill user add "Your Name" --roles admin
```

```text
docker compose up -d
```

It is then at `http://127.0.0.1:4173` on that machine only. The data (forms, maps, accounts, keys, the log, filled files) is in the `formfill-data` volume. The image includes LibreOffice, so PDF output works.

The server refuses to start listening beyond its own machine if there is no account and no key. That is deliberate.

## Without Docker

```bash
npm run cli -- user add "Your Name" --roles admin
```

```bash
npm run web
```

To listen beyond this machine, set `FORMFILL_HOST` to the address to listen on, and `FORMFILL_ALLOWED_HOSTS` to the names people will type (for example `forms.internal.example`). Requests under any other name are refused.

## Settings

| Setting | What it does |
|---|---|
| `FORMFILL_DATA_DIR` | Where forms, maps, accounts, keys, the log and filled files are kept |
| `FORMFILL_HOST`, `FORMFILL_PORT` | Where the server listens. Default `127.0.0.1:4173` |
| `FORMFILL_ALLOWED_HOSTS` | Extra names the server answers to, separated by commas |
| `FORMFILL_TWO_PERSON=on` | Whoever changed a map last cannot confirm it |
| `FORMFILL_WEBHOOK_URL`, `FORMFILL_WEBHOOK_SECRET` | Tell another program when a form is filled or a map changes |
| `ANTHROPIC_API_KEY`, `FORMFILL_MODEL`, `FORMFILL_PROPOSER` | The model that proposes maps, on your own key. Left empty: the stand-in |
| `SOFFICE_PATH`, `GOTENBERG_URL` | The PDF converter |

## People, programs, and who may do what

| Role | May |
|---|---|
| editor | Put forms on file, change maps and blanks, remove forms |
| confirmer | Say yes to a map |
| filler | Fill forms |
| admin | All of those |

```bash
npm run cli -- user add "Fay" --roles filler
```

```bash
npm run cli -- key add "letter job" --roles filler
```

A key is for a program (see `docs/API.md`). Give each the least it needs.

## Keeping it

- **Back up the data folder.** It is plain files. The log is `log.jsonl`; `formfill log --verify` checks no line was changed. Keep a copy of the log somewhere the people it records cannot write to.
- **Filled files hold your records.** `formfill sweep --days 30` removes old ones; forms, maps and the log stay.
- **Sessions are in memory.** A restart signs everyone out.
- **One server, one store.** Two servers on one data folder are not supported.

## Storage

Forms are kept as files. A SQLite or Postgres store is on the roadmap and is not built; the `Store` class is the one place that would change.
