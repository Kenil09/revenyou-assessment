// Fails when src/lib/supabase/database.types.ts does not match the local database,
// i.e. a migration changed without running `pnpm db:types`.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const committedTypesPath = "src/lib/supabase/database.types.ts";
const temporaryDirectoryPath = mkdtempSync(path.join(tmpdir(), "database-types-"));
const freshlyGeneratedTypesPath = path.join(temporaryDirectoryPath, "database.types.ts");

const generatedTypesSource = execFileSync(
  "pnpm",
  ["-s", "supabase", "gen", "types", "typescript", "--schema", "public"],
  { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
);
writeFileSync(freshlyGeneratedTypesPath, generatedTypesSource);
execFileSync(
  "pnpm",
  ["-s", "prettier", "--config", ".prettierrc.json", "--write", freshlyGeneratedTypesPath],
  {
    stdio: "ignore",
  },
);

const areTypesCurrent =
  readFileSync(freshlyGeneratedTypesPath, "utf8") === readFileSync(committedTypesPath, "utf8");

if (!areTypesCurrent) {
  console.error(`${committedTypesPath} is out of date. Run: pnpm db:reset && pnpm db:types`);
  process.exit(1);
}
console.log(`${committedTypesPath} matches the local database schema.`);
