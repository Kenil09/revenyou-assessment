import { describe, expect, it } from "vitest";

import { validateProviderResponseAgainstSource } from "@/modules/extraction/validate-provider-response-against-source";

const completeSourceText = [
  "Supplier: Northstar Office Supplies",
  "Invoice: NS-501",
  "Total payable: AED 125.40",
  "Due: 2027-01-15",
].join("\n");

function buildProviderResponse(fieldOverrides: Record<string, unknown> = {}) {
  return {
    supplier_name: {
      value: "Northstar Office Supplies",
      excerpt: "Supplier: Northstar Office Supplies",
    },
    invoice_reference: { value: "NS-501", excerpt: "Invoice: NS-501" },
    currency_code: { value: "AED", excerpt: "Total payable: AED 125.40" },
    total_payable_minor_units: { value: 12540, excerpt: "Total payable: AED 125.40" },
    due_date: { value: "2027-01-15", excerpt: "Due: 2027-01-15" },
    ...fieldOverrides,
  };
}

function validate(providerResponse: unknown, sourceText = completeSourceText) {
  return validateProviderResponseAgainstSource(JSON.stringify(providerResponse), sourceText);
}

describe("validateProviderResponseAgainstSource", () => {
  it("accepts a complete response and marks every excerpt as verified", () => {
    const validationResult = validate(buildProviderResponse());
    expect(validationResult.isValidProposal).toBe(true);
    if (!validationResult.isValidProposal) return;
    const { storedProposal } = validationResult;
    expect(storedProposal.total_payable_minor_units.proposed_value).toBe(12540);
    expect(storedProposal.due_date.proposed_value).toBe("2027-01-15");
    for (const proposedField of Object.values(storedProposal)) {
      expect(proposedField.evidence_status).toBe("verified");
      expect(proposedField.warning_codes).toEqual([]);
    }
  });

  it("returns malformed_output for text that is not JSON", () => {
    const validationResult = validateProviderResponseAgainstSource(
      '{"supplier_name": {"value": "Nor',
      completeSourceText,
    );
    expect(validationResult).toMatchObject({
      isValidProposal: false,
      errorCategory: "malformed_output",
    });
  });

  it("returns schema_invalid for an unexpected field name", () => {
    const validationResult = validate({ ...buildProviderResponse(), approve_item: true });
    expect(validationResult).toMatchObject({
      isValidProposal: false,
      errorCategory: "schema_invalid",
    });
  });

  it("returns schema_invalid for a missing field", () => {
    const responseWithoutDueDate: Record<string, unknown> = { ...buildProviderResponse() };
    delete responseWithoutDueDate.due_date;
    expect(validate(responseWithoutDueDate)).toMatchObject({
      isValidProposal: false,
      errorCategory: "schema_invalid",
    });
  });

  it("returns schema_invalid when the total is a decimal string instead of minor units", () => {
    const validationResult = validate(
      buildProviderResponse({
        total_payable_minor_units: { value: "125.40", excerpt: "AED 125.40" },
      }),
    );
    expect(validationResult).toMatchObject({
      isValidProposal: false,
      errorCategory: "schema_invalid",
    });
  });

  it("returns schema_invalid for a negative total, a lowercase currency or an impossible date", () => {
    for (const invalidOverride of [
      { total_payable_minor_units: { value: -1, excerpt: "Total payable: AED 125.40" } },
      { currency_code: { value: "aed", excerpt: "AED" } },
      { due_date: { value: "2027-02-30", excerpt: "Due: 2027-01-15" } },
    ]) {
      expect(validate(buildProviderResponse(invalidOverride))).toMatchObject({
        isValidProposal: false,
        errorCategory: "schema_invalid",
      });
    }
  });

  it("treats a null value as missing information, not an error", () => {
    const validationResult = validate(
      buildProviderResponse({ due_date: { value: null, excerpt: null } }),
    );
    expect(validationResult.isValidProposal).toBe(true);
    if (!validationResult.isValidProposal) return;
    expect(validationResult.storedProposal.due_date).toEqual({
      proposed_value: null,
      evidence_excerpt: null,
      evidence_status: "not_needed",
      warning_codes: [],
    });
  });

  it("withholds an excerpt that does not occur in this source and flags it as unsupported", () => {
    const validationResult = validate(
      buildProviderResponse({
        supplier_name: { value: "Imaginary Vendor", excerpt: "Supplier: Imaginary Vendor" },
      }),
    );
    expect(validationResult.isValidProposal).toBe(true);
    if (!validationResult.isValidProposal) return;
    expect(validationResult.storedProposal.supplier_name).toMatchObject({
      proposed_value: "Imaginary Vendor",
      evidence_excerpt: null,
      evidence_status: "unsupported",
    });
  });

  it("flags a non-null value without any excerpt as unsupported", () => {
    const validationResult = validate(
      buildProviderResponse({ invoice_reference: { value: "NS-501", excerpt: null } }),
    );
    if (!validationResult.isValidProposal) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.invoice_reference.evidence_status).toBe("unsupported");
  });

  it("warns when a verified excerpt does not support the minor-unit total", () => {
    const validationResult = validate(
      buildProviderResponse({
        total_payable_minor_units: { value: 1254, excerpt: "Total payable: AED 125.40" },
      }),
    );
    if (!validationResult.isValidProposal) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.total_payable_minor_units).toMatchObject({
      evidence_status: "verified",
      warning_codes: ["amount_does_not_match_excerpt"],
    });
  });

  it("warns when a value does not appear in its own excerpt (a valid but misleading excerpt)", () => {
    const validationResult = validate(
      buildProviderResponse({ invoice_reference: { value: "NS-999", excerpt: "Invoice: NS-501" } }),
    );
    if (!validationResult.isValidProposal) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.invoice_reference.warning_codes).toEqual([
      "value_not_found_in_excerpt",
    ]);
  });

  it("verifies excerpts across Windows line endings", () => {
    const windowsSourceText = completeSourceText.replaceAll("\n", "\r\n");
    const validationResult = validate(
      buildProviderResponse({
        supplier_name: {
          value: "Northstar Office Supplies",
          excerpt: "Supplier: Northstar Office Supplies\nInvoice: NS-501",
        },
      }),
      windowsSourceText,
    );
    if (!validationResult.isValidProposal) throw new Error("expected a proposal");
    expect(validationResult.storedProposal.supplier_name.evidence_status).toBe("verified");
  });
});
