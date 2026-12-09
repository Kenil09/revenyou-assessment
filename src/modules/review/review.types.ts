import type {
  ApprovableInvoiceFields,
  DraftInvoiceFields,
  StoredProposal,
} from "@/shared/invoice-fields";
import type {
  AuditEventType,
  InvoiceItemStatus,
  ReviewerDecisionKind,
} from "@/shared/invoice-item-status";

export type ReviewerCorrectionsInput = {
  invoiceItemId: string;
  expectedItemVersion: number;
  correctedFieldValues: DraftInvoiceFields;
};

export type ReviewerDecisionInput =
  | {
      invoiceItemId: string;
      expectedItemVersion: number;
      decision: "approved";
      finalFieldValues: ApprovableInvoiceFields;
    }
  | {
      invoiceItemId: string;
      expectedItemVersion: number;
      decision: "rejected";
      rejectionReason: string;
    };

export type ReviewerDecisionOutcome = {
  reviewerDecisionId: string;
  decision: ReviewerDecisionKind;
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
  /** True when this request repeated an existing decision and nothing was written. */
  wasReplayed: boolean;
};

export type FieldCorrection = { proposed_value: unknown; final_value: unknown };

export type SavedReviewerDecision = {
  reviewerDecisionId: string;
  decision: ReviewerDecisionKind;
  rejectionReason: string | null;
  reviewedExtractionAttemptId: string | null;
  proposalSnapshot: StoredProposal | null;
  reviewerCorrections: Record<string, FieldCorrection>;
  finalFieldValues: ApprovableInvoiceFields | null;
  decidedByUserId: string;
  decidedAt: string;
  approvedRecord: ApprovedInvoiceRecord | null;
};

export type ApprovedInvoiceRecord = {
  supplierName: string;
  invoiceReference: string;
  currencyCode: string;
  totalPayableMinorUnits: number;
  dueDate: string | null;
  approvedByUserId: string;
  approvedAt: string;
};

export type AuditEventRecord = {
  auditEventId: string;
  eventType: AuditEventType;
  actorUserId: string | null;
  eventDetails: Record<string, unknown>;
  createdAt: string;
};
