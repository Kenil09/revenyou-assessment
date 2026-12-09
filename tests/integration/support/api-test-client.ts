import { createClient } from "@supabase/supabase-js";

import type { DemoIdentityKey } from "@/app/api/auth/demo-login/contract";
import { demoIdentities } from "@/app/api/auth/demo-login/contract";
import type { Database } from "@/lib/supabase/database.types";

export const testBaseUrl = "http://localhost:3000";

const accessTokensByIdentity = new Map<DemoIdentityKey, string>();

/** Signs a seeded demo user in against local Supabase and returns a real JWT. */
export async function getAccessTokenForDemoIdentity(
  demoIdentityKey: DemoIdentityKey,
): Promise<string> {
  const cachedAccessToken = accessTokensByIdentity.get(demoIdentityKey);
  if (cachedAccessToken !== undefined) {
    return cachedAccessToken;
  }
  const demoIdentity = demoIdentities.find(
    (candidateIdentity) => candidateIdentity.demoIdentityKey === demoIdentityKey,
  );
  if (demoIdentity === undefined) throw new Error(`Unknown identity ${demoIdentityKey}`);

  const authenticationClient = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const signInResult = await authenticationClient.auth.signInWithPassword({
    email: demoIdentity.emailAddress,
    password: "demo-password",
  });
  if (signInResult.error !== null) {
    throw new Error(`Demo sign-in failed for ${demoIdentityKey}: ${signInResult.error.message}`);
  }
  accessTokensByIdentity.set(demoIdentityKey, signInResult.data.session.access_token);
  return signInResult.data.session.access_token;
}

/** A Supabase client that acts as the demo user (subject to RLS). */
export async function createDatabaseClientForDemoIdentity(demoIdentityKey: DemoIdentityKey) {
  const accessToken = await getAccessTokenForDemoIdentity(demoIdentityKey);
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

type RouteHandler<RouteParameters> = (
  incomingRequest: Request,
  routeContext: { params: Promise<RouteParameters> },
) => Promise<Response>;

export type RouteCallResult = {
  httpStatus: number;
  responseBody: unknown;
  responseText: string;
  responseHeaders: Headers;
};

/**
 * Calls an exported route handler exactly as Next.js would, authenticated with a
 * bearer token (or anonymously), and returns status and parsed body.
 */
export async function callRouteHandler<RouteParameters = Record<string, never>>(
  routeHandler: RouteHandler<RouteParameters>,
  callOptions: {
    httpMethod: "GET" | "POST" | "PATCH";
    requestPath: string;
    demoIdentityKey?: DemoIdentityKey;
    jsonBody?: unknown;
    formDataBody?: FormData;
    routeParameters?: RouteParameters;
    extraHeaders?: Record<string, string>;
  },
): Promise<RouteCallResult> {
  const requestHeaders = new Headers(callOptions.extraHeaders);
  if (callOptions.demoIdentityKey !== undefined) {
    requestHeaders.set(
      "authorization",
      `Bearer ${await getAccessTokenForDemoIdentity(callOptions.demoIdentityKey)}`,
    );
  }
  let requestBody: BodyInit | undefined;
  if (callOptions.formDataBody !== undefined) {
    requestBody = callOptions.formDataBody;
  } else if (callOptions.jsonBody !== undefined) {
    requestHeaders.set("content-type", "application/json");
    requestBody = JSON.stringify(callOptions.jsonBody);
  }

  const incomingRequest = new Request(`${testBaseUrl}${callOptions.requestPath}`, {
    method: callOptions.httpMethod,
    headers: requestHeaders,
    ...(requestBody === undefined ? {} : { body: requestBody }),
  });
  const routeResponse = await routeHandler(incomingRequest, {
    params: Promise.resolve(callOptions.routeParameters ?? ({} as RouteParameters)),
  });
  const responseText = await routeResponse.text();
  let responseBody: unknown = null;
  try {
    responseBody = JSON.parse(responseText);
  } catch {
    responseBody = null;
  }
  return {
    httpStatus: routeResponse.status,
    responseBody,
    responseText,
    responseHeaders: routeResponse.headers,
  };
}

/**
 * Reads `{ data }` from a success body (throws with the error body otherwise).
 * The type argument names the route's contract type; tests trust their own API.
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function readResponseData<ResponseData>(routeCallResult: RouteCallResult): ResponseData {
  const responseBody = routeCallResult.responseBody;
  if (typeof responseBody === "object" && responseBody !== null && "data" in responseBody) {
    return responseBody.data as ResponseData;
  }
  throw new Error(
    `Expected success, got ${routeCallResult.httpStatus}: ${routeCallResult.responseText}`,
  );
}

export function readErrorCode(routeCallResult: RouteCallResult): string | null {
  const responseBody = routeCallResult.responseBody;
  if (
    typeof responseBody === "object" &&
    responseBody !== null &&
    "error" in responseBody &&
    typeof responseBody.error === "object" &&
    responseBody.error !== null &&
    "code" in responseBody.error &&
    typeof responseBody.error.code === "string"
  ) {
    return responseBody.error.code;
  }
  return null;
}
