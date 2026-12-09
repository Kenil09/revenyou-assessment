import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { publicEnvironment } from "@/config/public-environment";

import type { DatabaseClient } from "./database-client";
import type { Database } from "./database.types";

/**
 * Supabase client for Server Components (initial page render). Reads the session
 * cookies; it cannot write them, which is why `proxy.ts` refreshes sessions.
 */
export async function createServerComponentDatabaseClient(): Promise<DatabaseClient> {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    publicEnvironment.supabaseUrl,
    publicEnvironment.supabasePublishableKey,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {
          // Server Components cannot set cookies; proxy.ts handles session refresh.
        },
      },
    },
  );
}
