import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { WorkspaceUserProfile } from "./access.types";

/** Display names of the people the caller can see (row level security scoped). */
export async function listWorkspaceUserProfiles(
  userDatabaseClient: DatabaseClient,
): Promise<WorkspaceUserProfile[]> {
  const profileRows = requireDatabaseResult(
    await userDatabaseClient.from("user_profiles").select("user_id, display_name"),
  );
  return profileRows.map((profileRow) => ({
    userId: profileRow.user_id,
    displayName: profileRow.display_name,
  }));
}
