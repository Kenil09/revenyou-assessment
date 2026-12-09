"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";

import { signInRequestBodySchema } from "@/app/api/auth/sign-in/contract";
import type { SignInRequestBody, SignInResponseData } from "@/app/api/auth/sign-in/contract";
import { FormInput } from "@/components/form/form-input";
import { FormRootError } from "@/components/form/form-root-error";
import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/http/api-client";

/** Sign in as any Supabase Auth user, e.g. one created in Supabase Studio. */
export function EmailPasswordSignInForm() {
  const signInForm = useForm<SignInRequestBody>({
    resolver: zodResolver(signInRequestBodySchema),
    defaultValues: { emailAddress: "", password: "" },
  });

  async function signIn(credentials: SignInRequestBody) {
    const signInResult = await callApi<SignInResponseData>("/api/auth/sign-in", {
      httpMethod: "POST",
      jsonBody: credentials,
    });
    if (!signInResult.isSuccess) {
      signInForm.setError("root.serverError", { message: signInResult.apiError.message });
      return;
    }
    // A full page load after an identity change: the client router may hold pages
    // prefetched for the previous identity (or the signed-out redirect).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard reload
    window.location.assign("/");
  }

  return (
    <FormProvider {...signInForm}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(formEvent) => void signInForm.handleSubmit(signIn)(formEvent)}
      >
        <FormInput<SignInRequestBody>
          name="emailAddress"
          label="Email"
          type="email"
          isRequired
          autoComplete="email"
          placeholder="you@example.com"
          testId="sign-in-email"
        />
        <FormInput<SignInRequestBody>
          name="password"
          label="Password"
          type="password"
          isRequired
          autoComplete="current-password"
          testId="sign-in-password"
        />
        <FormRootError />
        <Button
          type="submit"
          disabled={signInForm.formState.isSubmitting}
          data-testid="sign-in-submit"
        >
          {signInForm.formState.isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </FormProvider>
  );
}
