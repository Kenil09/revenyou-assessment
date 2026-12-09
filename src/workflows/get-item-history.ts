import "server-only";

import { listWorkspaceUserProfiles } from "@/modules/access";
import { listExtractionAttempts } from "@/modules/extraction";
import type { ExtractionAttemptRecord } from "@/modules/extraction";
import { getInvoiceItemWithSource } from "@/modules/intake";
import { listAuditEvents } from "@/modules/review";
import type { AuditEventRecord } from "@/modules/review";

import type { WorkflowDependencies } from "./workflow-dependencies";

export type ItemHistory = {
  extractionAttempts: (ExtractionAttemptRecord & { requestedByDisplayName: string | null })[];
  auditEvents: (AuditEventRecord & { actorDisplayName: string | null })[];
};

/** Extraction attempts and audit events of one item, as visible to the caller. */
export async function getItemHistory(
  workflowDependencies: Pick<WorkflowDependencies, "userDatabaseClient">,
  invoiceItemId: string,
): Promise<ItemHistory> {
  const { userDatabaseClient } = workflowDependencies;
  // Confirms the item is visible first, so a hidden item is a 404, not an empty list.
  await getInvoiceItemWithSource(userDatabaseClient, invoiceItemId);

  const [extractionAttempts, auditEvents, workspaceProfiles] = await Promise.all([
    listExtractionAttempts(userDatabaseClient, invoiceItemId),
    listAuditEvents(userDatabaseClient, invoiceItemId),
    listWorkspaceUserProfiles(userDatabaseClient),
  ]);
  const displayNamesByUserId = new Map(
    workspaceProfiles.map((workspaceProfile) => [
      workspaceProfile.userId,
      workspaceProfile.displayName,
    ]),
  );
  const findDisplayName = (userId: string | null): string | null =>
    userId === null ? null : (displayNamesByUserId.get(userId) ?? "Unknown user");

  return {
    extractionAttempts: extractionAttempts.map((extractionAttempt) => ({
      ...extractionAttempt,
      requestedByDisplayName: findDisplayName(extractionAttempt.requestedByUserId),
    })),
    auditEvents: auditEvents.map((auditEvent) => ({
      ...auditEvent,
      actorDisplayName: findDisplayName(auditEvent.actorUserId),
    })),
  };
}
