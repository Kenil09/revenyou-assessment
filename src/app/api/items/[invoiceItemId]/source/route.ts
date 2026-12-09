import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";
import { getInvoiceItemWithSource } from "@/modules/intake";

import { authenticateApiRequest } from "../../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../../_shared/invoice-item-route-parameters";
import type { InvoiceSourceResponseData } from "../contract";

/** The original, immutable source text. Items the caller may not read return 404. */
export const GET = handleApiRequest(
  "getInvoiceSource",
  async (
    incomingRequest,
    requestId,
    routeContext: RouteContext<"/api/items/[invoiceItemId]/source">,
  ) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);

    const invoiceItem = await getInvoiceItemWithSource(
      workflowDependencies.userDatabaseClient,
      invoiceItemId,
    );
    const responseData: InvoiceSourceResponseData = {
      sourceText: invoiceItem.source.sourceText,
      sourceCharacterCount: invoiceItem.source.sourceCharacterCount,
      sourceSha256Hex: invoiceItem.source.sourceSha256Hex,
      originalFileName: invoiceItem.source.originalFileName,
      createdAt: invoiceItem.source.createdAt,
    };
    return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
  },
);
