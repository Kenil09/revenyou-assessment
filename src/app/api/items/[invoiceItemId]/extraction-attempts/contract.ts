import type { InvoiceItemStatus } from "@/shared/invoice-item-status";

/** POST /api/items/:invoiceItemId/extraction-attempts (reviewer retry, no body). */
export type RerunExtractionResponseData = {
  extractionAttemptId: string;
  attemptOutcome: "succeeded" | "failed";
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
};
