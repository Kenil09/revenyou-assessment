import "server-only";

import { getServerEnvironment } from "@/config/environment";
import { selectInvoiceExtractionProvider } from "@/integrations/select-invoice-extraction-provider";
import { ApplicationError } from "@/lib/errors/application-error";
import { getPrivilegedDatabaseClient } from "@/lib/supabase/privileged-client";
import { createRequestScopedSupabase } from "@/lib/supabase/request-scoped-client";
import { getCurrentActor } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";
import type { WorkflowDependencies } from "@/workflows/workflow-dependencies";

export type AuthenticatedApiRequest = {
  currentActor: CurrentActor;
  workflowDependencies: WorkflowDependencies;
  applySessionCookiesToResponse: (outgoingResponse: Response) => Response;
};

const stateChangingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Cookie-authenticated mutations must come from this app's own pages. Session
 * cookies are SameSite=Lax as well; this rejects cross-origin requests that carry
 * an Origin header. Bearer-token requests (curl, tests) carry no ambient cookies.
 */
export function assertRequestIsSameOrigin(incomingRequest: Request): void {
  if (!stateChangingMethods.has(incomingRequest.method)) {
    return;
  }
  const originHeader = incomingRequest.headers.get("origin");
  if (originHeader === null) {
    return;
  }
  // Compare with the Host the browser addressed (request.url may be normalised,
  // e.g. 127.0.0.1 -> localhost, by the dev server).
  const requestedHost =
    incomingRequest.headers.get("x-forwarded-host") ??
    incomingRequest.headers.get("host") ??
    new URL(incomingRequest.url).host;
  let originHost: string | null = null;
  try {
    originHost = new URL(originHeader).host;
  } catch {
    originHost = null;
  }
  if (originHost !== requestedHost) {
    throw new ApplicationError("FORBIDDEN", { message: "Cross-origin requests are not allowed." });
  }
}

/** Verifies the caller and builds the dependencies every route needs. */
export async function authenticateApiRequest(
  incomingRequest: Request,
): Promise<AuthenticatedApiRequest> {
  assertRequestIsSameOrigin(incomingRequest);
  const requestScopedSupabase = createRequestScopedSupabase(incomingRequest);
  const currentActor = await getCurrentActor(
    requestScopedSupabase.userDatabaseClient,
    requestScopedSupabase.bearerAccessToken,
  );

  return {
    currentActor,
    applySessionCookiesToResponse: requestScopedSupabase.applySessionCookiesToResponse,
    workflowDependencies: {
      userDatabaseClient: requestScopedSupabase.userDatabaseClient,
      privilegedDatabaseClient: getPrivilegedDatabaseClient(),
      extractionProvider: selectInvoiceExtractionProvider(getServerEnvironment()),
    },
  };
}
