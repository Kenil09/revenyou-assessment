import type { ExtractionErrorCategory, ExtractionMode } from "@/shared/invoice-item-status";

/**
 * What a provider returns. Providers never validate or interpret fields: they return
 * the raw text, and the extraction module validates it the same way for every mode.
 * A provider failure (timeout, HTTP error, missing key) is distinct from a valid
 * response that says a field is missing (`value: null`).
 */
export type ProviderExtractionOutcome =
  | { outcomeKind: "responded"; rawResponseText: string; modelName: string | null }
  | {
      outcomeKind: "failed";
      errorCategory: Extract<
        ExtractionErrorCategory,
        "timeout" | "provider_error" | "no_fixture" | "configuration_error"
      >;
      errorSummary: string;
      rawResponseText: string | null;
    };

export interface InvoiceExtractionProvider {
  readonly extractionMode: ExtractionMode;
  readonly providerName: string;
  readonly modelName: string | null;
  extractInvoiceFields(sourceText: string): Promise<ProviderExtractionOutcome>;
}
