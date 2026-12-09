import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import { createSourcePreview } from "./intake.helpers";
import type { InvoiceItemListFilter, InvoiceItemSummary } from "./intake.types";

/**
 * Lists the items visible to the caller, newest first: a member's own items, or
 * every item in a reviewer's workspace (enforced by row level security).
 */
export async function listInvoiceItems(
  userDatabaseClient: DatabaseClient,
  listFilter: InvoiceItemListFilter,
): Promise<{ invoiceItems: InvoiceItemSummary[]; totalItemCount: number }> {
  const firstRowIndex = (listFilter.pageNumber - 1) * listFilter.pageSize;

  let itemQuery = userDatabaseClient
    .from("invoice_items")
    .select(
      "id, workspace_id, submitted_by_user_id, item_status, item_version, created_at, updated_at, invoice_sources ( source_text )",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(firstRowIndex, firstRowIndex + listFilter.pageSize - 1);

  if (listFilter.itemStatus !== null) {
    itemQuery = itemQuery.eq("item_status", listFilter.itemStatus);
  }

  const itemQueryResult = await itemQuery;
  const itemRows = requireDatabaseResult(itemQueryResult);

  return {
    totalItemCount: itemQueryResult.count ?? itemRows.length,
    invoiceItems: itemRows.map((itemRow) => ({
      invoiceItemId: itemRow.id,
      workspaceId: itemRow.workspace_id,
      submittedByUserId: itemRow.submitted_by_user_id,
      itemStatus: itemRow.item_status,
      itemVersion: itemRow.item_version,
      sourcePreview: createSourcePreview(itemRow.invoice_sources?.source_text ?? ""),
      createdAt: itemRow.created_at,
      updatedAt: itemRow.updated_at,
    })),
  };
}
