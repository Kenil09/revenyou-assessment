import { describe, expect, it } from "vitest";

import { convertDecimalAmountToMinorUnits, formatMinorUnitsAsDecimal } from "@/shared/money";

describe("convertDecimalAmountToMinorUnits", () => {
  it.each([
    ["125.40", "AED", 12540],
    ["88.00", "USD", 8800],
    ["88", "USD", 8800],
    ["1,250.5", "EUR", 125050],
    ["500", "JPY", 500],
    ["1.250", "KWD", 1250],
    ["0", "AED", 0],
  ])("converts %s %s to %i minor units", (amountText, currencyCode, expectedMinorUnits) => {
    expect(convertDecimalAmountToMinorUnits(amountText, currencyCode)).toBe(expectedMinorUnits);
  });

  it.each([
    ["12.345", "AED"],
    ["-5.00", "USD"],
    ["1.5", "JPY"],
    ["abc", "USD"],
    ["", "USD"],
  ])("rejects %s %s", (amountText, currencyCode) => {
    expect(convertDecimalAmountToMinorUnits(amountText, currencyCode)).toBeNull();
  });

  it("uses integer arithmetic, so 0.29 USD is exactly 29", () => {
    expect(convertDecimalAmountToMinorUnits("0.29", "USD")).toBe(29);
  });
});

describe("formatMinorUnitsAsDecimal", () => {
  it.each([
    [12540, "AED", "125.40"],
    [5, "USD", "0.05"],
    [500, "JPY", "500"],
    [1250, "KWD", "1.250"],
  ])("formats %i %s as %s", (minorUnits, currencyCode, expectedText) => {
    expect(formatMinorUnitsAsDecimal(minorUnits, currencyCode)).toBe(expectedText);
  });
});
