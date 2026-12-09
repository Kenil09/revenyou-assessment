import type {
  ApprovableInvoiceFields,
  DraftInvoiceFields,
  StoredProposal,
} from "@/shared/invoice-fields";
import type {
  AuditEventType,
  ExtractionErrorCategory,
  ExtractionMode,
  InvoiceItemStatus,
  ReviewerDecisionKind,
} from "@/shared/invoice-item-status";

export type InvoiceSourceResponseData = {
  sourceText: string;
  sourceCharacterCount: number;
  sourceSha256Hex: string;
  originalFileName: string | null;
  createdAt: string;
};

export type ExtractionAttemptResponseData = {
  extractionAttemptId: string;
  extractionMode: ExtractionMode;
  providerName: string;
  modelName: string | null;
  attemptOutcome: "succeeded" | "failed";
  errorCategory: ExtractionErrorCategory | null;
  errorSummary: string | null;
  storedProposal: StoredProposal | null;
  rawProviderResponseExcerpt: string | null;
  requestedByDisplayName: string | null;
  startedAt: string;
  completedAt: string;
};

export type AuditEventResponseData = {
  auditEventId: string;
  eventType: AuditEventType;
  actorDisplayName: string | null;
  eventDetails: Record<string, unknown>;
  createdAt: string;
};

export type SavedDecisionResponseData = {
  reviewerDecisionId: string;
  decision: ReviewerDecisionKind;
  rejectionReason: string | null;
  reviewedExtractionAttemptId: string | null;
  proposalSnapshot: StoredProposal | null;
  reviewerCorrections: Record<string, { proposed_value: unknown; final_value: unknown }>;
  finalFieldValues: ApprovableInvoiceFields | null;
  decidedByDisplayName: string;
  decidedAt: string;
  approvedRecord: {
    supplierName: string;
    invoiceReference: string;
    currencyCode: string;
    totalPayableMinorUnits: number;
    dueDate: string | null;
    approvedAt: string;
  } | null;
};

/** GET /api/items/:invoiceItemId — everything the review screen needs. */
export type ItemReviewViewResponseData = {
  invoiceItem: {
    invoiceItemId: string;
    workspaceId: string;
    itemStatus: InvoiceItemStatus;
    itemVersion: number;
    submittedByDisplayName: string;
    reviewerDraftFieldValues: DraftInvoiceFields | null;
    createdAt: string;
    updatedAt: string;
  };
  source: InvoiceSourceResponseData;
  currentProposal: { extractionAttemptId: string; storedProposal: StoredProposal } | null;
  extractionAttempts: ExtractionAttemptResponseData[];
  savedDecision: SavedDecisionResponseData | null;
  auditEvents: AuditEventResponseData[];
  viewerCapabilities: { canCorrectAndDecide: boolean; canRerunExtraction: boolean };
};
