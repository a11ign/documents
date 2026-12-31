/**
 * The PDF layer (ADR 0036, #68: "a contract with one implementation is a guess").
 *
 * Reads a PDF's own accessibility TAG TREE directly -- the same structure a screen reader or PAC
 * (PDF Accessibility Checker) reads -- rather than rendering the page or driving any assistive
 * technology. No browser, no NVDA, no fleet: `pdf-lib` parses the catalog and struct-element
 * dictionaries as plain PDF objects.
 *
 * Deliberately the furthest-from-the-incumbent candidate #68 could pick (see ceo's ruling on #1131):
 * a PDF has no DOM, no live navigation order, and arguably not even "a page" in the sense the other two
 * layers assume. It reports through `Report.pdf` (a new field, `packages/cli/src/report.ts`) exactly the
 * way axe-core reports through `Report.axe` -- nothing in `@a11ign/evidence` or `@a11ign/judge` changes
 * shape to admit it.
 */
import { PDFArray, PDFBool, PDFDict, PDFDocument, PDFHexString, PDFName, type PDFObject, PDFRef, PDFString } from "pdf-lib";

import type { PdfFinding, PdfScanResult } from "./index.types.ts";

export type { PdfFinding, PdfScanResult } from "./index.types.ts";

/**
 * `.pdf` by path, ignoring query/hash -- a content-type sniff would need the fetch this decides whether to make.
 * @param url the address to judge; one that does not parse is no PDF
 */
export function looksLikePdfUrl(url: string): boolean {
  try {
    return /\.pdf$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/**
 * Fetch and read a PDF's tag tree. Never throws -- a fetch or parse failure comes back as `{ ok: false }`
 * so the caller can report "not run" honestly instead of the whole CLI run crashing over one layer.
 * @param url the address of the PDF
 */
export async function scanPdfTagTree(url: string): Promise<PdfScanResult> {
  try {
    return await scanResponse(url, await fetch(url));
  } catch (error) {
    return { ok: false, error: `could not fetch ${url}: ${String(error)}` };
  }
}

async function scanResponse(url: string, response: Response): Promise<PdfScanResult> {
  return response.ok ? scanBody(url, response) : { ok: false, error: `${url} returned HTTP ${response.status}` };
}

async function scanBody(url: string, response: Response): Promise<PdfScanResult> {
  try {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { ok: true, findings: await pdfFindingsFromBytes(bytes) };
  } catch (error) {
    return { ok: false, error: `could not read ${url} as a PDF: ${String(error)}` };
  }
}

/**
 * The tag-tree findings for an already-loaded PDF. Pure over the bytes -- no network -- so it is the
 * testable unit: every check here is exercised against a fixture PDF built by hand, never downloaded.
 * @param bytes the whole PDF
 */
export async function pdfFindingsFromBytes(bytes: Uint8Array): Promise<PdfFinding[]> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const structTreeRoot = document.catalog.get(PDFName.of("StructTreeRoot"));
  const findings = [untaggedFinding(document, structTreeRoot), missingLanguageFinding(document)]
    .filter((finding) => finding !== null);
  if (structTreeRoot) walkStructTree(document, structTreeRoot, findings);
  return findings;
}

/**
 * Whether the document DECLARES itself tagged: `/MarkInfo /Marked true` and a `/StructTreeRoot`. Both are
 * required by PDF/UA; a document with one but not the other is not honestly claiming to be tagged.
 * @param document the PDF
 * @param structTreeRoot its catalog's `/StructTreeRoot`
 */
function untaggedFinding(document: PDFDocument, structTreeRoot: PDFObject | undefined): PdfFinding | null {
  const markInfo = entryOf(document.catalog, "MarkInfo");
  const marked = markInfo instanceof PDFDict ? entryOf(markInfo, "Marked") : undefined;
  const isMarked = marked instanceof PDFBool && marked.asBoolean();
  if (isMarked && structTreeRoot) return null;
  return {
    source: "pdf-tag-tree", rule: "pdf-untagged", wcag: ["1.3.1"], impact: "critical",
    help: "This PDF is not tagged (no /MarkInfo /Marked true and /StructTreeRoot together), so nothing "
      + "in it has a programmatically determinable structure -- a screen reader has no reading order, "
      + "headings or roles to work from.",
  };
}

function missingLanguageFinding(document: PDFDocument): PdfFinding | null {
  if (textOf(entryOf(document.catalog, "Lang"))) return null;
  return {
    source: "pdf-tag-tree", rule: "pdf-missing-lang", wcag: ["3.1.1"], impact: "serious",
    help: "The document catalog declares no /Lang, so assistive technology cannot know which language "
      + "to read this PDF in.",
  };
}

/**
 * Depth-first walk of the struct tree from `/StructTreeRoot`, reading each `StructElem`'s `/S` (role),
 * `/Alt` and `/K` (kids) directly -- the tag tree, not the page's rendered content.
 * @param document the PDF
 * @param node a struct element, or a reference to one
 * @param findings gets what the walk finds, so that it stays one loop and not a tree of merged arrays
 */
function walkStructTree(document: PDFDocument, node: PDFObject | undefined, findings: PdfFinding[]): void {
  const element = document.context.lookup(node);
  if (!(element instanceof PDFDict)) return;
  if (isFigureWithoutAlt(element)) findings.push(figureFinding(document, element));
  const kids = entryOf(element, "K");
  const children = kids instanceof PDFArray ? kids.asArray() : [kids];
  for (const child of children) walkStructTree(document, child, findings);
}

function isFigureWithoutAlt(element: PDFDict): boolean {
  const role = entryOf(element, "S");
  return role instanceof PDFName && role.asString().replace(/^\//, "") === "Figure" && !textOf(entryOf(element, "Alt"));
}

function figureFinding(document: PDFDocument, element: PDFDict): PdfFinding {
  return {
    source: "pdf-tag-tree", rule: "pdf-figure-no-alt", wcag: ["1.1.1"], impact: "critical",
    help: "A Figure in the tag tree has no /Alt, so a screen reader has nothing to announce for it.",
    page: pageNumberOf(document, element.get(PDFName.of("Pg"))),
  };
}

/**
 * 1-based index of the page a struct element's `/Pg` entry names, or undefined if unresolvable.
 * @param document the PDF
 * @param page what `/Pg` holds
 */
function pageNumberOf(document: PDFDocument, page: PDFObject | undefined): number | undefined {
  if (!(page instanceof PDFRef)) return undefined;
  const index = document.getPages().findIndex(({ ref }) => ref === page);
  return index === -1 ? undefined : index + 1;
}

function entryOf(dictionary: PDFDict, name: string): PDFObject | undefined {
  return dictionary.lookup(PDFName.of(name));
}

function textOf(value: PDFObject | undefined): string | undefined {
  return value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : undefined;
}
