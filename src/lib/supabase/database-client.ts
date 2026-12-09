import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

/** A Supabase client typed with the CLI-generated database schema. */
export type DatabaseClient = SupabaseClient<Database>;
