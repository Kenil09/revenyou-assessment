import "server-only";

import { listWorkspaceUserProfiles } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";
import * as exportModule from "@/modules/export";

import type { WorkflowDependencies } from "./workflow-dependencies";

/**
 * CSV of the approved records in the reviewer's workspace. Combines the export module
 * (records) with the access module (approver display names).
 */
export async function exportApprovedRecordsAsCsv(
  workflowDependencies: Pick<WorkflowDependencies, "userDatabaseClient">,
  currentActor: CurrentActor,
): Promise<{ csvDocument: string; exportedRecordCount: number }> {
  const workspaceProfiles = await listWorkspaceUserProfiles(
    workflowDependencies.userDatabaseClient,
  );
  const displayNamesByUserId = new Map(
    workspaceProfiles.map((workspaceProfile) => [
      workspaceProfile.userId,
      workspaceProfile.displayName,
    ]),
  );
  return exportModule.exportApprovedRecordsAsCsv(workflowDependencies.userDatabaseClient, {
    workspaceId: currentActor.workspaceId,
    displayNamesByUserId,
  });
}
