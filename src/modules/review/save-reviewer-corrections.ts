import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { ReviewerCorrectionsInput } from "./review.types";

/**
 * Saves the reviewer's corrections as a draft (not a decision). The database checks
 * the reviewer role, the expected version and that the item is not decided.
 * Returns the new item version.
 */
export async function saveReviewerCorrections(
  userDatabaseClient: DatabaseClient,
  correctionsInput: ReviewerCorrectionsInput,
): Promise<number> {
  return requireDatabaseResult(
    await userDatabaseClient.rpc("save_reviewer_corrections", {
      target_invoice_item_id: correctionsInput.invoiceItemId,
      expected_item_version: correctionsInput.expectedItemVersion,
      corrected_field_values: correctionsInput.correctedFieldValues,
    }),
  );
}
