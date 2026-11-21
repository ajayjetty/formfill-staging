/**
 * One way in for both kinds of form. A Word form and a fillable PDF are read, mapped, confirmed and
 * filled the same way; these two functions pick the right reader and filler by the file's own bytes.
 */
import { fillForm, newForm, type FillInput } from "./form.js";
import type { Form } from "./model.js";
import { fillPdfForm, isPdf, newPdfForm } from "./pdfform.js";
import type { FillReport } from "./report.js";
import type { Ocr } from "./flatpdf.js";

/** A new form on file from a Word .docx or a fillable PDF. */
export async function readForm(file: Buffer, name: string, fileName?: string, opts: { ocr?: Ocr } = {}): Promise<Form> {
  return isPdf(file) ? newPdfForm(file, name, fileName ?? "form.pdf", opts) : newForm(file, name, fileName ?? "form.docx");
}

export type AnyFilled = { file: Buffer; ext: "docx" | "pdf"; report: FillReport };

/** Fill a form of either kind from one record. `flatten` applies to PDFs only. */
export async function fill(input: FillInput & { flatten?: boolean }): Promise<AnyFilled> {
  if (input.form.kind === "pdf") {
    const { pdf, report } = await fillPdfForm(input);
    return { file: pdf, ext: "pdf", report };
  }
  const { docx, report } = fillForm(input);
  return { file: docx, ext: "docx", report };
}
