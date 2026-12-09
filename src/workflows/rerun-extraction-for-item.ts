import "server-only";

import { ApplicationError } from "@/lib/errors/application-error";
import { assertActorIsWorkspaceReviewer } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";
import { getInvoiceItemWithSource } from "@/modules/intake";
import { isFinalItemStatus } from "@/shared/invoice-item-status";
import type { InvoiceItemStatus } from "@/shared/invoice-item-status";

import { runExtractionForItem } from "./run-extraction-for-item";
import type { WorkflowDependencies } from "./workflow-dependencies";

/**
 * Reviewer retry: creates a new extraction attempt. It never touches a decided
 * item (checked here and again inside the database transaction).
 */
export async function rerunExtractionForItem(
  workflowDependencies: WorkflowDependencies,
  currentActor: CurrentActor,
  invoiceItemId: string,
): Promise<{
  extractionAttemptId: string;
  attemptOutcome: "succeeded" | "failed";
  itemStatus: InvoiceItemStatus;
  itemVersion: number;
}> {
  assertActorIsWorkspaceReviewer(currentActor);

  // Loaded with the reviewer's own client: RLS hides other workspaces (404).
  const invoiceItem = await getInvoiceItemWithSource(
    workflowDependencies.userDatabaseClient,
    invoiceItemId,
  );
  if (isFinalItemStatus(invoiceItem.itemStatus)) {
    throw new ApplicationError("ITEM_ALREADY_DECIDED", {
      message: "Extraction cannot be rerun on an invoice that already has a final decision.",
    });
  }

  const extractionResult = await runExtractionForItem(workflowDependencies, {
    invoiceItemId,
    sourceText: invoiceItem.source.sourceText,
    requestingUserId: currentActor.userId,
  });

  const refreshedItem = await getInvoiceItemWithSource(
    workflowDependencies.userDatabaseClient,
    invoiceItemId,
  );
  return {
    ...extractionResult,
    itemStatus: refreshedItem.itemStatus,
    itemVersion: refreshedItem.itemVersion,
  };
}
