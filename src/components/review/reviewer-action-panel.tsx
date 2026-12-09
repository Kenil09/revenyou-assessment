"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import type {
  SaveCorrectionsRequestBody,
  SaveCorrectionsResponseData,
} from "@/app/api/items/[invoiceItemId]/corrections/contract";
import { rejectionFormSchema } from "@/app/api/items/[invoiceItemId]/decision/contract";
import type {
  RecordDecisionRequestBody,
  RecordDecisionResponseData,
  RejectionFormValues,
} from "@/app/api/items/[invoiceItemId]/decision/contract";
import type { RerunExtractionResponseData } from "@/app/api/items/[invoiceItemId]/extraction-attempts/contract";
import { FormInput } from "@/components/form/form-input";
import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/http/api-client";
import type { ApiCallResult } from "@/lib/http/api-client";
import { invoiceFieldLabels } from "@/shared/invoice-fields";
import type { DraftInvoiceFields } from "@/shared/invoice-fields";
import {
  convertFormToApprovableFields,
  convertFormToDraftFields,
  createReviewFormValues,
  reviewFieldsFormSchema,
} from "@/shared/review-form";
import type { ReviewFieldsFormValues } from "@/shared/review-form";

type ReviewerActionPanelProps = {
  invoiceItemId: string;
  itemVersion: number;
  initialFieldValues: DraftInvoiceFields;
  initialValuesSource: "draft" | "proposal" | "empty";
  isAiFailed: boolean;
  /** Status is still Submitted: decisions wait until extraction finishes or is retried. */
  isExtractionInProgress: boolean;
};

type ReviewerActionName = "save" | "approve" | "reject" | "rerun";

/**
 * Reviewer controls: correct fields, save the draft, approve (only when required
 * fields are valid), reject with a reason, or rerun extraction. Every action is a
 * server API call; the page reloads server data afterwards to show the saved state.
 */
