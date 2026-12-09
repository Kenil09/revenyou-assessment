import {
  currencyCodeSchema,
  dueDateSchema,
  totalPayableMinorUnitsSchema,
} from "@/shared/invoice-fields";
import type { StoredProposal } from "@/shared/invoice-fields";
import { providerExtractionResponseSchema } from "@/shared/provider-extraction-contract";

import {
  attachEvidenceToProposedValue,
  findTextValueWarnings,
  findTotalPayableWarnings,
} from "./extraction.helpers";
import type { ProposalValidationResult } from "./extraction.types";

function normalizeOptionalText(candidateText: string | null): string | null {
  const trimmedText = candidateText?.trim() ?? "";
  return trimmedText.length === 0 ? null : trimmedText;
}

/**
 * Validates raw provider output on the server before anything is shown or saved:
 *  1. it must be JSON                       -> otherwise `malformed_output`
 *  2. it must have exactly the five fields, each `{ value, excerpt }` with the
 *     required representation                -> otherwise `schema_invalid`
 *  3. every non-null value's excerpt must occur verbatim in this source; an
 *     unsupported excerpt is withheld and the field is flagged, not trusted.
 * A null value means "missing or ambiguous" and is valid.
 */
export function validateProviderResponseAgainstSource(
  rawProviderResponseText: string,
  sourceText: string,
): ProposalValidationResult {
  let parsedProviderJson: unknown;
  try {
    parsedProviderJson = JSON.parse(rawProviderResponseText);
  } catch {
    return {
      isValidProposal: false,
      errorCategory: "malformed_output",
      errorSummary: "The provider response is not valid JSON.",
    };
  }

  const shapeResult = providerExtractionResponseSchema.safeParse(parsedProviderJson);
  if (!shapeResult.success) {
    return {
      isValidProposal: false,
      errorCategory: "schema_invalid",
      errorSummary: summarizeIssues(shapeResult.error.issues),
    };
  }
  const providerFields = shapeResult.data;

  const supplierName = normalizeOptionalText(providerFields.supplier_name.value);
  const invoiceReference = normalizeOptionalText(providerFields.invoice_reference.value);
  const currencyCode = normalizeOptionalText(providerFields.currency_code.value);
  const dueDate = normalizeOptionalText(providerFields.due_date.value);
  const totalPayableMinorUnits = providerFields.total_payable_minor_units.value;

  const representationIssues = [
    currencyCode === null || currencyCodeSchema.safeParse(currencyCode).success
      ? null
      : "currency_code.value must be a three-letter uppercase code",
    totalPayableMinorUnits === null ||
    totalPayableMinorUnitsSchema.safeParse(totalPayableMinorUnits).success
      ? null
      : "total_payable_minor_units.value must be a non-negative integer of minor units",
    dueDate === null || dueDateSchema.safeParse(dueDate).success
      ? null
      : "due_date.value must be a real date in YYYY-MM-DD format or null",
  ].filter((representationIssue) => representationIssue !== null);

  if (representationIssues.length > 0) {
    return {
      isValidProposal: false,
      errorCategory: "schema_invalid",
      errorSummary: `The provider response failed validation: ${representationIssues.join("; ")}.`,
    };
  }

  const supplierField = attachEvidenceToProposedValue(
    supplierName,
    providerFields.supplier_name.excerpt,
    sourceText,
  );
  const referenceField = attachEvidenceToProposedValue(
    invoiceReference,
    providerFields.invoice_reference.excerpt,
    sourceText,
  );
  const currencyField = attachEvidenceToProposedValue(
    currencyCode,
    providerFields.currency_code.excerpt,
    sourceText,
  );
  const totalField = attachEvidenceToProposedValue(
    totalPayableMinorUnits,
    providerFields.total_payable_minor_units.excerpt,
    sourceText,
  );
  const dueDateField = attachEvidenceToProposedValue(
    dueDate,
    providerFields.due_date.excerpt,
    sourceText,
  );

  const storedProposal: StoredProposal = {
    supplier_name: { ...supplierField, warning_codes: findTextValueWarnings(supplierField) },
    invoice_reference: { ...referenceField, warning_codes: findTextValueWarnings(referenceField) },
    currency_code: { ...currencyField, warning_codes: findTextValueWarnings(currencyField) },
    total_payable_minor_units: {
      ...totalField,
      warning_codes: findTotalPayableWarnings(
        totalField.proposed_value,
        totalField.evidence_excerpt,
        currencyCode,
      ),
    },
    due_date: { ...dueDateField, warning_codes: findTextValueWarnings(dueDateField) },
  };

  return { isValidProposal: true, storedProposal };
}

function summarizeIssues(validationIssues: readonly { path: PropertyKey[]; message: string }[]) {
  const issueDescriptions = validationIssues.slice(0, 5).map((validationIssue) => {
    const issuePath = validationIssue.path.map(String).join(".");
    return issuePath.length > 0
      ? `${issuePath}: ${validationIssue.message}`
      : validationIssue.message;
  });
  return `The provider response failed validation: ${issueDescriptions.join("; ")}.`;
}
