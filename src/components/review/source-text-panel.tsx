import type { ReactNode } from "react";

type SourceTextPanelProps = {
  sourceText: string;
  verifiedEvidenceExcerpts: readonly string[];
  originalFileName: string | null;
  sourceSha256Hex: string;
};

type HighlightRange = { startIndex: number; endIndex: number };

/** Marks every occurrence of every verified excerpt, merging overlaps. */
function findHighlightRanges(
  sourceText: string,
  verifiedEvidenceExcerpts: readonly string[],
): HighlightRange[] {
  const foundRanges: HighlightRange[] = [];
  for (const evidenceExcerpt of new Set(verifiedEvidenceExcerpts)) {
    if (evidenceExcerpt.length === 0) continue;
    let searchFromIndex = sourceText.indexOf(evidenceExcerpt);
    while (searchFromIndex !== -1) {
      foundRanges.push({
        startIndex: searchFromIndex,
        endIndex: searchFromIndex + evidenceExcerpt.length,
      });
      searchFromIndex = sourceText.indexOf(evidenceExcerpt, searchFromIndex + 1);
    }
  }
  foundRanges.sort((firstRange, secondRange) => firstRange.startIndex - secondRange.startIndex);

  const mergedRanges: HighlightRange[] = [];
  for (const foundRange of foundRanges) {
    const previousRange = mergedRanges.at(-1);
    if (previousRange !== undefined && foundRange.startIndex <= previousRange.endIndex) {
      previousRange.endIndex = Math.max(previousRange.endIndex, foundRange.endIndex);
    } else {
      mergedRanges.push({ ...foundRange });
    }
  }
  return mergedRanges;
}

/**
 * The original submitted text, rendered as plain text (never HTML), with verified
 * evidence highlighted.
 */
export function SourceTextPanel({
  sourceText,
  verifiedEvidenceExcerpts,
  originalFileName,
  sourceSha256Hex,
}: SourceTextPanelProps) {
  const highlightRanges = findHighlightRanges(sourceText, verifiedEvidenceExcerpts);
  const renderedSegments: ReactNode[] = [];
  let nextUnrenderedIndex = 0;
  for (const highlightRange of highlightRanges) {
    renderedSegments.push(sourceText.slice(nextUnrenderedIndex, highlightRange.startIndex));
    renderedSegments.push(
      <mark key={highlightRange.startIndex} className="evidence-highlight">
        {sourceText.slice(highlightRange.startIndex, highlightRange.endIndex)}
      </mark>,
    );
    nextUnrenderedIndex = highlightRange.endIndex;
  }
  renderedSegments.push(sourceText.slice(nextUnrenderedIndex));

  return (
    <section
      className="rounded-lg border border-slate-200 bg-white shadow-sm"
      aria-labelledby="source-heading"
      data-testid="source-panel"
    >
      <div className="border-b border-slate-200 p-4">
        <h2 id="source-heading" className="font-semibold">
          Original source <span className="text-xs font-normal text-slate-500">(immutable)</span>
        </h2>
        <p className="mt-1 break-all text-xs text-slate-500">
          {originalFileName === null ? "Pasted text" : `File: ${originalFileName}`} · SHA-256{" "}
          {sourceSha256Hex.slice(0, 16)}…
        </p>
      </div>
      <pre
        className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-sm text-slate-800"
        data-testid="source-text"
      >
        {renderedSegments}
      </pre>
    </section>
  );
}
