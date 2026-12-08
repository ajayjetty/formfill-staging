/**
 * FormFill's own data model: forms, blanks, field maps, record sets.
 * Plain data, safe to keep as JSON.
 */
import type { ClauseRule } from "./clauses.js";
import type { Format } from "./format.js";

/** One place a form leaves for a value. */
export type Blank = {
  /** Stable within one reading of a form: "b1", "b2", in the order they stand. */
  id: string;
  /** Words of the form that hold the blank and stand once in its text. How the fill finds the place. */
  token: string;
  /** The blank itself, as printed: "________", "[   ]", "{{start_date}}". Only these letters are replaced. */
  part: string;
  /** A short name for people: the placeholder's own name, else the words beside or above it. */
  label: string;
  /** The line it stands on, shortened, for showing to the person who confirms the map. */
  line: string;
  /** A sign the form prints straight before the blank ("$"), so a value need not repeat it. */
  leadingMark?: string;
  /** Words the form prints straight after the blank ("months"), for the same reason. */
  trailingWords?: string;
  /** Absent: the blank is in the body. Else the header or footer parts of the file it stands in ("word/footer1.xml"); the same blank printed in several is one blank. */
  where?: string[];
  /** PDF forms only: what kind of field this is. Absent on a Word form. */
  kind?: "text" | "checkbox" | "radio" | "choice" | "signature" | "flat" | "flatbox" | "flatcomb";
  /** A PDF with no fields: where the printed blank sits on its page, in PDF points from the bottom left, and the size of the text beside it. */
  pos?: { x: number; y: number; width: number; size: number };
  /** PDF forms only: the options a list or a choose-one group offers. */
  options?: string[];
  /** PDF forms only: the page the field is on, counting from 1. */
  page?: number;
  /** PDF forms only: the most letters a text field takes, when it sets a limit. */
  maxLength?: number;
  /** A person drew this blank on the page view; it was not found by reading the page. */
  byHand?: boolean;
  /** True when the words that name this blank stand more than once on the form, so its place cannot be told apart. */
  ambiguous?: boolean;
  /** The optional clause this blank sits inside, when it sits inside one. */
  clause?: string;
  /** Every clause around it, outermost first, when it sits in a clause inside a clause. */
  clauses?: string[];
};

/** How one blank is filled. */
export type Link =
  /** From a field of the record. */
  | { fill: "record"; field: string; format?: Format }
  /** A tick box: "[ ]" becomes "[x]" when the field equals `equals` (case aside), or, with no `equals`, when it says yes, true, x or 1. */
  | { fill: "tick"; field: string; equals?: string }
  /** A picture (a signature, a logo) set where the blank stood. The field holds a picture's name, or a data URI. Width in millimetres; default 40. */
  | { fill: "image"; field: string; widthMm?: number }
  /** Several fields joined into one value: a first name and a last name, the lines of an address. */
  | { fill: "join"; fields: string[]; with?: string }
  /** Fields added up, with the working shown in the report. */
  | { fill: "sum"; fields: string[]; currency?: string }
  /** A date from the record plus a number of days: a due date, an end date. */
  | { fill: "dateplus"; field: string; days: number; style?: "long" | "short" | "iso" }
  /** Part of one field, counted from its start or its end: the first word of a full name, the last 4 letters of a reference. */
  | { fill: "part"; field: string; take: "first" | "last"; count: number; of: "words" | "letters" }
  /** The date of the fill. */
  | { fill: "today" }
  /** The same text every time. */
  | { fill: "fixed"; value: string }
  /** Left for a person to write in before it goes. Reported, never counted as a problem. */
  | { fill: "by_hand" }
  /** Left empty for whoever signs. Reported, never counted as a problem. `signer` names who: "the Borrower", "Ada Example". */
  | { fill: "signing"; signer?: string }
  /** Not a blank at all (a ruled line, a spacer cell). Left exactly as the form has it; an empty cell stays empty. */
  | { fill: "ignore" };

/** Which blank takes what: blank id to link. A blank with no entry is not linked yet. */
export type FieldMap = Record<string, Link>;

/** A form on file: what was read from it once, and the map a person confirmed. */
export type Form = {
  id: string;
  name: string;
  fileName: string;
  /** SHA-256 of the uploaded bytes. A fill refuses a file that is not the one the map was confirmed on. */
  fileHash: string;
  /** "pdf" for a PDF form, "web" for a form on a website. Absent for a Word form. */
  kind?: "pdf" | "web";
  /** A form on a website: where it is, and what was read from the page. `fileHash` is then the page's signature (its address and its fields). */
  web?: {
    url: string;
    formIndex: number;
    title: string;
    /** Fields that are never filled, with why, so every plan can say they were left alone. */
    leftAlone: Array<{ label: string; why: string }>;
    fields: Array<{ key: string; type: string; required: boolean; optionValues?: string[] }>;
  };
  /** The PDF has no fields: its blanks are lines printed on its pages, and values are written onto the page. */
  flatPdf?: boolean;
  /** Pages that are pictures and were read by an OCR function the builder supplied. Every report says so. */
  ocrPages?: number[];
  /** The PDF carried a signature when it was uploaded; a fill says that signature no longer covers the file. */
  signedPdf?: boolean;
  blanks: Blank[];
  /** Optional clause ids the form declares with [[clause:id]] ... [[/clause]]. */
  clauses: string[];
  /** Parts that repeat for each item of a list field: a table row or a block of paragraphs marked [[each:list]]. */
  repeats?: Array<{ list: string; kind: "row" | "block"; fields: string[] }>;
  /** Lines that offer a choice to strike out ("Mr / Mrs / Ms"). FormFill does not make the choice; every report says it is still to do. */
  choices?: string[];
  /** The uploaded file carried tracked changes; they are accepted whenever it is read or filled, and every report says so. */
  trackedChanges?: boolean;
  /** For a clause inside another: the clauses around it, outermost first. */
  clauseParents?: Record<string, string[]>;
  map: FieldMap;
  rules: ClauseRule[];
  /** Who proposed the map last: "stand-in" or the model id. Null when set by hand. */
  proposedBy: string | null;
  /** Counts each save. A save made from an older copy than the one on file is refused, so two people cannot lose each other's change. */
  rev?: number;
  /** Who last changed the map or the blanks, and who said yes, as the store was told. */
  changedBy?: string;
  confirmedBy?: string;
  /** When a person said yes to this exact map. Null: not confirmed, and a fill is refused. */
  confirmedAt: string | null;
  createdAt: string;
};

/** One record: field name to value. */
export type RecordRow = Record<string, string | number | boolean | null | undefined>;

/** Records from somewhere, with enough said about where that a report can point back at it. */
export type RecordSet = {
  /** Where the records came from, in words a person would recognise: "clients.csv", "GET https://…". */
  source: string;
  /** Every field name seen. */
  fields: string[];
  records: RecordRow[];
  /** Where record i sits in its source: "row 3", "item 2", "id 41". */
  where: (index: number) => string;
};
