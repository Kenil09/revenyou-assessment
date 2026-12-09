import { invoiceIntakeLimits } from "@/config";
import { ApplicationError } from "@/lib/errors/application-error";
import { countUnicodeCodePoints } from "@/shared/text";

/**
 * Decodes an uploaded file as strict UTF-8. Rejects other file types and any
 * invalid byte sequence instead of silently substituting characters.
 */
export function decodeUploadedTextFile(fileBytes: Uint8Array, uploadedFileName: string): string {
  if (!uploadedFileName.toLowerCase().endsWith(invoiceIntakeLimits.acceptedFileExtension)) {
    throw new ApplicationError("SOURCE_FILE_TYPE_NOT_SUPPORTED");
  }
  if (fileBytes.byteLength > invoiceIntakeLimits.maximumSourceByteCount) {
    throw new ApplicationError("SOURCE_TEXT_TOO_LARGE", {
      safeDetails: { maximumSourceByteCount: invoiceIntakeLimits.maximumSourceByteCount },
    });
  }
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(fileBytes);
  } catch (decodingError) {
    throw new ApplicationError("SOURCE_FILE_NOT_UTF8", { cause: decodingError });
  }
}

/** Rejects empty or oversized text. The database function enforces the same limits. */
export function assertSourceTextIsWithinLimits(sourceText: string): void {
  if (sourceText.trim().length === 0) {
    throw new ApplicationError("SOURCE_TEXT_EMPTY");
  }
  const sourceCharacterCount = countUnicodeCodePoints(sourceText);
  const sourceByteCount = new TextEncoder().encode(sourceText).byteLength;
  if (
    sourceCharacterCount > invoiceIntakeLimits.maximumSourceCharacterCount ||
    sourceByteCount > invoiceIntakeLimits.maximumSourceByteCount
  ) {
    throw new ApplicationError("SOURCE_TEXT_TOO_LARGE", {
      safeDetails: {
        maximumSourceCharacterCount: invoiceIntakeLimits.maximumSourceCharacterCount,
        maximumSourceByteCount: invoiceIntakeLimits.maximumSourceByteCount,
        sourceCharacterCount,
      },
    });
  }
}

export function createSourcePreview(sourceText: string): string {
  const firstNonEmptyLine =
    sourceText.split("\n").find((sourceLine) => sourceLine.trim().length > 0) ?? "";
  return firstNonEmptyLine.trim().slice(0, 80);
}
