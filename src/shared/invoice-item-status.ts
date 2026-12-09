import type { Enums } from "@/lib/supabase/database.types";

export type InvoiceItemStatus = Enums<"invoice_item_status">;
export type WorkspaceRole = Enums<"workspace_role">;
export type ReviewerDecisionKind = Enums<"reviewer_decision_kind">;
export type ExtractionErrorCategory = Enums<"extraction_error_category">;
export type ExtractionMode = Enums<"extraction_mode">;
export type AuditEventType = Enums<"audit_event_type">;

export const invoiceItemStatuses = [
  "submitted",
  "needs_review",
  "ai_failed",
  "approved",
  "rejected",
] as const satisfies readonly InvoiceItemStatus[];

export const invoiceItemStatusLabels: Record<InvoiceItemStatus, string> = {
  submitted: "Submitted",
  needs_review: "Needs review",
  ai_failed: "AI failed",
  approved: "Approved",
  rejected: "Rejected",
};

export function isFinalItemStatus(itemStatus: InvoiceItemStatus): boolean {
  return itemStatus === "approved" || itemStatus === "rejected";
}

export const extractionErrorCategoryLabels: Record<ExtractionErrorCategory, string> = {
  timeout: "Provider timed out",
  provider_error: "Provider error",
  malformed_output: "Malformed output (not JSON)",
  schema_invalid: "Output failed validation",
  no_fixture: "No fixture for this text",
  configuration_error: "Provider not configured",
};

export const auditEventTypeLabels: Record<AuditEventType, string> = {
  invoice_submitted: "Invoice submitted",
  extraction_succeeded: "Extraction proposed fields",
  extraction_failed: "Extraction failed",
  corrections_saved: "Reviewer saved corrections",
  item_approved: "Approved",
  item_rejected: "Rejected",
};
