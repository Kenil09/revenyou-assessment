import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getServerEnvironment } from "@/config/environment";

import type { DatabaseClient } from "./database-client";
import type { Database } from "./database.types";

let cachedPrivilegedDatabaseClient: DatabaseClient | undefined;

/**
 * Service-role client. It bypasses row level security, so it is used for exactly one
 * thing: calling `record_extraction_attempt` after the caller's access has already
 * been verified with their own request-scoped client.
 */
export function getPrivilegedDatabaseClient(): DatabaseClient {
  if (cachedPrivilegedDatabaseClient === undefined) {
    const serverEnvironment = getServerEnvironment();
    cachedPrivilegedDatabaseClient = createClient<Database>(
      serverEnvironment.supabaseUrl,
      serverEnvironment.supabaseSecretKey,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    );
  }
  return cachedPrivilegedDatabaseClient;
}
