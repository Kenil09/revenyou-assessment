import { createSuccessResponse, handleApiRequest } from "@/lib/http/route-handler";
import { getItemReviewView } from "@/workflows/get-item-review-view";

import { authenticateApiRequest } from "../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../_shared/invoice-item-route-parameters";

import { mapItemReviewViewToResponse } from "./map-item-review-view";

/** Review screen data. Items the caller may not read return 404. */
export const GET = handleApiRequest(
  "getItemReviewView",
  async (incomingRequest, requestId, routeContext: RouteContext<"/api/items/[invoiceItemId]">) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);

    const itemReviewView = await getItemReviewView(
      workflowDependencies,
      currentActor,
      invoiceItemId,
    );
    return applySessionCookiesToResponse(
      createSuccessResponse(mapItemReviewViewToResponse(itemReviewView), { requestId }),
    );
  },
);
