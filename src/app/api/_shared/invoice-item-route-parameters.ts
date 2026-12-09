import "server-only";

import { z } from "zod";

import { ApplicationError } from "@/lib/errors/application-error";

/** A malformed id can never match a visible item, so it is reported as not found. */
export async function readInvoiceItemIdParameter(routeContext: {
  params: Promise<{ invoiceItemId: string }>;
}): Promise<string> {
  const { invoiceItemId } = await routeContext.params;
  if (!z.uuid().safeParse(invoiceItemId).success) {
    throw new ApplicationError("ITEM_NOT_FOUND");
  }
  return invoiceItemId;
}
