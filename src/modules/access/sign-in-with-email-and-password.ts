import "server-only";

import { ApplicationError } from "@/lib/errors/application-error";
import type { DatabaseClient } from "@/lib/supabase/database-client";

import type { CurrentActor } from "./access.types";
import { getCurrentActor } from "./get-current-actor";

/**
 * Signs a user in on the given request-scoped client (which writes the session
 * cookies) and returns their workspace identity. An account without a workspace is
 * signed straight back out, so it never holds a session that can't do anything.
 */
export async function signInWithEmailAndPassword(
  userDatabaseClient: DatabaseClient,
  credentials: { emailAddress: string; password: string },
): Promise<CurrentActor> {
  const signInResult = await userDatabaseClient.auth.signInWithPassword({
    email: credentials.emailAddress,
    password: credentials.password,
  });
  if (signInResult.error !== null) {
    throw new ApplicationError("INVALID_CREDENTIALS", { cause: signInResult.error });
  }

  try {
    return await getCurrentActor(userDatabaseClient);
  } catch (actorError) {
    await userDatabaseClient.auth.signOut({ scope: "local" });
    throw actorError;
  }
}
