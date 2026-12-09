import { z } from "zod";

import { draftInvoiceFieldsSchema } from "@/shared/invoice-fields";

/** PATCH /api/items/:invoiceItemId/corrections */
export const saveCorrectionsRequestBodySchema = z.strictObject({
  expectedItemVersion: z.number().int().positive(),
  correctedFieldValues: draftInvoiceFieldsSchema,
});

export type SaveCorrectionsRequestBody = z.infer<typeof saveCorrectionsRequestBodySchema>;

export type SaveCorrectionsResponseData = { itemVersion: number };
