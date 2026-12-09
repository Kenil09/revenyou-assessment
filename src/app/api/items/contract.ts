import { z } from "zod";

import { invoiceIntakeLimits, queueListing } from "@/config";
import { invoiceItemStatuses } from "@/shared/invoice-item-status";
import type { InvoiceItemStatus } from "@/shared/invoice-item-status";
import { countUnicodeCodePoints } from "@/shared/text";

/** GET /api/items query string. */
export const listInvoiceItemsQuerySchema = z.strictObject({
  status: z.enum(invoiceItemStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(queueListing.maximumPageSize)
    .default(queueListing.defaultPageSize),
});

export type InvoiceItemQueueEntry = {
  invoiceItemId: string;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
  sourcePreview: string;
  submittedByDisplayName: string;
  createdAt: string;
  updatedAt: string;
};

export type ListInvoiceItemsResponseData = {
  invoiceItems: InvoiceItemQueueEntry[];
  pagination: { page: number; pageSize: number; totalItemCount: number };
};

/**
 * POST /api/items as JSON. Size limits are enforced by the server (413), not here,
 * so an oversized body gets a specific error instead of a generic validation one.
 */
export const submitInvoiceJsonBodySchema = z.strictObject({
  sourceText: z.string(),
});

/** POST /api/items as multipart/form-data: one field named `sourceFile`. */
export const sourceFileFormFieldName = "sourceFile";

export type SubmitInvoiceResponseData = {
  invoiceItemId: string;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
};

/** Client form: paste text or choose one .txt file (not both). */
export const invoiceSubmissionFormSchema = z
  .object({
    sourceText: z.string(),
    sourceFile: z.instanceof(File).nullable(),
  })
  .superRefine((formValues, validationContext) => {
    const hasPastedText = formValues.sourceText.trim().length > 0;
    if (formValues.sourceFile !== null) {
      if (hasPastedText) {
        validationContext.addIssue({
          code: "custom",
          path: ["sourceFile"],
          message: "Paste text or choose a file, not both.",
        });
      }
      if (
        !formValues.sourceFile.name
          .toLowerCase()
          .endsWith(invoiceIntakeLimits.acceptedFileExtension)
      ) {
        validationContext.addIssue({
          code: "custom",
          path: ["sourceFile"],
          message: "Only a .txt file is accepted.",
        });
      }
      if (formValues.sourceFile.size > invoiceIntakeLimits.maximumSourceByteCount) {
        validationContext.addIssue({
          code: "custom",
          path: ["sourceFile"],
          message: `The file is larger than ${String(invoiceIntakeLimits.maximumSourceByteCount / 1024)} KB.`,
        });
      }
      if (formValues.sourceFile.size === 0) {
        validationContext.addIssue({
          code: "custom",
          path: ["sourceFile"],
          message: "The file is empty.",
        });
      }
      return;
    }
    if (!hasPastedText) {
      validationContext.addIssue({
        code: "custom",
        path: ["sourceText"],
        message: "Paste the invoice text or choose a .txt file.",
      });
    }
    if (
      countUnicodeCodePoints(formValues.sourceText) >
      invoiceIntakeLimits.maximumSourceCharacterCount
    ) {
      validationContext.addIssue({
        code: "custom",
        path: ["sourceText"],
        message: `The text is longer than ${invoiceIntakeLimits.maximumSourceCharacterCount.toLocaleString("en")} characters.`,
      });
    }
  });

export type InvoiceSubmissionFormValues = z.infer<typeof invoiceSubmissionFormSchema>;
