import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";

import { ApplicationError, isApplicationErrorCode } from "@/lib/errors/application-error";

/**
 * Turns a database error into an ApplicationError. Database functions raise stable
 * codes (e.g. ITEM_VERSION_CONFLICT) as their message; anything else becomes a
 * generic DATABASE_FAILURE so raw database text never reaches a client.
 */
export function createDatabaseFailure(databaseError: PostgrestError): ApplicationError {
  const raisedCode = databaseError.message;
  if (isApplicationErrorCode(raisedCode)) {
    if (raisedCode === "INVOICE_FIELDS_NOT_APPROVABLE") {
      return new ApplicationError(raisedCode, {
        safeDetails: { invalidFieldNames: databaseError.details.split(",").filter(Boolean) },
        cause: databaseError,
      });
    }
    return new ApplicationError(raisedCode, { cause: databaseError });
  }
  if (databaseError.code === "42501") {
    return new ApplicationError("FORBIDDEN", { cause: databaseError });
  }
  return new ApplicationError("DATABASE_FAILURE", { cause: databaseError });
}

/** Returns query data or throws, so a failed read is never mistaken for "no rows". */
export function requireDatabaseResult<ResultData>(queryResult: {
  data: ResultData | null;
  error: PostgrestError | null;
}): ResultData {
  if (queryResult.error !== null) {
    throw createDatabaseFailure(queryResult.error);
  }
  if (queryResult.data === null) {
    throw new ApplicationError("DATABASE_FAILURE", {
      message: "The data store returned no result.",
    });
  }
  return queryResult.data;
}
