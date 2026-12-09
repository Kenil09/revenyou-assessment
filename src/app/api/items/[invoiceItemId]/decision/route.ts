import { ApplicationError } from "@/lib/errors/application-error";
import {
  createSuccessResponse,
  handleApiRequest,
  parseJsonRequestBody,
} from "@/lib/http/route-handler";
import { assertActorIsWorkspaceReviewer } from "@/modules/access";
import { recordReviewerDecision } from "@/modules/review";
import { approvableInvoiceFieldsSchema } from "@/shared/invoice-fields";

import { authenticateApiRequest } from "../../../_shared/authenticate-api-request";
import { readInvoiceItemIdParameter } from "../../../_shared/invoice-item-route-parameters";

import { recordDecisionRequestBodySchema } from "./contract";
import type { RecordDecisionResponseData } from "./contract";

/**
 * Approve or reject. The only path to a final decision, and it requires a signed-in
 * reviewer of the item's workspace. Responses:
 *   200  decision saved, or the same decision repeated (`wasReplayed: true`)
 *   400  INVOICE_FIELDS_NOT_APPROVABLE / REJECTION_REASON_REQUIRED / INVALID_INPUT
 *   403  caller is not a reviewer          404  item not visible to the caller
 *   409  ITEM_ALREADY_DECIDED (different decision) / ITEM_VERSION_CONFLICT (stale)
 */
export const POST = handleApiRequest(
  "recordReviewerDecision",
  async (
    incomingRequest,
    requestId,
    routeContext: RouteContext<"/api/items/[invoiceItemId]/decision">,
  ) => {
    const invoiceItemId = await readInvoiceItemIdParameter(routeContext);
    const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
      await authenticateApiRequest(incomingRequest);
    assertActorIsWorkspaceReviewer(currentActor);

    const requestBody = await parseJsonRequestBody(
      incomingRequest,
      recordDecisionRequestBodySchema,
    ).catch((validationError: unknown) => {
      throw translateApprovalValidationError(validationError);
    });

    const decisionOutcome = await recordReviewerDecision(
      workflowDependencies.userDatabaseClient,
      requestBody.decision === "approved"
        ? {
            invoiceItemId,
            expectedItemVersion: requestBody.expectedItemVersion,
            decision: "approved",
            finalFieldValues: requestBody.finalFieldValues,
          }
        : {
            invoiceItemId,
            expectedItemVersion: requestBody.expectedItemVersion,
            decision: "rejected",
            rejectionReason: requestBody.rejectionReason,
          },
    );

    const responseData: RecordDecisionResponseData = {
      reviewerDecisionId: decisionOutcome.reviewerDecisionId,
      decision: decisionOutcome.decision,
      itemStatus: decisionOutcome.itemStatus,
      itemVersion: decisionOutcome.itemVersion,
      wasReplayed: decisionOutcome.wasReplayed,
    };
    return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
  },
);

/**
 * Body validation failures are INVALID_INPUT, except an approval whose fields are
 * missing or invalid, which gets the specific code and the failing field names.
 */
function translateApprovalValidationError(validationError: unknown): unknown {
  if (
    !(validationError instanceof ApplicationError) ||
    validationError.errorCode !== "INVALID_INPUT"
  ) {
    return validationError;
  }
  const fieldErrors = validationError.safeDetails?.fieldErrors;
  if (!Array.isArray(fieldErrors)) {
    return validationError;
  }
  const finalFieldErrorPaths = fieldErrors
    .map((fieldError: unknown) =>
      typeof fieldError === "object" && fieldError !== null && "path" in fieldError
        ? String(fieldError.path)
        : "",
    )
    .filter((errorPath) => errorPath.startsWith("finalFieldValues"));
  if (finalFieldErrorPaths.length === 0) {
    return validationError;
  }
  return new ApplicationError("INVOICE_FIELDS_NOT_APPROVABLE", {
    safeDetails: {
      invalidFieldNames: [
        ...new Set(
          finalFieldErrorPaths
            .map((errorPath) => errorPath.split(".")[1] ?? "")
            .filter((fieldName) => fieldName in approvableInvoiceFieldsSchema.shape),
        ),
      ],
      fieldErrors,
    },
  });
}
