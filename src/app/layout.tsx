import type { Metadata } from "next";
import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { Toaster } from "@/components/ui/sonner";

import { findSignedInActor } from "./_shared/load-page-actor";
import "./globals.css";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "AI Intake & Review Desk",
  description: "Turn raw invoice text into a reviewable, exportable record.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const signedInActor = await findSignedInActor();

  return (
    <html lang="en" className={cn("h-full font-sans antialiased")}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="text-base font-semibold text-slate-900">
              AI Intake &amp; Review Desk
            </Link>
            {signedInActor === null ? null : (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span
                  className="rounded-full bg-slate-100 px-3 py-1 text-slate-700"
                  data-testid="current-identity"
                >
                  {signedInActor.displayName} · {signedInActor.workspaceName} ·{" "}
                  <strong className="font-semibold capitalize">
                    {signedInActor.workspaceRole}
                  </strong>
                </span>
                <Link
                  href="/login"
                  className="rounded-md border border-slate-300 px-3 py-1 text-slate-700 hover:bg-slate-50"
                >
                  Switch identity
                </Link>
                <SignOutButton />
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        {/* Short-lived confirmations ("Corrections saved."). The app has no dark mode,
            so the theme is fixed instead of following the operating system. */}
        <Toaster position="top-right" theme="light" richColors closeButton duration={3000} />
      </body>
    </html>
  );
}
