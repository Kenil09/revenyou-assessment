import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { createDatabaseClientForDemoIdentity } from "./support/api-test-client";
import {
  getExampleSourceText,
  postDecisionAs,
  submitInvoiceAs,
} from "./support/invoice-test-actions";

/**
 * These checks bypass the API on purpose: even a caller talking to Supabase
 * directly with their own token cannot write, approve or rewrite history.
 */
function createServiceRoleClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

describe("database guards (direct access with a user token)", () => {
  it("a member cannot insert items, decisions or approved records directly", async () => {
    const memberClient = await createDatabaseClientForDemoIdentity("north-member");
    const insertResult = await memberClient.from("invoice_items").insert({
      workspace_id: "10000000-0000-4000-8000-000000000001",
      submitted_by_user_id: "20000000-0000-4000-8000-000000000001",
      item_status: "approved",
    });
    expect(insertResult.error?.code).toBe("42501");
  });

  it("a member cannot approve through the database function", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-instruction-in-source"),
    );
    const memberClient = await createDatabaseClientForDemoIdentity("north-member");
    const decisionResult = await memberClient.rpc("record_reviewer_decision", {
      target_invoice_item_id: submission.invoiceItemId,
      expected_item_version: submission.itemVersion,
      requested_decision: "approved",
      submitted_final_field_values: {
        supplier_name: "Northstar Office Supplies",
        invoice_reference: "NS-503",
        currency_code: "AED",
        total_payable_minor_units: 24000,
        due_date: "2027-01-22",
      },
    });
    expect(decisionResult.error?.message).toBe("FORBIDDEN");
  });

  it("a user cannot record extraction attempts (server-only function)", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const reviewerClient = await createDatabaseClientForDemoIdentity("north-reviewer");
    const attemptResult = await reviewerClient.rpc("record_extraction_attempt", {
      target_invoice_item_id: submission.invoiceItemId,
      attempt_extraction_mode: "live",
      attempt_provider_name: "forged",
      outcome_of_attempt: "succeeded",
      attempt_started_at: new Date().toISOString(),
      validated_proposed_field_values: {},
    });
    expect(attemptResult.error).not.toBeNull();
  });

  it("reviewers in another workspace see no rows of a north item, even directly", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const southReviewerClient = await createDatabaseClientForDemoIdentity("south-reviewer");
    for (const tableName of ["invoice_sources", "extraction_attempts", "audit_events"] as const) {
      const selectResult = await southReviewerClient
        .from(tableName)
        .select("invoice_item_id")
        .eq("invoice_item_id", submission.invoiceItemId);
      expect(selectResult.error).toBeNull();
      expect(selectResult.data).toEqual([]);
    }
  });
});

describe("database guards (even with the service role)", () => {
  it("the original source text is immutable", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const updateResult = await createServiceRoleClient()
      .from("invoice_sources")
      .update({ source_text: "Supplier: Tampered" })
      .eq("invoice_item_id", submission.invoiceItemId);
    expect(updateResult.error?.message).toBe("APPEND_ONLY_ROW");
  });

  it("a decided item cannot be moved back out of its final status", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "Testing finality",
    });
    const serviceRoleClient = createServiceRoleClient();
    const statusUpdate = await serviceRoleClient
      .from("invoice_items")
      .update({ item_status: "approved" })
      .eq("id", submission.invoiceItemId);
    expect(statusUpdate.error?.message).toBe("ITEM_ALREADY_DECIDED");

    const decisionUpdate = await serviceRoleClient
      .from("reviewer_decisions")
      .update({ decision: "approved" })
      .eq("invoice_item_id", submission.invoiceItemId);
    expect(decisionUpdate.error?.message).toBe("APPEND_ONLY_ROW");
  });

  it("an extraction that finishes after the decision is kept in history but changes nothing", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    await postDecisionAs("north-reviewer", submission.invoiceItemId, {
      decision: "rejected",
      expectedItemVersion: submission.itemVersion,
      rejectionReason: "Testing finality",
    });
    const serviceRoleClient = createServiceRoleClient();
    const itemBeforeLateAttempt = await serviceRoleClient
      .from("invoice_items")
      .select("item_status, item_version, latest_extraction_attempt_id")
      .eq("id", submission.invoiceItemId)
      .single();

    const lateAttemptResult = await serviceRoleClient.rpc("record_extraction_attempt", {
      target_invoice_item_id: submission.invoiceItemId,
      attempt_extraction_mode: "fixture",
      attempt_provider_name: "fixture",
      outcome_of_attempt: "failed",
      attempt_started_at: new Date().toISOString(),
      category_of_error: "timeout",
      summary_of_error: "late retry",
    });
    expect(lateAttemptResult.error).toBeNull();

    const itemAfterLateAttempt = await serviceRoleClient
      .from("invoice_items")
      .select("item_status, item_version, latest_extraction_attempt_id")
      .eq("id", submission.invoiceItemId)
      .single();
    expect(itemAfterLateAttempt.data).toEqual(itemBeforeLateAttempt.data);
    expect(itemAfterLateAttempt.data?.item_status).toBe("rejected");

    const lateAuditEvent = await serviceRoleClient
      .from("audit_events")
      .select("event_details")
      .eq("invoice_item_id", submission.invoiceItemId)
      .eq("event_type", "extraction_failed")
      .single();
    expect(lateAuditEvent.data?.event_details).toMatchObject({
      extraction_attempt_id: lateAttemptResult.data,
      arrived_after_final_decision: true,
    });
  });
});
