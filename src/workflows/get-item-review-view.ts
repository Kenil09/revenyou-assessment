import "server-only";

import { isWorkspaceReviewer, listWorkspaceUserProfiles } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";
import { listExtractionAttempts } from "@/modules/extraction";
import type { ExtractionAttemptRecord } from "@/modules/extraction";
import { getInvoiceItemWithSource } from "@/modules/intake";
import type { InvoiceItemWithSource } from "@/modules/intake";
import { getSavedReviewerDecision, listAuditEvents } from "@/modules/review";
import type { AuditEventRecord, SavedReviewerDecision } from "@/modules/review";
import { isFinalItemStatus } from "@/shared/invoice-item-status";
import type { StoredProposal } from "@/shared/invoice-fields";

import type { WorkflowDependencies } from "./workflow-dependencies";

export type ItemReviewView = {
  invoiceItem: Omit<InvoiceItemWithSource, "source"> & { submittedByDisplayName: string };
  source: InvoiceItemWithSource["source"];
  /** The proposal on screen: from the latest attempt, when that attempt succeeded. */
  currentProposal: { extractionAttemptId: string; storedProposal: StoredProposal } | null;
  extractionAttempts: (ExtractionAttemptRecord & { requestedByDisplayName: string | null })[];
  savedDecision: (SavedReviewerDecision & { decidedByDisplayName: string }) | null;
  auditEvents: (AuditEventRecord & { actorDisplayName: string | null })[];
  viewerCapabilities: { canCorrectAndDecide: boolean; canRerunExtraction: boolean };
};

/**
 * Everything the review screen shows, read with the caller's own client so row
 * level security decides what is visible. Source, proposal, decision and audit
 * events stay separate objects.
 */
export async function getItemReviewView(
  workflowDependencies: Pick<WorkflowDependencies, "userDatabaseClient">,
  currentActor: CurrentActor,
  invoiceItemId: string,
): Promise<ItemReviewView> {
  const { userDatabaseClient } = workflowDependencies;

  const invoiceItem = await getInvoiceItemWithSource(userDatabaseClient, invoiceItemId);
  const [extractionAttempts, savedDecision, auditEvents, workspaceProfiles] = await Promise.all([
    listExtractionAttempts(userDatabaseClient, invoiceItemId),
    getSavedReviewerDecision(userDatabaseClient, invoiceItemId),
    listAuditEvents(userDatabaseClient, invoiceItemId),
    listWorkspaceUserProfiles(userDatabaseClient),
  ]);

  const displayNamesByUserId = new Map(
    workspaceProfiles.map((workspaceProfile) => [
      workspaceProfile.userId,
      workspaceProfile.displayName,
    ]),
  );
  const findDisplayName = (userId: string | null): string | null =>
    userId === null ? null : (displayNamesByUserId.get(userId) ?? "Unknown user");

  const latestAttempt = extractionAttempts.find(
    (extractionAttempt) =>
      extractionAttempt.extractionAttemptId === invoiceItem.latestExtractionAttemptId,
  );
  const isReviewer = isWorkspaceReviewer(currentActor);
  const isDecided = isFinalItemStatus(invoiceItem.itemStatus);
  const { source, ...invoiceItemWithoutSource } = invoiceItem;

  return {
    invoiceItem: {
      ...invoiceItemWithoutSource,
      submittedByDisplayName: findDisplayName(invoiceItem.submittedByUserId) ?? "Unknown user",
    },
    source,
    currentProposal:
      latestAttempt?.storedProposal == null
        ? null
        : {
            extractionAttemptId: latestAttempt.extractionAttemptId,
            storedProposal: latestAttempt.storedProposal,
          },
    extractionAttempts: extractionAttempts.map((extractionAttempt) => ({
      ...extractionAttempt,
      requestedByDisplayName: findDisplayName(extractionAttempt.requestedByUserId),
    })),
    savedDecision:
      savedDecision === null
        ? null
        : {
            ...savedDecision,
            decidedByDisplayName: findDisplayName(savedDecision.decidedByUserId) ?? "Unknown user",
          },
    auditEvents: auditEvents.map((auditEvent) => ({
      ...auditEvent,
      actorDisplayName: findDisplayName(auditEvent.actorUserId),
    })),
    viewerCapabilities: {
      canCorrectAndDecide: isReviewer && !isDecided,
      canRerunExtraction: isReviewer && !isDecided,
    },
  };
}
