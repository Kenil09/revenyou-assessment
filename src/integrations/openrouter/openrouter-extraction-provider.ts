import "server-only";

import OpenAI, { APIConnectionTimeoutError, APIError, APIUserAbortError } from "openai";
import { z } from "zod";

import { providerExtractionResponseSchema } from "@/shared/provider-extraction-contract";

import type {
  InvoiceExtractionProvider,
  ProviderExtractionOutcome,
} from "../invoice-extraction-provider";

import { buildExtractionMessages } from "./extraction-prompt";

export const openRouterBaseUrl = "https://openrouter.ai/api/v1";

export type OpenRouterProviderSettings = {
  openRouterApiKey: string;
  openRouterModel: string;
  extractionTimeoutMilliseconds: number;
  /** Defaults to OpenRouter; tests point this at a local stub server. */
  apiBaseUrl?: string;
};

/** JSON schema sent to the model, generated from the same zod contract we validate with. */
function buildResponseJsonSchema(): Record<string, unknown> {
  const responseJsonSchema: Record<string, unknown> = {
    ...z.toJSONSchema(providerExtractionResponseSchema),
  };
  // The `$schema` dialect URI is not part of the schema itself; providers reject it.
  delete responseJsonSchema.$schema;
  return responseJsonSchema;
}

/**
 * Live provider: OpenRouter's OpenAI-compatible API through the official `openai`
 * SDK, so the model can be swapped with OPENROUTER_MODEL. One attempt per call
 * (no SDK retries): a reviewer decides whether to retry.
 */
export function createOpenRouterExtractionProvider(
  providerSettings: OpenRouterProviderSettings,
): InvoiceExtractionProvider {
  return {
    extractionMode: "live",
    providerName: "openrouter",
    modelName: providerSettings.openRouterModel,
    extractInvoiceFields: (sourceText) => requestInvoiceFields(providerSettings, sourceText),
  };
}

async function requestInvoiceFields(
  providerSettings: OpenRouterProviderSettings,
  sourceText: string,
): Promise<ProviderExtractionOutcome> {
  if (providerSettings.openRouterApiKey.length === 0) {
    return {
      outcomeKind: "failed",
      errorCategory: "configuration_error",
      errorSummary: "Live mode needs OPENROUTER_API_KEY. Set it in .env.local and restart.",
      rawResponseText: null,
    };
  }

  const openRouterClient = new OpenAI({
    apiKey: providerSettings.openRouterApiKey,
    baseURL: providerSettings.apiBaseUrl ?? openRouterBaseUrl,
    timeout: providerSettings.extractionTimeoutMilliseconds,
    maxRetries: 0,
    defaultHeaders: { "X-Title": "AI Intake & Review Desk (local)" },
  });

  try {
    const chatCompletion = await openRouterClient.chat.completions.create(
      {
        model: providerSettings.openRouterModel,
        temperature: 0,
        messages: buildExtractionMessages(sourceText),
        response_format: {
          type: "json_schema",
          json_schema: { name: "invoice_fields", strict: true, schema: buildResponseJsonSchema() },
        },
      },
      { signal: AbortSignal.timeout(providerSettings.extractionTimeoutMilliseconds) },
    );

    const firstChoiceMessage = chatCompletion.choices[0]?.message;
    if (firstChoiceMessage?.refusal) {
      return {
        outcomeKind: "failed",
        errorCategory: "provider_error",
        errorSummary: "The model refused to extract fields from this text.",
        rawResponseText: firstChoiceMessage.refusal,
      };
    }
    return {
      outcomeKind: "responded",
      rawResponseText: firstChoiceMessage?.content ?? "",
      modelName: chatCompletion.model,
    };
  } catch (providerError) {
    return translateProviderError(providerError);
  }
}

/** Maps SDK errors to safe categories; raw provider messages never reach users. */
function translateProviderError(providerError: unknown): ProviderExtractionOutcome {
  const isTimeout =
    providerError instanceof APIConnectionTimeoutError ||
    providerError instanceof APIUserAbortError ||
    (providerError instanceof Error &&
      (providerError.name === "TimeoutError" || providerError.name === "AbortError"));
  if (isTimeout) {
    return {
      outcomeKind: "failed",
      errorCategory: "timeout",
      errorSummary: "The provider did not respond within the time limit.",
      rawResponseText: null,
    };
  }
  if (providerError instanceof APIError && providerError.status !== undefined) {
    return {
      outcomeKind: "failed",
      errorCategory: "provider_error",
      errorSummary: `The provider returned HTTP ${providerError.status}.`,
      rawResponseText: null,
    };
  }
  return {
    outcomeKind: "failed",
    errorCategory: "provider_error",
    errorSummary: "The provider could not be reached.",
    rawResponseText: null,
  };
}
