import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

import type { SignInResponseData } from "@/app/api/auth/sign-in/contract";
import { POST as signInRoute } from "@/app/api/auth/sign-in/route";
import type { Database } from "@/lib/supabase/database.types";

import { callRouteHandler, readErrorCode, readResponseData } from "./support/api-test-client";

const southWorkshopId = "10000000-0000-4000-8000-000000000002";

function createServiceRoleClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

function signInWith(emailAddress: string, password: string) {
  return callRouteHandler(signInRoute, {
    httpMethod: "POST",
    requestPath: "/api/auth/sign-in",
    jsonBody: { emailAddress, password },
  });
}

function hasSessionCookie(responseHeaders: Headers): boolean {
  return responseHeaders
    .getSetCookie()
    .some((setCookieHeader) => /^sb-[^=]+-auth-token[^=]*=[^;]+/.test(setCookieHeader));
}

const createdUserIds: string[] = [];

afterAll(async () => {
  const serviceRoleClient = createServiceRoleClient();
  for (const createdUserId of createdUserIds) {
    await serviceRoleClient.auth.admin.deleteUser(createdUserId);
  }
});

describe("email and password sign-in", () => {
  it("signs in a seeded account and sets the session cookie", async () => {
    const signInResult = await signInWith("north.reviewer@demo.test", "demo-password");
    expect(signInResult.httpStatus).toBe(200);
    expect(readResponseData<SignInResponseData>(signInResult)).toEqual({
      displayName: "Rami North (Reviewer)",
      workspaceName: "North Workshop",
      workspaceRole: "reviewer",
    });
    expect(hasSessionCookie(signInResult.responseHeaders)).toBe(true);
  });

  it("rejects a wrong password with 401 and sets no session", async () => {
    const signInResult = await signInWith("north.reviewer@demo.test", "not-the-password");
    expect(signInResult.httpStatus).toBe(401);
    expect(readErrorCode(signInResult)).toBe("INVALID_CREDENTIALS");
    expect(hasSessionCookie(signInResult.responseHeaders)).toBe(false);
  });

  it("rejects an invalid email address with 400", async () => {
    const signInResult = await signInWith("not-an-email", "demo-password");
    expect(signInResult.httpStatus).toBe(400);
  });

  it("a user created outside the app gets a profile, and signs in once given a workspace", async () => {
    const serviceRoleClient = createServiceRoleClient();
    const emailAddress = `studio.user.${crypto.randomUUID()}@demo.test`;
    // Same as "Add user" in Supabase Studio.
    const createdUser = await serviceRoleClient.auth.admin.createUser({
      email: emailAddress,
      password: "studio-password",
      email_confirm: true,
    });
    const createdUserId = createdUser.data.user?.id ?? "";
    expect(createdUserId).not.toBe("");
    createdUserIds.push(createdUserId);

    const createdProfile = await serviceRoleClient
      .from("user_profiles")
      .select("display_name, email_address")
      .eq("user_id", createdUserId)
      .single();
    expect(createdProfile.data).toEqual({
      display_name: emailAddress,
      email_address: emailAddress,
    });

    const signInWithoutWorkspace = await signInWith(emailAddress, "studio-password");
    expect(signInWithoutWorkspace.httpStatus).toBe(403);
    expect(readErrorCode(signInWithoutWorkspace)).toBe("ACCOUNT_HAS_NO_WORKSPACE");
    expect(hasSessionCookie(signInWithoutWorkspace.responseHeaders)).toBe(false);

    // Same as adding a row in Studio's table editor.
    const membershipInsert = await serviceRoleClient.from("workspace_memberships").insert({
      user_id: createdUserId,
      workspace_id: southWorkshopId,
      workspace_role: "member",
    });
    expect(membershipInsert.error).toBeNull();

    const signInWithWorkspace = await signInWith(emailAddress, "studio-password");
    expect(signInWithWorkspace.httpStatus).toBe(200);
    expect(readResponseData<SignInResponseData>(signInWithWorkspace)).toEqual({
      displayName: emailAddress,
      workspaceName: "South Workshop",
      workspaceRole: "member",
    });
  });
});
