import { beforeAll, describe, expect, it } from "vitest";

import { GET as exportApprovedRecordsRoute } from "@/app/api/exports/approved-records/route";
import { PATCH as saveCorrectionsRoute } from "@/app/api/items/[invoiceItemId]/corrections/route";
import { POST as rerunExtractionRoute } from "@/app/api/items/[invoiceItemId]/extraction-attempts/route";
import { GET as getHistoryRoute } from "@/app/api/items/[invoiceItemId]/history/route";
import { GET as getItemReviewViewRoute } from "@/app/api/items/[invoiceItemId]/route";
import { GET as getSourceRoute } from "@/app/api/items/[invoiceItemId]/source/route";
import type { ListInvoiceItemsResponseData } from "@/app/api/items/contract";
import { GET as listItemsRoute, POST as submitInvoiceRoute } from "@/app/api/items/route";
import type { DemoIdentityKey } from "@/app/api/auth/demo-login/contract";

import { callRouteHandler, readErrorCode, readResponseData } from "./support/api-test-client";
import {
  getExampleSourceText,
  postDecisionAs,
  submitInvoiceAs,
} from "./support/invoice-test-actions";

const approvableValues = {
  supplier_name: "Northstar Office Supplies",
  invoice_reference: "NS-501",
  currency_code: "AED",
  total_payable_minor_units: 12540,
  due_date: "2027-01-15",
};

let northItemId = "";
let northItemVersion = 0;

beforeAll(async () => {
  const submission = await submitInvoiceAs("north-member", getExampleSourceText("north-complete"));
  northItemId = submission.invoiceItemId;
  northItemVersion = submission.itemVersion;
});

function readItemRoutesAs(demoIdentityKey: DemoIdentityKey) {
  const routeParameters = { invoiceItemId: northItemId };
  return Promise.all(
    [
      [getItemReviewViewRoute, ""],
      [getSourceRoute, "/source"],
      [getHistoryRoute, "/history"],
    ].map(([routeHandler, pathSuffix]) =>
      callRouteHandler(routeHandler as typeof getSourceRoute, {
        httpMethod: "GET",
        requestPath: `/api/items/${northItemId}${String(pathSuffix)}`,
        demoIdentityKey,
        routeParameters,
      }),
    ),
  );
}

describe("authentication", () => {
  it("rejects requests without a session with 401", async () => {
    const listResult = await callRouteHandler(listItemsRoute, {
      httpMethod: "GET",
      requestPath: "/api/items",
    });
    expect(listResult.httpStatus).toBe(401);
    expect(readErrorCode(listResult)).toBe("UNAUTHENTICATED");
  });

  it("rejects a forged bearer token with 401", async () => {
    const listResult = await callRouteHandler(listItemsRoute, {
      httpMethod: "GET",
      requestPath: "/api/items",
      extraHeaders: { authorization: "Bearer not-a-real-token" },
    });
    expect(listResult.httpStatus).toBe(401);
  });

  it("rejects cross-origin state-changing requests", async () => {
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-member",
      jsonBody: { sourceText: "Supplier: Cross Origin" },
      extraHeaders: { origin: "https://attacker.example" },
    });
    expect(submissionResult.httpStatus).toBe(403);
  });
});

