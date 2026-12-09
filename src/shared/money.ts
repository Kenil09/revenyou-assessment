import { currencyMinorUnitExponents, defaultCurrencyMinorUnitExponent } from "@/config";

export function getCurrencyMinorUnitExponent(currencyCode: string): {
  minorUnitExponent: number;
  isKnownCurrency: boolean;
} {
  const knownExponent = currencyMinorUnitExponents[currencyCode.toUpperCase()];
  return knownExponent === undefined
    ? { minorUnitExponent: defaultCurrencyMinorUnitExponent, isKnownCurrency: false }
    : { minorUnitExponent: knownExponent, isKnownCurrency: true };
}

const decimalAmountPattern = /^\d{1,3}(?:,\d{3})*(?:\.\d+)?$|^\d+(?:\.\d+)?$/;

/**
 * Converts a decimal amount such as "125.40" or "1,250.5" into integer minor units
 * for the currency ("AED" -> 12540). Uses string arithmetic, never floating point.
 * Returns null when the text is not a plain non-negative amount, or has more
 * decimal places than the currency allows.
 */
export function convertDecimalAmountToMinorUnits(
  decimalAmountText: string,
  currencyCode: string,
): number | null {
  const normalizedAmountText = decimalAmountText.trim();
  if (!decimalAmountPattern.test(normalizedAmountText)) {
    return null;
  }
  const { minorUnitExponent } = getCurrencyMinorUnitExponent(currencyCode);
  const [wholeUnitsText = "", fractionalUnitsText = ""] = normalizedAmountText
    .replaceAll(",", "")
    .split(".");

  const significantFractionText = fractionalUnitsText.replace(/0+$/, "");
  if (significantFractionText.length > minorUnitExponent) {
    return null;
  }
  const paddedFractionText = fractionalUnitsText
    .slice(0, minorUnitExponent)
    .padEnd(minorUnitExponent, "0");
  const minorUnits = Number(`${wholeUnitsText}${paddedFractionText}`);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

/** Formats integer minor units as a decimal string for display ("12540", "AED" -> "125.40"). */
export function formatMinorUnitsAsDecimal(minorUnits: number, currencyCode: string): string {
  const { minorUnitExponent } = getCurrencyMinorUnitExponent(currencyCode);
  if (minorUnitExponent === 0) {
    return String(minorUnits);
  }
  const paddedDigits = String(minorUnits).padStart(minorUnitExponent + 1, "0");
  return `${paddedDigits.slice(0, -minorUnitExponent)}.${paddedDigits.slice(-minorUnitExponent)}`;
}
