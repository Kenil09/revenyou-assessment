import "server-only";

import type { ProviderExtractionOutcome } from "@/integrations/invoice-extraction-provider";
import {
  recordExtractionAttempt,
  validateProviderResponseAgainstSource,
} from "@/modules/extraction";
import type { ExtractionAttemptToRecord } from "@/modules/extraction";

import type { WorkflowDependencies } from "./workflow-dependencies";

type ExtractionRunInput = {
  invoiceItemId: string;
  sourceText: string;
  requestingUserId: string;
};

/**
 * Shared by submission and reviewer retry: call the provider, validate its output
 * against this item's source, and record the attempt (which also sets the item to
 * `needs_review` or `ai_failed`). Callers must have verified access first.
 */
export async function runExtractionForItem(
  workflowDependencies: Pick<
    WorkflowDependencies,
    "privilegedDatabaseClient" | "extractionProvider"
  >,
  extractionRunInput: ExtractionRunInput,
): Promise<{ extractionAttemptId: string; attemptOutcome: "succeeded" | "failed" }> {
  const { extractionProvider, privilegedDatabaseClient } = workflowDependencies;
  const startedAt = new Date().toISOString();

  let providerOutcome: ProviderExtractionOutcome;
  try {
    providerOutcome = await extractionProvider.extractInvoiceFields(extractionRunInput.sourceText);
  } catch {
    providerOutcome = {
      outcomeKind: "failed",
      errorCategory: "provider_error",
      errorSummary: "The provider adapter failed unexpectedly.",
      rawResponseText: null,
    };
  }

  const sharedAttemptFields = {
    invoiceItemId: extractionRunInput.invoiceItemId,
    requestingUserId: extractionRunInput.requestingUserId,
    extractionMode: extractionProvider.extractionMode,
    providerName: extractionProvider.providerName,
    startedAt,
  };

  let attemptToRecord: ExtractionAttemptToRecord;
  if (providerOutcome.outcomeKind === "failed") {
    attemptToRecord = {
      ...sharedAttemptFields,
      modelName: extractionProvider.modelName,
      rawProviderResponseExcerpt: providerOutcome.rawResponseText,
      attemptOutcome: "failed",
      errorCategory: providerOutcome.errorCategory,
      errorSummary: providerOutcome.errorSummary,
    };
  } else {
    const validationResult = validateProviderResponseAgainstSource(
      providerOutcome.rawResponseText,
      extractionRunInput.sourceText,
    );
    const respondedAttemptFields = {
      ...sharedAttemptFields,
      modelName: providerOutcome.modelName ?? extractionProvider.modelName,
      rawProviderResponseExcerpt: providerOutcome.rawResponseText,
    };
    attemptToRecord = validationResult.isValidProposal
      ? {
          ...respondedAttemptFields,
          attemptOutcome: "succeeded",
          storedProposal: validationResult.storedProposal,
        }
      : {
          ...respondedAttemptFields,
          attemptOutcome: "failed",
          errorCategory: validationResult.errorCategory,
          errorSummary: validationResult.errorSummary,
        };
  }

  const extractionAttemptId = await recordExtractionAttempt(
    privilegedDatabaseClient,
    attemptToRecord,
  );
  return { extractionAttemptId, attemptOutcome: attemptToRecord.attemptOutcome };
}
