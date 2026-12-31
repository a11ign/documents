export interface PdfFinding {
  source: "pdf-tag-tree";
  /** e.g. "pdf-untagged", "pdf-missing-lang", "pdf-figure-no-alt". */
  rule: string;
  /** WCAG success criteria this finding maps to, e.g. ["1.3.1"]. */
  wcag: string[];
  impact: "critical" | "serious";
  help: string;
  /** 1-based page number, when the finding is traceable to one page. */
  page?: number;
}

export type PdfScanResult = { ok: true; findings: PdfFinding[]; } |
{ ok: false; error: string; };
