/**
 * Placing a picture (a signature, a logo, a stamp) into a blank of a Word form.
 *
 * The picture goes inline where the blank stood, at a set width, its height kept in proportion.
 * PNG and JPEG only. Body blanks only: a header or footer keeps its own list of pictures, and that
 * is not written yet.
 */
import PizZip from "pizzip";

/** A PNG or JPEG picture with its size in pixels. */
export type Picture = { bytes: Buffer; kind: "png" | "jpeg"; width: number; height: number };

/** Read a picture's kind and size from its own bytes. Null for anything that is not a PNG or a JPEG. */
export function readPicture(bytes: Buffer): Picture | null {
  if (bytes.length > 24 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { bytes, kind: "png", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let i = 2; i + 9 < bytes.length; ) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1];
      const size = bytes.readUInt16BE(i + 2);
      // The frame header (SOF0 to SOF15, but not the table markers C4, C8, CC) carries the size.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { bytes, kind: "jpeg", height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
      i += 2 + size;
    }
  }
  return null;
}

/** A picture from a `data:image/png;base64,...` value. Null when the value is not one. */
export function pictureFromDataUri(value: string): Picture | null {
  const m = /^data:image\/(?:png|jpe?g);base64,([A-Za-z0-9+/=\s]+)$/.exec(value.trim());
  return m ? readPicture(Buffer.from(m[1], "base64")) : null;
}

const EMU_PER_MM = 36000;
const DOC = "word/document.xml";
const RELS = "word/_rels/document.xml.rels";
const REL_IMAGE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";

/**
 * Put pictures where their marks stand in the body. `marks` maps a mark (text already written into
 * the document where the blank was) to its picture and width. Returns the new file and the marks placed.
 */
export function placePictures(file: Buffer, marks: Record<string, { picture: Picture; widthMm: number }>): { buffer: Buffer; placed: string[] } {
  const zip = new PizZip(file);
  let xml = zip.file(DOC)?.asText();
  if (!xml) return { buffer: file, placed: [] };
  let rels = zip.file(RELS)?.asText() ?? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  let types = zip.file("[Content_Types].xml")!.asText();
  const placed: string[] = [];
  let n = 0;
  for (const [mark, { picture, widthMm }] of Object.entries(marks)) {
    if (!xml.includes(mark)) continue;
    n++;
    const ext = picture.kind === "png" ? "png" : "jpeg";
    const name = `formfill${n}.${ext}`;
    const relId = `rIdFormFill${n}`;
    const id = 9000 + n;
    const cx = Math.round(widthMm * EMU_PER_MM);
    const cy = Math.round(cx * (picture.height / Math.max(1, picture.width)));
    zip.file(`word/media/${name}`, picture.bytes);
    rels = rels.replace("</Relationships>", `<Relationship Id="${relId}" Type="${REL_IMAGE}" Target="media/${name}"/></Relationships>`);
    if (!new RegExp(`Extension="${ext}"`, "i").test(types)) types = types.replace("<Override", `<Default Extension="${ext}" ContentType="image/${ext}"/><Override`);
    const drawing = `<w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`;
    // The mark sits inside a text element of a run: the text is closed, the picture set in, and the text opened again.
    xml = xml.split(mark).join(`</w:t>${drawing}<w:t xml:space="preserve">`);
    placed.push(mark);
  }
  if (!placed.length) return { buffer: file, placed };
  zip.file(DOC, xml);
  zip.file(RELS, rels);
  zip.file("[Content_Types].xml", types);
  return { buffer: zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer, placed };
}
