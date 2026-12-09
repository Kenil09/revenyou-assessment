import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";
import { createRequestScopedSupabase } from "@/lib/supabase/request-scoped-client";

import { assertRequestIsSameOrigin } from "../../_shared/authenticate-api-request";

/** Ends the session and clears the Supabase cookies. */
export const POST = handleApiRequest("logout", async (incomingRequest, requestId) => {
  assertRequestIsSameOrigin(incomingRequest);
  const requestScopedSupabase = createRequestScopedSupabase(incomingRequest);
  await requestScopedSupabase.userDatabaseClient.auth.signOut({ scope: "local" });
  return requestScopedSupabase.applySessionCookiesToResponse(
    createSuccessResponse({ signedOut: true }, { requestId }),
  );
});
