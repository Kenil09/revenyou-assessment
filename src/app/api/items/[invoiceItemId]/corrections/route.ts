import {
  createSuccessResponse,
  handleApiRequest,
  parseJsonRequestBody,
} from "@/lib/http/route-handler";
import { assertActorIsWorkspaceReviewer } from "@/modules/access";
import { saveReviewerCorrections } from "@/modules/review";

import { authenticateApiRequest } from "../../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../../_shared/invoice-item-route-parameters";

import { saveCorrectionsRequestBodySchema } from "./contract";
import type { SaveCorrectionsResponseData } from "./contract";

/**
 * Saves reviewer corrections as a draft. 409 when the item changed since it was
 * loaded (stale `expectedItemVersion`) or already has a final decision.
 */
export const PATCH = handleApiRequest(
  "saveReviewerCorrections",
  async (
    incomingRequest,
    requestId,
    routeContext: RouteContext<"/api/items/[invoiceItemId]/corrections">,
  ) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);
    assertActorIsWorkspaceReviewer(currentActor);

    const requestBody = await parseJsonRequestBody(
      incomingRequest,
      saveCorrectionsRequestBodySchema,
    );
    const newItemVersion = await saveReviewerCorrections(workflowDependencies.userDatabaseClient, {
      invoiceItemId,
      expectedItemVersion: requestBody.expectedItemVersion,
      correctedFieldValues: requestBody.correctedFieldValues,
    });

    const responseData: SaveCorrectionsResponseData = { itemVersion: newItemVersion };
    return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
  },
);
