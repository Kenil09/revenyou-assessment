import { describe, expect, it } from "vitest";

import { buildCsvDocument, escapeCsvValue } from "@/modules/export/export.helpers";

describe("escapeCsvValue", () => {
  it("leaves plain values unquoted", () => {
    expect(escapeCsvValue("NS-501")).toBe("NS-501");
    expect(escapeCsvValue(12540)).toBe("12540");
    expect(escapeCsvValue(null)).toBe("");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(escapeCsvValue('Harbor "Tools", LLC')).toBe('"Harbor ""Tools"", LLC"');
    expect(escapeCsvValue("line one\nline two")).toBe('"line one\nline two"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(escapeCsvValue('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(escapeCsvValue("+1")).toBe("'+1");
    expect(escapeCsvValue("@SUM(A1)")).toBe("'@SUM(A1)");
  });
});

describe("buildCsvDocument", () => {
  it("joins rows with CRLF and ends with a line break", () => {
    expect(buildCsvDocument(["a", "b"], [["x", 1]])).toBe("a,b\r\nx,1\r\n");
  });
});
