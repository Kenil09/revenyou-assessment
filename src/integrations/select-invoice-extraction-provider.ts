import "server-only";

import type { ServerEnvironment } from "@/config/environment";

import { createFixtureExtractionProvider } from "./fixture/fixture-extraction-provider";
import type { InvoiceExtractionProvider } from "./invoice-extraction-provider";
import { createOpenRouterExtractionProvider } from "./openrouter/openrouter-extraction-provider";

/** Picks the provider from EXTRACTION_MODE. Both share the same validation path. */
export function selectInvoiceExtractionProvider(
  serverEnvironment: ServerEnvironment,
): InvoiceExtractionProvider {
  if (serverEnvironment.extractionMode === "live") {
    return createOpenRouterExtractionProvider({
      openRouterApiKey: serverEnvironment.openRouterApiKey,
      openRouterModel: serverEnvironment.openRouterModel,
      extractionTimeoutMilliseconds: serverEnvironment.extractionTimeoutMilliseconds,
    });
  }
  return createFixtureExtractionProvider();
}
