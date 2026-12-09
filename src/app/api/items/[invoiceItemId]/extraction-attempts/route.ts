import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";
import { rerunExtractionForItem } from "@/workflows/rerun-extraction-for-item";

import { authenticateApiRequest } from "../../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../../_shared/invoice-item-route-parameters";

import type { RerunExtractionResponseData } from "./contract";

/**
 * Reviewer retry: creates a new extraction attempt. 403 for members, 404 outside
 * the reviewer's workspace, 409 once the item has a final decision.
 */
export const POST = handleApiRequest(
  "rerunExtraction",
  async (
    incomingRequest,
    requestId,
    routeContext: RouteContext<"/api/items/[invoiceItemId]/extraction-attempts">,
  ) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);

    const rerunResult = await rerunExtractionForItem(
      workflowDependencies,
      currentActor,
      invoiceItemId,
    );
    const responseData: RerunExtractionResponseData = {
      extractionAttemptId: rerunResult.extractionAttemptId,
      attemptOutcome: rerunResult.attemptOutcome,
      itemStatus: rerunResult.itemStatus,
      itemVersion: rerunResult.itemVersion,
    };
    return applySessionCookiesToResponse(
      createSuccessResponse(responseData, { requestId, httpStatus: 201 }),
    );
  },
);
