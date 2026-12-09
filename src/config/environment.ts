import "server-only";

import { z } from "zod";

import { extractionSettings } from "@/config";

import { publicEnvironment } from "./public-environment";

const serverEnvironmentSchema = z
  .object({
    SUPABASE_SECRET_KEY: z
      .string()
      .min(1, "SUPABASE_SECRET_KEY is required (run `pnpm env:local`)."),
    EXTRACTION_MODE: z.enum(["fixture", "live"]).default("fixture"),
    OPENROUTER_API_KEY: z.string().optional(),
    OPENROUTER_MODEL: z.string().min(1).default("openai/gpt-4o-mini"),
    EXTRACTION_TIMEOUT_MILLISECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(extractionSettings.defaultTimeoutMilliseconds),
  })
  .transform((parsedVariables) => ({
    supabaseSecretKey: parsedVariables.SUPABASE_SECRET_KEY,
    extractionMode: parsedVariables.EXTRACTION_MODE,
    openRouterApiKey: parsedVariables.OPENROUTER_API_KEY?.trim() ?? "",
    openRouterModel: parsedVariables.OPENROUTER_MODEL,
    extractionTimeoutMilliseconds: parsedVariables.EXTRACTION_TIMEOUT_MILLISECONDS,
  }));

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema> & typeof publicEnvironment;

let cachedServerEnvironment: ServerEnvironment | undefined;

/** Parses server environment variables once. Throws a readable error when misconfigured. */
export function getServerEnvironment(): ServerEnvironment {
  if (cachedServerEnvironment === undefined) {
    const parsedServerVariables = serverEnvironmentSchema.parse({
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
      EXTRACTION_MODE: process.env.EXTRACTION_MODE || undefined,
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
      OPENROUTER_MODEL: process.env.OPENROUTER_MODEL || undefined,
      EXTRACTION_TIMEOUT_MILLISECONDS: process.env.EXTRACTION_TIMEOUT_MILLISECONDS || undefined,
    });
    cachedServerEnvironment = { ...publicEnvironment, ...parsedServerVariables };
  }
  return cachedServerEnvironment;
}
