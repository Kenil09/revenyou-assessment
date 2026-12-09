import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";

import { authenticateApiRequest } from "../_shared/authenticate-api-request";

import type { CurrentActorResponseData } from "./contract";

/** The signed-in demo identity and its workspace role. */
export const GET = handleApiRequest("getCurrentActor", async (incomingRequest, requestId) => {
  const { currentActor, applySessionCookiesToResponse } =
    await authenticateApiRequest(incomingRequest);
  const responseData: CurrentActorResponseData = {
    userId: currentActor.userId,
    displayName: currentActor.displayName,
    emailAddress: currentActor.emailAddress,
    workspaceId: currentActor.workspaceId,
    workspaceName: currentActor.workspaceName,
    workspaceRole: currentActor.workspaceRole,
  };
  return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
});
