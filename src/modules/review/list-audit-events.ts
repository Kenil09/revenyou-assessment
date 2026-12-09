import "server-only";

import type { DatabaseClient } from "@/lib/supabase/database-client";
import { requireDatabaseResult } from "@/modules/utils/db";

import type { AuditEventRecord } from "./review.types";

function isPlainObject(candidateValue: unknown): candidateValue is Record<string, unknown> {
  return (
    typeof candidateValue === "object" && candidateValue !== null && !Array.isArray(candidateValue)
  );
}

/** The item's history in the order it happened. */
export async function listAuditEvents(
  userDatabaseClient: DatabaseClient,
  invoiceItemId: string,
): Promise<AuditEventRecord[]> {
  const auditEventRows = requireDatabaseResult(
    await userDatabaseClient
      .from("audit_events")
      .select("id, event_type, actor_user_id, event_details, created_at")
      .eq("invoice_item_id", invoiceItemId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  );

  return auditEventRows.map((auditEventRow) => ({
    auditEventId: auditEventRow.id,
    eventType: auditEventRow.event_type,
    actorUserId: auditEventRow.actor_user_id,
    eventDetails: isPlainObject(auditEventRow.event_details) ? auditEventRow.event_details : {},
    createdAt: auditEventRow.created_at,
  }));
}
