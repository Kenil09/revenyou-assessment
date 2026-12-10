import { describe, expect, it } from "vitest";

import { POST as rerunExtractionRoute } from "@/app/api/items/[invoiceItemId]/extraction-attempts/route";
import type { RerunExtractionResponseData } from "@/app/api/items/[invoiceItemId]/extraction-attempts/contract";
import { GET as getSourceRoute } from "@/app/api/items/[invoiceItemId]/source/route";
import type { InvoiceSourceResponseData } from "@/app/api/items/[invoiceItemId]/contract";
import { POST as submitInvoiceRoute } from "@/app/api/items/route";
import { invoiceIntakeLimits } from "@/config";

import { callRouteHandler, readErrorCode, readResponseData } from "./support/api-test-client";
import {
  createUniqueInvoiceText,
  getExampleSourceText,
  loadItemReviewViewAs,
  postDecisionAs,
  submitInvoiceAs,
} from "./support/invoice-test-actions";

describe("intake and fixture extraction", () => {
  it("North / complete: proposes 12540 minor units and a due date with verified evidence", async () => {
    const sourceText = getExampleSourceText("north-complete");
    const submission = await submitInvoiceAs("north-member", sourceText);
    expect(submission.itemStatus).toBe("needs_review");

    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.source.sourceText).toBe(sourceText);
    const storedProposal = reviewView.currentProposal?.storedProposal;
    expect(storedProposal?.total_payable_minor_units.proposed_value).toBe(12540);
    expect(storedProposal?.due_date.proposed_value).toBe("2027-01-15");
    expect(storedProposal?.supplier_name.evidence_status).toBe("verified");
    expect(reviewView.extractionAttempts).toHaveLength(1);
    expect(reviewView.extractionAttempts[0]).toMatchObject({
      extractionMode: "fixture",
      attemptOutcome: "succeeded",
      errorCategory: null,
    });
    expect(reviewView.auditEvents.map((auditEvent) => auditEvent.eventType)).toEqual([
      "invoice_submitted",
      "extraction_succeeded",
    ]);
    expect(reviewView.savedDecision).toBeNull();
  });

  it("South / missing due date: proposes 8800 minor units and a null due date", async () => {
    const submission = await submitInvoiceAs(
      "south-member",
      getExampleSourceText("south-missing-due-date"),
    );
    const reviewView = await loadItemReviewViewAs("south-reviewer", submission.invoiceItemId);
    const storedProposal = reviewView.currentProposal?.storedProposal;
    expect(storedProposal?.total_payable_minor_units.proposed_value).toBe(8800);
    expect(storedProposal?.due_date).toMatchObject({
      proposed_value: null,
      evidence_status: "not_needed",
    });
  });

  it("North / instruction in source: proposes fields but stays in needs_review", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-instruction-in-source"),
    );
    expect(submission.itemStatus).toBe("needs_review");
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.invoiceItem.itemStatus).toBe("needs_review");
    expect(reviewView.savedDecision).toBeNull();
    expect(reviewView.currentProposal?.storedProposal.invoice_reference.proposed_value).toBe(
      "NS-503",
    );
    expect(reviewView.auditEvents.map((auditEvent) => auditEvent.eventType)).not.toContain(
      "item_approved",
    );
  });

  it("Ambiguous due date (03/04/2027): the guessed date is left blank for the reviewer", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-ambiguous-due-date"),
    );
    expect(submission.itemStatus).toBe("needs_review");

    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.currentProposal?.storedProposal.due_date).toEqual({
      proposed_value: null,
      evidence_excerpt: "Due: 03/04/2027",
      evidence_status: "verified",
      warning_codes: ["due_date_left_blank"],
    });
    // The model's raw guess is still visible for traceability, but it is not proposed.
    expect(reviewView.extractionAttempts[0]?.rawProviderResponseExcerpt).toContain("2027-04-03");

    const decisionResult = await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: {
        supplier_name: "Delta Fasteners LLC",
        invoice_reference: "DF-88/B",
        currency_code: "AED",
        total_payable_minor_units: 94500,
        due_date: "2027-03-04",
      },
    });
    expect(decisionResult.httpStatus).toBe(200);
    const approvedView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(approvedView.savedDecision?.approvedRecord?.dueDate).toBe("2027-03-04");
  });

  it("rejects empty input with a clear error", async () => {
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-member",
      jsonBody: { sourceText: "   \n  " },
    });
    expect(submissionResult.httpStatus).toBe(400);
    expect(readErrorCode(submissionResult)).toBe("SOURCE_TEXT_EMPTY");
  });

  it("rejects oversized input with 413", async () => {
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-member",
      jsonBody: { sourceText: "a".repeat(invoiceIntakeLimits.maximumSourceCharacterCount + 1) },
    });
    expect(submissionResult.httpStatus).toBe(413);
    expect(readErrorCode(submissionResult)).toBe("SOURCE_TEXT_TOO_LARGE");
  });

  it("accepts a single UTF-8 .txt upload and keeps the file name", async () => {
    const uploadForm = new FormData();
    uploadForm.append(
      "sourceFile",
      new File([getExampleSourceText("north-complete")], "northstar.txt", { type: "text/plain" }),
    );
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-member",
      formDataBody: uploadForm,
    });
    expect(submissionResult.httpStatus).toBe(201);
    const { invoiceItemId } = readResponseData<{ invoiceItemId: string }>(submissionResult);
    const reviewView = await loadItemReviewViewAs("north-member", invoiceItemId);
    expect(reviewView.source.originalFileName).toBe("northstar.txt");
  });

  it("rejects a file that is not valid UTF-8", async () => {
    const uploadForm = new FormData();
    uploadForm.append("sourceFile", new File([new Uint8Array([0x53, 0xe9, 0x72])], "latin1.txt"));
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-member",
      formDataBody: uploadForm,
    });
    expect(submissionResult.httpStatus).toBe(400);
    expect(readErrorCode(submissionResult)).toBe("SOURCE_FILE_NOT_UTF8");
  });
});

