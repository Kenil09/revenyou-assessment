/**
 * Pure evidence and consistency checks. No I/O, so they are unit tested directly.
 */
import { format, isValid, parse } from "date-fns";

import { extractionSettings } from "@/config";
import type {
  EvidenceStatus,
  ProposalWarningCode,
  ProposedFieldWithEvidence,
  StoredProposal,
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

// Text that looks like a date: numeric (03/04/2027, 2027-01-15) or with a month name
// (15 Jan 2027, January 15th, 2027). date-fns decides what each candidate means.
const dateCandidatePattern =
  /\b(?:\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?[A-Za-z]{3,9}\.?,?\s+\d{4}|[A-Za-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/g;

// Every reading a candidate might have. Numeric dates are tried day-first and
// month-first, so "03/04/2027" gives two different dates. "MMMM" accepts "Jan" too.
const candidateDateFormats = ["yyyy/M/d", "d/M/yyyy", "M/d/yyyy", "d MMMM yyyy", "MMMM d yyyy"];

const parsingReferenceDate = new Date(2000, 0, 1);

/** The one date a candidate can mean, as YYYY-MM-DD; null if it can mean none or several. */
function readUnambiguousDate(dateCandidate: string): string | null {
  const normalizedCandidate = dateCandidate
    .replace(/[-.](?=\d)/g, "/") // 2027-01-15, 15.01.2027 -> slashes
    .replace(/(\d)(?:st|nd|rd|th)\b/g, "$1") // 15th -> 15
    .replace(/\bof\s+|[.,]/g, "") // "15th of Jan." -> "15 Jan"
    .replace(/\s+/g, " ")
    .trim();

  const validReadings = new Set(
    candidateDateFormats
      .map((candidateDateFormat) =>
        parse(normalizedCandidate, candidateDateFormat, parsingReferenceDate),
      )
      .filter((parsedDate) => isValid(parsedDate))
      .map((parsedDate) => format(parsedDate, "yyyy-MM-dd")),
  );
  return validReadings.size === 1 ? ([...validReadings][0] ?? null) : null;
}

/**
 * The calendar dates a piece of text states unambiguously, as YYYY-MM-DD.
 * "2027-01-15", "15/01/2027", "15 Jan 2027" and "January 15th, 2027" each state one date.
 * "03/04/2027" could be 3 April or 4 March, so it states none.
 */
export function listUnambiguousDatesInText(statedText: string): Set<string> {
  const unambiguousDates = [...statedText.matchAll(dateCandidatePattern)]
    .map((candidateMatch) => readUnambiguousDate(candidateMatch[0]))
    .filter((unambiguousDate) => unambiguousDate !== null);
  return new Set(unambiguousDates);
}

/**
 * A proposed due date is kept only when its excerpt states that exact date
 * unambiguously. Otherwise the model guessed (e.g. read "03/04/2027" as 3 April), so
 * the date is left blank for the reviewer to enter, with a warning saying why.
 */
export function confirmProposedDueDate(
  proposedDueDateField: Omit<StoredProposal["due_date"], "warning_codes">,
): StoredProposal["due_date"] {
  const { proposed_value: proposedDueDate, evidence_excerpt: verifiedExcerpt } =
    proposedDueDateField;
  // The excerpt is only kept when it was found in the source, so non-null means verified.
  const isUnconfirmedGuess =
    proposedDueDate !== null &&
    (verifiedExcerpt === null || !listUnambiguousDatesInText(verifiedExcerpt).has(proposedDueDate));

  return isUnconfirmedGuess
    ? { ...proposedDueDateField, proposed_value: null, warning_codes: ["due_date_left_blank"] }
    : { ...proposedDueDateField, warning_codes: [] };
}
