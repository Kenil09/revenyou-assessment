import { ApplicationError } from "@/lib/errors/application-error";
import {
  createSuccessResponse,
  handleApiRequest,
  parseJsonRequestBody,
} from "@/lib/http/route-handler";
import { createRequestScopedSupabase } from "@/lib/supabase/request-scoped-client";
import { signInWithEmailAndPassword } from "@/modules/access";

import { assertRequestIsSameOrigin } from "../../_shared/authenticate-api-request";

import { demoIdentities, demoLoginRequestBodySchema } from "./contract";
import type { DemoLoginResponseData } from "./contract";

/** Shared password of the seeded local demo accounts. Not a production credential. */
const seededDemoPassword = "demo-password";

/**
 * Server-side demo account switch: signs in one of the seeded identities and sets
 * the Supabase session cookies. Replaces any current session.
 */
export const POST = handleApiRequest("demoLogin", async (incomingRequest, requestId) => {
  assertRequestIsSameOrigin(incomingRequest);
  const { demoIdentityKey } = await parseJsonRequestBody(
    incomingRequest,
    demoLoginRequestBodySchema,
  );
  const selectedIdentity = demoIdentities.find(
    (demoIdentity) => demoIdentity.demoIdentityKey === demoIdentityKey,
  );
  if (selectedIdentity === undefined) {
    throw new ApplicationError("INVALID_INPUT");
  }

  const requestScopedSupabase = createRequestScopedSupabase(incomingRequest);
  const currentActor = await signInWithEmailAndPassword(requestScopedSupabase.userDatabaseClient, {
    emailAddress: selectedIdentity.emailAddress,
    password: seededDemoPassword,
  }).catch((signInError: unknown) => {
    if (
      signInError instanceof ApplicationError &&
      signInError.errorCode === "INVALID_CREDENTIALS"
    ) {
      throw new ApplicationError("INVALID_CREDENTIALS", {
        message: "Demo sign-in failed. Run `pnpm db:reset` to seed the demo accounts.",
        cause: signInError,
      });
    }
    throw signInError;
  });
  const responseData: DemoLoginResponseData = {
    displayName: currentActor.displayName,
    workspaceName: currentActor.workspaceName,
    workspaceRole: currentActor.workspaceRole,
  };
  return requestScopedSupabase.applySessionCookiesToResponse(
    createSuccessResponse(responseData, { requestId }),
  );
});
