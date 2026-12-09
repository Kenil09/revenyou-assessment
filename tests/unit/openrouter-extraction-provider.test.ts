import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createOpenRouterExtractionProvider } from "@/integrations/openrouter/openrouter-extraction-provider";

/**
 * Exercises the live adapter end to end against a local stub of the
 * OpenAI-compatible API, so the request shape, response handling and failure
 * categories are tested without a real key. A real OpenRouter call is a manual
 * step documented in the README.
 */
type StubBehaviour = "respond" | "unauthorized" | "hang";

let stubBehaviour: StubBehaviour = "respond";
let lastRequestBody: Record<string, unknown> = {};
let stubServer: Server;
let stubBaseUrl = "";

const stubbedModelOutput = JSON.stringify({
  supplier_name: { value: "Harbor Tools", excerpt: "Supplier: Harbor Tools" },
  invoice_reference: { value: "HT-204", excerpt: "Invoice: HT-204" },
  currency_code: { value: "USD", excerpt: "USD 88.00" },
  total_payable_minor_units: { value: 8800, excerpt: "USD 88.00" },
  due_date: { value: null, excerpt: null },
});

function handleStubRequest(incomingMessage: IncomingMessage, serverResponse: ServerResponse) {
  const bodyChunks: Buffer[] = [];
  incomingMessage.on("data", (bodyChunk: Buffer) => bodyChunks.push(bodyChunk));
  incomingMessage.on("end", () => {
    lastRequestBody = JSON.parse(Buffer.concat(bodyChunks).toString("utf8")) as Record<
      string,
      unknown
    >;
    if (stubBehaviour === "hang") {
      return;
    }
    if (stubBehaviour === "unauthorized") {
      serverResponse.writeHead(401, { "content-type": "application/json" });
      serverResponse.end(JSON.stringify({ error: { message: "secret upstream detail" } }));
      return;
    }
    serverResponse.writeHead(200, { "content-type": "application/json" });
    serverResponse.end(
      JSON.stringify({
        id: "stub-completion",
        object: "chat.completion",
        created: 0,
        model: "stub/model-used",
        choices: [
          {
            index: 0,
            finish_reason: "stop",
            message: { role: "assistant", content: stubbedModelOutput, refusal: null },
          },
        ],
      }),
    );
  });
}

beforeAll(async () => {
  stubServer = createServer(handleStubRequest);
  await new Promise<void>((resolveListening) => {
    stubServer.listen(0, "127.0.0.1", resolveListening);
  });
  stubBaseUrl = `http://127.0.0.1:${String((stubServer.address() as AddressInfo).port)}/v1`;
});

afterAll(() => {
  stubServer.closeAllConnections();
  stubServer.close();
});

function createProviderForStub(extractionTimeoutMilliseconds = 2_000) {
  return createOpenRouterExtractionProvider({
    openRouterApiKey: "test-key",
    openRouterModel: "openai/gpt-4o-mini",
    extractionTimeoutMilliseconds,
    apiBaseUrl: stubBaseUrl,
  });
}

describe("OpenRouter extraction provider (against a local stub)", () => {
  it("sends a strict JSON-schema request with the source inside delimiters", async () => {
    stubBehaviour = "respond";
    const providerOutcome = await createProviderForStub().extractInvoiceFields(
      "Supplier: Harbor Tools\nInvoice: HT-204\nTotal payable: USD 88.00",
    );

    expect(providerOutcome).toEqual({
      outcomeKind: "responded",
      rawResponseText: stubbedModelOutput,
      modelName: "stub/model-used",
    });
    expect(lastRequestBody).toMatchObject({
      model: "openai/gpt-4o-mini",
      temperature: 0,
      response_format: {
        type: "json_schema",
        json_schema: { name: "invoice_fields", strict: true },
      },
    });
    const sentSchema = (
      lastRequestBody.response_format as { json_schema: { schema: Record<string, unknown> } }
    ).json_schema.schema;
    expect(sentSchema).not.toHaveProperty("$schema");
    expect(sentSchema).toMatchObject({ additionalProperties: false });
    const sentMessages = lastRequestBody.messages as { role: string; content: string }[];
    expect(sentMessages[0]?.content).toContain("untrusted DATA");
    expect(sentMessages[1]?.content).toMatch(/^<invoice_source>\n[\s\S]*\n<\/invoice_source>$/);
  });

  it("reports an HTTP error as provider_error without leaking the upstream message", async () => {
    stubBehaviour = "unauthorized";
    const providerOutcome = await createProviderForStub().extractInvoiceFields("Supplier: X");
    expect(providerOutcome).toEqual({
      outcomeKind: "failed",
      errorCategory: "provider_error",
      errorSummary: "The provider returned HTTP 401.",
      rawResponseText: null,
    });
  });

  it("reports a slow provider as timeout", async () => {
    stubBehaviour = "hang";
    const providerOutcome = await createProviderForStub(300).extractInvoiceFields("Supplier: X");
    expect(providerOutcome).toMatchObject({ outcomeKind: "failed", errorCategory: "timeout" });
  });

  it("reports a missing API key as configuration_error without calling the provider", async () => {
    const providerOutcome = await createOpenRouterExtractionProvider({
      openRouterApiKey: "",
      openRouterModel: "openai/gpt-4o-mini",
      extractionTimeoutMilliseconds: 1_000,
      apiBaseUrl: stubBaseUrl,
    }).extractInvoiceFields("Supplier: X");
    expect(providerOutcome).toMatchObject({
      outcomeKind: "failed",
      errorCategory: "configuration_error",
    });
  });
});
