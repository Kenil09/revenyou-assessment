import { describe, expect, it } from "vitest";

import { PATCH as saveCorrectionsRoute } from "@/app/api/items/[invoiceItemId]/corrections/route";
import type { SaveCorrectionsResponseData } from "@/app/api/items/[invoiceItemId]/corrections/contract";
import type { RecordDecisionResponseData } from "@/app/api/items/[invoiceItemId]/decision/contract";
import { POST as rerunExtractionRoute } from "@/app/api/items/[invoiceItemId]/extraction-attempts/route";
import { GET as exportApprovedRecordsRoute } from "@/app/api/exports/approved-records/route";

import {
  callRouteHandler,
  createDatabaseClientForDemoIdentity,
  readErrorCode,
  readResponseData,
} from "./support/api-test-client";
import {
  createUniqueInvoiceText,
  getExampleSourceText,
  loadItemReviewViewAs,
  postDecisionAs,
  submitInvoiceAs,
} from "./support/invoice-test-actions";

const northCompleteFinalValues = {
  supplier_name: "Northstar Office Supplies LLC",
  invoice_reference: "NS-501",
  currency_code: "AED",
  total_payable_minor_units: 12540,
  due_date: "2027-01-15",
};

function saveCorrectionsAs(
  invoiceItemId: string,
  expectedItemVersion: number,
  correctedFieldValues: unknown,
) {
  return callRouteHandler(saveCorrectionsRoute, {
    httpMethod: "PATCH",
    requestPath: `/api/items/${invoiceItemId}/corrections`,
    demoIdentityKey: "north-reviewer",
    jsonBody: { expectedItemVersion, correctedFieldValues },
    routeParameters: { invoiceItemId },
  });
}

