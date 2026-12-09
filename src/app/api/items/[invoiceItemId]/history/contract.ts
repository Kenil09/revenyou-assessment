import type { AuditEventResponseData, ExtractionAttemptResponseData } from "../contract";

export type ItemHistoryResponseData = {
  extractionAttempts: ExtractionAttemptResponseData[];
  auditEvents: AuditEventResponseData[];
};
