/**
 * The five invoice fields and their rules. Client-safe and shared by the API
 * contracts, the extraction validator, the review module and the UI, so each rule
 * is written once. The database repeats the approval rules in
 * `internal.list_unapprovable_invoice_fields`.
 */
import { z } from "zod";

import { reviewLimits } from "@/config";

export const invoiceFieldNames = [
  "supplier_name",
  "invoice_reference",
  "currency_code",
  "total_payable_minor_units",
  "due_date",
] as const;

export type InvoiceFieldName = (typeof invoiceFieldNames)[number];

export const requiredInvoiceFieldNames = [
  "supplier_name",
  "invoice_reference",
  "currency_code",
  "total_payable_minor_units",
] as const satisfies readonly InvoiceFieldName[];

export const invoiceFieldLabels: Record<InvoiceFieldName, string> = {
  supplier_name: "Supplier",
  invoice_reference: "Invoice reference",
  currency_code: "Currency",
  total_payable_minor_units: "Total payable",
  due_date: "Due date",
};

export function isValidIsoCalendarDate(candidateDateText: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidateDateText)) {
    return false;
  }
  const parsedDate = new Date(`${candidateDateText}T00:00:00Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === candidateDateText
  );
}

export const supplierNameSchema = z
  .string()
  .trim()
  .min(1, "Supplier is required.")
  .max(reviewLimits.maximumTextFieldLength);

export const invoiceReferenceSchema = z
  .string()
  .trim()
  .min(1, "Invoice reference is required.")
  .max(reviewLimits.maximumTextFieldLength);

export const currencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "Use a three-letter uppercase currency code, such as AED or USD.");

export const totalPayableMinorUnitsSchema = z
  .number()
  .int("Total payable must be a whole number of minor units.")
  .nonnegative("Total payable cannot be negative.")
  .max(Number.MAX_SAFE_INTEGER);

export const dueDateSchema = z
  .string()
  .refine(isValidIsoCalendarDate, "Use a real date in YYYY-MM-DD format.");

/** Values a reviewer may approve: every required field present and valid. */
export const approvableInvoiceFieldsSchema = z.strictObject({
  supplier_name: supplierNameSchema,
  invoice_reference: invoiceReferenceSchema,
  currency_code: currencyCodeSchema,
  total_payable_minor_units: totalPayableMinorUnitsSchema,
  due_date: dueDateSchema.nullable(),
});

export type ApprovableInvoiceFields = z.infer<typeof approvableInvoiceFieldsSchema>;

/** Work-in-progress corrections: any field may still be empty. */
export const draftInvoiceFieldsSchema = z.strictObject({
  supplier_name: z.string().max(reviewLimits.maximumTextFieldLength).nullable(),
  invoice_reference: z.string().max(reviewLimits.maximumTextFieldLength).nullable(),
  currency_code: z.string().max(3).nullable(),
  total_payable_minor_units: totalPayableMinorUnitsSchema.nullable(),
  due_date: dueDateSchema.nullable(),
});

export type DraftInvoiceFields = z.infer<typeof draftInvoiceFieldsSchema>;

export const emptyDraftInvoiceFields: DraftInvoiceFields = {
  supplier_name: null,
  invoice_reference: null,
  currency_code: null,
  total_payable_minor_units: null,
  due_date: null,
};

/**
 * Evidence status of one proposed value after server-side validation:
 *  - verified:     the excerpt occurs verbatim in this item's source text
 *  - unsupported:  an excerpt was missing or not found; it is withheld from the UI
 *  - not_needed:   the value is null, so no evidence applies
 */
export const evidenceStatuses = ["verified", "unsupported", "not_needed"] as const;
export type EvidenceStatus = (typeof evidenceStatuses)[number];

export const proposalWarningCodes = [
  "value_not_found_in_excerpt",
  "amount_does_not_match_excerpt",
  "unknown_currency_minor_units",
  "due_date_left_blank",
] as const;
export type ProposalWarningCode = (typeof proposalWarningCodes)[number];

function createProposedFieldSchema<ValueSchema extends z.ZodType>(valueSchema: ValueSchema) {
  return z.strictObject({
    proposed_value: valueSchema.nullable(),
    evidence_excerpt: z.string().nullable(),
    evidence_status: z.enum(evidenceStatuses),
    warning_codes: z.array(z.enum(proposalWarningCodes)),
  });
}

/** A validated AI proposal as stored on `extraction_attempts.proposed_field_values`. */
export const storedProposalSchema = z.strictObject({
  supplier_name: createProposedFieldSchema(z.string()),
  invoice_reference: createProposedFieldSchema(z.string()),
  currency_code: createProposedFieldSchema(currencyCodeSchema),
  total_payable_minor_units: createProposedFieldSchema(totalPayableMinorUnitsSchema),
  due_date: createProposedFieldSchema(dueDateSchema),
});

export type StoredProposal = z.infer<typeof storedProposalSchema>;
export type ProposedFieldWithEvidence = StoredProposal[InvoiceFieldName];

/** Takes the proposed values out of a proposal, e.g. to pre-fill the review form. */
export function extractProposedValues(storedProposal: StoredProposal): DraftInvoiceFields {
  return {
    supplier_name: storedProposal.supplier_name.proposed_value,
    invoice_reference: storedProposal.invoice_reference.proposed_value,
    currency_code: storedProposal.currency_code.proposed_value,
    total_payable_minor_units: storedProposal.total_payable_minor_units.proposed_value,
    due_date: storedProposal.due_date.proposed_value,
  };
}
