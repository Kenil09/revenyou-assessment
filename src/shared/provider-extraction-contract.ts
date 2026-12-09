/**
 * The contract every extraction provider must return, before server validation.
 * The live adapter sends this as a JSON schema to the model; the extraction module
 * validates provider output against it. One definition, two uses.
 */
import { z } from "zod";

function createProviderFieldSchema<ValueSchema extends z.ZodType>(valueSchema: ValueSchema) {
  return z.strictObject({
    value: valueSchema.nullable(),
    excerpt: z.string().nullable(),
  });
}

export const providerExtractionResponseSchema = z.strictObject({
  supplier_name: createProviderFieldSchema(z.string()),
  invoice_reference: createProviderFieldSchema(z.string()),
  currency_code: createProviderFieldSchema(z.string()),
  total_payable_minor_units: createProviderFieldSchema(z.number().int()),
  due_date: createProviderFieldSchema(z.string()),
});

export type ProviderExtractionResponse = z.infer<typeof providerExtractionResponseSchema>;
