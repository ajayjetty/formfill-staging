/** FormFill as a library. See README.md for a walk-through. */
export type { Blank, FieldMap, Form, Link, RecordRow, RecordSet } from "./model.js";
export { readBlanks, checkFile, clauseTexts, zipTooBig, UNPACK_LIMITS, newForm, setLinks, setRules, mapProblems, confirmMap, fillForm, fitValue, fileHashOf, asLink, type FillInput, type Filled } from "./form.js";
export { proposeMap, proposeWith, type Proposer, proposeStandIn, proposeWithAnthropic, proposalRequest, readProposal, type Proposal } from "./propose.js";
export { fromCsvText, fromCsvFile, fromJsonValue, fromJsonFile, fromApi, fromQuery, fromSqlite, fromSqliteTable, csvWithValues, jsonWithValues, joinRecordSets, fromXlsxFile, fromFhirBundle, pickRecord, parseCsv, type ApiSource } from "./records.js";
export { decideClauses, evaluateCondition, type ClauseRule, type ClauseCondition, type ClauseDecision } from "./clauses.js";
export { buildReport, reportMarkdown, type FillReport, type ReportRow, type ClauseRow, type RowState } from "./report.js";
export { docxToPdf, docxPdfEngine } from "./pdf.js";
export { Store, StaleForm } from "./store.js";
export { config, type Config } from "./config.js";
/** The lower-level Word engine, for builders who want to work on the file directly. */
export * as docx from "./docx.js";
export { runDemo } from "./demo.js";
export { formatValue, parseFormat, asFormat, type Format } from "./format.js";
export { findRepeats, expandRepeats, type Repeat } from "./repeat.js";
export { readPicture, pictureFromDataUri, type Picture } from "./image.js";
export { readForm, fill, type AnyFilled } from "./any.js";
export { readPdfBlanks, newPdfForm, fillPdfForm, pdfFieldValues, emptyFields, isPdf, type PdfFillInput } from "./pdfform.js";
export { carryOver, type CarryOver } from "./versions.js";
export { readFlatBlanks, pageText } from "./flatpdf.js";
export { pdfPages, addFlatBlank, moveFlatBlank, removeFlatBlank, type PageView } from "./pdfform.js";
export type { Ocr, Item as PageWord } from "./flatpdf.js";
export { readWebPage, fetchWebPage, newWebForm, planWebFill, planWebFills, neverFill, webSignature, type WebPage, type WebForm, type WebField, type WebPlan, type WebAction } from "./web.js";
export { applyPlanInPage, collectInPage, type InPagePlan, type InPageResult } from "./inpage.js";
export { valueOf, missingFields, fieldsOfLink } from "./values.js";
export { fillBatch, summaryMarkdown, batchZip, type BatchItem, type BatchSummary } from "./batch.js";
export { AuditLog, mapHashOf, verifyFilled, type LogEntry } from "./audit.js";
export { Accounts, ApiKeys, may, ROLES, type Role, type Account } from "./auth.js";
export { sendForSignature, sendByEmail, saveToFolder, saveWith, mergePdfs, signersOf, NotApproved, type SigningService, type Signer, type SignatureRequest, type SignatureAnswer, type Sent, type Mail } from "./handoff.js";