describe("workspace isolation", () => {
  it("the north reviewer and the submitting member can read the item, source and history", async () => {
    for (const permittedIdentity of ["north-reviewer", "north-member"] as const) {
      const readResults = await readItemRoutesAs(permittedIdentity);
      expect(readResults.map((readResult) => readResult.httpStatus)).toEqual([200, 200, 200]);
    }
  });

  it("the south reviewer and south member get 404 on the north item's detail, source and history", async () => {
    for (const otherWorkspaceIdentity of ["south-reviewer", "south-member"] as const) {
      const readResults = await readItemRoutesAs(otherWorkspaceIdentity);
      expect(readResults.map((readResult) => readResult.httpStatus)).toEqual([404, 404, 404]);
    }
  });

  it("lists only items in the caller's scope", async () => {
    const southList = readResponseData<ListInvoiceItemsResponseData>(
      await callRouteHandler(listItemsRoute, {
        httpMethod: "GET",
        requestPath: "/api/items?pageSize=100",
        demoIdentityKey: "south-reviewer",
      }),
    );
    expect(southList.invoiceItems.map((queueItem) => queueItem.invoiceItemId)).not.toContain(
      northItemId,
    );

    const northReviewerList = readResponseData<ListInvoiceItemsResponseData>(
      await callRouteHandler(listItemsRoute, {
        httpMethod: "GET",
        requestPath: "/api/items?status=needs_review&pageSize=100",
        demoIdentityKey: "north-reviewer",
      }),
    );
    expect(northReviewerList.invoiceItems.map((queueItem) => queueItem.invoiceItemId)).toContain(
      northItemId,
    );
    expect(
      northReviewerList.invoiceItems.every((queueItem) => queueItem.itemStatus === "needs_review"),
    ).toBe(true);
  });

  it("the south reviewer cannot correct, rerun or decide a north item (404) and nothing changes", async () => {
    const routeParameters = { invoiceItemId: northItemId };
    const correctionResult = await callRouteHandler(saveCorrectionsRoute, {
      httpMethod: "PATCH",
      requestPath: `/api/items/${northItemId}/corrections`,
      demoIdentityKey: "south-reviewer",
      jsonBody: { expectedItemVersion: northItemVersion, correctedFieldValues: approvableValues },
      routeParameters,
    });
    const rerunResult = await callRouteHandler(rerunExtractionRoute, {
      httpMethod: "POST",
      requestPath: `/api/items/${northItemId}/extraction-attempts`,
      demoIdentityKey: "south-reviewer",
      routeParameters,
    });
    const decisionResult = await postDecisionAs("south-reviewer", northItemId, {
      decision: "approved",
      expectedItemVersion: northItemVersion,
      finalFieldValues: approvableValues,
    });
    expect([
      correctionResult.httpStatus,
      rerunResult.httpStatus,
      decisionResult.httpStatus,
    ]).toEqual([404, 404, 404]);

    const northView = readResponseData<{
      invoiceItem: { itemStatus: string; itemVersion: number };
    }>(
      await callRouteHandler(getItemReviewViewRoute, {
        httpMethod: "GET",
        requestPath: `/api/items/${northItemId}`,
        demoIdentityKey: "north-reviewer",
        routeParameters,
      }),
    );
    expect(northView.invoiceItem).toMatchObject({
      itemStatus: "needs_review",
      itemVersion: northItemVersion,
    });
  });

  it("the south reviewer's CSV export never contains north records", async () => {
    const northApproval = await postDecisionAs("north-reviewer", northItemId, {
      decision: "approved",
      expectedItemVersion: northItemVersion,
      finalFieldValues: approvableValues,
    });
    expect(northApproval.httpStatus).toBe(200);

    const southExport = await callRouteHandler(exportApprovedRecordsRoute, {
      httpMethod: "GET",
      requestPath: "/api/exports/approved-records",
      demoIdentityKey: "south-reviewer",
    });
    expect(southExport.httpStatus).toBe(200);
    expect(southExport.responseText).not.toContain(northItemId);
    expect(southExport.responseText).not.toContain("NS-501");
  });
});

describe("role permissions", () => {
  it("a member cannot correct, rerun, decide or export (403)", async () => {
    const submission = await submitInvoiceAs(
      "north-member",
      getExampleSourceText("north-complete"),
    );
    const routeParameters = { invoiceItemId: submission.invoiceItemId };

    const correctionResult = await callRouteHandler(saveCorrectionsRoute, {
      httpMethod: "PATCH",
      requestPath: `/api/items/${submission.invoiceItemId}/corrections`,
      demoIdentityKey: "north-member",
      jsonBody: {
        expectedItemVersion: submission.itemVersion,
        correctedFieldValues: approvableValues,
      },
      routeParameters,
    });
    const rerunResult = await callRouteHandler(rerunExtractionRoute, {
      httpMethod: "POST",
      requestPath: `/api/items/${submission.invoiceItemId}/extraction-attempts`,
      demoIdentityKey: "north-member",
      routeParameters,
    });
    const decisionResult = await postDecisionAs("north-member", submission.invoiceItemId, {
      decision: "approved",
      expectedItemVersion: submission.itemVersion,
      finalFieldValues: approvableValues,
    });
    const exportResult = await callRouteHandler(exportApprovedRecordsRoute, {
      httpMethod: "GET",
      requestPath: "/api/exports/approved-records",
      demoIdentityKey: "north-member",
    });

    expect(
      [correctionResult, rerunResult, decisionResult, exportResult].map(
        (routeResult) => routeResult.httpStatus,
      ),
    ).toEqual([403, 403, 403, 403]);
    expect(readErrorCode(decisionResult)).toBe("FORBIDDEN");
  });

  it("a reviewer cannot submit invoices (separation of duties)", async () => {
    const submissionResult = await callRouteHandler(submitInvoiceRoute, {
      httpMethod: "POST",
      requestPath: "/api/items",
      demoIdentityKey: "north-reviewer",
      jsonBody: { sourceText: getExampleSourceText("north-complete") },
    });
    expect(submissionResult.httpStatus).toBe(403);
  });

  it("a malformed item id is a 404, not a server error", async () => {
    const detailResult = await callRouteHandler(getItemReviewViewRoute, {
      httpMethod: "GET",
      requestPath: "/api/items/not-a-uuid",
      demoIdentityKey: "north-reviewer",
      routeParameters: { invoiceItemId: "not-a-uuid" },
    });
    expect(detailResult.httpStatus).toBe(404);
  });
});
