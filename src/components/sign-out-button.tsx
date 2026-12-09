"use client";

import { useState } from "react";

import { callApi } from "@/lib/http/api-client";

export function SignOutButton() {
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    await callApi<{ signedOut: boolean }>("/api/auth/logout", { httpMethod: "POST" });
    // Full page load so no page cached for the signed-in identity stays visible.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard reload
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={() => void signOut()}
      disabled={isSigningOut}
      className="rounded-md px-3 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
    >
      Sign out
    </button>
  );
}