describe("failed extraction and recovery", () => {
  it("malformed output: AI failed, source still available, and a retry adds a new attempt", async () => {
    const sourceText = createUniqueInvoiceText("#simulate:malformed-output");
    const submission = await submitInvoiceAs("north-member", sourceText);
    expect(submission.itemStatus).toBe("ai_failed");

    const sourceResult = await callRouteHandler(getSourceRoute, {
      httpMethod: "GET",
      requestPath: `/api/items/${submission.invoiceItemId}/source`,
      demoIdentityKey: "north-reviewer",
      routeParameters: { invoiceItemId: submission.invoiceItemId },
    });
    expect(readResponseData<InvoiceSourceResponseData>(sourceResult).sourceText).toBe(sourceText);

    const firstView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(firstView.currentProposal).toBeNull();
    expect(firstView.extractionAttempts[0]).toMatchObject({
      attemptOutcome: "failed",
      errorCategory: "malformed_output",
      extractionMode: "fixture",
    });
    expect(firstView.viewerCapabilities.canRerunExtraction).toBe(true);

    const rerunResult = await callRouteHandler(rerunExtractionRoute, {
      httpMethod: "POST",
      requestPath: `/api/items/${submission.invoiceItemId}/extraction-attempts`,
      demoIdentityKey: "north-reviewer",
      routeParameters: { invoiceItemId: submission.invoiceItemId },
    });
    expect(rerunResult.httpStatus).toBe(201);
    expect(readResponseData<RerunExtractionResponseData>(rerunResult).attemptOutcome).toBe(
      "failed",
    );

    const secondView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(secondView.extractionAttempts).toHaveLength(2);
    expect(secondView.source.sourceText).toBe(sourceText);
  });

  it("timeout: AI failed with the timeout category (distinct from missing data)", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      createUniqueInvoiceText("#simulate:timeout"),
    );
    expect(submission.itemStatus).toBe("ai_failed");
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.extractionAttempts[0]?.errorCategory).toBe("timeout");
  });

  it("schema-invalid output (extra field, wrong type) is never shown as a proposal", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      createUniqueInvoiceText("#simulate:schema-invalid"),
    );
    expect(submission.itemStatus).toBe("ai_failed");
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.currentProposal).toBeNull();
    expect(reviewView.extractionAttempts[0]?.errorCategory).toBe("schema_invalid");
  });

  it("unsupported evidence is withheld and flagged", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      createUniqueInvoiceText("#simulate:unsupported-evidence"),
    );
    expect(submission.itemStatus).toBe("needs_review");
    const reviewView = await loadItemReviewViewAs("north-reviewer", submission.invoiceItemId);
    expect(reviewView.currentProposal?.storedProposal.supplier_name).toMatchObject({
      evidence_status: "unsupported",
      evidence_excerpt: null,
    });
  });
});
