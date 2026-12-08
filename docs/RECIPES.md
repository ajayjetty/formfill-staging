# Recipes: filling a form from Zapier, Make or n8n

Each of these tools can send a web request. That is all FormFill needs: one request fills a form, a second fetches the file. The two requests below are run against a real server by the test suite (`tests/client.test.ts`). **Nobody has run them from inside Zapier, Make or n8n yet**, so check the names of their own screens as you go.

## Before you start

1. Put the form on file and confirm its map, as a person, on the web screen. A recipe only fills.
2. Make a key that can fill and nothing else: `npm run cli -- key add "my recipe" --roles filler`. It is shown once.
3. The tool must be able to reach your server. Zapier and Make run on the internet, so the server needs your own HTTPS in front of it: read [DEPLOY.md](DEPLOY.md) and `SECURITY.md` first. n8n can run on the same machine and use `http://127.0.0.1:4173`.

## Request 1: fill

`POST {server}/api/forms/{form}/fill`, with the headers `Authorization: Bearer {key}` and `Content-Type: application/json`, and this body. Put your tool's own values where the made-up ones are; the names on the left are the fields your map uses.

```json recipe
{
  "records": { "name": "new sign-ups", "rows": [{ "name": "Ada Example", "plan": "Family" }] },
  "index": 0
}
```

The answer says `report.problems` (0 means nothing to check), `report.headline`, and `files.docx`, the name of the filled file.

## Request 2: fetch the file

`GET {server}/api/forms/{form}/out/{files.docx}`, with the same `Authorization` header. The answer is the file itself.

## Where that goes in each tool

| Tool | Step for both requests | The values from the first request |
|---|---|---|
| Zapier | Webhooks by Zapier, Custom Request | picked from the first step's output |
| Make | HTTP, Make a request, with "Parse response" on for the first | mapped from the first module |
| n8n | HTTP Request, with the response format set to "File" for the second | an expression on the first node |

## Keep a person in it

Add a step that stops when `report.problems` is not 0, and hands the file to a person instead. A filled form with something to check should not go out by itself. FormFill sends nothing to anyone: whatever your recipe does next with the file is your recipe's doing.
