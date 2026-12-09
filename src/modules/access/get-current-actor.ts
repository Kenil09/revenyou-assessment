import "server-only";

import { ApplicationError } from "@/lib/errors/application-error";
import type { DatabaseClient } from "@/lib/supabase/database-client";
import { createDatabaseFailure } from "@/modules/utils/db";

import type { CurrentActor } from "./access.types";

/**
 * Verifies the caller's JWT and loads their workspace membership. Throws
 * UNAUTHENTICATED when there is no valid session or the user has no workspace.
 * Pass `bearerAccessToken` for header-authenticated requests (no stored session).
 */
export async function getCurrentActor(
  userDatabaseClient: DatabaseClient,
  bearerAccessToken: string | null = null,
): Promise<CurrentActor> {
  const claimsResult =
    bearerAccessToken === null
      ? await userDatabaseClient.auth.getClaims()
      : await userDatabaseClient.auth.getClaims(bearerAccessToken);
  const authenticatedUserId = claimsResult.data?.claims.sub;
  if (claimsResult.error !== null || authenticatedUserId === undefined) {
    throw new ApplicationError("UNAUTHENTICATED");
  }

  const membershipResult = await userDatabaseClient
    .from("workspace_memberships")
    .select("workspace_role, workspaces ( id, workspace_name )")
    .eq("user_id", authenticatedUserId)
    .maybeSingle();
  if (membershipResult.error !== null) {
    throw createDatabaseFailure(membershipResult.error);
  }

  const profileResult = await userDatabaseClient
    .from("user_profiles")
    .select("display_name, email_address")
    .eq("user_id", authenticatedUserId)
    .maybeSingle();
  if (profileResult.error !== null) {
    throw createDatabaseFailure(profileResult.error);
  }

  const membershipRow = membershipResult.data;
  const profileRow = profileResult.data;
  if (membershipRow === null || profileRow === null) {
    // Signed in, but no access to anything until someone assigns a workspace and role.
    throw new ApplicationError("ACCOUNT_HAS_NO_WORKSPACE");
  }

  return {
    userId: authenticatedUserId,
    displayName: profileRow.display_name,
    emailAddress: profileRow.email_address,
    workspaceId: membershipRow.workspaces.id,
    workspaceName: membershipRow.workspaces.workspace_name,
    workspaceRole: membershipRow.workspace_role,
  };
}
