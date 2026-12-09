/**
 * Conversions between the API's date-only strings ("2027-01-15") and the local
 * `Date` objects a calendar widget works with. Dates are built from their parts in
 * local time, so a picked day never shifts by a time zone. Client-safe.
 */
import { format } from "date-fns";

import { isValidIsoCalendarDate } from "./invoice-fields";

export function parseIsoCalendarDate(isoCalendarDate: string): Date | undefined {
  if (!isValidIsoCalendarDate(isoCalendarDate)) {
    return undefined;
  }
  const [yearNumber, monthNumber, dayNumber] = isoCalendarDate.split("-").map(Number);
  if (yearNumber === undefined || monthNumber === undefined || dayNumber === undefined) {
    return undefined;
  }
  return new Date(yearNumber, monthNumber - 1, dayNumber);
}

export function formatAsIsoCalendarDate(calendarDate: Date): string {
  return format(calendarDate, "yyyy-MM-dd");
}

/** Unambiguous display text, e.g. "15 Jan 2027" (never 01/02 style). */
export function formatCalendarDateForDisplay(calendarDate: Date): string {
  return format(calendarDate, "d MMM yyyy");
}
