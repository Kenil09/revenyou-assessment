import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { formatMinorUnitsAsDecimal } from "@/shared/money";
import { requireDatabaseResult } from "@/modules/utils/db";

import { buildCsvDocument } from "./export.helpers";

const approvedRecordCsvHeaders = [
  "invoice_item_id",
  "supplier_name",
  "invoice_reference",
  "currency_code",
  "total_payable_minor_units",
  "total_payable_decimal",
  "due_date",
  "approved_at",
  "approved_by_display_name",
  "approved_by_user_id",
  "reviewer_decision_id",
] as const;

/**
 * Approved records for one workspace as CSV, oldest approval first. The caller must
 * already be verified as a reviewer of `workspaceId`; row level security applies too.
 * Approver names come from the caller (user profiles belong to the access module).
 */
export async function exportApprovedRecordsAsCsv(
  userDatabaseClient: DatabaseClient,
  exportInput: { workspaceId: string; displayNamesByUserId: ReadonlyMap<string, string> },
): Promise<{ csvDocument: string; exportedRecordCount: number }> {
  const approvedRecordRows = requireDatabaseResult(
    await userDatabaseClient
      .from("approved_invoice_records")
      .select(
        "invoice_item_id, supplier_name, invoice_reference, currency_code, total_payable_minor_units, due_date, approved_at, approved_by_user_id, reviewer_decision_id",
      )
      .eq("workspace_id", exportInput.workspaceId)
      .order("approved_at", { ascending: true })
      .order("invoice_item_id", { ascending: true }),
  );

  const csvDocument = buildCsvDocument(
    approvedRecordCsvHeaders,
    approvedRecordRows.map((approvedRecordRow) => [
      approvedRecordRow.invoice_item_id,
      approvedRecordRow.supplier_name,
      approvedRecordRow.invoice_reference,
      approvedRecordRow.currency_code,
      approvedRecordRow.total_payable_minor_units,
      formatMinorUnitsAsDecimal(
        approvedRecordRow.total_payable_minor_units,
        approvedRecordRow.currency_code,
      ),
      approvedRecordRow.due_date,
      approvedRecordRow.approved_at,
      // Empty when the approver's profile is not visible, never a guessed name.
      exportInput.displayNamesByUserId.get(approvedRecordRow.approved_by_user_id) ?? null,
      approvedRecordRow.approved_by_user_id,
      approvedRecordRow.reviewer_decision_id,
    ]),
  );
  return { csvDocument, exportedRecordCount: approvedRecordRows.length };
}
