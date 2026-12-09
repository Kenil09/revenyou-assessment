import {
  invoiceFieldLabels,
  invoiceFieldNames,
  requiredInvoiceFieldNames,
} from "@/shared/invoice-fields";
import type { InvoiceFieldName, StoredProposal } from "@/shared/invoice-fields";

import { formatInvoiceFieldValue, proposalWarningLabels } from "./invoice-field-formatting";

const requiredFieldNameSet = new Set<InvoiceFieldName>(requiredInvoiceFieldNames);

/** The AI proposal as validated by the server: value, evidence and warnings per field. */
export function ProposalFieldList({ storedProposal }: { storedProposal: StoredProposal }) {
  const proposedCurrencyCode = storedProposal.currency_code.proposed_value;

  return (
    <dl className="divide-y divide-slate-100" data-testid="proposal-fields">
      {invoiceFieldNames.map((invoiceFieldName) => {
        const proposedField = storedProposal[invoiceFieldName];
        return (
          <div key={invoiceFieldName} className="py-3" data-testid={`proposal-${invoiceFieldName}`}>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {invoiceFieldLabels[invoiceFieldName]}
              {requiredFieldNameSet.has(invoiceFieldName) ? " *" : ""}
            </dt>
            <dd className="mt-1">
              <span className="font-medium text-slate-900" data-testid="proposed-value">
                {formatInvoiceFieldValue(
                  invoiceFieldName,
                  proposedField.proposed_value,
                  proposedCurrencyCode,
                )}
              </span>
              {proposedField.evidence_status === "verified" ? (
                <span className="mt-1 block text-xs text-slate-600">
                  Evidence:{" "}
                  <q className="rounded bg-amber-50 px-1 font-mono">
                    {proposedField.evidence_excerpt}
                  </q>
                </span>
              ) : null}
              {proposedField.evidence_status === "unsupported" ? (
                <span
                  className="mt-1 block text-xs font-medium text-red-700"
                  data-testid="unsupported-evidence"
                >
                  Evidence unusable: the model&apos;s excerpt was not found in this source and was
                  withheld. Verify this value manually.
                </span>
              ) : null}
              {proposedField.evidence_status === "not_needed" ? (
                <span className="mt-1 block text-xs text-slate-500">
                  Not found or ambiguous in the source.
                </span>
              ) : null}
              {proposedField.warning_codes.map((warningCode) => (
                <span key={warningCode} className="mt-1 block text-xs font-medium text-amber-700">
                  ⚠ {proposalWarningLabels[warningCode]}
                </span>
              ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
