import "server-only";

import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

import { publicEnvironment } from "@/config/public-environment";

import type { DatabaseClient } from "./database-client";
import type { Database } from "./database.types";

type PendingResponseCookie = { name: string; value: string; options: CookieOptions };

export type RequestScopedSupabase = {
  /** Acts as the signed-in user: every query is subject to row level security. */
  userDatabaseClient: DatabaseClient;
  /** The bearer access token when the caller sent one; null for cookie sessions. */
  bearerAccessToken: string | null;
  /** Writes refreshed or cleared session cookies onto the outgoing response. */
  applySessionCookiesToResponse: (outgoingResponse: Response) => Response;
};

const bearerTokenPrefix = "Bearer ";

/**
 * Builds a Supabase client for one API request. The caller is identified by either
 * an `Authorization: Bearer <access token>` header (handy for curl and tests) or the
 * Supabase session cookies set by the demo login. Both are verified by Supabase.
 */
export function createRequestScopedSupabase(incomingRequest: Request): RequestScopedSupabase {
  const authorizationHeader = incomingRequest.headers.get("authorization");

  if (authorizationHeader?.startsWith(bearerTokenPrefix)) {
    const userDatabaseClient = createClient<Database>(
      publicEnvironment.supabaseUrl,
      publicEnvironment.supabasePublishableKey,
      {
        global: { headers: { Authorization: authorizationHeader } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      },
    );
    return {
      userDatabaseClient,
      bearerAccessToken: authorizationHeader.slice(bearerTokenPrefix.length).trim(),
      applySessionCookiesToResponse: (outgoingResponse) => outgoingResponse,
    };
  }

  const pendingResponseCookies: PendingResponseCookie[] = [];
  const requestCookies = parseCookieHeader(incomingRequest.headers.get("cookie") ?? "").map(
    (parsedCookie) => ({ name: parsedCookie.name, value: parsedCookie.value }),
  );

  const userDatabaseClient = createServerClient<Database>(
    publicEnvironment.supabaseUrl,
    publicEnvironment.supabasePublishableKey,
    {
      cookies: {
        getAll: () => requestCookies,
        setAll: (cookiesToSet) => {
          pendingResponseCookies.push(...cookiesToSet);
        },
      },
    },
  );

  return {
    userDatabaseClient,
    bearerAccessToken: null,
    applySessionCookiesToResponse: (outgoingResponse) => {
      for (const pendingCookie of pendingResponseCookies) {
        outgoingResponse.headers.append(
          "set-cookie",
          serializeResponseCookie(pendingCookie.name, pendingCookie.value, pendingCookie.options),
        );
      }
      if (pendingResponseCookies.length > 0) {
        outgoingResponse.headers.set("cache-control", "private, no-store");
      }
      return outgoingResponse;
    },
  };
}

function serializeResponseCookie(
  cookieName: string,
  cookieValue: string,
  cookieOptions: CookieOptions,
): string {
  const cookieAttributes = [`${cookieName}=${encodeURIComponent(cookieValue)}`];
  cookieAttributes.push(`Path=${cookieOptions.path ?? "/"}`);
  if (cookieOptions.maxAge !== undefined) {
    cookieAttributes.push(`Max-Age=${cookieOptions.maxAge}`);
  }
  if (cookieOptions.expires !== undefined) {
    cookieAttributes.push(`Expires=${cookieOptions.expires.toUTCString()}`);
  }
  if (cookieOptions.domain !== undefined) {
    cookieAttributes.push(`Domain=${cookieOptions.domain}`);
  }
  if (cookieOptions.httpOnly === true) {
    cookieAttributes.push("HttpOnly");
  }
  if (cookieOptions.secure === true) {
    cookieAttributes.push("Secure");
  }
  const sameSiteValue = cookieOptions.sameSite;
  if (typeof sameSiteValue === "string") {
    cookieAttributes.push(
      `SameSite=${sameSiteValue.charAt(0).toUpperCase()}${sameSiteValue.slice(1)}`,
    );
  } else if (sameSiteValue === true) {
    cookieAttributes.push("SameSite=Strict");
  }
  return cookieAttributes.join("; ");
}