describe("review, decision and export", () => {
  it("intake → extraction → saved correction → approval → reload → CSV", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );

    const correctionsResult = await saveCorrectionsAs(
      submission.invoiceItemId,
      submission.itemVersion,
      northCompleteFinalValues,
    );
    expect(correctionsResult.httpStatus).toBe(200);
    const { itemVersion: versionAfterCorrections } =
      readResponseData<SaveCorrectionsResponseData>(correctionsResult);

    const decisionResult = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: versionAfterCorrections,
      finalFieldValues: northCompleteFinalValues,
    });
    expect(decisionResult.httpStatus).toBe(200);
    expect(readResponseData<RecordDecisionResponseData>(decisionResult)).toMatchObject({
      decision: "approved",
      itemStatus: "approved",
      wasReplayed: false,
    });

    // A fresh read (as after a refresh) keeps source, proposal, record and audit separate.
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("approved");
    expect(reviewView.source.sourceText).toBe(getExampleSourceText("north-complete"));
    expect(reviewView.currentProposal?.storedProposal.supplier_name.proposed_value).toBe(
      "Northstar Office Supplies",
    );
    expect(reviewView.savedDecision?.approvedRecord).toMatchObject({
      supplierName: "Northstar Office Supplies LLC",
      totalPayableMinorUnits: 12540,
      dueDate: "2027-01-15",
    });
    expect(reviewView.savedDecision?.proposalSnapshot?.supplier_name.proposed_value).toBe(
      "Northstar Office Supplies",
    );
    expect(reviewView.savedDecision?.reviewerCorrections).toEqual({
      supplier_name: {
        proposed_value: "Northstar Office Supplies",
        final_value: "Northstar Office Supplies LLC",
      },
    });
    expect(reviewView.auditEvents.map((auditEvent) => auditEvent.eventType)).toEqual([
      "invoice_submitted",
      "extraction_succeeded",
      "corrections_saved",
      "item_approved",
    ]);
    expect(reviewView.viewerCapabilities.canCorrectAndDecide).toBe(false);

    const exportResult = await callRouteHandler(exportApprovedRecordsRoute, {
      httpMethod: "GET",
      requestPath: "/api/exports/approved-records",
      demoIdentityKey: "north-reviewer",
    });
    expect(exportResult.httpStatus).toBe(200);
    expect(exportResult.responseHeaders.get("content-type")).toContain("text/csv");
    expect(exportResult.responseText.split("\r\n")[0]).toBe(
      "invoice_item_id,supplier_name,invoice_reference,currency_code,total_payable_minor_units,total_payable_decimal,due_date,approved_at,approved_by_display_name,approved_by_user_id,reviewer_decision_id",
    );
    const exportedRowForItem = exportResult.responseText
      .split("\r\n")
      .find((csvLine) => csvLine.startsWith(submission.invoiceItemId));
    expect(exportedRowForItem).toContain(
      "Northstar Office Supplies LLC,NS-501,AED,12540,125.40,2027-01-15",
    );
    // Approver name and id side by side.
    expect(exportedRowForItem).toContain(
      ",Rami North (Reviewer),20000000-0000-4000-8000-000000000002,",
    );
  });

  it("does not approve while a required field is missing", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const decisionResult = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: { ...northCompleteFinalValues, supplier_name: "  " },
    });
    expect(decisionResult.httpStatus).toBe(400);
    expect(readErrorCode(decisionResult)).toBe("INVOICE_FIELDS_NOT_APPROVABLE");

    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("needs_review");
    expect(reviewView.savedDecision).toBeNull();
  });

  it("allows approval with an empty due date", async () => {
    const submission = await submitInvoiceAs(
      "south-member",
      getExampleSourceText("south-missing-due-date"),
    );
    const decisionResult = await postDecisionAs("south-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: {
        supplier_name: "Harbor Tools",
        invoice_reference: "HT-204",
        currency_code: "USD",
        total_payable_minor_units: 8800,
        due_date: null,
      },
    });
    expect(decisionResult.httpStatus).toBe(200);
  });

  it("a repeated decision returns the saved outcome without a second decision event", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const approvalBody = {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: northCompleteFinalValues,
    };

    const firstDecision = await postDecisionAs(
      "north-reviewer",
      submission.invoiceItemId,
      approvalBody,
    );
    const repeatedDecision = await postDecisionAs(
      "north-reviewer",
      submission.invoiceItemId,
      approvalBody,
    );
    expect(repeatedDecision.httpStatus).toBe(200);
    const firstOutcome = readResponseData<RecordDecisionResponseData>(firstDecision);
    const repeatedOutcome = readResponseData<RecordDecisionResponseData>(repeatedDecision);
    expect(repeatedOutcome.wasReplayed).toBe(true);
    expect(repeatedOutcome.reviewerDecisionId).toBe(firstOutcome.reviewerDecisionId);

    const conflictingDecision = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "Changed my mind",
    });
    expect(conflictingDecision.httpStatus).toBe(409);
    expect(readErrorCode(conflictingDecision)).toBe("ITEM_ALREADY_DECIDED");

    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("approved");
    const decisionEvents = reviewView.auditEvents.filter((auditEvent) =>
      ["item_approved", "item_rejected"].includes(auditEvent.eventType),
    );
    expect(decisionEvents).toHaveLength(1);
  });

  it("two simultaneous identical approvals produce exactly one decision", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const approvalBody = {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: northCompleteFinalValues,
    };
    const concurrentResults = await Promise.all([
      postDecisionAs("north-reviewer", submission.invoiceItemId, approvalBody),
      postDecisionAs("north-reviewer", submission.invoiceItemId, approvalBody),
    ]);
    const concurrentOutcomes = concurrentResults.map((decisionResult) =>
      readResponseData<RecordDecisionResponseData>(decisionResult),
    );
    expect(
      concurrentOutcomes.filter((decisionOutcome) => !decisionOutcome.wasReplayed),
    ).toHaveLength(1);
    expect(
      new Set(concurrentOutcomes.map((decisionOutcome) => decisionOutcome.reviewerDecisionId)).size,
    ).toBe(1);
  });

  it("a stale decision (old item version) is a conflict and changes nothing", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const correctionsResult = await saveCorrectionsAs(
      submission.invoiceItemId,
      submission.itemVersion,
      { ...northCompleteFinalValues, supplier_name: "Someone else's edit" },
    );
    expect(correctionsResult.httpStatus).toBe(200);

    const staleDecision = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: northCompleteFinalValues,
    });
    expect(staleDecision.httpStatus).toBe(409);
    expect(readErrorCode(staleDecision)).toBe("ITEM_VERSION_CONFLICT");

    const staleCorrections = await saveCorrectionsAs(
      submission.invoiceItemId,
      submission.itemVersion,
      northCompleteFinalValues,
    );
    expect(staleCorrections.httpStatus).toBe(409);
  });

  it("rejects only with a reason, and keeps the reason", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const withoutReason = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "   ",
    });
    expect(withoutReason.httpStatus).toBe(400);

    const withReason = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "Duplicate of NS-500",
    });
    expect(withReason.httpStatus).toBe(200);
    const reviewView = await loadItemReviewViewAs("north-member", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("rejected");
    expect(reviewView.savedDecision).toMatchObject({
      decision: "rejected",
      rejectionReason: "Duplicate of NS-500",
      approvedRecord: null,
    });
  });

  it("a retry or correction cannot modify a final decision", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "Not ours",
    });

    const rerunResult = await callRouteHandler(rerunExtractionRoute, {
      httpMethod: "POST",
      requestPath: `/api/items/${submission.invoiceItemId}/extraction-attempts`,
      demoIdentityKey: "north-reviewer",
      routeParameters: { invoiceItemId: submission.invoiceItemId },
    });
    expect(rerunResult.httpStatus).toBe(409);
    expect(readErrorCode(rerunResult)).toBe("ITEM_ALREADY_DECIDED");

    const correctionResult = await saveCorrectionsAs(
      submission.invoiceItemId,
      submission.itemVersion + 1,
      northCompleteFinalValues,
    );
    expect(correctionResult.httpStatus).toBe(409);

    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("rejected");
    expect(reviewView.extractionAttempts).toHaveLength(1);
  });

  it("while extraction is still running, decisions and corrections wait until a retry", async () => {
    // Submitting straight through the database leaves the item in Submitted, exactly
    // as if extraction were still running (or had been interrupted).
    const memberClient = await createDatabaseClientForDemoIdentity("north-member");
    const submittedItemResult = await memberClient.rpc("submit_invoice_for_review", {
      submitted_source_text: getExampleSourceText("north-complete"),
    });
    const invoiceItemId = submittedItemResult.data ?? "";
    expect(invoiceItemId).not.toBe("");

    const decisionWhileRunning = await postDecisionAs("north-reviewer", invoiceItemId, {
      decision: "approved",
      expectedItemVersion: 1,
      finalFieldValues: northCompleteFinalValues,
    });
    expect(decisionWhileRunning.httpStatus).toBe(409);
    expect(readErrorCode(decisionWhileRunning)).toBe("ITEM_EXTRACTION_IN_PROGRESS");

    const correctionsWhileRunning = await saveCorrectionsAs(
      invoiceItemId,
      1,
      northCompleteFinalValues,
    );
    expect(readErrorCode(correctionsWhileRunning)).toBe("ITEM_EXTRACTION_IN_PROGRESS");

    const rerunResult = await callRouteHandler(rerunExtractionRoute, {
      httpMethod: "POST",
      requestPath: `/api/items/${invoiceItemId}/extraction-attempts`,
      demoIdentityKey: "north-reviewer",
      routeParameters: { invoiceItemId },
    });
    const rerunOutcome = readResponseData<{ itemStatus: string; itemVersion: number }>(rerunResult);
    expect(rerunOutcome.itemStatus).toBe("needs_review");

    const decisionAfterRetry = await postDecisionAs("north-reviewer", invoiceItemId, {
      decision: "approved",
      expectedItemVersion: rerunOutcome.itemVersion,
      finalFieldValues: northCompleteFinalValues,
    });
    expect(decisionAfterRetry.httpStatus).toBe(200);
  });

  it("an item whose AI failed can be reviewed manually and approved", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      createUniqueInvoiceText("#simulate:timeout"),
    );
    const decisionResult = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: { ...northCompleteFinalValues, invoice_reference: "MANUAL-1" },
    });
    expect(decisionResult.httpStatus).toBe(200);
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.savedDecision?.proposalSnapshot).toBeNull();
    expect(reviewView.savedDecision?.approvedRecord?.invoiceReference).toBe("MANUAL-1");
  });
});
