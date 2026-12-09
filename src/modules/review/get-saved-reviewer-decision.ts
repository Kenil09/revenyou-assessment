import "server-only";

import { z } from "zod";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { approvableInvoiceFieldsSchema, storedProposalSchema } from "@/shared/invoice-fields";
import { createDatabaseFailure } from "@/modules/utils/db";

import type { FieldCorrection, SavedReviewerDecision } from "./review.types";

const reviewerCorrectionsSchema = z.record(
  z.string(),
  z.object({ proposed_value: z.unknown(), final_value: z.unknown() }),
);

/** The item's final decision and approved record, or null while undecided. */
export async function getSavedReviewerDecision(
  userDatabaseClient: DatabaseClient,
  invoiceItemId: string,
): Promise<SavedReviewerDecision | null> {
  const decisionResult = await userDatabaseClient
    .from("reviewer_decisions")
    .select(
      "id, decision, rejection_reason, reviewed_extraction_attempt_id, proposal_snapshot, reviewer_corrections, final_field_values, decided_by_user_id, decided_at",
    )
    .eq("invoice_item_id", invoiceItemId)
    .maybeSingle();
  if (decisionResult.error !== null) {
    throw createDatabaseFailure(decisionResult.error);
  }
  const decisionRow = decisionResult.data;
  if (decisionRow === null) {
    return null;
  }

  const approvedRecordResult = await userDatabaseClient
    .from("approved_invoice_records")
    .select(
      "supplier_name, invoice_reference, currency_code, total_payable_minor_units, due_date, approved_by_user_id, approved_at",
    )
    .eq("invoice_item_id", invoiceItemId)
    .maybeSingle();
  if (approvedRecordResult.error !== null) {
    throw createDatabaseFailure(approvedRecordResult.error);
  }
  const approvedRecordRow = approvedRecordResult.data;

  const parsedSnapshot = storedProposalSchema.safeParse(decisionRow.proposal_snapshot);
  const parsedCorrections = reviewerCorrectionsSchema.safeParse(decisionRow.reviewer_corrections);
  const parsedFinalValues = approvableInvoiceFieldsSchema.safeParse(decisionRow.final_field_values);

  return {
    reviewerDecisionId: decisionRow.id,
    decision: decisionRow.decision,
    rejectionReason: decisionRow.rejection_reason,
    reviewedExtractionAttemptId: decisionRow.reviewed_extraction_attempt_id,
    proposalSnapshot: parsedSnapshot.success ? parsedSnapshot.data : null,
    reviewerCorrections: parsedCorrections.success
      ? (parsedCorrections.data satisfies Record<string, FieldCorrection>)
      : {},
    finalFieldValues: parsedFinalValues.success ? parsedFinalValues.data : null,
    decidedByUserId: decisionRow.decided_by_user_id,
    decidedAt: decisionRow.decided_at,
    approvedRecord:
      approvedRecordRow === null
        ? null
        : {
            supplierName: approvedRecordRow.supplier_name,
            invoiceReference: approvedRecordRow.invoice_reference,
            currencyCode: approvedRecordRow.currency_code,
            totalPayableMinorUnits: approvedRecordRow.total_payable_minor_units,
            dueDate: approvedRecordRow.due_date,
            approvedByUserId: approvedRecordRow.approved_by_user_id,
            approvedAt: approvedRecordRow.approved_at,
          },
  };
}
