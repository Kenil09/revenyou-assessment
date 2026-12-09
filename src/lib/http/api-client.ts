import type { ApiErrorBody, ApiSuccessBody } from "./api-response";

export type ApiCallResult<ResponseData> =
  | { isSuccess: true; responseData: ResponseData; httpStatus: number }
  | { isSuccess: false; apiError: ApiErrorBody["error"]; httpStatus: number };

type ApiCallOptions = {
  httpMethod?: "GET" | "POST" | "PATCH";
  jsonBody?: unknown;
  formDataBody?: FormData;
};

function isApiErrorBody(responseBody: unknown): responseBody is ApiErrorBody {
  return (
    typeof responseBody === "object" &&
    responseBody !== null &&
    "error" in responseBody &&
    typeof responseBody.error === "object" &&
    responseBody.error !== null
  );
}

/**
 * Browser-side caller for this app's API routes. The response type comes from the
 * route's contract.ts, so pages and routes share one typed definition.
 */
export async function callApi<ResponseData>(
  apiPath: string,
  callOptions: ApiCallOptions = {},
): Promise<ApiCallResult<ResponseData>> {
  const requestHeaders: Record<string, string> = { accept: "application/json" };
  let requestBody: BodyInit | undefined;
  if (callOptions.formDataBody !== undefined) {
    requestBody = callOptions.formDataBody;
  } else if (callOptions.jsonBody !== undefined) {
    requestHeaders["content-type"] = "application/json";
    requestBody = JSON.stringify(callOptions.jsonBody);
  }

  let httpResponse: Response;
  try {
    httpResponse = await fetch(apiPath, {
      method: callOptions.httpMethod ?? "GET",
      headers: requestHeaders,
      credentials: "same-origin",
      ...(requestBody === undefined ? {} : { body: requestBody }),
    });
  } catch {
    return {
      isSuccess: false,
      httpStatus: 0,
      apiError: {
        code: "NETWORK_ERROR",
        message: "The server could not be reached.",
        requestId: "",
      },
    };
  }

  const responseBody: unknown = await httpResponse.json().catch(() => null);
  if (
    httpResponse.ok &&
    typeof responseBody === "object" &&
    responseBody !== null &&
    "data" in responseBody
  ) {
    return {
      isSuccess: true,
      httpStatus: httpResponse.status,
      responseData: (responseBody as ApiSuccessBody<ResponseData>).data,
    };
  }
  return {
    isSuccess: false,
    httpStatus: httpResponse.status,
    apiError: isApiErrorBody(responseBody)
      ? responseBody.error
      : {
          code: "UNEXPECTED_RESPONSE",
          message: "Unexpected response from the server.",
          requestId: "",
        },
  };
}
