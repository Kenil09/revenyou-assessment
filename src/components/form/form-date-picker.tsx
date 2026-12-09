"use client";

import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import type { FieldValues, Path, PathValue } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  formatAsIsoCalendarDate,
  formatCalendarDateForDisplay,
  parseIsoCalendarDate,
} from "@/shared/calendar-date";

type FormDatePickerProps<FormValues extends FieldValues> = {
  name: Path<FormValues>;
  inputId: string;
  placeholder: string;
  isOptional: boolean;
  hasError: boolean;
  testId: string;
};

const earliestSelectableMonth = new Date(2000, 0);
const latestSelectableMonth = new Date(2100, 11);

/**
 * shadcn date picker (Popover + Calendar) bound to a form field that stores the
 * date as "YYYY-MM-DD", or "" when empty, so form and API schemas stay unchanged.
 */
export function FormDatePicker<FormValues extends FieldValues>({
  name,
  inputId,
  placeholder,
  isOptional,
  hasError,
  testId,
}: FormDatePickerProps<FormValues>) {
  const { control, setValue } = useFormContext<FormValues>();
  const watchedFieldValue: unknown = useWatch({ control, name });
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const fieldText = typeof watchedFieldValue === "string" ? watchedFieldValue : "";
  const selectedDate = parseIsoCalendarDate(fieldText);

  function storeDate(isoCalendarDate: string) {
    // The field holds a date-only string; this generic component cannot prove that
    // to TypeScript, so the value is cast at this one boundary.
    setValue(name, isoCalendarDate as PathValue<FormValues, Path<FormValues>>, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }

  return (
    <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
      <PopoverTrigger asChild>
        <Button
          id={inputId}
          type="button"
          variant="outline"
          data-testid={testId}
          data-value={fieldText}
          aria-invalid={hasError ? true : undefined}
          className="mt-1 h-9 w-full justify-start text-left font-normal"
        >
          <CalendarIcon aria-hidden="true" />
          {selectedDate === undefined ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            formatCalendarDateForDisplay(selectedDate)
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          // Larger day cells (36px instead of 28px) for a roomier picker and easier tapping.
          className="p-3 [--cell-size:--spacing(9)]"
          selected={selectedDate}
          {...(selectedDate === undefined ? {} : { defaultMonth: selectedDate })}
          startMonth={earliestSelectableMonth}
          endMonth={latestSelectableMonth}
          onSelect={(pickedDate) => {
            storeDate(pickedDate === undefined ? "" : formatAsIsoCalendarDate(pickedDate));
            setIsCalendarOpen(false);
          }}
        />
        {isOptional && selectedDate !== undefined ? (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              data-testid={`${testId}-clear`}
              onClick={() => {
                storeDate("");
                setIsCalendarOpen(false);
              }}
            >
              Clear date
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