export function ReviewerActionPanel({
  invoiceItemId,
  itemVersion,
  initialFieldValues,
  initialValuesSource,
  isAiFailed,
  isExtractionInProgress,
}: ReviewerActionPanelProps) {
  const router = useRouter();
  // Errors stay on screen until the next action (they need attention); success
  // messages are short-lived toasts.
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [pendingActionName, setPendingActionName] = useState<ReviewerActionName | null>(null);
  const [isRejectFormOpen, setIsRejectFormOpen] = useState(false);
  // The version returned by our own last action. The page refresh delivers the same
  // value a moment later; using the newer of the two means a quick "Approve" right
  // after "Save corrections" never sends a stale version.
  const [latestKnownItemVersion, setLatestKnownItemVersion] = useState(itemVersion);
  const currentItemVersion = Math.max(itemVersion, latestKnownItemVersion);

  const initialFormValues = createReviewFormValues(initialFieldValues);
  const reviewForm = useForm<ReviewFieldsFormValues>({
    resolver: zodResolver(reviewFieldsFormSchema),
    defaultValues: initialFormValues,
  });
  const rejectionForm = useForm<RejectionFormValues>({
    resolver: zodResolver(rejectionFormSchema),
    defaultValues: { rejectionReason: "" },
  });

  const watchedFormValues = useWatch({ control: reviewForm.control });
  const approvalCheck = convertFormToApprovableFields({
    ...initialFormValues,
    ...watchedFormValues,
  });
  const isActionPending = pendingActionName !== null;
  const canChangeItem = !isActionPending && !isExtractionInProgress;
  const canApprove = approvalCheck.isConverted && canChangeItem;

  function showFieldMessages(
    fieldMessages: Partial<Record<keyof ReviewFieldsFormValues, string>>,
  ): void {
    for (const [formFieldName, fieldMessage] of Object.entries(fieldMessages)) {
      reviewForm.setError(formFieldName as keyof ReviewFieldsFormValues, { message: fieldMessage });
    }
  }

  function showApiError(apiResult: Extract<ApiCallResult<unknown>, { isSuccess: false }>) {
    const isConflict = apiResult.httpStatus === 409;
    setActionErrorMessage(
      isConflict
        ? `${apiResult.apiError.message} The page has been reloaded with the saved state.`
        : apiResult.apiError.message,
    );
    if (isConflict) {
      router.refresh();
    }
  }

  async function runAction<ResponseData extends { itemVersion: number }>(
    actionName: ReviewerActionName,
    performApiCall: () => Promise<ApiCallResult<ResponseData>>,
    describeSuccess: (responseData: ResponseData) => string,
  ) {
    setPendingActionName(actionName);
    setActionErrorMessage(null);
    const apiResult = await performApiCall();
    setPendingActionName(null);
    if (!apiResult.isSuccess) {
      showApiError(apiResult);
      return;
    }
    setLatestKnownItemVersion(apiResult.responseData.itemVersion);
    toast.success(describeSuccess(apiResult.responseData));
    router.refresh();
  }

  async function saveCorrections(formValues: ReviewFieldsFormValues) {
    const draftConversion = convertFormToDraftFields(formValues);
    if (!draftConversion.isConverted) {
      showFieldMessages(draftConversion.fieldMessages);
      return;
    }
    const requestBody: SaveCorrectionsRequestBody = {
      expectedItemVersion: currentItemVersion,
      correctedFieldValues: draftConversion.convertedValues,
    };
    await runAction(
      "save",
      () =>
        callApi<SaveCorrectionsResponseData>(`/api/items/${invoiceItemId}/corrections`, {
          httpMethod: "PATCH",
          jsonBody: requestBody,
        }),
      () => "Corrections saved.",
    );
  }

  async function approveItem(formValues: ReviewFieldsFormValues) {
    const approvalConversion = convertFormToApprovableFields(formValues);
    if (!approvalConversion.isConverted) {
      showFieldMessages(approvalConversion.fieldMessages);
      return;
    }
    const requestBody: RecordDecisionRequestBody = {
      decision: "approved",
      expectedItemVersion: currentItemVersion,
      finalFieldValues: approvalConversion.convertedValues,
    };
    await runAction(
      "approve",
      () =>
        callApi<RecordDecisionResponseData>(`/api/items/${invoiceItemId}/decision`, {
          httpMethod: "POST",
          jsonBody: requestBody,
        }),
      (decisionOutcome) =>
        decisionOutcome.wasReplayed
          ? "This invoice was already approved with these values."
          : "Approved.",
    );
  }

  async function rejectItem(rejectionValues: RejectionFormValues) {
    const requestBody: RecordDecisionRequestBody = {
      decision: "rejected",
      expectedItemVersion: currentItemVersion,
      rejectionReason: rejectionValues.rejectionReason,
    };
    await runAction(
      "reject",
      () =>
        callApi<RecordDecisionResponseData>(`/api/items/${invoiceItemId}/decision`, {
          httpMethod: "POST",
          jsonBody: requestBody,
        }),
      (decisionOutcome) =>
        decisionOutcome.wasReplayed
          ? "This invoice was already rejected for this reason."
          : "Rejected.",
    );
  }

  async function rerunExtraction() {
    await runAction(
      "rerun",
      () =>
        callApi<RerunExtractionResponseData>(`/api/items/${invoiceItemId}/extraction-attempts`, {
          httpMethod: "POST",
        }),
      (rerunResult) =>
        rerunResult.attemptOutcome === "succeeded"
          ? "New extraction attempt proposed fields."
          : "The new extraction attempt failed. You can retry or review manually.",
    );
  }

  return (
    <section
      className="rounded-lg border border-slate-200 bg-white shadow-sm"
      aria-labelledby="review-heading"
      data-testid="reviewer-panel"
    >
      <div className="border-b border-slate-200 p-4">
        <h2 id="review-heading" className="font-semibold">
          Reviewer decision
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {initialValuesSource === "draft"
            ? "Pre-filled from your saved corrections."
            : initialValuesSource === "proposal"
              ? "Pre-filled from the AI proposal. Check every value against the source."
              : "No AI proposal — enter the values manually from the source."}
        </p>
      </div>

      {isExtractionInProgress ? (
        <div
          className="border-b border-slate-200 bg-amber-50 p-4 text-sm text-amber-900"
          data-testid="extraction-in-progress"
        >
          Extraction is still running for this invoice, so decisions are on hold. Reload in a
          moment. If it stays like this, the extraction was interrupted: retry it.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void rerunExtraction()}
            disabled={isActionPending}
            data-testid="retry-extraction"
            className="mt-2 flex"
          >
            {pendingActionName === "rerun" ? "Retrying…" : "Retry extraction"}
          </Button>
        </div>
      ) : null}

      {isAiFailed ? (
        <div className="border-b border-slate-200 bg-red-50 p-4 text-sm text-red-800">
          AI extraction failed. The source is safe. Retry extraction, or review manually by entering
          the values below.
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => void rerunExtraction()}
            disabled={isActionPending}
            data-testid="retry-extraction"
            className="mt-2 flex"
          >
            {pendingActionName === "rerun" ? "Retrying…" : "Retry extraction"}
          </Button>
        </div>
      ) : null}

      <FormProvider {...reviewForm}>
        <form
          className="space-y-4 p-4"
          noValidate
          onSubmit={(formEvent) => {
            formEvent.preventDefault();
          }}
        >
          <FormInput<ReviewFieldsFormValues>
            name="supplierName"
            label={invoiceFieldLabels.supplier_name}
            isRequired
            placeholder="Supplier name"
            testId="review-field-supplierName"
          />
          <FormInput<ReviewFieldsFormValues>
            name="invoiceReference"
            label={invoiceFieldLabels.invoice_reference}
            isRequired
            placeholder="e.g. NS-501"
            testId="review-field-invoiceReference"
          />
          <FormInput<ReviewFieldsFormValues>
            name="currencyCode"
            label={invoiceFieldLabels.currency_code}
            isRequired
            placeholder="AED"
            testId="review-field-currencyCode"
          />
          <FormInput<ReviewFieldsFormValues>
            name="totalPayableDecimal"
            label={`${invoiceFieldLabels.total_payable_minor_units} (decimal)`}
            isRequired
            placeholder="125.40"
            inputMode="decimal"
            helperText="Stored as integer minor units, e.g. AED 125.40 → 12540."
            testId="review-field-totalPayableDecimal"
          />
          <FormInput<ReviewFieldsFormValues>
            name="dueDate"
            label={`${invoiceFieldLabels.due_date} (optional)`}
            type="date"
            placeholder="No due date"
            testId="review-field-dueDate"
          />

          {approvalCheck.isConverted ? null : (
            <p className="text-xs text-slate-500" data-testid="approval-blocked-hint">
              Approve is available once supplier, invoice reference, currency and total are valid.
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void reviewForm.handleSubmit(saveCorrections)()}
              disabled={!canChangeItem}
              data-testid="save-corrections"
            >
              {pendingActionName === "save" ? "Saving…" : "Save corrections"}
            </Button>
            <Button
              type="button"
              onClick={() => void reviewForm.handleSubmit(approveItem)()}
              disabled={!canApprove}
              data-testid="approve-item"
              className="bg-emerald-700 text-white hover:bg-emerald-800"
            >
              {pendingActionName === "approve" ? "Approving…" : "Approve"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsRejectFormOpen((isOpen) => !isOpen);
              }}
              disabled={!canChangeItem}
              data-testid="open-reject"
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              Reject…
            </Button>
            {isAiFailed || isExtractionInProgress ? null : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => void rerunExtraction()}
                disabled={isActionPending}
              >
                {pendingActionName === "rerun" ? "Rerunning…" : "Rerun extraction"}
              </Button>
            )}
          </div>
        </form>
      </FormProvider>

      {isRejectFormOpen ? (
        <FormProvider {...rejectionForm}>
          <form
            className="space-y-3 border-t border-slate-200 p-4"
            noValidate
            onSubmit={(formEvent) => void rejectionForm.handleSubmit(rejectItem)(formEvent)}
          >
            <FormInput<RejectionFormValues>
              name="rejectionReason"
              label="Reason for rejection"
              type="textarea"
              rowCount={3}
              isRequired
              testId="rejection-reason"
            />
            <Button
              type="submit"
              variant="destructive"
              disabled={isActionPending}
              data-testid="confirm-reject"
            >
              {pendingActionName === "reject" ? "Rejecting…" : "Confirm rejection"}
            </Button>
          </form>
        </FormProvider>
      ) : null}

      {actionErrorMessage === null ? null : (
        <p
          role="alert"
          data-testid="action-error"
          className="m-4 mt-0 rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {actionErrorMessage}
        </p>
      )}
    </section>
  );
}
