import { describe, expect, it } from "vitest";

import { invoiceIntakeLimits } from "@/config";
import { ApplicationError } from "@/lib/errors/application-error";
import {
  assertSourceTextIsWithinLimits,
  createSourcePreview,
  decodeUploadedTextFile,
} from "@/modules/intake/intake.helpers";

function captureErrorCode(failingCall: () => unknown): string | null {
  try {
    failingCall();
    return null;
  } catch (caughtError) {
    return caughtError instanceof ApplicationError ? caughtError.errorCode : "UNEXPECTED";
  }
}

describe("decodeUploadedTextFile", () => {
  it("decodes UTF-8 text and strips a byte order mark", () => {
    const fileBytes = new Uint8Array([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode("Supplier: Ünïcode"),
    ]);
    expect(decodeUploadedTextFile(fileBytes, "invoice.txt")).toBe("Supplier: Ünïcode");
  });

  it("rejects invalid UTF-8 instead of replacing characters", () => {
    const latin1Bytes = new Uint8Array([0x53, 0x75, 0x70, 0xe9, 0x72]);
    expect(captureErrorCode(() => decodeUploadedTextFile(latin1Bytes, "invoice.txt"))).toBe(
      "SOURCE_FILE_NOT_UTF8",
    );
  });

  it("rejects files that are not .txt", () => {
    expect(
      captureErrorCode(() => decodeUploadedTextFile(new Uint8Array([65]), "invoice.pdf")),
    ).toBe("SOURCE_FILE_TYPE_NOT_SUPPORTED");
  });

  it("rejects files above the byte limit", () => {
    const oversizedBytes = new Uint8Array(invoiceIntakeLimits.maximumSourceByteCount + 1).fill(65);
    expect(captureErrorCode(() => decodeUploadedTextFile(oversizedBytes, "invoice.txt"))).toBe(
      "SOURCE_TEXT_TOO_LARGE",
    );
  });
});

describe("assertSourceTextIsWithinLimits", () => {
  it("rejects empty and whitespace-only text", () => {
    expect(
      captureErrorCode(() => {
        assertSourceTextIsWithinLimits("");
      }),
    ).toBe("SOURCE_TEXT_EMPTY");
    expect(
      captureErrorCode(() => {
        assertSourceTextIsWithinLimits(" \n\t ");
      }),
    ).toBe("SOURCE_TEXT_EMPTY");
  });

  it("accepts text at the character limit and rejects one character more", () => {
    const textAtLimit = "a".repeat(invoiceIntakeLimits.maximumSourceCharacterCount);
    expect(
      captureErrorCode(() => {
        assertSourceTextIsWithinLimits(textAtLimit);
      }),
    ).toBeNull();
    expect(
      captureErrorCode(() => {
        assertSourceTextIsWithinLimits(`${textAtLimit}a`);
      }),
    ).toBe("SOURCE_TEXT_TOO_LARGE");
  });
});

describe("createSourcePreview", () => {
  it("uses the first non-empty line", () => {
    expect(createSourcePreview("\n\n  Supplier: Harbor Tools \nInvoice: HT-204")).toBe(
      "Supplier: Harbor Tools",
    );
  });
});
