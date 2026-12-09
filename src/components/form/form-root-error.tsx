"use client";

import { useFormContext } from "react-hook-form";

/**
 * Shows the form-level error a submit handler sets with
 * `setError("root.serverError", { message })`, e.g. an API 409 or 413.
 */
export function FormRootError() {
  const {
    formState: { errors: formErrors },
  } = useFormContext();
  const serverErrorMessage = formErrors.root?.serverError?.message;

  if (serverErrorMessage === undefined) {
    return null;
  }
  return (
    <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
      {serverErrorMessage}
    </p>
  );
}
