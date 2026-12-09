import { z } from "zod";

import { reviewLimits } from "@/config";
import { approvableInvoiceFieldsSchema } from "@/shared/invoice-fields";
import type { InvoiceItemStatus, ReviewerDecisionKind } from "@/shared/invoice-item-status";

export const rejectionReasonSchema = z
  .string()
  .trim()
  .min(1, "Give a reason for rejecting this invoice.")
  .max(reviewLimits.maximumRejectionReasonLength);

/** POST /api/items/:invoiceItemId/decision */
export const recordDecisionRequestBodySchema = z.discriminatedUnion("decision", [
  z.strictObject({
    decision: z.literal("approved"),
    expectedItemVersion: z.number().int().positive(),
    finalFieldValues: approvableInvoiceFieldsSchema,
  }),
  z.strictObject({
    decision: z.literal("rejected"),
    expectedItemVersion: z.number().int().positive(),
    rejectionReason: rejectionReasonSchema,
  }),
]);

export type RecordDecisionRequestBody = z.infer<typeof recordDecisionRequestBodySchema>;

export type RecordDecisionResponseData = {
  reviewerDecisionId: string;
  decision: ReviewerDecisionKind;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
  /** True when this repeated an existing decision; nothing new was written. */
  wasReplayed: boolean;
};

/** Client form for rejecting. */
export const rejectionFormSchema = z.object({ rejectionReason: rejectionReasonSchema });
export type RejectionFormValues = z.infer<typeof rejectionFormSchema>;
