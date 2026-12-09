import type {
  InvoiceExtractionProvider,
  ProviderExtractionOutcome,
} from "../invoice-extraction-provider";

import {
  fixtureSimulationMarkers,
  knownFixtureDocuments,
  malformedFixtureResponseText,
  schemaInvalidFixtureResponseText,
  unsupportedEvidenceFixtureResponseText,
} from "./fixture-responses";

/** Comparison key that ignores line endings, surrounding spaces and blank lines. */
export function normalizeTextForFixtureMatching(sourceText: string): string {
  return sourceText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((sourceLine) => sourceLine.trim())
    .filter((sourceLine) => sourceLine.length > 0)
    .join("\n");
}

const knownResponsesByNormalizedText = new Map(
  knownFixtureDocuments.map((fixtureDocument) => [
    normalizeTextForFixtureMatching(fixtureDocument.sourceText),
    fixtureDocument.rawResponseText,
  ]),
);

/**
 * Deterministic provider for local runs and tests. Needs no API key. Returns known
 * responses for the example documents and simulates failures on request.
 */
export function createFixtureExtractionProvider(): InvoiceExtractionProvider {
  return {
    extractionMode: "fixture",
    providerName: "fixture",
    modelName: null,
    extractInvoiceFields: (sourceText) => Promise.resolve(findFixtureOutcome(sourceText)),
  };
}

function findFixtureOutcome(sourceText: string): ProviderExtractionOutcome {
  if (sourceText.includes(fixtureSimulationMarkers.timeout)) {
    return {
      outcomeKind: "failed",
      errorCategory: "timeout",
      errorSummary: "Simulated provider timeout (fixture mode).",
      rawResponseText: null,
    };
  }
  if (sourceText.includes(fixtureSimulationMarkers.providerError)) {
    return {
      outcomeKind: "failed",
      errorCategory: "provider_error",
      errorSummary: "Simulated provider error (fixture mode).",
      rawResponseText: null,
    };
  }
  if (sourceText.includes(fixtureSimulationMarkers.malformedOutput)) {
    return {
      outcomeKind: "responded",
      rawResponseText: malformedFixtureResponseText,
      modelName: null,
    };
  }
  if (sourceText.includes(fixtureSimulationMarkers.schemaInvalid)) {
    return {
      outcomeKind: "responded",
      rawResponseText: schemaInvalidFixtureResponseText,
      modelName: null,
    };
  }
  if (sourceText.includes(fixtureSimulationMarkers.unsupportedEvidence)) {
    return {
      outcomeKind: "responded",
      rawResponseText: unsupportedEvidenceFixtureResponseText,
      modelName: null,
    };
  }

  const knownResponseText = knownResponsesByNormalizedText.get(
    normalizeTextForFixtureMatching(sourceText),
  );
  if (knownResponseText === undefined) {
    return {
      outcomeKind: "failed",
      errorCategory: "no_fixture",
      errorSummary:
        "Fixture mode has no response for this text. Use an example document, a #simulate marker, manual review, or live mode.",
      rawResponseText: null,
    };
  }
  return { outcomeKind: "responded", rawResponseText: knownResponseText, modelName: null };
}
