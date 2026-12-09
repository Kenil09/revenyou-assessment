import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { publicEnvironment } from "@/config/public-environment";
import type { Database } from "@/lib/supabase/database.types";

const publicPagePaths = new Set(["/login"]);

/**
 * Runs before every page and API request:
 *  - refreshes the Supabase session cookies when the access token is near expiry;
 *  - sends signed-out page visits to /login. API routes do their own checks and
 *    answer 401, so they are never redirected.
 */
export async function proxy(incomingRequest: NextRequest) {
  let outgoingResponse = NextResponse.next({ request: incomingRequest });

  const sessionClient = createServerClient<Database>(
    publicEnvironment.supabaseUrl,
    publicEnvironment.supabasePublishableKey,
    {
      cookies: {
        getAll: () => incomingRequest.cookies.getAll(),
        setAll: (cookiesToSet, responseHeaders) => {
          for (const cookieToSet of cookiesToSet) {
            incomingRequest.cookies.set(cookieToSet.name, cookieToSet.value);
          }
          outgoingResponse = NextResponse.next({ request: incomingRequest });
          for (const cookieToSet of cookiesToSet) {
            outgoingResponse.cookies.set(cookieToSet.name, cookieToSet.value, cookieToSet.options);
          }
          for (const [headerName, headerValue] of Object.entries(responseHeaders)) {
            outgoingResponse.headers.set(headerName, headerValue);
          }
        },
      },
    },
  );

  const claimsResult = await sessionClient.auth.getClaims();
  const isSignedIn = claimsResult.error === null && claimsResult.data !== null;
  const requestPath = incomingRequest.nextUrl.pathname;
  const isApiRequest = requestPath.startsWith("/api/");

  if (!isSignedIn && !isApiRequest && !publicPagePaths.has(requestPath)) {
    const loginUrl = incomingRequest.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }
  return outgoingResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
