import { z } from "zod";

const publicEnvironmentSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(
      "NEXT_PUBLIC_SUPABASE_URL must be a URL (run `pnpm env:local`).",
    ),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
      .string()
      .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required (run `pnpm env:local`)."),
  })
  .transform((parsedVariables) => ({
    supabaseUrl: parsedVariables.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: parsedVariables.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  }));

/**
 * Client-safe settings. `process.env.NEXT_PUBLIC_*` must be referenced literally so
 * Next.js can inline the values into the browser bundle.
 */
export const publicEnvironment = publicEnvironmentSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
