import type { WorkspaceRole } from "@/shared/invoice-item-status";

export type CurrentActorResponseData = {
  userId: string;
  displayName: string;
  emailAddress: string;
  workspaceId: string;
  workspaceName: string;
  workspaceRole: WorkspaceRole;
};
