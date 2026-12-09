import { describe, expect, it } from "vitest";

import {
  convertFormToApprovableFields,
  convertFormToDraftFields,
  createReviewFormValues,
} from "@/shared/review-form";

const completeFormValues = {
  supplierName: "Northstar Office Supplies",
  invoiceReference: "NS-501",
  currencyCode: "aed",
  totalPayableDecimal: "125.40",
  dueDate: "",
};

describe("review form conversion", () => {
  it("converts complete form values into approvable fields with minor units", () => {
    expect(convertFormToApprovableFields(completeFormValues)).toEqual({
      isConverted: true,
      convertedValues: {
        supplier_name: "Northstar Office Supplies",
        invoice_reference: "NS-501",
        currency_code: "AED",
        total_payable_minor_units: 12540,
        due_date: null,
      },
    });
  });

  it("blocks approval when a required field is missing", () => {
    const approvalCheck = convertFormToApprovableFields({
      ...completeFormValues,
      supplierName: " ",
    });
    expect(approvalCheck.isConverted).toBe(false);
    if (approvalCheck.isConverted) return;
    expect(approvalCheck.fieldMessages.supplierName).toBeDefined();
  });

  it("blocks approval when the total is missing", () => {
    const approvalCheck = convertFormToApprovableFields({
      ...completeFormValues,
      totalPayableDecimal: "",
    });
    expect(approvalCheck.isConverted).toBe(false);
  });

  it("allows saving an incomplete draft", () => {
    expect(
      convertFormToDraftFields({
        ...completeFormValues,
        supplierName: "",
        totalPayableDecimal: "",
      }),
    ).toMatchObject({
      isConverted: true,
      convertedValues: {
        supplier_name: null,
        total_payable_minor_units: null,
        currency_code: "AED",
      },
    });
  });

  it("round-trips proposed values into form text", () => {
    expect(
      createReviewFormValues({
        supplier_name: "Harbor Tools",
        invoice_reference: "HT-204",
        currency_code: "USD",
        total_payable_minor_units: 8800,
        due_date: null,
      }),
    ).toEqual({
      supplierName: "Harbor Tools",
      invoiceReference: "HT-204",
      currencyCode: "USD",
      totalPayableDecimal: "88.00",
      dueDate: "",
    });
  });
});
