import type {
  AuditEventResponseData,
  ExtractionAttemptResponseData,
} from "@/app/api/items/[invoiceItemId]/contract";
import { auditEventTypeLabels, extractionErrorCategoryLabels } from "@/shared/invoice-item-status";

import { formatUtcTimestamp } from "./invoice-field-formatting";

export function ExtractionAttemptsPanel({
  extractionAttempts,
  currentAttemptId,
}: {
  extractionAttempts: readonly ExtractionAttemptResponseData[];
  currentAttemptId: string | null;
}) {
  return (
    <section
      className="rounded-lg border border-slate-200 bg-white shadow-sm"
      aria-labelledby="attempts-heading"
      data-testid="extraction-attempts"
    >
      <h2 id="attempts-heading" className="border-b border-slate-200 p-4 font-semibold">
        Extraction attempts ({extractionAttempts.length})
      </h2>
      <ol className="divide-y divide-slate-100">
        {extractionAttempts.map((extractionAttempt) => (
          <li key={extractionAttempt.extractionAttemptId} className="p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${
                  extractionAttempt.attemptOutcome === "succeeded"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {extractionAttempt.attemptOutcome === "succeeded" ? "Proposed fields" : "Failed"}
              </span>
              <span className="text-slate-700">
                {extractionAttempt.extractionMode} · {extractionAttempt.providerName}
                {extractionAttempt.modelName === null ? "" : ` · ${extractionAttempt.modelName}`}
              </span>
              {extractionAttempt.extractionAttemptId === currentAttemptId ? (
                <span className="text-xs text-slate-500">(current)</span>
              ) : null}
            </div>
            {extractionAttempt.errorCategory === null ? null : (
              <p className="mt-1 text-red-700" data-testid="attempt-error-category">
                {extractionErrorCategoryLabels[extractionAttempt.errorCategory]}
                {extractionAttempt.errorSummary === null
                  ? ""
                  : ` — ${extractionAttempt.errorSummary}`}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              {formatUtcTimestamp(extractionAttempt.completedAt)}
              {extractionAttempt.requestedByDisplayName === null
                ? ""
                : ` · requested by ${extractionAttempt.requestedByDisplayName}`}
            </p>
            {extractionAttempt.rawProviderResponseExcerpt === null ? null : (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-slate-600">
                  Raw provider output
                </summary>
                <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-2 font-mono text-xs">
                  {extractionAttempt.rawProviderResponseExcerpt}
                </pre>
              </details>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function AuditHistoryPanel({
  auditEvents,
}: {
  auditEvents: readonly AuditEventResponseData[];
}) {
  return (
    <section
      className="rounded-lg border border-slate-200 bg-white shadow-sm"
      aria-labelledby="history-heading"
      data-testid="audit-history"
    >
      <h2 id="history-heading" className="border-b border-slate-200 p-4 font-semibold">
        Review history
      </h2>
      <ol className="space-y-3 p-4">
        {auditEvents.map((auditEvent) => (
          <li
            key={auditEvent.auditEventId}
            className="text-sm"
            data-testid="audit-event"
            data-event-type={auditEvent.eventType}
          >
            <p className="font-medium text-slate-900">
              {auditEventTypeLabels[auditEvent.eventType]}
            </p>
            <p className="text-xs text-slate-500">
              {formatUtcTimestamp(auditEvent.createdAt)} · {auditEvent.actorDisplayName ?? "System"}
            </p>
            {typeof auditEvent.eventDetails.rejection_reason === "string" ? (
              <p className="mt-1 text-slate-700">
                Reason: {auditEvent.eventDetails.rejection_reason}
              </p>
            ) : null}
            {auditEvent.eventDetails.arrived_after_final_decision === true ? (
              <p className="mt-1 text-slate-700" data-testid="late-extraction-note">
                Finished after the final decision, so it was kept for the record but not applied.
              </p>
            ) : null}
            {typeof auditEvent.eventDetails.error_category === "string" ? (
              <p className="mt-1 text-slate-700">Error: {auditEvent.eventDetails.error_category}</p>
            ) : null}
            {auditEvent.eventType === "corrections_saved" ||
            (auditEvent.eventType === "item_approved" &&
              typeof auditEvent.eventDetails.reviewer_corrections === "object" &&
              auditEvent.eventDetails.reviewer_corrections !== null &&
              Object.keys(auditEvent.eventDetails.reviewer_corrections).length > 0) ? (
              <details className="mt-1">
                <summary className="cursor-pointer text-xs text-slate-600">Details</summary>
                <pre className="mt-1 overflow-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-2 font-mono text-xs">
                  {JSON.stringify(auditEvent.eventDetails, null, 2)}
                </pre>
              </details>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
