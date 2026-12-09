import type { WorkspaceRole } from "@/shared/invoice-item-status";

/** The verified caller of a request, resolved from their Supabase session. */
export type CurrentActor = {
  userId: string;
  displayName: string;
  emailAddress: string;
  workspaceId: string;
  workspaceName: string;
  workspaceRole: WorkspaceRole;
};

export type WorkspaceUserProfile = {
  userId: string;
  displayName: string;
};
