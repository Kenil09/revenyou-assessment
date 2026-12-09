/**
 * The reviewer form works with text inputs (e.g. "125.40"). These helpers turn the
 * form values into the typed field values the API accepts, using the same zod
 * rules as the server. Client-safe.
 */
import { z } from "zod";

import { reviewLimits } from "@/config";

import { approvableInvoiceFieldsSchema, draftInvoiceFieldsSchema } from "./invoice-fields";
import type { ApprovableInvoiceFields, DraftInvoiceFields } from "./invoice-fields";
import { convertDecimalAmountToMinorUnits, formatMinorUnitsAsDecimal } from "./money";

export const reviewFieldsFormSchema = z.object({
  supplierName: z.string().max(reviewLimits.maximumTextFieldLength),
  invoiceReference: z.string().max(reviewLimits.maximumTextFieldLength),
  currencyCode: z
    .string()
    .trim()
    .refine(
      (currencyText) => currencyText === "" || /^[A-Za-z]{3}$/.test(currencyText),
      "Use a three-letter currency code, such as AED.",
    ),
  totalPayableDecimal: z
    .string()
    .trim()
    .refine(
      (amountText) => amountText === "" || /^\d[\d,]*(\.\d+)?$/.test(amountText),
      "Enter an amount such as 125.40.",
    ),
  dueDate: z.string().trim(),
});

export type ReviewFieldsFormValues = z.infer<typeof reviewFieldsFormSchema>;

function emptyTextToNull(formText: string): string | null {
  const trimmedText = formText.trim();
  return trimmedText.length === 0 ? null : trimmedText;
}

export function createReviewFormValues(fieldValues: DraftInvoiceFields): ReviewFieldsFormValues {
  return {
    supplierName: fieldValues.supplier_name ?? "",
    invoiceReference: fieldValues.invoice_reference ?? "",
    currencyCode: fieldValues.currency_code ?? "",
    totalPayableDecimal:
      fieldValues.total_payable_minor_units === null
        ? ""
        : formatMinorUnitsAsDecimal(
            fieldValues.total_payable_minor_units,
            fieldValues.currency_code ?? "",
          ),
    dueDate: fieldValues.due_date ?? "",
  };
}

type ConversionResult<ConvertedValues> =
  | { isConverted: true; convertedValues: ConvertedValues }
  | { isConverted: false; fieldMessages: Partial<Record<keyof ReviewFieldsFormValues, string>> };

function convertTotalPayable(formValues: ReviewFieldsFormValues): number | null | "invalid" {
  const amountText = emptyTextToNull(formValues.totalPayableDecimal);
  if (amountText === null) {
    return null;
  }
  return (
    convertDecimalAmountToMinorUnits(amountText, formValues.currencyCode.trim().toUpperCase()) ??
    "invalid"
  );
}

const formFieldNameByInvoiceField = {
  supplier_name: "supplierName",
  invoice_reference: "invoiceReference",
  currency_code: "currencyCode",
  total_payable_minor_units: "totalPayableDecimal",
  due_date: "dueDate",
} as const;

function collectFieldMessages(
  validationIssues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<keyof ReviewFieldsFormValues, string>> {
  const fieldMessages: Partial<Record<keyof ReviewFieldsFormValues, string>> = {};
  for (const validationIssue of validationIssues) {
    const invoiceFieldName = String(validationIssue.path[0]);
    if (invoiceFieldName in formFieldNameByInvoiceField) {
      const formFieldName =
        formFieldNameByInvoiceField[invoiceFieldName as keyof typeof formFieldNameByInvoiceField];
      fieldMessages[formFieldName] ??= validationIssue.message;
    }
  }
  return fieldMessages;
}

const tooManyDecimalsMessage = "Too many decimal places for this currency.";

/** Corrections may be incomplete: empty fields are saved as null. */
export function convertFormToDraftFields(
  formValues: ReviewFieldsFormValues,
): ConversionResult<DraftInvoiceFields> {
  const totalPayableMinorUnits = convertTotalPayable(formValues);
  if (totalPayableMinorUnits === "invalid") {
    return { isConverted: false, fieldMessages: { totalPayableDecimal: tooManyDecimalsMessage } };
  }
  const parseResult = draftInvoiceFieldsSchema.safeParse({
    supplier_name: emptyTextToNull(formValues.supplierName),
    invoice_reference: emptyTextToNull(formValues.invoiceReference),
    currency_code: emptyTextToNull(formValues.currencyCode)?.toUpperCase() ?? null,
    total_payable_minor_units: totalPayableMinorUnits,
    due_date: emptyTextToNull(formValues.dueDate),
  });
  return parseResult.success
    ? { isConverted: true, convertedValues: parseResult.data }
    : { isConverted: false, fieldMessages: collectFieldMessages(parseResult.error.issues) };
}

/** Approval needs supplier, reference, currency and total; due date may be empty. */
export function convertFormToApprovableFields(
  formValues: ReviewFieldsFormValues,
): ConversionResult<ApprovableInvoiceFields> {
  const totalPayableMinorUnits = convertTotalPayable(formValues);
  if (totalPayableMinorUnits === "invalid") {
    return { isConverted: false, fieldMessages: { totalPayableDecimal: tooManyDecimalsMessage } };
  }
  const parseResult = approvableInvoiceFieldsSchema.safeParse({
    supplier_name: formValues.supplierName,
    invoice_reference: formValues.invoiceReference,
    currency_code: formValues.currencyCode.trim().toUpperCase(),
    total_payable_minor_units: totalPayableMinorUnits ?? undefined,
    due_date: emptyTextToNull(formValues.dueDate),
  });
  if (parseResult.success) {
    return { isConverted: true, convertedValues: parseResult.data };
  }
  const fieldMessages = collectFieldMessages(parseResult.error.issues);
  if (totalPayableMinorUnits === null) {
    fieldMessages.totalPayableDecimal = "Total payable is required to approve.";
  }
  return { isConverted: false, fieldMessages };
}
