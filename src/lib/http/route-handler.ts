import "server-only";

import type { z } from "zod";

import { ApplicationError } from "@/lib/errors/application-error";
import type { ApplicationErrorCode } from "@/lib/errors/application-error";
import { logger } from "@/lib/logging/logger";

import { requestIdHeaderName } from "./api-response";
import type { ApiErrorBody, ApiSuccessBody } from "./api-response";

const httpStatusByErrorCode: Record<ApplicationErrorCode, number> = {
  INVALID_INPUT: 400,
  SOURCE_TEXT_EMPTY: 400,
  SOURCE_FILE_NOT_UTF8: 400,
  SOURCE_FILE_TYPE_NOT_SUPPORTED: 400,
  INVOICE_FIELDS_NOT_APPROVABLE: 400,
  REJECTION_REASON_REQUIRED: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_HAS_NO_WORKSPACE: 403,
  FORBIDDEN: 403,
  ITEM_NOT_FOUND: 404,
  ITEM_ALREADY_DECIDED: 409,
  ITEM_VERSION_CONFLICT: 409,
  ITEM_EXTRACTION_IN_PROGRESS: 409,
  APPEND_ONLY_ROW: 409,
  SOURCE_TEXT_TOO_LARGE: 413,
  DATABASE_FAILURE: 500,
  INTERNAL_ERROR: 500,
};

export function getHttpStatusForErrorCode(errorCode: ApplicationErrorCode): number {
  return httpStatusByErrorCode[errorCode];
}

/** Routes type `responseData` with their contract type before calling this. */
export function createSuccessResponse(
  responseData: unknown,
  responseOptions: { httpStatus?: number; requestId: string },
): Response {
  const successBody: ApiSuccessBody<unknown> = { data: responseData };
  return Response.json(successBody, {
    status: responseOptions.httpStatus ?? 200,
    headers: { [requestIdHeaderName]: responseOptions.requestId, "cache-control": "no-store" },
  });
}

export function createErrorResponse(
  caughtError: unknown,
  requestId: string,
  operationName: string,
) {
  const applicationError =
    caughtError instanceof ApplicationError
      ? caughtError
      : new ApplicationError("INTERNAL_ERROR", { cause: caughtError });

  const httpStatus = getHttpStatusForErrorCode(applicationError.errorCode);
  if (httpStatus >= 500) {
    // Log unexpected failures once, here, without user content or raw SDK messages.
    logger.error("Request failed", {
      requestId,
      operationName,
      errorCode: applicationError.errorCode,
      causeName: applicationError.cause instanceof Error ? applicationError.cause.name : null,
    });
  }

  const errorBody: ApiErrorBody = {
    error: {
      code: applicationError.errorCode,
      message: applicationError.message,
      requestId,
      ...(applicationError.safeDetails === undefined
        ? {}
        : { details: applicationError.safeDetails }),
    },
  };
  return Response.json(errorBody, {
    status: httpStatus,
    headers: { [requestIdHeaderName]: requestId, "cache-control": "no-store" },
  });
}

/**
 * Wraps a route handler: assigns a request id and turns any thrown error into the
 * shared error envelope with the right HTTP status.
 */
export function handleApiRequest<RouteContext>(
  operationName: string,
  handleRequest: (
    incomingRequest: Request,
    requestId: string,
    routeContext: RouteContext,
  ) => Promise<Response>,
): (incomingRequest: Request, routeContext: RouteContext) => Promise<Response> {
  return async (incomingRequest, routeContext) => {
    const requestId = crypto.randomUUID();
    try {
      return await handleRequest(incomingRequest, requestId, routeContext);
    } catch (caughtError) {
      return createErrorResponse(caughtError, requestId, operationName);
    }
  };
}

/** Reads and validates a JSON body, rejecting malformed JSON and unknown fields. */
export async function parseJsonRequestBody<BodySchema extends z.ZodType>(
  incomingRequest: Request,
  bodySchema: BodySchema,
): Promise<z.infer<BodySchema>> {
  let parsedJsonBody: unknown;
  try {
    parsedJsonBody = await incomingRequest.json();
  } catch {
    throw new ApplicationError("INVALID_INPUT", { message: "The request body is not valid JSON." });
  }
  return parseWithSchema(parsedJsonBody, bodySchema);
}

export function parseWithSchema<InputSchema extends z.ZodType>(
  untrustedInput: unknown,
  inputSchema: InputSchema,
): z.infer<InputSchema> {
  const parseResult = inputSchema.safeParse(untrustedInput);
  if (!parseResult.success) {
    throw new ApplicationError("INVALID_INPUT", {
      safeDetails: {
        fieldErrors: parseResult.error.issues.map((validationIssue) => ({
          path: validationIssue.path.join("."),
          message: validationIssue.message,
        })),
      },
    });
  }
  return parseResult.data;
}
