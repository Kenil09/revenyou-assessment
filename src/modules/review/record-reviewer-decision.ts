import "server-only";

import { z } from "zod";

import { ApplicationError } from "@/lib/errors/application-error";
import type { DatabaseClient } from "@/lib/supabase/database-client";
import { invoiceItemStatuses } from "@/shared/invoice-item-status";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { ReviewerDecisionInput, ReviewerDecisionOutcome } from "./review.types";

const decisionFunctionResultSchema = z.object({
  reviewer_decision_id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  item_status: z.enum(invoiceItemStatuses),
  item_version: z.number().int(),
  was_replayed: z.boolean(),
});

/**
 * Records the final decision through `record_reviewer_decision`, which writes the
 * decision, the approved record, the item status and the audit event together.
 * Repeating the same decision returns the saved outcome (`wasReplayed`); a
 * different or stale decision fails with a conflict and writes nothing.
 */
export async function recordReviewerDecision(
  userDatabaseClient: DatabaseClient,
  decisionInput: ReviewerDecisionInput,
): Promise<ReviewerDecisionOutcome> {
  const decisionSpecificArguments =
    decisionInput.decision === "approved"
      ? { submitted_final_field_values: decisionInput.finalFieldValues }
      : { submitted_rejection_reason: decisionInput.rejectionReason };

  const functionResult = requireDatabaseResult(
    await userDatabaseClient.rpc("record_reviewer_decision", {
      target_invoice_item_id: decisionInput.invoiceItemId,
      expected_item_version: decisionInput.expectedItemVersion,
      requested_decision: decisionInput.decision,
      ...decisionSpecificArguments,
    }),
  );

  const parsedResult = decisionFunctionResultSchema.safeParse(functionResult);
  if (!parsedResult.success) {
    throw new ApplicationError("DATABASE_FAILURE", { cause: parsedResult.error });
  }
  return {
    reviewerDecisionId: parsedResult.data.reviewer_decision_id,
    decision: parsedResult.data.decision,
    itemStatus: parsedResult.data.item_status,
    itemVersion: parsedResult.data.item_version,
    wasReplayed: parsedResult.data.was_replayed,
  };
}
