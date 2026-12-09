import { describe, expect, it } from "vitest";

import { createFixtureExtractionProvider } from "@/integrations/fixture/fixture-extraction-provider";
import { knownFixtureDocuments } from "@/integrations/fixture/fixture-responses";
import { validateProviderResponseAgainstSource } from "@/modules/extraction/validate-provider-response-against-source";

const fixtureProvider = createFixtureExtractionProvider();

async function extractAndValidate(sourceText: string) {
  const providerOutcome = await fixtureProvider.extractInvoiceFields(sourceText);
  if (providerOutcome.outcomeKind === "failed") {
    return { providerOutcome, validationResult: null };
  }
  return {
    providerOutcome,
    validationResult: validateProviderResponseAgainstSource(
      providerOutcome.rawResponseText,
      sourceText,
    ),
  };
}

function getFixtureSourceText(fixtureName: string): string {
  const fixtureDocument = knownFixtureDocuments.find(
    (knownDocument) => knownDocument.fixtureName === fixtureName,
  );
  if (fixtureDocument === undefined) throw new Error(`Unknown fixture ${fixtureName}`);
  return fixtureDocument.sourceText;
}

describe("fixture extraction provider", () => {
  it("North / complete produces 12540 minor units and a due date", async () => {
    const { validationResult } = await extractAndValidate(getFixtureSourceText("north-complete"));
    if (validationResult?.isValidProposal !== true) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.total_payable_minor_units.proposed_value).toBe(12540);
    expect(validationResult.storedProposal.due_date.proposed_value).toBe("2027-01-15");
  });

  it("South / missing due date produces 8800 minor units and a null due date", async () => {
    const { validationResult } = await extractAndValidate(
      getFixtureSourceText("south-missing-due-date"),
    );
    if (validationResult?.isValidProposal !== true) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.total_payable_minor_units.proposed_value).toBe(8800);
    expect(validationResult.storedProposal.due_date.proposed_value).toBeNull();
  });

  it("matches example documents regardless of line endings and surrounding whitespace", async () => {
    const pastedText = `\r\n  ${getFixtureSourceText("north-complete").replaceAll("\n", "\r\n")}  \r\n`;
    const { providerOutcome } = await extractAndValidate(pastedText);
    expect(providerOutcome.outcomeKind).toBe("responded");
  });

  it("is deterministic", async () => {
    const sourceText = getFixtureSourceText("north-instruction-in-source");
    const firstOutcome = await fixtureProvider.extractInvoiceFields(sourceText);
    const secondOutcome = await fixtureProvider.extractInvoiceFields(sourceText);
    expect(secondOutcome).toEqual(firstOutcome);
  });

  it("simulates a timeout", async () => {
    const { providerOutcome } = await extractAndValidate("Invoice text\n#simulate:timeout");
    expect(providerOutcome).toMatchObject({ outcomeKind: "failed", errorCategory: "timeout" });
  });

  it("simulates malformed output that fails validation", async () => {
    const { validationResult } = await extractAndValidate(
      "Invoice text\n#simulate:malformed-output",
    );
    expect(validationResult).toMatchObject({
      isValidProposal: false,
      errorCategory: "malformed_output",
    });
  });

  it("reports unknown text as no_fixture instead of inventing fields", async () => {
    const { providerOutcome } = await extractAndValidate("Supplier: Someone New\nInvoice: X-1");
    expect(providerOutcome).toMatchObject({ outcomeKind: "failed", errorCategory: "no_fixture" });
  });
});
