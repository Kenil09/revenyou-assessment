import {
  createSuccessResponse,
  handleApiRequest,
  parseJsonRequestBody,
} from "@/lib/http/route-handler";
import { createRequestScopedSupabase } from "@/lib/supabase/request-scoped-client";
import { signInWithEmailAndPassword } from "@/modules/access";

import { assertRequestIsSameOrigin } from "../../_shared/authenticate-api-request";

import { signInRequestBodySchema } from "./contract";
import type { SignInResponseData } from "./contract";

/**
 * Email-and-password sign-in, for any Supabase Auth user (for example one created in
 * Supabase Studio). 401 for wrong credentials; 403 when the account has no workspace yet.
 */
export const POST = handleApiRequest("signIn", async (incomingRequest, requestId) => {
  assertRequestIsSameOrigin(incomingRequest);
  const credentials = await parseJsonRequestBody(incomingRequest, signInRequestBodySchema);

  const requestScopedSupabase = createRequestScopedSupabase(incomingRequest);
  const currentActor = await signInWithEmailAndPassword(
    requestScopedSupabase.userDatabaseClient,
    credentials,
  );

  const responseData: SignInResponseData = {
    displayName: currentActor.displayName,
    workspaceName: currentActor.workspaceName,
    workspaceRole: currentActor.workspaceRole,
  };
  return requestScopedSupabase.applySessionCookiesToResponse(
    createSuccessResponse(responseData, { requestId }),
  );
});
