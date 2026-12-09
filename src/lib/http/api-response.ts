/** Client-safe response envelopes shared by every API route and the browser fetch wrapper. */

export type ApiSuccessBody<ResponseData> = { data: ResponseData };

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: Readonly<Record<string, unknown>>;
  };
};

export const requestIdHeaderName = "x-request-id";
