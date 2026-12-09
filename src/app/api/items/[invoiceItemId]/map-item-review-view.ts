import "server-only";

import type { ItemReviewView } from "@/workflows/get-item-review-view";

import type {
  AuditEventResponseData,
  ExtractionAttemptResponseData,
  ItemReviewViewResponseData,
} from "./contract";

/** Explicit mapping from the workflow result to the API contract (no raw rows). */
export function mapItemReviewViewToResponse(
  itemReviewView: ItemReviewView,
): ItemReviewViewResponseData {
  const { invoiceItem, savedDecision } = itemReviewView;
  return {
    invoiceItem: {
      invoiceItemId: invoiceItem.invoiceItemId,
      workspaceId: invoiceItem.workspaceId,
      itemStatus: invoiceItem.itemStatus,
      itemVersion: invoiceItem.itemVersion,
      submittedByDisplayName: invoiceItem.submittedByDisplayName,
      reviewerDraftFieldValues: invoiceItem.reviewerDraftFieldValues,
      createdAt: invoiceItem.createdAt,
      updatedAt: invoiceItem.updatedAt,
    },
    source: itemReviewView.source,
    currentProposal: itemReviewView.currentProposal,
    extractionAttempts: itemReviewView.extractionAttempts.map(mapExtractionAttemptToResponse),
    savedDecision:
      savedDecision === null
        ? null
        : {
            reviewerDecisionId: savedDecision.reviewerDecisionId,
            decision: savedDecision.decision,
            rejectionReason: savedDecision.rejectionReason,
            reviewedExtractionAttemptId: savedDecision.reviewedExtractionAttemptId,
            proposalSnapshot: savedDecision.proposalSnapshot,
            reviewerCorrections: savedDecision.reviewerCorrections,
            finalFieldValues: savedDecision.finalFieldValues,
            decidedByDisplayName: savedDecision.decidedByDisplayName,
            decidedAt: savedDecision.decidedAt,
            approvedRecord:
              savedDecision.approvedRecord === null
                ? null
                : {
                    supplierName: savedDecision.approvedRecord.supplierName,
                    invoiceReference: savedDecision.approvedRecord.invoiceReference,
                    currencyCode: savedDecision.approvedRecord.currencyCode,
                    totalPayableMinorUnits: savedDecision.approvedRecord.totalPayableMinorUnits,
                    dueDate: savedDecision.approvedRecord.dueDate,
                    approvedAt: savedDecision.approvedRecord.approvedAt,
                  },
          },
    auditEvents: itemReviewView.auditEvents.map(mapAuditEventToResponse),
    viewerCapabilities: itemReviewView.viewerCapabilities,
  };
}

export function mapExtractionAttemptToResponse(
  extractionAttempt: ItemReviewView["extractionAttempts"][number],
): ExtractionAttemptResponseData {
  return {
    extractionAttemptId: extractionAttempt.extractionAttemptId,
    extractionMode: extractionAttempt.extractionMode,
    providerName: extractionAttempt.providerName,
    modelName: extractionAttempt.modelName,
    attemptOutcome: extractionAttempt.attemptOutcome,
    errorCategory: extractionAttempt.errorCategory,
    errorSummary: extractionAttempt.errorSummary,
    storedProposal: extractionAttempt.storedProposal,
    rawProviderResponseExcerpt: extractionAttempt.rawProviderResponseExcerpt,
    requestedByDisplayName: extractionAttempt.requestedByDisplayName,
    startedAt: extractionAttempt.startedAt,
    completedAt: extractionAttempt.completedAt,
  };
}

export function mapAuditEventToResponse(
  auditEvent: ItemReviewView["auditEvents"][number],
): AuditEventResponseData {
  return {
    auditEventId: auditEvent.auditEventId,
    eventType: auditEvent.eventType,
    actorDisplayName: auditEvent.actorDisplayName,
    eventDetails: auditEvent.eventDetails,
    createdAt: auditEvent.createdAt,
  };
}
