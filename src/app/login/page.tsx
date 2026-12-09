import { DemoIdentitySwitcher } from "@/components/demo-identity-switcher";
import { EmailPasswordSignInForm } from "@/components/email-password-sign-in-form";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <section aria-labelledby="quick-login-heading">
        <h1 id="quick-login-heading" className="text-2xl font-semibold text-slate-900">
          Quick login
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          One click signs you in as a demo account. Each workshop has a member, who submits
          invoices, and a reviewer, who checks, corrects, decides and exports.
        </p>
        <DemoIdentitySwitcher />
      </section>

      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        or sign in with email
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <section
        aria-labelledby="email-sign-in-heading"
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
      >
        <h2 id="email-sign-in-heading" className="font-semibold text-slate-900">
          Email and password
        </h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">
          For any account in Supabase Auth, including ones you create in Supabase Studio. A new
          account also needs a workspace and role before it can sign in (see the README).
        </p>
        <EmailPasswordSignInForm />
      </section>
    </div>
  );
}
