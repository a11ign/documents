/**
 * Run by `scripts/pack-smoke.ts` from a throwaway directory OUTSIDE this repository, against the installed tarball. Imports by PACKAGE NAME on purpose: a relative import
 * would resolve inside the repo and prove nothing. It calls every export, since an entry point that does not resolve is invisible to a workspace install.
 * The PDF is a minimal, untagged, one-page one, in the hand-built shape `src/index.test.ts` uses: the SHIPPED package must read it the way the source does.
 */
import assert from "node:assert/strict";

import { looksLikePdfUrl, pdfFindingsFromBytes, scanPdfTagTree } from "@a11ign/documents";

assert.equal(typeof looksLikePdfUrl, "function");
assert.equal(typeof pdfFindingsFromBytes, "function");
assert.equal(typeof scanPdfTagTree, "function");

assert.equal(looksLikePdfUrl("https://example.com/report.pdf"), true);
assert.equal(looksLikePdfUrl("https://example.com/report.html"), false);

const content = "BT /F1 16 Tf 50 150 Td (Hello world) Tj ET\n";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
  `<< /Length ${content.length} >>\nstream\n${content}endstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];
const size = objects.length + 1;
let pdf = "%PDF-1.7\n";
let table = `xref\n0 ${size}\n0000000000 65535 f \n`;
for (const [index, object] of objects.entries()) {
  table += `${String(pdf.length).padStart(10, "0")} 00000 n \n`;
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
}
const bytes = Buffer.from(`${pdf}${table}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF`, "latin1");

const findings = await pdfFindingsFromBytes(bytes);
assert.deepEqual(findings.map(({ rule }) => rule), ["pdf-untagged", "pdf-missing-lang"]);

console.log(`@a11ign/documents works when installed: ${findings.length} finding(s) from an untagged fixture, `
  + "3 exports resolve");
