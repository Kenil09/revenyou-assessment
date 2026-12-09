"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";

import { invoiceSubmissionFormSchema, sourceFileFormFieldName } from "@/app/api/items/contract";
import type {
  InvoiceSubmissionFormValues,
  SubmitInvoiceResponseData,
} from "@/app/api/items/contract";
import { FormInput } from "@/components/form/form-input";
import { FormRootError } from "@/components/form/form-root-error";
import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/http/api-client";

export function SubmitInvoiceForm() {
  const router = useRouter();
  const submissionForm = useForm<InvoiceSubmissionFormValues>({
    resolver: zodResolver(invoiceSubmissionFormSchema),
    defaultValues: { sourceText: "", sourceFile: null },
  });

  async function submitInvoice(formValues: InvoiceSubmissionFormValues) {
    let submissionResult;
    if (formValues.sourceFile === null) {
      submissionResult = await callApi<SubmitInvoiceResponseData>("/api/items", {
        httpMethod: "POST",
        jsonBody: { sourceText: formValues.sourceText },
      });
    } else {
      const uploadFormData = new FormData();
      uploadFormData.append(sourceFileFormFieldName, formValues.sourceFile);
      submissionResult = await callApi<SubmitInvoiceResponseData>("/api/items", {
        httpMethod: "POST",
        formDataBody: uploadFormData,
      });
    }

    if (!submissionResult.isSuccess) {
      submissionForm.setError("root.serverError", { message: submissionResult.apiError.message });
      return;
    }
    submissionForm.reset();
    toast.success(
      submissionResult.responseData.itemStatus === "ai_failed"
        ? "Invoice submitted. AI extraction failed; a reviewer can retry or review it manually."
        : "Invoice submitted and fields extracted for review.",
    );
    router.push(`/items/${submissionResult.responseData.invoiceItemId}`);
    router.refresh();
  }

  return (
    <FormProvider {...submissionForm}>
      <form
        onSubmit={(formEvent) => void submissionForm.handleSubmit(submitInvoice)(formEvent)}
        className="mt-4 space-y-4"
        noValidate
      >
        <FormInput<InvoiceSubmissionFormValues>
          name="sourceText"
          label="Invoice text"
          type="textarea"
          rowCount={6}
          testId="source-text-input"
          placeholder={"Supplier: …\nInvoice: …\nTotal payable: AED 125.40\nDue: 2027-01-15"}
        />
        <FormInput<InvoiceSubmissionFormValues>
          name="sourceFile"
          label="…or one .txt file"
          type="file"
          acceptedFileTypes=".txt,text/plain"
          helperText="UTF-8 text only. Paste text or choose a file, not both."
        />
        <FormRootError />
        <Button
          type="submit"
          disabled={submissionForm.formState.isSubmitting}
          data-testid="submit-invoice"
        >
          {submissionForm.formState.isSubmitting ? "Submitting and extracting…" : "Submit invoice"}
        </Button>
      </form>
    </FormProvider>
  );
}
