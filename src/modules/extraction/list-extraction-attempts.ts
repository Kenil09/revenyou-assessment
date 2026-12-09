import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { storedProposalSchema } from "@/shared/invoice-fields";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { ExtractionAttemptRecord } from "./extraction.types";

/** All attempts for an item, newest first, visible to the caller under RLS. */
export async function listExtractionAttempts(
  userDatabaseClient: DatabaseClient,
  invoiceItemId: string,
): Promise<ExtractionAttemptRecord[]> {
  const attemptRows = requireDatabaseResult(
    await userDatabaseClient
      .from("extraction_attempts")
      .select(
        "id, extraction_mode, provider_name, model_name, attempt_outcome, error_category, error_summary, proposed_field_values, raw_provider_response_excerpt, requested_by_user_id, started_at, completed_at",
      )
      .eq("invoice_item_id", invoiceItemId)
      .order("completed_at", { ascending: false })
      .order("id", { ascending: false }),
  );

  return attemptRows.map((attemptRow) => {
    // Proposals were validated before saving; parsing again guards the read boundary.
    const parsedProposal =
      attemptRow.proposed_field_values === null
        ? null
        : storedProposalSchema.safeParse(attemptRow.proposed_field_values);
    return {
      extractionAttemptId: attemptRow.id,
      extractionMode: attemptRow.extraction_mode,
      providerName: attemptRow.provider_name,
      modelName: attemptRow.model_name,
      attemptOutcome: attemptRow.attempt_outcome,
      errorCategory: attemptRow.error_category,
      errorSummary: attemptRow.error_summary,
      storedProposal: parsedProposal?.success === true ? parsedProposal.data : null,
      rawProviderResponseExcerpt: attemptRow.raw_provider_response_excerpt,
      requestedByUserId: attemptRow.requested_by_user_id,
      startedAt: attemptRow.started_at,
      completedAt: attemptRow.completed_at,
    };
  });
}
