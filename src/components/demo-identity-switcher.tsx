"use client";

import { useState } from "react";

import { demoIdentities } from "@/app/api/auth/demo-login/contract";
import type {
  DemoIdentityKey,
  DemoLoginRequestBody,
  DemoLoginResponseData,
} from "@/app/api/auth/demo-login/contract";
import { callApi } from "@/lib/http/api-client";

export function DemoIdentitySwitcher() {
  const [pendingIdentityKey, setPendingIdentityKey] = useState<DemoIdentityKey | null>(null);
  const [signInErrorMessage, setSignInErrorMessage] = useState<string | null>(null);

  async function signInAs(demoIdentityKey: DemoIdentityKey) {
    setPendingIdentityKey(demoIdentityKey);
    setSignInErrorMessage(null);
    const requestBody: DemoLoginRequestBody = { demoIdentityKey };
    const signInResult = await callApi<DemoLoginResponseData>("/api/auth/demo-login", {
      httpMethod: "POST",
      jsonBody: requestBody,
    });
    if (!signInResult.isSuccess) {
      setSignInErrorMessage(signInResult.apiError.message);
      setPendingIdentityKey(null);
      return;
    }
    // A full page load after an identity change: the client router may hold pages
    // prefetched for the previous identity (or the signed-out redirect).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard reload
    window.location.assign("/");
  }

  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {demoIdentities.map((demoIdentity) => (
          <button
            key={demoIdentity.demoIdentityKey}
            type="button"
            data-testid={`demo-login-${demoIdentity.demoIdentityKey}`}
            disabled={pendingIdentityKey !== null}
            onClick={() => void signInAs(demoIdentity.demoIdentityKey)}
            className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-400 disabled:opacity-60"
          >
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-500">
              {demoIdentity.workspaceName}
            </span>
            <span className="mt-1 block font-semibold text-slate-900">
              {demoIdentity.displayName}
            </span>
            <span className="mt-1 block text-sm capitalize text-slate-600">
              {demoIdentity.workspaceRole}
              {pendingIdentityKey === demoIdentity.demoIdentityKey ? " · signing in…" : ""}
            </span>
            <span className="mt-1 block text-xs text-slate-400">{demoIdentity.emailAddress}</span>
          </button>
        ))}
      </div>
      {signInErrorMessage === null ? null : (
        <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
          {signInErrorMessage}
        </p>
      )}
    </div>
  );
}
