import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";
import { parsePeriod, periodRange, within } from "./period";

describe("csv", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Kite Labs, Lahore")).toBe('"Kite Labs, Lahore"');
    expect(csvCell('The "big" one')).toBe('"The ""big"" one"');
    expect(csvCell("line one\nline two")).toBe('"line one\nline two"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(1250)).toBe("1250");
  });

  it("keeps text that looks like a formula as plain text", () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell("+92 300 1234567")).toBe("'+92 300 1234567");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-1+1")).toBe("'-1+1");
    expect(csvCell(-5)).toBe("-5");
  });

  it("writes dates as days, with a BOM and CRLF rows", () => {
    expect(csvCell(new Date("2027-02-15T10:00:00Z"))).toBe("2027-02-15");
    expect(toCsv(["A", "B"], [[1, "x"]])).toBe("\uFEFFA,B\r\n1,x\r\n");
  });
});

describe("periods", () => {
  const now = new Date("2026-12-23T15:00:00Z");

  it("falls back to the last 90 days for unknown values", () => {
    expect(parsePeriod("ytd")).toBe("ytd");
    expect(parsePeriod("toString")).toBe("90d");
    expect(parsePeriod(undefined)).toBe("90d");
  });

  it("uses whole UTC days", () => {
    expect(periodRange("30d", now).from?.toISOString()).toBe("2026-11-24T00:00:00.000Z");
    expect(periodRange("ytd", now).from?.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    const last = periodRange("last-year", now);
    expect([last.from?.toISOString(), last.to?.toISOString()]).toEqual([
      "2025-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);
    expect(within(periodRange("all", now))).toBeUndefined();
  });
});
