/**
 * Pure evidence and consistency checks. No I/O, so they are unit tested directly.
 */
import { extractionSettings } from "@/config";
import type {
  EvidenceStatus,
  ProposalWarningCode,
  ProposedFieldWithEvidence,
} from "@/shared/invoice-fields";
import { convertDecimalAmountToMinorUnits, getCurrencyMinorUnitExponent } from "@/shared/money";

function normalizeLineEndings(untrustedText: string): string {
  return untrustedText.replace(/\r\n?/g, "\n");
}

/**
 * An excerpt is usable evidence only when it is non-empty, short, and occurs
 * verbatim in this item's own source text.
 */
export function isExcerptFoundInSource(
  evidenceExcerpt: string | null,
  sourceText: string,
): boolean {
  if (evidenceExcerpt === null) {
    return false;
  }
  const normalizedExcerpt = normalizeLineEndings(evidenceExcerpt);
  return (
    normalizedExcerpt.trim().length > 0 &&
    normalizedExcerpt.length <= extractionSettings.maximumEvidenceExcerptLength &&
    normalizeLineEndings(sourceText).includes(normalizedExcerpt)
  );
}

/** Builds one proposed field, withholding the excerpt when it is not supported. */
export function attachEvidenceToProposedValue<ProposedValue>(
  proposedValue: ProposedValue | null,
  providerExcerpt: string | null,
  sourceText: string,
): {
  proposed_value: ProposedValue | null;
  evidence_excerpt: string | null;
  evidence_status: EvidenceStatus;
} {
  if (proposedValue === null) {
    return { proposed_value: null, evidence_excerpt: null, evidence_status: "not_needed" };
  }
  if (isExcerptFoundInSource(providerExcerpt, sourceText)) {
    return {
      proposed_value: proposedValue,
      evidence_excerpt: providerExcerpt,
      evidence_status: "verified",
    };
  }
  return { proposed_value: proposedValue, evidence_excerpt: null, evidence_status: "unsupported" };
}

/** Flags a text value that does not appear in its own (verified) excerpt. */
export function findTextValueWarnings(
  proposedField: Omit<ProposedFieldWithEvidence, "warning_codes">,
): ProposalWarningCode[] {
  if (
    proposedField.evidence_status !== "verified" ||
    proposedField.evidence_excerpt === null ||
    proposedField.proposed_value === null
  ) {
    return [];
  }
  const isValueInExcerpt = proposedField.evidence_excerpt
    .toLowerCase()
    .includes(String(proposedField.proposed_value).toLowerCase());
  return isValueInExcerpt ? [] : ["value_not_found_in_excerpt"];
}

const amountInTextPattern = /\d[\d,]*(?:\.\d+)?/g;

/**
 * Flags a total whose minor units do not match any amount written in the excerpt,
 * e.g. the model proposes 1254 for "AED 125.40". A matching excerpt can still be
 * misleading; this only catches the arithmetic mismatch.
 */
export function findTotalPayableWarnings(
  proposedMinorUnits: number | null,
  totalExcerpt: string | null,
  currencyCode: string | null,
): ProposalWarningCode[] {
  const warningCodes: ProposalWarningCode[] = [];
  if (currencyCode !== null && !getCurrencyMinorUnitExponent(currencyCode).isKnownCurrency) {
    warningCodes.push("unknown_currency_minor_units");
  }
  if (proposedMinorUnits === null || totalExcerpt === null) {
    return warningCodes;
  }
  const amountsInExcerpt = totalExcerpt.match(amountInTextPattern) ?? [];
  const doesAnyAmountMatch = amountsInExcerpt.some(
    (amountText) =>
      convertDecimalAmountToMinorUnits(amountText, currencyCode ?? "") === proposedMinorUnits,
  );
  if (!doesAnyAmountMatch) {
    warningCodes.push("amount_does_not_match_excerpt");
  }
  return warningCodes;
}
