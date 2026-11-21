/**
 * The three example Word forms and the example records. Everything in them is made up.
 * They live in the package so `formfill demo` works anywhere.
 *
 * The forms are written the awkward way real ones are: blanks split across runs, tabs, an empty
 * table column, two blanks on one line, an optional clause on one line and another on three.
 */
import PizZip from "pizzip";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
type RunOpts = { bold?: boolean; size?: number };
/** One run. "\t" in the text becomes a real tab. */
export const run = (text: string, o: RunOpts = {}) =>
  `<w:r>${o.bold || o.size ? `<w:rPr>${o.bold ? "<w:b/>" : ""}${o.size ? `<w:sz w:val="${o.size * 2}"/>` : ""}</w:rPr>` : ""}${text.split("\t").map((t) => (t ? `<w:t xml:space="preserve">${esc(t)}</w:t>` : "")).join("<w:tab/>")}</w:r>`;
/** One paragraph, from runs or from plain text. */
export const p = (...parts: string[]) => `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr>${parts.map((x) => (x.startsWith("<w:r>") ? x : run(x))).join("")}</w:p>`;
const cell = (inner: string, width: number) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${inner}</w:tc>`;
const BORDERS = ["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="888888"/>`).join("");
/** A two-column table: a label, and an empty cell to be filled. */
export const labelTable = (labels: string[]) =>
  `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${BORDERS}</w:tblBorders></w:tblPr>${labels.map((l) => `<w:tr>${cell(`<w:p>${run(l, { bold: true })}</w:p>`, 3000)}${cell("<w:p/>", 6000)}</w:tr>`).join("")}</w:tbl>`;

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** A minimal, valid .docx around a body, with an optional header and footer (paragraph XML each). */
export function docx(body: string, parts: { header?: string; footer?: string; footnote?: string } = {}): Buffer {
  const zip = new PizZip();
  // A fixed date, so the same form is the same bytes every time it is made.
  const add = (name: string, text: string) => zip.file(name, text, { date: new Date(Date.UTC(2026, 0, 1)) });
  const kinds = (["header", "footer"] as const).filter((k) => parts[k]);
  add("[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${kinds.map((k) => `<Override PartName="/word/${k}1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${k}+xml"/>`).join("")}${parts.footnote ? '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>' : ""}</Types>`);
  add("_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  if (kinds.length || parts.footnote) add("word/_rels/document.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${parts.footnote ? '<Relationship Id="rId_footnotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>' : ""}${kinds.map((k) => `<Relationship Id="rId_${k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${k}" Target="${k}1.xml"/>`).join("")}</Relationships>`);
  if (parts.footnote) add("word/footnotes.xml", `${XML}<w:footnotes ${W}><w:footnote w:id="1">${parts.footnote}</w:footnote></w:footnotes>`);
  if (parts.header) add("word/header1.xml", `${XML}<w:hdr ${W}>${parts.header}</w:hdr>`);
  if (parts.footer) add("word/footer1.xml", `${XML}<w:ftr ${W}>${parts.footer}</w:ftr>`);
  add("word/document.xml", `${XML}<w:document ${W}><w:body>${body}${parts.footnote ? '<w:p><w:r><w:footnoteReference w:id="1"/></w:r></w:p>' : ""}<w:sectPr>${kinds.map((k) => `<w:${k}Reference w:type="default" r:id="rId_${k}"/>`).join("")}<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}

export function welcomeLetter(): Buffer {
  return docx([
    p(run("Example Tool Library", { bold: true, size: 16 })),
    p("12 Sample Lane, Anytown"),
    p(""),
    p(run("Date:\t", { bold: true }), run("____________")),
    p(""),
    // Word often splits a placeholder across runs. This one is in three.
    p(run("Dear "), run("{{member_"), run("na"), run("me}}"), run(",")),
    p("Welcome to the Example Tool Library. Your membership number is [          ] and you have joined on the {{plan}} plan."),
    p("Your first annual fee of $________ is due on ____________. You can pay at the desk or by bank transfer."),
    p("We look forward to seeing you."),
    p(""),
    p("Yours sincerely,"),
    p("______________________ (signature)"),
    p("Membership Desk, Example Tool Library"),
  ].join(""));
}

export function loanAgreement(): Buffer {
  return docx([
    p(run("EQUIPMENT LOAN AGREEMENT", { bold: true, size: 14 })),
    p('This agreement is made on <date> between Example Tool Library ("the Library") and <borrower name> of <borrower address> ("the Borrower").'),
    p(run("1. Item. ", { bold: true }), run("The Library lends the Borrower the following item: {item_description}.")),
    p(run("2. Term. ", { bold: true }), run("The loan runs for ____ days from the date above.")),
    p(run("3. Deposit. ", { bold: true }), run("The Borrower pays a refundable deposit of $______ before taking the item.")),
    // An optional clause over three paragraphs.
    p("[[clause:late_fee]]"),
    p(run("Late return. ", { bold: true }), run("If the item comes back after the term ends, the Borrower pays [      ] for each day it is late.")),
    p("[[/clause]]"),
    // An optional clause on one line.
    p("[[clause:power_tool_safety]]Powered equipment. The Borrower confirms they have read the safety sheet for powered equipment and will use the guards supplied.[[/clause]]"),
    p(run("4. Care. ", { bold: true }), run("The Borrower returns the item clean and in working order.")),
    p(""),
    p("Signed for the Library: ______________\tSigned by the Borrower: ______________"),
  ].join(""));
}

export function membershipApplication(): Buffer {
  return docx([
    p(run("MEMBERSHIP APPLICATION", { bold: true, size: 14 })),
    p("Example Tool Library. Please complete every line."),
    labelTable(["Full name", "Date of birth", "Email", "Phone", "Street address", "City", "Postcode"]),
    p(""),
    p("Plan applied for: [ ]"),
    p("Emergency contact: ________________ (name)   ________________ (phone)"),
    p(""),
    p("I agree to the library rules."),
    p("Applicant signature: ______________\tDate: ____________"),
  ].join(""));
}

export const EXAMPLE_FORMS = [
  { file: "welcome-letter.docx", name: "Welcome letter", make: welcomeLetter },
  { file: "loan-agreement.docx", name: "Loan agreement", make: loanAgreement },
  { file: "membership-application.docx", name: "Membership application", make: membershipApplication },
] as const;


/** The example records, the same text as examples/records/members.csv. */
export const EXAMPLE_CSV = "membership_number,full_name,email,phone,street_address,city,postcode,date_of_birth,plan,annual_fee,fee_due_date,item_description,loan_days,deposit,late_fee_per_day,item_powered,emergency_contact_name,emergency_contact_phone\nM-1001,Ada Example,ada@example.com,555-0101,\"4 Placeholder Road, Flat 2\",Anytown,00001,1 March 1990,Standard,$40.00,1 January 2027,Extension ladder (3 m),14 days,$25.00,$2.00,no,Ben Example,555-0102\nM-1002,Carlos Sample & Sons,carlos@example.org,555-0103,9 Demo Street,Otherville,00002,12 July 1985,Family,$65.00,15 January 2027,Cordless drill with two batteries,7,$50.00,,yes,Dana Sample,555-0104\nM-1003,Efua Testcase,efua@example.net,,22 Mock Avenue,Anytown,00003,30 September 1978,Standard,$40.00,1 February 2027,Hand saw,21 days,$10.00,$1.00,,Femi Testcase,555-0106\n";
