# After the form is filled

A filled form usually goes somewhere next: to be signed, to someone's inbox, into a shared folder, or into a pack with other forms. FormFill does none of that on its own. Each hand-off below needs **the name of the person who approved it**, for that file, and refuses without one. What was handed on, and who approved it, is written to the log.

The services are yours. FormFill ships no signing service's code, holds no mail password and no storage key: you pass in a small object or function that talks to your service.

## Who signs

On a signing place, say who signs:

```bash
npm run cli -- link loan-agreement b9 "@sign:the Borrower"
```

The report then reads "Left empty for signing by the Borrower", and a signature request knows its signers. Places with the same signer are one person's.

## For signature

```ts
import { sendForSignature, type SigningService } from "formfill";

// The two calls you write against your signing service's own API.
const service: SigningService = {
  name: "your signing service",
  send: async ({ file, fileName, signers }) => { /* upload the file, add the signers */ return { id: "...", status: "sent", url: "..." }; },
};

const sent = await sendForSignature(service, { form, file: filled.file, fileName: "agreement.pdf", emails: { "the Borrower": "ada@example.com" }, approvedBy: "Ben" });
```

Refused: with no `approvedBy`; when a signing place has no signer named; when the form has no signing places.

Adapters for particular services (DocuSeal, Documenso) are planned and not written. Both are AGPL-licensed projects with their own APIs; an adapter would call their API and copy none of their code.

## By email, to a folder, to storage

```ts
import { sendByEmail, saveToFolder, saveWith } from "formfill";

await sendByEmail(yourMailFunction, { to: ["ada@example.com"], subject: "Your agreement", text: "Attached.", file, fileName, report, approvedBy: "Ben" });
await saveToFolder("/shared/agreements", { file, fileName, report, approvedBy: "Ben" });
await saveWith(yourStoragePut, { file, fileName, approvedBy: "Ben" });
```

A file name can never climb out of the folder it is saved to. The log records that a form was emailed and who approved it, not who it was sent to.

## A pack

```ts
import { mergePdfs } from "formfill";
const pack = await mergePdfs([consentPdf, applicationPdf, agreementPdf]);
```

Several filled PDFs as one, in the order given. Fields are flattened as each goes in, so two forms with a field of the same name cannot overwrite each other. A Word form must be made into a PDF first.

## A model of your own

Not a hand-off, but the same idea of "yours, not ours": the model that proposes a map can be any model, including one running on your own machine.

```ts
import { proposeMap, type Proposer } from "formfill";

const mine: Proposer = { name: "my-model", ask: async ({ system, request, schema }) => { /* call your model; return its answer as an object */ } };
const proposal = await proposeMap(form, records.fields, { proposer: mine });
```

It is sent the form's blanks and your field names, never record values, and its answer is checked like any other: an unknown blank or field is dropped and said.

## Not built

Adapters for named signing services; PDF/A output; ready-made recipes for automation tools; client libraries for other languages. The hand-offs above are library calls only: the command and the web screen do not offer them yet.
