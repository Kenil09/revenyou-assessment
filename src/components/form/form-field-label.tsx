import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

type FormFieldLabelProps = {
  htmlFor: string;
  isRequired?: boolean;
  children: ReactNode;
};

export function FormFieldLabel({ htmlFor, isRequired = false, children }: FormFieldLabelProps) {
  return (
    <Label htmlFor={htmlFor} className="text-slate-700">
      <span>
        {children}
        {isRequired ? (
          <span aria-hidden="true" className="text-red-700">
            {" "}
            *
          </span>
        ) : null}
      </span>
    </Label>
  );
}
