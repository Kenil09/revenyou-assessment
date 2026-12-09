import "server-only";

import { ApplicationError } from "@/lib/errors/application-error";
import type { DatabaseClient } from "@/lib/supabase/database-client";
import { draftInvoiceFieldsSchema } from "@/shared/invoice-fields";
import { createDatabaseFailure } from "@/modules/utils/db";

import type { InvoiceItemWithSource } from "./intake.types";

/**
 * Loads an item and its original source as the caller. Row level security hides
 * items the caller may not read, which is reported as ITEM_NOT_FOUND.
 */
export async function getInvoiceItemWithSource(
  databaseClient: DatabaseClient,
  invoiceItemId: string,
): Promise<InvoiceItemWithSource> {
  const itemResult = await databaseClient
    .from("invoice_items")
    .select(
      "id, workspace_id, submitted_by_user_id, item_status, item_version, latest_extraction_attempt_id, reviewer_draft_field_values, created_at, updated_at, invoice_sources ( source_text, source_character_count, source_sha256_hex, original_file_name, created_at )",
    )
    .eq("id", invoiceItemId)
    .maybeSingle();

  if (itemResult.error !== null) {
    throw createDatabaseFailure(itemResult.error);
  }
  const itemRow = itemResult.data;
  const sourceRow = itemRow?.invoice_sources;
  if (itemRow === null || sourceRow === null || sourceRow === undefined) {
    throw new ApplicationError("ITEM_NOT_FOUND");
  }

  const parsedDraft =
    itemRow.reviewer_draft_field_values === null
      ? null
      : draftInvoiceFieldsSchema.safeParse(itemRow.reviewer_draft_field_values);

  return {
    invoiceItemId: itemRow.id,
    workspaceId: itemRow.workspace_id,
    submittedByUserId: itemRow.submitted_by_user_id,
    itemStatus: itemRow.item_status,
    itemVersion: itemRow.item_version,
    latestExtractionAttemptId: itemRow.latest_extraction_attempt_id,
    reviewerDraftFieldValues: parsedDraft?.success === true ? parsedDraft.data : null,
    createdAt: itemRow.created_at,
    updatedAt: itemRow.updated_at,
    source: {
      sourceText: sourceRow.source_text,
      sourceCharacterCount: sourceRow.source_character_count,
      sourceSha256Hex: sourceRow.source_sha256_hex,
      originalFileName: sourceRow.original_file_name,
      createdAt: sourceRow.created_at,
    },
  };
}
