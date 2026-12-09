import "server-only";

import { redirect } from "next/navigation";

import { ApplicationError } from "@/lib/errors/application-error";
import type { DatabaseClient } from "@/lib/supabase/database-client";
import { createServerComponentDatabaseClient } from "@/lib/supabase/server-component-client";
import { getCurrentActor } from "@/modules/access";
import type { CurrentActor } from "@/modules/access";

/** For pages: the signed-in actor and their RLS-scoped client, or a redirect to /login. */
export async function loadPageActor(): Promise<{
  currentActor: CurrentActor;
  userDatabaseClient: DatabaseClient;
}> {
  const userDatabaseClient = await createServerComponentDatabaseClient();
  try {
    const currentActor = await getCurrentActor(userDatabaseClient);
    return { currentActor, userDatabaseClient };
  } catch (actorError) {
    const isSignedOutOrWithoutWorkspace =
      actorError instanceof ApplicationError &&
      (actorError.errorCode === "UNAUTHENTICATED" ||
        actorError.errorCode === "ACCOUNT_HAS_NO_WORKSPACE");
    if (isSignedOutOrWithoutWorkspace) {
      redirect("/login");
    }
    throw actorError;
  }
}

/** For the header: the actor when signed in, otherwise null (never redirects). */
export async function findSignedInActor(): Promise<CurrentActor | null> {
  try {
    return await getCurrentActor(await createServerComponentDatabaseClient());
  } catch {
    return null;
  }
}
