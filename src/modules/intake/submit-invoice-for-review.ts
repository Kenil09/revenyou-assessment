import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import { assertSourceTextIsWithinLimits } from "./intake.helpers";
import type { InvoiceSubmissionInput } from "./intake.types";

/**
 * Stores the submitted text as an immutable source and creates the item, as the
 * signed-in member. Returns the new invoice item id.
 */
export async function submitInvoiceForReview(
  userDatabaseClient: DatabaseClient,
  submissionInput: InvoiceSubmissionInput,
): Promise<string> {
  assertSourceTextIsWithinLimits(submissionInput.sourceText);

  return requireDatabaseResult(
    await userDatabaseClient.rpc("submit_invoice_for_review", {
      submitted_source_text: submissionInput.sourceText,
      ...(submissionInput.originalFileName === null
        ? {}
        : { submitted_original_file_name: submissionInput.originalFileName }),
    }),
  );
}
