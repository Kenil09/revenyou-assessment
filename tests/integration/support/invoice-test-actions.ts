import { GET as getItemReviewViewRoute } from "@/app/api/items/[invoiceItemId]/route";
import type { ItemReviewViewResponseData } from "@/app/api/items/[invoiceItemId]/contract";
import { POST as recordDecisionRoute } from "@/app/api/items/[invoiceItemId]/decision/route";
import type { DemoIdentityKey } from "@/app/api/auth/demo-login/contract";
import type { SubmitInvoiceResponseData } from "@/app/api/items/contract";
import { POST as submitInvoiceRoute } from "@/app/api/items/route";
import { knownFixtureDocuments } from "@/integrations/fixture/fixture-responses";

import { callRouteHandler, readResponseData } from "./api-test-client";

export function getExampleSourceText(fixtureName: string): string {
  const fixtureDocument = knownFixtureDocuments.find(
    (knownDocument) => knownDocument.fixtureName === fixtureName,
  );
  if (fixtureDocument === undefined) throw new Error(`Unknown fixture ${fixtureName}`);
  return fixtureDocument.sourceText;
}

export async function submitInvoiceAs(
  demoIdentityKey: DemoIdentityKey,
  sourceText: string,
): Promise<SubmitInvoiceResponseData> {
  const submissionResult = await callRouteHandler(submitInvoiceRoute, {
    httpMethod: "POST",
    requestPath: "/api/items",
    demoIdentityKey,
    jsonBody: { sourceText },
  });
  if (submissionResult.httpStatus !== 201) {
    throw new Error(`Submission failed: ${submissionResult.responseText}`);
  }
  return readResponseData<SubmitInvoiceResponseData>(submissionResult);
}

export async function loadItemReviewViewAs(
  demoIdentityKey: DemoIdentityKey,
  invoiceItemId: string,
): Promise<ItemReviewViewResponseData> {
  return readResponseData<ItemReviewViewResponseData>(
    await callRouteHandler(getItemReviewViewRoute, {
      httpMethod: "GET",
      requestPath: `/api/items/${invoiceItemId}`,
      demoIdentityKey,
      routeParameters: { invoiceItemId },
    }),
  );
}

export function postDecisionAs(
  demoIdentityKey: DemoIdentityKey,
  invoiceItemId: string,
  decisionBody: unknown,
) {
  return callRouteHandler(recordDecisionRoute, {
    httpMethod: "POST",
    requestPath: `/api/items/${invoiceItemId}/decision`,
    demoIdentityKey,
    jsonBody: decisionBody,
    routeParameters: { invoiceItemId },
  });
}

/** Builds a unique, fresh invoice text so tests never depend on each other's items. */
export function createUniqueInvoiceText(simulationMarker: string): string {
  return `Supplier: Test Supplier ${crypto.randomUUID()}\nTotal payable: AED 10.00\n${simulationMarker}`;
}
