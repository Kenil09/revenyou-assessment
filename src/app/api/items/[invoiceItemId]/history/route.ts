import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";
import { getItemHistory } from "@/workflows/get-item-history";

import { authenticateApiRequest } from "../../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../../_shared/invoice-item-route-parameters";
import { mapAuditEventToResponse, mapExtractionAttemptToResponse } from "../map-item-review-view";

import type { ItemHistoryResponseData } from "./contract";

/** Extraction attempts and audit events. Items the caller may not read return 404. */
export const GET = handleApiRequest(
  "getItemHistory",
  async (
    incomingRequest,
    requestId,
    routeContext: RouteContext<"/api/items/[invoiceItemId]/history">,
  ) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);

    const itemHistory = await getItemHistory(workflowDependencies, invoiceItemId);
    const responseData: ItemHistoryResponseData = {
      extractionAttempts: itemHistory.extractionAttempts.map(mapExtractionAttemptToResponse),
      auditEvents: itemHistory.auditEvents.map(mapAuditEventToResponse),
    };
    return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
  },
);
