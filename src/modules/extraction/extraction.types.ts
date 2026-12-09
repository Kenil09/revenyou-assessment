import type { StoredProposal } from "@/shared/invoice-fields";
import type { ExtractionErrorCategory, ExtractionMode } from "@/shared/invoice-item-status";

export type ProposalValidationResult =
  | { isValidProposal: true; storedProposal: StoredProposal }
  | {
      isValidProposal: false;
      errorCategory: Extract<ExtractionErrorCategory, "malformed_output" | "schema_invalid">;
      errorSummary: string;
    };

export type ExtractionAttemptToRecord = {
  invoiceItemId: string;
  requestingUserId: string;
  extractionMode: ExtractionMode;
  providerName: string;
  modelName: string | null;
  startedAt: string;
  rawProviderResponseExcerpt: string | null;
} & (
  | { attemptOutcome: "succeeded"; storedProposal: StoredProposal }
  | { attemptOutcome: "failed"; errorCategory: ExtractionErrorCategory; errorSummary: string }
);

export type ExtractionAttemptRecord = {
  extractionAttemptId: string;
  extractionMode: ExtractionMode;
  providerName: string;
  modelName: string | null;
  attemptOutcome: "succeeded" | "failed";
  errorCategory: ExtractionErrorCategory | null;
  errorSummary: string | null;
  storedProposal: StoredProposal | null;
  rawProviderResponseExcerpt: string | null;
  requestedByUserId: string | null;
  startedAt: string;
  completedAt: string;
};
