import type { SavedDecisionResponseData } from "@/app/api/items/[invoiceItemId]/contract";
import { invoiceFieldLabels, invoiceFieldNames } from "@/shared/invoice-fields";
import type { InvoiceFieldName } from "@/shared/invoice-fields";

import { formatInvoiceFieldValue, formatUtcTimestamp } from "./invoice-field-formatting";

/** The saved final outcome: decision, approved record and the corrections made. */
export function SavedDecisionPanel({
  savedDecision,
}: {
  savedDecision: SavedDecisionResponseData;
}) {
  const isApproved = savedDecision.decision === "approved";
  const finalCurrencyCode = savedDecision.finalFieldValues?.currency_code ?? null;
  const correctedFieldNames = Object.keys(savedDecision.reviewerCorrections).filter(
    (fieldName): fieldName is InvoiceFieldName =>
      (invoiceFieldNames as readonly string[]).includes(fieldName),
  );

  return (
    <section
      className={`rounded-lg border shadow-sm ${isApproved ? "border-emerald-300 bg-emerald-50" : "border-zinc-300 bg-zinc-50"}`}
      aria-labelledby="decision-heading"
      data-testid="saved-decision"
      data-decision={savedDecision.decision}
    >
      <div className="p-4">
        <h2 id="decision-heading" className="font-semibold">
          {isApproved ? "Approved record" : "Rejected"}
        </h2>
        <p className="text-xs text-slate-600">
          By {savedDecision.decidedByDisplayName} · {formatUtcTimestamp(savedDecision.decidedAt)} ·
          final, cannot be changed
        </p>
        {savedDecision.rejectionReason === null ? null : (
          <p className="mt-2 text-sm" data-testid="rejection-reason-saved">
            Reason: {savedDecision.rejectionReason}
          </p>
        )}
      </div>

      {savedDecision.approvedRecord === null ? null : (
        <dl
          className="grid gap-2 border-t border-emerald-200 p-4 text-sm sm:grid-cols-2"
          data-testid="approved-record"
        >
          {(
            [
              ["supplier_name", savedDecision.approvedRecord.supplierName],
              ["invoice_reference", savedDecision.approvedRecord.invoiceReference],
              ["currency_code", savedDecision.approvedRecord.currencyCode],
              ["total_payable_minor_units", savedDecision.approvedRecord.totalPayableMinorUnits],
              ["due_date", savedDecision.approvedRecord.dueDate],
            ] as const
          ).map(([invoiceFieldName, recordValue]) => (
            <div key={invoiceFieldName} data-testid={`approved-${invoiceFieldName}`}>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                {invoiceFieldLabels[invoiceFieldName]}
              </dt>
              <dd className="font-medium">
                {formatInvoiceFieldValue(invoiceFieldName, recordValue, finalCurrencyCode)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {correctedFieldNames.length === 0 ? null : (
        <div className="border-t border-emerald-200 p-4 text-sm" data-testid="reviewer-corrections">
          <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Reviewer corrections to the AI proposal
          </h3>
          <ul className="mt-1 space-y-1">
            {correctedFieldNames.map((correctedFieldName) => {
              const fieldCorrection = savedDecision.reviewerCorrections[correctedFieldName];
              return (
                <li key={correctedFieldName}>
                  {invoiceFieldLabels[correctedFieldName]}:{" "}
                  <span className="line-through">
                    {formatInvoiceFieldValue(
                      correctedFieldName,
                      fieldCorrection?.proposed_value,
                      finalCurrencyCode,
                    )}
                  </span>{" "}
                  →{" "}
                  <strong>
                    {formatInvoiceFieldValue(
                      correctedFieldName,
                      fieldCorrection?.final_value,
                      finalCurrencyCode,
                    )}
                  </strong>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
