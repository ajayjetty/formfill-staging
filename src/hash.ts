import { createHash } from "node:crypto";

/** SHA-256 of a form file's bytes: how a fill knows the file is the one whose map was confirmed. */
export const fileHashOf = (file: Buffer): string => createHash("sha256").update(file).digest("hex");
