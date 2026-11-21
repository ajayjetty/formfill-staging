/**
 * Three made-up fillable PDF forms, built in code so the tests and the demo need no outside file.
 * Everything in them is invented. They are not copies of any real form.
 */
import { PDFDocument, StandardFonts } from "pdf-lib";

type Draw = { doc: PDFDocument; font: Awaited<ReturnType<PDFDocument["embedFont"]>>; bold: Awaited<ReturnType<PDFDocument["embedFont"]>> };

async function start(title: string): Promise<Draw> {
  const doc = await PDFDocument.create();
  // Fixed dates and no producer stamp, so the same form is the same bytes every time it is made.
  const fixed = new Date(Date.UTC(2026, 0, 1));
  doc.setCreationDate(fixed); doc.setModificationDate(fixed); doc.setTitle(title); doc.setProducer("FormFill examples"); doc.setCreator("FormFill examples");
  return { doc, font: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
}
const done = async (d: Draw): Promise<Buffer> => Buffer.from(await d.doc.save({ useObjectStreams: false }));

/** A tax-style return: text fields with a length limit, a choose-one group, a tick box, two pages. */
export async function taxStyleReturn(): Promise<Buffer> {
  const d = await start("Example Annual Return");
  const form = d.doc.getForm();
  const p1 = d.doc.addPage([612, 792]);
  p1.drawText("EXAMPLE ANNUAL RETURN (made-up form)", { x: 50, y: 740, size: 14, font: d.bold });
  const text = (page: typeof p1, label: string, name: string, y: number, opts: { max?: number; width?: number } = {}) => {
    page.drawText(label, { x: 50, y: y + 5, size: 10, font: d.font });
    const f = form.createTextField(name);
    if (opts.max) f.setMaxLength(opts.max);
    f.addToPage(page, { x: 220, y, width: opts.width ?? 300, height: 18, font: d.font });
  };
  text(p1, "1. Full name", "taxpayer.full_name", 690);
  text(p1, "2. Reference number", "taxpayer.reference", 660, { max: 8, width: 120 });
  text(p1, "3. Year ending", "return.year_end", 630, { width: 160 });
  text(p1, "4. Total income", "income.total", 600, { width: 160 });
  p1.drawText("5. Filing as", { x: 50, y: 575, size: 10, font: d.font });
  const status = form.createRadioGroup("filing.status");
  ["Single", "Joint", "Other"].forEach((option, i) => {
    status.addOptionToPage(option, p1, { x: 220 + i * 90, y: 570, width: 14, height: 14 });
    p1.drawText(option, { x: 240 + i * 90, y: 574, size: 10, font: d.font });
  });
  p1.drawText("6. I have attached a statement", { x: 50, y: 545, size: 10, font: d.font });
  form.createCheckBox("attachments.statement").addToPage(p1, { x: 220, y: 540, width: 14, height: 14 });
  const p2 = d.doc.addPage([612, 792]);
  p2.drawText("DECLARATION", { x: 50, y: 740, size: 12, font: d.bold });
  text(p2, "Date", "declaration.date", 690, { width: 160 });
  text(p2, "Signature (write by hand)", "declaration.signature_line", 660);
  return done(d);
}

/** An insurance-style application: a drop-down list with fixed options, tick boxes, an amount. */
export async function insuranceStyleApplication(): Promise<Buffer> {
  const d = await start("Example Cover Application");
  const form = d.doc.getForm();
  const page = d.doc.addPage([612, 792]);
  page.drawText("EXAMPLE COVER APPLICATION (made-up form)", { x: 50, y: 740, size: 14, font: d.bold });
  const row = (label: string, y: number) => page.drawText(label, { x: 50, y: y + 5, size: 10, font: d.font });
  row("Applicant", 690); form.createTextField("applicant_name").addToPage(page, { x: 220, y: 690, width: 300, height: 18, font: d.font });
  row("Address", 660); form.createTextField("applicant_address").addToPage(page, { x: 220, y: 660, width: 300, height: 18, font: d.font });
  row("Type of cover", 630);
  const cover = form.createDropdown("cover_type");
  cover.addOptions(["Contents", "Buildings", "Contents and buildings"]);
  cover.addToPage(page, { x: 220, y: 630, width: 200, height: 18, font: d.font });
  row("Sum insured", 600); form.createTextField("sum_insured").addToPage(page, { x: 220, y: 600, width: 160, height: 18, font: d.font });
  row("Previous claims in five years", 570); form.createCheckBox("previous_claims").addToPage(page, { x: 220, y: 570, width: 14, height: 14 });
  row("Cover to start on", 540); form.createTextField("start_date").addToPage(page, { x: 220, y: 540, width: 160, height: 18, font: d.font });
  return done(d);
}

/** A consent form: a name, two tick boxes, a date and a signature line left for hand. */
export async function consentForm(): Promise<Buffer> {
  const d = await start("Example Consent Form");
  const form = d.doc.getForm();
  const page = d.doc.addPage([612, 792]);
  page.drawText("EXAMPLE CONSENT FORM (made-up form)", { x: 50, y: 740, size: 14, font: d.bold });
  page.drawText("Name of participant", { x: 50, y: 695, size: 10, font: d.font });
  form.createTextField("participant").addToPage(page, { x: 220, y: 690, width: 300, height: 18, font: d.font });
  page.drawText("I agree to take part", { x: 50, y: 665, size: 10, font: d.font });
  form.createCheckBox("agree_take_part").addToPage(page, { x: 220, y: 660, width: 14, height: 14 });
  page.drawText("I agree to be contacted again", { x: 50, y: 640, size: 10, font: d.font });
  form.createCheckBox("agree_contact").addToPage(page, { x: 220, y: 635, width: 14, height: 14 });
  page.drawText("Date", { x: 50, y: 610, size: 10, font: d.font });
  form.createTextField("date").addToPage(page, { x: 220, y: 605, width: 160, height: 18, font: d.font });
  page.drawText("Signature", { x: 50, y: 580, size: 10, font: d.font });
  form.createTextField("signature").addToPage(page, { x: 220, y: 575, width: 300, height: 18, font: d.font });
  return done(d);
}

export const EXAMPLE_PDF_FORMS = [
  { file: "tax-style-return.pdf", name: "Tax-style return", make: taxStyleReturn },
  { file: "insurance-style-application.pdf", name: "Insurance-style application", make: insuranceStyleApplication },
  { file: "consent-form.pdf", name: "Consent form", make: consentForm },
] as const;

/** Made-up records for the PDF examples. */
export const EXAMPLE_PDF_CSV = `full_name,reference,year_end,total_income,filing_status,statement_attached,address,cover_type,sum_insured,previous_claims,start_date,agrees,contact_again
Ada Example,AB123456,2026-12-31,41250.5,Single,yes,"4 Placeholder Road, Anytown",Contents,25000,no,2027-01-15,yes,no
Carlos Sample,CD99,2026-12-31,,joint,no,9 Demo Street,Flood,120000,yes,2027-02-01,yes,yes
Efua Testcase,EF000000000,2026-12-31,18000,Married,,22 Mock Avenue,Buildings,90000,,2027-03-01,,
`;

/** A flat form: no fields at all, only lines of underscores, a dotted line and two boxes printed on the page. */
export async function flatCertificate(year = 2026): Promise<Buffer> {
  const d = await start(`Example Certificate ${year}`);
  const page = d.doc.addPage([612, 792]);
  page.drawText(`EXAMPLE CERTIFICATE OF COVER ${year} (made-up form)`, { x: 50, y: 740, size: 14, font: d.bold });
  page.drawText("Holder: ______________________________   Date: ______________", { x: 50, y: 700, size: 11, font: d.font });
  page.drawText("Address of the holder", { x: 50, y: 672, size: 11, font: d.font });
  page.drawText("____________________________________________________", { x: 50, y: 656, size: 11, font: d.font });
  page.drawText("Reference ..............................", { x: 50, y: 628, size: 11, font: d.font });
  page.drawText("Cover in force: [ ] yes     Claims made: [ ] yes", { x: 50, y: 600, size: 11, font: d.font });
  if (year > 2026) page.drawText("Agent code: ________", { x: 50, y: 572, size: 11, font: d.font });
  if (year > 2027) page.drawText("Postcode [ ][ ][ ][ ][ ][ ]", { x: 300, y: 572, size: 11, font: d.font });
  page.drawText("Signed: ______________________", { x: 50, y: 540, size: 11, font: d.font });
  return done(d);
}
