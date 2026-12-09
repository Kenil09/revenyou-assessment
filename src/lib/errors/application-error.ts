/**
 * Stable error codes shared by modules, workflows and the HTTP boundary.
 * Database functions raise the same codes as their exception message.
 */
export const applicationErrorCodes = [
  "INVALID_INPUT",
  "UNAUTHENTICATED",
  "INVALID_CREDENTIALS",
  "ACCOUNT_HAS_NO_WORKSPACE",
  "FORBIDDEN",
  "ITEM_NOT_FOUND",
  "SOURCE_TEXT_EMPTY",
  "SOURCE_TEXT_TOO_LARGE",
  "SOURCE_FILE_NOT_UTF8",
  "SOURCE_FILE_TYPE_NOT_SUPPORTED",
  "ITEM_ALREADY_DECIDED",
  "ITEM_VERSION_CONFLICT",
  "ITEM_EXTRACTION_IN_PROGRESS",
  "INVOICE_FIELDS_NOT_APPROVABLE",
  "REJECTION_REASON_REQUIRED",
  "APPEND_ONLY_ROW",
  "DATABASE_FAILURE",
  "INTERNAL_ERROR",
] as const;

export type ApplicationErrorCode = (typeof applicationErrorCodes)[number];

const defaultMessagesByCode: Record<ApplicationErrorCode, string> = {
  INVALID_INPUT: "The request is not valid.",
  UNAUTHENTICATED: "Sign in to continue.",
  INVALID_CREDENTIALS: "The email or password is incorrect.",
  ACCOUNT_HAS_NO_WORKSPACE:
    "This account isn't in a workspace yet. Add it to workspace_memberships with a role, then sign in again.",
  FORBIDDEN: "Your role does not allow this action.",
  ITEM_NOT_FOUND: "This invoice does not exist or is not visible to you.",
  SOURCE_TEXT_EMPTY: "The invoice text is empty.",
  SOURCE_TEXT_TOO_LARGE: "The invoice text is larger than the allowed limit.",
  SOURCE_FILE_NOT_UTF8: "The file is not valid UTF-8 text.",
  SOURCE_FILE_TYPE_NOT_SUPPORTED: "Only a single .txt file is accepted.",
  ITEM_ALREADY_DECIDED: "This invoice already has a final decision.",
  ITEM_VERSION_CONFLICT:
    "This invoice changed since you loaded it. Reload to see the latest version.",
  ITEM_EXTRACTION_IN_PROGRESS:
    "Extraction is still running for this invoice. Reload in a moment, or retry extraction if it stays like this.",
  INVOICE_FIELDS_NOT_APPROVABLE:
    "Required fields are missing or invalid, so the invoice cannot be approved.",
  REJECTION_REASON_REQUIRED: "A reason is required to reject an invoice.",
  APPEND_ONLY_ROW: "This record cannot be changed.",
  DATABASE_FAILURE: "The data store could not complete the request.",
  INTERNAL_ERROR: "Something went wrong. Please try again.",
};

export function isApplicationErrorCode(
  candidateCode: string,
): candidateCode is ApplicationErrorCode {
  return (applicationErrorCodes as readonly string[]).includes(candidateCode);
}

export type SafeErrorDetails = Readonly<Record<string, unknown>>;

/** A business or validation error with a stable code and a message safe to show users. */
export class ApplicationError extends Error {
  readonly errorCode: ApplicationErrorCode;
  readonly safeDetails: SafeErrorDetails | undefined;

  constructor(
    errorCode: ApplicationErrorCode,
    options: { message?: string; safeDetails?: SafeErrorDetails; cause?: unknown } = {},
  ) {
    super(options.message ?? defaultMessagesByCode[errorCode], { cause: options.cause });
    this.name = "ApplicationError";
    this.errorCode = errorCode;
    this.safeDetails = options.safeDetails;
  }
}
