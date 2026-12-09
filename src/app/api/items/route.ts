import { invoiceIntakeLimits } from "@/config";
import { ApplicationError } from "@/lib/errors/application-error";
import {
  createSuccessResponse,
  handleApiRequest,
  parseJsonRequestBody,
  parseWithSchema,
} from "@/lib/http/route-handler";
import { decodeUploadedTextFile } from "@/modules/intake";
import type { InvoiceSubmissionInput } from "@/modules/intake";
import { listReviewQueue } from "@/workflows/list-review-queue";
import { submitInvoiceAndExtractFields } from "@/workflows/submit-invoice-and-extract-fields";

import { authenticateApiRequest } from "../_shared/authenticate-api-request";

import {
  listInvoiceItemsQuerySchema,
  sourceFileFormFieldName,
  submitInvoiceJsonBodySchema,
} from "./contract";
import type { ListInvoiceItemsResponseData, SubmitInvoiceResponseData } from "./contract";

/** The review queue: a member's own items, or all items in a reviewer's workspace. */
export const GET = handleApiRequest("listInvoiceItems", async (incomingRequest, requestId) => {
  const { workflowDependencies, applySessionCookiesToResponse } =
    await authenticateApiRequest(incomingRequest);
  const queryParameters = parseWithSchema(
    Object.fromEntries(new URL(incomingRequest.url).searchParams),
    listInvoiceItemsQuerySchema,
  );

  const reviewQueue = await listReviewQueue(workflowDependencies, {
    itemStatus: queryParameters.status ?? null,
    pageNumber: queryParameters.page,
    pageSize: queryParameters.pageSize,
  });

  const responseData: ListInvoiceItemsResponseData = {
    invoiceItems: reviewQueue.invoiceItems.map((queueItem) => ({
      invoiceItemId: queueItem.invoiceItemId,
      itemStatus: queueItem.itemStatus,
      itemVersion: queueItem.itemVersion,
      sourcePreview: queueItem.sourcePreview,
      submittedByDisplayName: queueItem.submittedByDisplayName,
      createdAt: queueItem.createdAt,
      updatedAt: queueItem.updatedAt,
    })),
    pagination: {
      page: queryParameters.page,
      pageSize: queryParameters.pageSize,
      totalItemCount: reviewQueue.totalItemCount,
    },
  };
  return applySessionCookiesToResponse(createSuccessResponse(responseData, { requestId }));
});

/**
 * Submit invoice text (JSON `{ sourceText }`) or one .txt file (multipart field
 * `sourceFile`). Extraction runs before the response, so the item comes back as
 * `needs_review` or `ai_failed`.
 */
export const POST = handleApiRequest("submitInvoice", async (incomingRequest, requestId) => {
  const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
    await authenticateApiRequest(incomingRequest);

  const declaredContentLength = Number(incomingRequest.headers.get("content-length") ?? "0");
  if (declaredContentLength > invoiceIntakeLimits.maximumSourceByteCount * 2) {
    throw new ApplicationError("SOURCE_TEXT_TOO_LARGE");
  }

  const submissionInput = await readSubmissionInput(incomingRequest);
  const submissionResult = await submitInvoiceAndExtractFields(
    workflowDependencies,
    currentActor,
    submissionInput,
  );

  const responseData: SubmitInvoiceResponseData = {
    invoiceItemId: submissionResult.invoiceItemId,
    itemStatus: submissionResult.itemStatus,
    itemVersion: submissionResult.itemVersion,
  };
  return applySessionCookiesToResponse(
    createSuccessResponse(responseData, { requestId, httpStatus: 201 }),
  );
});

async function readSubmissionInput(incomingRequest: Request): Promise<InvoiceSubmissionInput> {
  const contentType = incomingRequest.headers.get("content-type") ?? "";

  if (contentType.startsWith("multipart/form-data")) {
    let submittedForm: FormData;
    try {
      submittedForm = await incomingRequest.formData();
    } catch {
      throw new ApplicationError("INVALID_INPUT", { message: "The upload could not be read." });
    }
    const uploadedFiles = submittedForm.getAll(sourceFileFormFieldName);
    const [uploadedFile] = uploadedFiles;
    if (uploadedFiles.length !== 1 || !(uploadedFile instanceof File)) {
      throw new ApplicationError("SOURCE_FILE_TYPE_NOT_SUPPORTED", {
        message: "Upload exactly one .txt file in the `sourceFile` field.",
      });
    }
    const fileBytes = new Uint8Array(await uploadedFile.arrayBuffer());
    return {
      sourceText: decodeUploadedTextFile(fileBytes, uploadedFile.name),
      originalFileName: uploadedFile.name,
    };
  }

  const { sourceText } = await parseJsonRequestBody(incomingRequest, submitInvoiceJsonBodySchema);
  return { sourceText, originalFileName: null };
}
