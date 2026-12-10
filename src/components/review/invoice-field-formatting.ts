import type {
  ApprovableInvoiceFields,
  InvoiceFieldName,
  ProposalWarningCode,
} from "@/shared/invoice-fields";
import { formatMinorUnitsAsDecimal } from "@/shared/money";

export const proposalWarningLabels: Record<ProposalWarningCode, string> = {
  value_not_found_in_excerpt: "Value does not appear in its excerpt — check it",
  amount_does_not_match_excerpt: "Amount does not match the excerpt — check minor units",
  unknown_currency_minor_units: "Unknown currency: minor units assumed to be 2 decimals",
  due_date_left_blank:
    "The invoice's date is ambiguous or couldn't be confirmed, so it was left blank. Enter it from the source.",
};

/** Human-readable value of one field; null shows as an em dash. */
export function formatInvoiceFieldValue(
  invoiceFieldName: InvoiceFieldName,
  fieldValue: unknown,
  currencyCode: string | null,
): string {
  if (fieldValue === null || fieldValue === undefined || fieldValue === "") {
    return "—";
  }
  if (invoiceFieldName === "total_payable_minor_units" && typeof fieldValue === "number") {
    const decimalAmount = formatMinorUnitsAsDecimal(fieldValue, currencyCode ?? "");
    return `${currencyCode ?? ""} ${decimalAmount} (${String(fieldValue)} minor units)`.trim();
  }
  return typeof fieldValue === "string" || typeof fieldValue === "number"
    ? String(fieldValue)
    : JSON.stringify(fieldValue);
}

export function formatFinalFieldValue(
  invoiceFieldName: InvoiceFieldName,
  finalFieldValues: ApprovableInvoiceFields,
): string {
  return formatInvoiceFieldValue(
    invoiceFieldName,
    finalFieldValues[invoiceFieldName],
    finalFieldValues.currency_code,
  );
}

export function formatUtcTimestamp(isoTimestamp: string): string {
  return `${new Date(isoTimestamp).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "UTC",
  })} UTC`;
}
