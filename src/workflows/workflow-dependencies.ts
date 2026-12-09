import "server-only";

import type { InvoiceExtractionProvider } from "@/integrations/invoice-extraction-provider";
import type { DatabaseClient } from "@/lib/supabase/database-client";

/**
 * Everything a workflow needs from the outside, passed in explicitly so routes use
 * real clients and tests can swap the provider.
 */
export type WorkflowDependencies = {
  /** The caller's own client: every read and user action is subject to RLS. */
  userDatabaseClient: DatabaseClient;
  /** Service-role client, used only to record extraction attempts. */
  privilegedDatabaseClient: DatabaseClient;
  extractionProvider: InvoiceExtractionProvider;
};
