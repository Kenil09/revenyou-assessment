"use client";

import type { HTMLAttributes } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues, Path, PathValue } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { FormDatePicker } from "./form-date-picker";
import { FormFieldLabel } from "./form-field-label";

export type FormInputType = "text" | "email" | "password" | "textarea" | "date" | "file";

type FormInputProps<FormValues extends FieldValues> = {
  name: Path<FormValues>;
  label: string;
  type?: FormInputType;
  isRequired?: boolean;
  placeholder?: string;
  helperText?: string;
  /** For text inputs, e.g. "decimal" to show a numeric keypad on phones. */
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  /** Browser autofill hint, e.g. "email" or "current-password". */
  autoComplete?: HTMLInputElement["autocomplete"];
  /** For textareas. */
  rowCount?: number;
  /** For file inputs, e.g. ".txt,text/plain". */
  acceptedFileTypes?: string;
  /** Defaults to `form-field-<name>`. */
  testId?: string;
};

/**
 * One form field: label, control and validation message, wired to the surrounding
 * `<FormProvider>` through `useFormContext`, so forms only list their fields.
 * Validation rules live in the form's zod schema (via `zodResolver`).
 */
export function FormInput<FormValues extends FieldValues>({
  name,
  label,
  type = "text",
  isRequired = false,
  placeholder,
  helperText,
  inputMode,
  autoComplete,
  rowCount = 4,
  acceptedFileTypes,
  testId,
}: FormInputProps<FormValues>) {
  const { register, getFieldState, formState } = useFormContext<FormValues>();
  const { error: fieldError } = getFieldState(name, formState);
  const inputId = `form-field-${name.replaceAll(".", "-")}`;
  const messageId = `${inputId}-message`;
  const hasError = fieldError !== undefined;
  const sharedControlProps = {
    id: inputId,
    "data-testid": testId ?? inputId,
    "aria-invalid": hasError ? true : undefined,
    "aria-describedby": hasError || helperText !== undefined ? messageId : undefined,
  } as const;

  return (
    <div>
      <FormFieldLabel htmlFor={inputId} isRequired={isRequired}>
        {label}
      </FormFieldLabel>

      {type === "textarea" ? (
        <Textarea
          {...sharedControlProps}
          {...register(name)}
          rows={rowCount}
          placeholder={placeholder}
          className="mt-1 font-mono"
        />
      ) : null}

      {type === "text" || type === "email" || type === "password" ? (
        <Input
          {...sharedControlProps}
          {...register(name)}
          type={type}
          placeholder={placeholder}
          inputMode={inputMode}
          autoComplete={autoComplete}
          className="mt-1 h-9"
        />
      ) : null}

      {type === "date" ? (
        <FormDatePicker<FormValues>
          name={name}
          inputId={inputId}
          placeholder={placeholder ?? "Pick a date"}
          isOptional={!isRequired}
          hasError={hasError}
          testId={testId ?? inputId}
        />
      ) : null}

      {type === "file" ? (
        <FormFileInput<FormValues>
          name={name}
          controlProps={sharedControlProps}
          acceptedFileTypes={acceptedFileTypes}
        />
      ) : null}

      {hasError ? (
        <p id={messageId} role="alert" className="mt-1 text-sm text-red-700">
          {fieldError.message}
        </p>
      ) : helperText === undefined ? null : (
        <p id={messageId} className="mt-1 text-xs text-slate-500">
          {helperText}
        </p>
      )}
    </div>
  );
}

/** Stores the chosen `File` (or null) in the form; validation reads it there. */
function FormFileInput<FormValues extends FieldValues>({
  name,
  controlProps,
  acceptedFileTypes,
}: {
  name: Path<FormValues>;
  controlProps: Record<string, unknown>;
  acceptedFileTypes: string | undefined;
}) {
  const { setValue } = useFormContext<FormValues>();

  return (
    <Input
      {...controlProps}
      name={name}
      type="file"
      accept={acceptedFileTypes}
      onChange={(changeEvent) => {
        const chosenFile = changeEvent.target.files?.[0] ?? null;
        // The field holds a File or null; cast once at this generic boundary.
        setValue(name, chosenFile as PathValue<FormValues, Path<FormValues>>, {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: true,
        });
      }}
      className="mt-1 h-9"
    />
  );
}
