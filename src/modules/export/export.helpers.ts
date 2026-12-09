/**
 * CSV building (RFC 4180). Pure, so it is unit tested directly.
 */

const spreadsheetFormulaPrefixes = ["=", "+", "-", "@", "\t", "\r"];

/**
 * Quotes a value when needed and neutralises spreadsheet formulas: a text cell
 * starting with = + - @ is prefixed with an apostrophe so it is not executed.
 */
export function escapeCsvValue(cellValue: string | number | null): string {
  if (cellValue === null) {
    return "";
  }
  if (typeof cellValue === "number") {
    return String(cellValue);
  }
  const formulaSafeText = spreadsheetFormulaPrefixes.some((formulaPrefix) =>
    cellValue.startsWith(formulaPrefix),
  )
    ? `'${cellValue}`
    : cellValue;
  const needsQuoting =
    /[",\r\n]/.test(formulaSafeText) || formulaSafeText !== formulaSafeText.trim();
  return needsQuoting ? `"${formulaSafeText.replaceAll('"', '""')}"` : formulaSafeText;
}

export function buildCsvDocument(
  headerNames: readonly string[],
  dataRows: readonly (readonly (string | number | null)[])[],
): string {
  const csvLines = [headerNames, ...dataRows].map((rowValues) =>
    rowValues.map((cellValue) => escapeCsvValue(cellValue)).join(","),
  );
  return `${csvLines.join("\r\n")}\r\n`;
}
