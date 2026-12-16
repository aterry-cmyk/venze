import { describe, expect, it } from "vitest";
import { csvRow } from "@/lib/csv";

describe("player export CSV", () => {
  it("quotes cells and doubles quotes", () => {
    expect(csvRow(["ana", 'Ana "La 10"', 12, null])).toBe('"ana","Ana ""La 10""","12",""');
  });
  it("defuses cells a spreadsheet would run as a formula", () => {
    expect(csvRow(["=HYPERLINK(\"x\")", "+1", "-2", "@cmd"])).toBe('"\'=HYPERLINK(""x"")","\'+1","\'-2","\'@cmd"');
  });
});
