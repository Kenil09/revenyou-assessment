import { config as loadEnvironmentFile } from "dotenv";

// Integration tests use the local Supabase stack from .env.local, always in
// deterministic fixture mode, whatever the developer's own setting is.
loadEnvironmentFile({ path: ".env.local", quiet: true });
process.env.EXTRACTION_MODE = "fixture";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error(
    "Integration tests need the local stack: run `pnpm db:start && pnpm db:reset && pnpm env:local`.",
  );
}
