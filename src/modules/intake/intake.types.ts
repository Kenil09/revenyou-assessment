import type { DraftInvoiceFields } from "@/shared/invoice-fields";
import type { InvoiceItemStatus } from "@/shared/invoice-item-status";

export type InvoiceItemSummary = {
  invoiceItemId: string;
  workspaceId: string;
  submittedByUserId: string;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
  sourcePreview: string;
  createdAt: string;
  updatedAt: string;
};

export type InvoiceItemWithSource = {
  invoiceItemId: string;
  workspaceId: string;
  submittedByUserId: string;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
  latestExtractionAttemptId: string | null;
  reviewerDraftFieldValues: DraftInvoiceFields | null;
  createdAt: string;
  updatedAt: string;
  source: {
    sourceText: string;
    sourceCharacterCount: number;
    sourceSha256Hex: string;
    originalFileName: string | null;
    createdAt: string;
  };
};

export type InvoiceSubmissionInput = {
  sourceText: string;
  originalFileName: string | null;
};

export type InvoiceItemListFilter = {
  itemStatus: InvoiceItemStatus | null;
  pageNumber: number;
  pageSize: number;
};
