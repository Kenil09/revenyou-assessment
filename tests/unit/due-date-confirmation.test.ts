import { describe, expect, it } from "vitest";

import { listUnambiguousDatesInText } from "@/modules/extraction/extraction.helpers";
import { validateProviderResponseAgainstSource } from "@/modules/extraction/validate-provider-response-against-source";

function proposeDueDate(sourceDueDateLine: string, proposedDueDate: string, excerpt?: string) {
  const sourceText = [
    "Supplier: Delta Fasteners LLC",
    "Invoice: DF-88/B",
    "Total payable: AED 945.00",
    sourceDueDateLine,
  ].join("\n");
  const providerResponse = {
    supplier_name: { value: "Delta Fasteners LLC", excerpt: "Supplier: Delta Fasteners LLC" },
    invoice_reference: { value: "DF-88/B", excerpt: "Invoice: DF-88/B" },
    currency_code: { value: "AED", excerpt: "Total payable: AED 945.00" },
    total_payable_minor_units: { value: 94500, excerpt: "Total payable: AED 945.00" },
    due_date: { value: proposedDueDate, excerpt: excerpt ?? sourceDueDateLine },
  };
  const validationResult = validateProviderResponseAgainstSource(
    JSON.stringify(providerResponse),
    sourceText,
  );
  if (!validationResult.isValidProposal) throw new Error("expected a proposal");
  return validationResult.storedProposal.due_date;
}

describe("due date confirmation", () => {
  it("leaves an ambiguous date (03/04/2027) blank, even when the model guessed one", () => {
    expect(proposeDueDate("Due: 03/04/2027", "2027-04-03")).toEqual({
      proposed_value: null,
      evidence_excerpt: "Due: 03/04/2027",
      evidence_status: "verified",
      warning_codes: ["due_date_left_blank"],
    });
    // The other reading is refused too: the text doesn't settle it either way.
    expect(proposeDueDate("Due: 03/04/2027", "2027-03-04").proposed_value).toBeNull();
  });

  it.each([
    ["Due: 2027-01-15", "2027-01-15"],
    ["Due: 15/01/2027", "2027-01-15"],
    ["Due: 01/15/2027", "2027-01-15"],
    ["Due: 05/05/2027", "2027-05-05"],
    ["Payment due by 15 Jan 2027", "2027-01-15"],
    ["Due on the 15th of January 2027", "2027-01-15"],
    ["Due: January 15th, 2027", "2027-01-15"],
  ])("keeps an unambiguous date: %s", (sourceDueDateLine, proposedDueDate) => {
    expect(proposeDueDate(sourceDueDateLine, proposedDueDate)).toMatchObject({
      proposed_value: proposedDueDate,
      warning_codes: [],
    });
  });

  it("leaves the date blank when the model's date differs from an unambiguous source date", () => {
    expect(proposeDueDate("Due: 15/01/2027", "2027-01-16")).toMatchObject({
      proposed_value: null,
      warning_codes: ["due_date_left_blank"],
    });
  });

  it("leaves the date blank when its excerpt isn't in the source", () => {
    expect(proposeDueDate("Due: 2027-01-15", "2027-01-15", "Due: 2027-01-15 (paid)")).toMatchObject(
      {
        proposed_value: null,
        evidence_status: "unsupported",
        warning_codes: ["due_date_left_blank"],
      },
    );
  });

  it("keeps a missing due date as missing, with no warning", () => {
    const sourceText = "Supplier: Harbor Tools\nInvoice: HT-204\nTotal payable: USD 88.00";
    const validationResult = validateProviderResponseAgainstSource(
      JSON.stringify({
        supplier_name: { value: "Harbor Tools", excerpt: "Supplier: Harbor Tools" },
        invoice_reference: { value: "HT-204", excerpt: "Invoice: HT-204" },
        currency_code: { value: "USD", excerpt: "Total payable: USD 88.00" },
        total_payable_minor_units: { value: 8800, excerpt: "Total payable: USD 88.00" },
        due_date: { value: null, excerpt: null },
      }),
      sourceText,
    );
    if (!validationResult.isValidProposal) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.due_date.warning_codes).toEqual([]);
  });
});

describe("listUnambiguousDatesInText", () => {
  it("finds no date in ambiguous or relative text", () => {
    expect(listUnambiguousDatesInText("Due: 03/04/2027")).toEqual(new Set());
    expect(listUnambiguousDatesInText("Due next Friday")).toEqual(new Set());
    expect(listUnambiguousDatesInText("Due: 31/02/2027")).toEqual(new Set());
  });
});
