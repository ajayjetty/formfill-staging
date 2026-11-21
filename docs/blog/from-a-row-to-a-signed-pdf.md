# DRAFT, not published: From a row to a signed PDF

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today; adapters for named signing services are not written.*

---

A filled form is rarely the end. It gets signed, emailed, filed. So the question for a form filler is what it does at that edge.

FormFill's answer is: it hands the file to you, with a name attached.

## A name attached

Every hand-off in FormFill takes the name of the person who approved it. Sending for signature, emailing, saving to a shared folder: each one refuses if that name is missing. And each one is written to the log: which form, which record, what was done with it, who said yes.

That sounds like friction. It is one field. What it buys is that nothing leaves the building because a loop ran.

## Your services, not mine

FormFill does not contain a signing service, a mail server or a storage account, and it never holds the keys to yours. You give it a small function that talks to the service you already use. For signing that is two calls: send this file to these signers, and ask how it stands.

I could have bundled adapters for the popular services. I will write some. But the open-source signing tools I looked at use a licence that asks more of anyone who builds on their code than MIT does, so the adapters will call their APIs and copy none of their code. [Owner: keep or cut this paragraph.]

## Who signs is part of the map

When you confirm a form's map, a signing line can now say who signs it: the borrower, the witness, a named person. The report says so, and a signature request is built from it. If a signing line has nobody named, the request is refused, because sending a contract to be signed by "someone" is how the wrong person signs.

## One pack

Several filled PDFs can be merged into one, in order, for printing or sending.

[Link to the repository once it is public.]
