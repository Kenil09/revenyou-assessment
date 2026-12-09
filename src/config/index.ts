/**
 * Central, client-safe settings. Server-only secrets live in `config/environment.ts`.
 */

/** Submission limits. Mirrored in the `submit_invoice_for_review` database function. */
export const invoiceIntakeLimits = {
  maximumSourceCharacterCount: 20_000,
  maximumSourceByteCount: 65_536,
  acceptedFileExtension: ".txt",
} as const;

export const reviewLimits = {
  maximumRejectionReasonLength: 1_000,
  maximumTextFieldLength: 200,
} as const;

export const queueListing = {
  defaultPageSize: 25,
  maximumPageSize: 100,
} as const;

export const extractionSettings = {
  defaultTimeoutMilliseconds: 20_000,
  /** Raw provider output kept on the attempt for traceability (characters). */
  maximumStoredProviderResponseLength: 4_000,
  maximumEvidenceExcerptLength: 300,
} as const;

/**
 * ISO 4217 minor-unit exponents for the currencies this desk expects. Unknown
 * currencies fall back to 2 decimal places and the proposal carries a warning.
 */
export const currencyMinorUnitExponents: Readonly<Record<string, number>> = {
  AED: 2,
  AUD: 2,
  BHD: 3,
  CAD: 2,
  CHF: 2,
  CNY: 2,
  EUR: 2,
  GBP: 2,
  INR: 2,
  JOD: 3,
  JPY: 0,
  KRW: 0,
  KWD: 3,
  OMR: 3,
  QAR: 2,
  SAR: 2,
  SGD: 2,
  USD: 2,
};

export const defaultCurrencyMinorUnitExponent = 2;
