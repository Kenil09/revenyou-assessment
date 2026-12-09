import "server-only";

import { extractionSettings } from "@/config";
import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { ExtractionAttemptToRecord } from "./extraction.types";

/**
 * Records one attempt and moves the item to `needs_review` or `ai_failed` in a
 * single database transaction. Requires the privileged (service-role) client: the
 * caller's access must already have been verified with their own client.
 * The database refuses to record attempts on decided items.
 */
export async function recordExtractionAttempt(
  privilegedDatabaseClient: DatabaseClient,
  attemptToRecord: ExtractionAttemptToRecord,
): Promise<string> {
  const outcomeSpecificArguments =
    attemptToRecord.attemptOutcome === "succeeded"
      ? { validated_proposed_field_values: attemptToRecord.storedProposal }
      : {
          category_of_error: attemptToRecord.errorCategory,
          summary_of_error: attemptToRecord.errorSummary,
        };

  return requireDatabaseResult(
    await privilegedDatabaseClient.rpc("record_extraction_attempt", {
      target_invoice_item_id: attemptToRecord.invoiceItemId,
      requesting_user_id: attemptToRecord.requestingUserId,
      attempt_extraction_mode: attemptToRecord.extractionMode,
      attempt_provider_name: attemptToRecord.providerName,
      outcome_of_attempt: attemptToRecord.attemptOutcome,
      attempt_started_at: attemptToRecord.startedAt,
      ...(attemptToRecord.modelName === null
        ? {}
        : { attempt_model_name: attemptToRecord.modelName }),
      ...(attemptToRecord.rawProviderResponseExcerpt === null
        ? {}
        : {
            provider_response_excerpt: attemptToRecord.rawProviderResponseExcerpt.slice(
              0,
              extractionSettings.maximumStoredProviderResponseLength,
            ),
          }),
      ...outcomeSpecificArguments,
    }),
  );
}
