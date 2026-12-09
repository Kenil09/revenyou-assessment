import "server-only";

import { logger } from "@/lib/logging/logger";
import { assertActorIsWorkspaceMember } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";
import { getInvoiceItemWithSource, submitInvoiceForReview } from "@/modules/intake";
import type { InvoiceSubmissionInput } from "@/modules/intake";
import type { InvoiceItemStatus } from "@/shared/invoice-item-status";

import { runExtractionForItem } from "./run-extraction-for-item";
import type { WorkflowDependencies } from "./workflow-dependencies";

/**
 * Member submission: store the immutable source, then run extraction once.
 * If recording the extraction itself fails, the item is still saved (status
 * `submitted`) and a reviewer can retry or review it manually.
 */
export async function submitInvoiceAndExtractFields(
  workflowDependencies: WorkflowDependencies,
  currentActor: CurrentActor,
  submissionInput: InvoiceSubmissionInput,
): Promise<{ invoiceItemId: string; itemStatus: InvoiceItemStatus; itemVersion: number }> {
  assertActorIsWorkspaceMember(currentActor);

  const invoiceItemId = await submitInvoiceForReview(
    workflowDependencies.userDatabaseClient,
    submissionInput,
  );

  try {
    await runExtractionForItem(workflowDependencies, {
      invoiceItemId,
      sourceText: submissionInput.sourceText,
      requestingUserId: currentActor.userId,
    });
  } catch (extractionRecordingError) {
    logger.error("Extraction could not be recorded after submission", {
      invoiceItemId,
      errorName: extractionRecordingError instanceof Error ? extractionRecordingError.name : null,
    });
  }

  const submittedItem = await getInvoiceItemWithSource(
    workflowDependencies.userDatabaseClient,
    invoiceItemId,
  );
  return {
    invoiceItemId,
    itemStatus: submittedItem.itemStatus,
    itemVersion: submittedItem.itemVersion,
  };
}
