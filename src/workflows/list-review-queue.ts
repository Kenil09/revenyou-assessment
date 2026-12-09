import "server-only";

import { listWorkspaceUserProfiles } from "@/modules/access";
import { listInvoiceItems } from "@/modules/intake";
import type { InvoiceItemListFilter, InvoiceItemSummary } from "@/modules/intake";

import type { WorkflowDependencies } from "./workflow-dependencies";

export type ReviewQueue = {
  invoiceItems: (InvoiceItemSummary & { submittedByDisplayName: string })[];
  totalItemCount: number;
};

/** The queue: visible items (RLS scoped) with submitter names. */
export async function listReviewQueue(
  workflowDependencies: Pick<WorkflowDependencies, "userDatabaseClient">,
  listFilter: InvoiceItemListFilter,
): Promise<ReviewQueue> {
  const [itemListing, workspaceProfiles] = await Promise.all([
    listInvoiceItems(workflowDependencies.userDatabaseClient, listFilter),
    listWorkspaceUserProfiles(workflowDependencies.userDatabaseClient),
  ]);
  const displayNamesByUserId = new Map(
    workspaceProfiles.map((workspaceProfile) => [
      workspaceProfile.userId,
      workspaceProfile.displayName,
    ]),
  );
  return {
    totalItemCount: itemListing.totalItemCount,
    invoiceItems: itemListing.invoiceItems.map((invoiceItem) => ({
      ...invoiceItem,
      submittedByDisplayName:
        displayNamesByUserId.get(invoiceItem.submittedByUserId) ?? "Unknown user",
    })),
  };
}
